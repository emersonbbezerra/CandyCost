import { Request, Response } from 'express';
import { priceHistoryService } from '../services/priceHistoryService';
import { productService } from '../services/productService';
import { recipeService } from '../services/recipeService';

export const saveRecipes = async (req: Request, res: Response) => {
  try {
    const productId = req.params.id;
    const recipes = req.body; // Simplified validation

    // Calcular custo atual antes de alterar a receita
    const oldCost = await productService.calculateProductCost(productId);

    // Excluir receitas existentes para este produto
    await recipeService.deleteRecipesByProduct(productId);

    // Criar novas receitas com validação adequada
    const createdRecipes = await Promise.all(
      recipes.map((recipe: any) =>
        recipeService.createRecipe({
          productId: String(productId),
          ingredientId: recipe.ingredientId || null,
          productIngredientId: recipe.productIngredientId || null,
          quantity: recipe.quantity,
          unit: recipe.unit || 'un',
        })
      )
    );

    // Recalcular custos do produto após atualizar receitas
    const newCost = await productService.calculateProductCost(productId);

    // Registrar mudança no histórico de preços se houve alteração significativa
    const oldCostPerUnit = oldCost.costPerYieldUnit ?? 0;
    const newCostPerUnit = newCost.costPerYieldUnit ?? 0;
    const threshold = 0.0001; // Mudanças maiores que R$ 0,0001 (mais sensível)

    let costChanged = false;

    if (Math.abs(newCostPerUnit - oldCostPerUnit) > threshold) {
      await priceHistoryService.createPriceHistory({
        productId,
        itemType: 'product',
        itemName: newCost.productId, // Será buscado automaticamente pelo service
        oldPrice: oldCostPerUnit,
        newPrice: newCostPerUnit,
        changeReason: 'Atualização por receita modificada',
        changeType: 'recipe_update',
      });

      costChanged = true;
    }

    // 🚀 NOVA FUNCIONALIDADE: Se o custo do produto mudou e ele também é usado como ingrediente,
    // propagar as mudanças para outros produtos que o usam
    if (costChanged) {
      try {
        // Buscar informações do produto para ver se é também ingrediente
        const product = await productService.getProductById(productId);

        if (product?.isAlsoIngredient) {
          // Propagar mudanças para produtos que usam este produto como ingrediente
          const processedProducts = new Set<string>();
          processedProducts.add(productId); // Evitar recursão infinita

          await productService.propagateCostChangeToProductDependencies(
            [productId],
            processedProducts
          );
        }
      } catch (propagationError) {
        console.error(
          '[RecipeController] Error propagating cost changes:',
          propagationError
        );
        // Não falhar a resposta por causa do erro de propagação
      }
    }

    res.json(createdRecipes);
  } catch (error) {
    console.error('Erro ao salvar receitas:', error);
    res.status(500).json({ message: 'Erro ao salvar receitas' });
  }
};

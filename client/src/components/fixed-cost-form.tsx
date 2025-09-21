import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useCurrencySymbol } from "@/contexts/SettingsContext";
import { FIXED_COST_CATEGORIES, RECURRENCE_TYPES } from "@shared/constants";
import type { FixedCost, InsertFixedCost } from "@shared/schema";
import { Loader2 } from "lucide-react";
import { useState } from "react";

interface FixedCostFormProps {
  fixedCost?: FixedCost;
  onSubmit: (data: InsertFixedCost) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export function FixedCostForm({ fixedCost, onSubmit, onCancel, isLoading }: FixedCostFormProps) {
  const currencySymbol = useCurrencySymbol();

  // Estado para o campo de valor formatado
  const [valueDisplayValue, setValueDisplayValue] = useState(() => {
    const initialValue = typeof fixedCost?.value === "number"
      ? fixedCost.value
      : (typeof fixedCost?.value === "string"
        ? parseFloat((fixedCost.value as string).replace(',', '.'))
        : 0);
    return initialValue.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  });

  // Funções auxiliares para formatação monetária
  const formatCurrency = (value: string) => {
    // Remove tudo que não for dígito
    const numericValue = value.replace(/\D/g, '');

    // Se estiver vazio, retorna 0,00
    if (!numericValue || numericValue === '0') return "0,00";

    // Converte para centavos e formata
    const cents = parseInt(numericValue);
    const reais = cents / 100;

    return reais.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const parseCurrencyToNumber = (formattedValue: string) => {
    // Remove separadores de milhares e substitui vírgula por ponto
    const numericString = formattedValue.replace(/\./g, '').replace(',', '.');
    return parseFloat(numericString) || 0;
  };

  const [formData, setFormData] = useState<InsertFixedCost>({
    name: fixedCost?.name || "",
    category: fixedCost?.category || "",
    value: typeof fixedCost?.value === "number"
      ? fixedCost.value
      : (typeof fixedCost?.value === "string"
        ? parseFloat((fixedCost.value as string).replace(',', '.'))
        : 0),
    recurrence: fixedCost?.recurrence || "monthly",
    description: fixedCost?.description || "",
    isActive: fixedCost?.isActive ?? true,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  const handleInputChange = (field: keyof InsertFixedCost, value: string | boolean) => {
    setFormData(prev => {
      if (field === "value") {
        // Garante que value seja sempre number
        return {
          ...prev,
          value: typeof value === "string" ? parseFloat((value ?? "0").replace(',', '.')) : prev.value
        };
      }
      return {
        ...prev,
        [field]: value
      };
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {fixedCost ? "Editar Custo Fixo" : "Novo Custo Fixo"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Nome *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleInputChange("name", e.target.value)}
              placeholder="Ex: Aluguel do estabelecimento"
              required
            />
          </div>

          <div>
            <Label htmlFor="category">Categoria *</Label>
            <Select
              value={formData.category}
              onValueChange={(value) => handleInputChange("category", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent className="max-h-[200px] overflow-y-auto">
                {FIXED_COST_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="value">Valor ({currencySymbol}) *</Label>
            <Input
              id="value"
              type="text"
              value={valueDisplayValue}
              onChange={(e) => {
                const formattedValue = formatCurrency(e.target.value);
                setValueDisplayValue(formattedValue);
                // Atualizar o valor numérico no form
                const numericValue = parseCurrencyToNumber(formattedValue);
                setFormData({ ...formData, value: numericValue });
              }}
              onFocus={e => e.target.select()}
              onKeyDown={(e) => {
                // Permitir apenas números e teclas de controle
                const allowedKeys = [
                  'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight',
                  'Home', 'End', 'Tab', 'Enter'
                ];

                if (!allowedKeys.includes(e.key) &&
                  !/[0-9]/.test(e.key)) {
                  e.preventDefault();
                }
              }}
              placeholder="0,00"
              required
            />
          </div>

          <div>
            <Label htmlFor="recurrence">Recorrência *</Label>
            <Select
              value={formData.recurrence}
              onValueChange={(value) => handleInputChange("recurrence", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione a recorrência" />
              </SelectTrigger>
              <SelectContent className="max-h-[200px] overflow-y-auto">
                {RECURRENCE_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="description">Descrição</Label>
            <Textarea
              id="description"
              value={formData.description || ""}
              onChange={(e) => handleInputChange("description", e.target.value)}
              placeholder="Descrição opcional do custo"
              rows={3}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="isActive"
              checked={formData.isActive}
              onCheckedChange={(checked) => handleInputChange("isActive", checked)}
            />
            <Label htmlFor="isActive">Ativo</Label>
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : (
                fixedCost ? "Atualizar" : "Salvar"
              )}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancelar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
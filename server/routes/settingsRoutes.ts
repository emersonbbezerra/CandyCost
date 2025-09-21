import { Router } from 'express';
import { isAuthenticated } from '../services/userService';

const router = Router();

import { prisma } from '../db';

router.get('/', isAuthenticated, async (req, res) => {
  try {
    // Buscar configuração de trabalho do banco de dados
    const workConfig = await prisma.workConfiguration.findFirst();

    if (!workConfig) {
      // Se não existe, criar configuração padrão
      const defaultConfig = await prisma.workConfiguration.create({
        data: {
          hoursPerDay: 8.0,
          daysPerMonth: 22.0,
          hourlyRate: 25.0,
          highCostAlertThreshold: 50.0,
          currencySymbol: 'R$',
          enableCostAlerts: true,
          enablePriceAlerts: true,
          defaultMarginPercentage: 60.0,
          priceIncreaseAlertThreshold: 20.0,
          businessName: 'Minha Confeitaria',
          // Configurações de dias da semana (padrão: segunda a sexta)
          workMonday: true,
          workTuesday: true,
          workWednesday: true,
          workThursday: true,
          workFriday: true,
          workSaturday: false,
          workSunday: false,
        },
      });

      // Mapear para o formato esperado pelo frontend (incluindo TODAS as configurações)
      const systemSettings = {
        // Configurações básicas de negócio
        defaultMarginPercentage: defaultConfig.defaultMarginPercentage,
        priceIncreaseAlertThreshold: defaultConfig.priceIncreaseAlertThreshold,
        highCostAlertThreshold: defaultConfig.highCostAlertThreshold,
        enableCostAlerts: defaultConfig.enableCostAlerts,
        enablePriceAlerts: defaultConfig.enablePriceAlerts,
        currencySymbol: defaultConfig.currencySymbol,
        businessName: defaultConfig.businessName,
        // Configurações de trabalho
        hoursPerDay: defaultConfig.hoursPerDay,
        daysPerMonth: defaultConfig.daysPerMonth,
        hourlyRate: defaultConfig.hourlyRate,
        // Configurações de dias da semana
        workMonday: defaultConfig.workMonday || true,
        workTuesday: defaultConfig.workTuesday || true,
        workWednesday: defaultConfig.workWednesday || true,
        workThursday: defaultConfig.workThursday || true,
        workFriday: defaultConfig.workFriday || true,
        workSaturday: defaultConfig.workSaturday || false,
        workSunday: defaultConfig.workSunday || false,
        // Campos calculados
        annualWorkingDays: defaultConfig.annualWorkingDays,
        annualWorkingHours: defaultConfig.annualWorkingHours,
        monthlyWorkingHours: defaultConfig.monthlyWorkingHours,
      };

      return res.json(systemSettings);
    }

    // Mapear configuração do banco para o formato esperado pelo frontend (TODAS as configurações)
    const systemSettings = {
      // Configurações básicas de negócio
      defaultMarginPercentage: workConfig.defaultMarginPercentage,
      priceIncreaseAlertThreshold: workConfig.priceIncreaseAlertThreshold,
      highCostAlertThreshold: workConfig.highCostAlertThreshold,
      enableCostAlerts: workConfig.enableCostAlerts,
      enablePriceAlerts: workConfig.enablePriceAlerts,
      currencySymbol: workConfig.currencySymbol,
      businessName: workConfig.businessName,
      // Configurações de trabalho
      hoursPerDay: workConfig.hoursPerDay,
      daysPerMonth: workConfig.daysPerMonth,
      hourlyRate: workConfig.hourlyRate,
      // Configurações de dias da semana
      workMonday: workConfig.workMonday,
      workTuesday: workConfig.workTuesday,
      workWednesday: workConfig.workWednesday,
      workThursday: workConfig.workThursday,
      workFriday: workConfig.workFriday,
      workSaturday: workConfig.workSaturday,
      workSunday: workConfig.workSunday,
      // Campos calculados
      annualWorkingDays: workConfig.annualWorkingDays,
      annualWorkingHours: workConfig.annualWorkingHours,
      monthlyWorkingHours: workConfig.monthlyWorkingHours,
    };

    res.json(systemSettings);
  } catch (error) {
    console.error('=== ERRO GET /api/settings ===');
    console.error('Erro ao buscar configurações:', error);
    res.status(500).json({ message: 'Erro ao buscar configurações' });
  }
});

router.put('/', isAuthenticated, async (req, res) => {
  try {
    // Verificar se o usuário é admin
    const isAdmin = req.user && (req.user as any).role === 'admin';

    // Se não for admin, filtrar apenas configurações permitidas
    let allowedData = req.body;
    if (!isAdmin) {
      allowedData = {
        enablePriceAlerts: req.body.enablePriceAlerts,
        enableCostAlerts: req.body.enableCostAlerts,
      };
    }

    // Buscar configuração existente
    let workConfig = await prisma.workConfiguration.findFirst();

    if (!workConfig) {
      // Se não existe, criar configuração padrão com os dados recebidos
      if (isAdmin) {
        // Admin pode criar com todas as configurações
        workConfig = await prisma.workConfiguration.create({
          data: {
            hoursPerDay: allowedData.hoursPerDay || 8.0,
            daysPerMonth: allowedData.daysPerMonth || 22.0,
            hourlyRate: allowedData.hourlyRate || 25.0,
            highCostAlertThreshold: allowedData.highCostAlertThreshold || 50.0,
            currencySymbol: allowedData.currencySymbol || 'R$',
            enableCostAlerts: allowedData.enableCostAlerts ?? true,
            enablePriceAlerts: allowedData.enablePriceAlerts ?? true,
            defaultMarginPercentage:
              allowedData.defaultMarginPercentage || 60.0,
            priceIncreaseAlertThreshold:
              allowedData.priceIncreaseAlertThreshold || 20.0,
            businessName: allowedData.businessName || 'Minha Confeitaria',
            // Configurações de dias da semana
            workMonday: allowedData.workMonday ?? true,
            workTuesday: allowedData.workTuesday ?? true,
            workWednesday: allowedData.workWednesday ?? true,
            workThursday: allowedData.workThursday ?? true,
            workFriday: allowedData.workFriday ?? true,
            workSaturday: allowedData.workSaturday ?? false,
            workSunday: allowedData.workSunday ?? false,
            // Campos calculados (se fornecidos)
            annualWorkingDays: allowedData.annualWorkingDays,
            annualWorkingHours: allowedData.annualWorkingHours,
            monthlyWorkingHours: allowedData.monthlyWorkingHours,
          },
        });
      } else {
        // Usuário não-admin: retornar erro se tentar criar configuração
        return res.status(403).json({
          message:
            'Apenas administradores podem criar configurações do sistema',
        });
      }
    } else {
      // Atualizar configuração existente
      workConfig = await prisma.workConfiguration.update({
        where: { id: workConfig.id },
        data: {
          ...(allowedData.hoursPerDay !== undefined && {
            hoursPerDay: allowedData.hoursPerDay,
          }),
          ...(allowedData.daysPerMonth !== undefined && {
            daysPerMonth: allowedData.daysPerMonth,
          }),
          ...(allowedData.hourlyRate !== undefined && {
            hourlyRate: allowedData.hourlyRate,
          }),
          ...(allowedData.highCostAlertThreshold !== undefined && {
            highCostAlertThreshold: allowedData.highCostAlertThreshold,
          }),
          ...(allowedData.currencySymbol !== undefined && {
            currencySymbol: allowedData.currencySymbol,
          }),
          ...(allowedData.enableCostAlerts !== undefined && {
            enableCostAlerts: allowedData.enableCostAlerts,
          }),
          ...(allowedData.enablePriceAlerts !== undefined && {
            enablePriceAlerts: allowedData.enablePriceAlerts,
          }),
          ...(allowedData.defaultMarginPercentage !== undefined && {
            defaultMarginPercentage: allowedData.defaultMarginPercentage,
          }),
          ...(allowedData.priceIncreaseAlertThreshold !== undefined && {
            priceIncreaseAlertThreshold:
              allowedData.priceIncreaseAlertThreshold,
          }),
          ...(allowedData.autoCalculateMargins !== undefined && {
            autoCalculateMargins: allowedData.autoCalculateMargins,
          }),
          ...(allowedData.businessName !== undefined && {
            businessName: allowedData.businessName,
          }),
          // Configurações de dias da semana
          ...(allowedData.workMonday !== undefined && {
            workMonday: allowedData.workMonday,
          }),
          ...(allowedData.workTuesday !== undefined && {
            workTuesday: allowedData.workTuesday,
          }),
          ...(allowedData.workWednesday !== undefined && {
            workWednesday: allowedData.workWednesday,
          }),
          ...(allowedData.workThursday !== undefined && {
            workThursday: allowedData.workThursday,
          }),
          ...(allowedData.workFriday !== undefined && {
            workFriday: allowedData.workFriday,
          }),
          ...(allowedData.workSaturday !== undefined && {
            workSaturday: allowedData.workSaturday,
          }),
          ...(allowedData.workSunday !== undefined && {
            workSunday: allowedData.workSunday,
          }),
          // Campos calculados
          ...(allowedData.annualWorkingDays !== undefined && {
            annualWorkingDays: allowedData.annualWorkingDays,
          }),
          ...(allowedData.annualWorkingHours !== undefined && {
            annualWorkingHours: allowedData.annualWorkingHours,
          }),
          ...(allowedData.monthlyWorkingHours !== undefined && {
            monthlyWorkingHours: allowedData.monthlyWorkingHours,
          }),
        },
      });
    }

    // Mapear configuração atualizada para o formato esperado pelo frontend (TODAS as configurações)
    const systemSettings = {
      // Configurações básicas de negócio
      defaultMarginPercentage: workConfig.defaultMarginPercentage,
      priceIncreaseAlertThreshold: workConfig.priceIncreaseAlertThreshold,
      highCostAlertThreshold: workConfig.highCostAlertThreshold,
      enableCostAlerts: workConfig.enableCostAlerts,
      enablePriceAlerts: workConfig.enablePriceAlerts,
      currencySymbol: workConfig.currencySymbol,
      businessName: workConfig.businessName,
      // Configurações de trabalho
      hoursPerDay: workConfig.hoursPerDay,
      daysPerMonth: workConfig.daysPerMonth,
      hourlyRate: workConfig.hourlyRate,
      // Configurações de dias da semana
      workMonday: workConfig.workMonday,
      workTuesday: workConfig.workTuesday,
      workWednesday: workConfig.workWednesday,
      workThursday: workConfig.workThursday,
      workFriday: workConfig.workFriday,
      workSaturday: workConfig.workSaturday,
      workSunday: workConfig.workSunday,
      // Campos calculados
      annualWorkingDays: workConfig.annualWorkingDays,
      annualWorkingHours: workConfig.annualWorkingHours,
      monthlyWorkingHours: workConfig.monthlyWorkingHours,
    };

    res.json(systemSettings);
  } catch (error) {
    console.error('=== ERRO PUT /api/settings ===');
    console.error('Erro ao salvar configurações:', error);
    res.status(500).json({ message: 'Erro ao salvar configurações' });
  }
});

export default router;

import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { errorToast, successToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useCostInvalidation } from "@/hooks/useCostInvalidation";
import { apiRequest } from "@/lib/queryClient";
import {
  calculateWorkingDaysClient,
  getDayAbbreviation,
  validateWorkingDaysConfig,
  type WorkingDaysConfig
} from "@/lib/workingDaysCalculator";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  Calculator,
  Clock,
  DollarSign,
  Info,
  Loader2,
  Percent,
  Settings as SettingsIcon,
  TrendingUp
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface SystemSettings {
  defaultMarginPercentage: number;
  priceIncreaseAlertThreshold: number;
  highCostAlertThreshold: number;
  enableCostAlerts: boolean;
  enablePriceAlerts: boolean;
  currencySymbol: string;
  businessName: string;
}

interface WorkConfiguration {
  workDaysPerWeek?: number; // mantido para compatibilidade temporária
  hoursPerDay: string;
  weeksPerMonth?: string; // mantido para compatibilidade temporária
  // Novos campos para dias da semana
  workMonday: boolean;
  workTuesday: boolean;
  workWednesday: boolean;
  workThursday: boolean;
  workFriday: boolean;
  workSaturday: boolean;
  workSunday: boolean;
  // Campos calculados
  annualWorkingDays?: number;
  annualWorkingHours?: number;
  monthlyWorkingHours?: number;
}

const defaultSettings: SystemSettings = {
  defaultMarginPercentage: 60,
  priceIncreaseAlertThreshold: 20,
  highCostAlertThreshold: 50,
  enableCostAlerts: true,
  enablePriceAlerts: true,
  currencySymbol: "R$",
  businessName: "Minha Confeitaria"
};

export default function Settings() {
  const [settings, setSettings] = useState<SystemSettings>(defaultSettings);

  // Estado para o campo de limite de custo formatado
  const [costThresholdDisplayValue, setCostThresholdDisplayValue] = useState("50,00");

  // Estados para controlar os modais de confirmação de reset
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showResetWorkConfigDialog, setShowResetWorkConfigDialog] = useState(false);

  // Estado para controlar a aba ativa
  const [activeTab, setActiveTab] = useState("general");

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

  const [workConfig, setWorkConfig] = useState<WorkConfiguration>({
    workDaysPerWeek: 5, // compatibilidade
    hoursPerDay: "8.00",
    weeksPerMonth: "4.0", // compatibilidade
    // Configuração padrão: seg-sex
    workMonday: true,
    workTuesday: true,
    workWednesday: true,
    workThursday: true,
    workFriday: true,
    workSaturday: false,
    workSunday: false,
    // Campos calculados
    annualWorkingDays: 261,
    annualWorkingHours: 2088,
    monthlyWorkingHours: 174,
  });
  const [dataLoaded, setDataLoaded] = useState(false);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const costInvalidation = useCostInvalidation();

  // Verificar se o usuário é admin para determinar quais configurações podem ser alteradas
  const isAdmin = user?.role === 'admin';

  // Debug: Log para verificar role do usuário
  console.log('=== DEBUG USER ===');
  console.log('User object:', user);
  console.log('User role:', user?.role);
  console.log('Is admin?', isAdmin);
  console.log('================');

  // Calcular estatísticas de trabalho em tempo real
  const workingDaysCalculation = useMemo(() => {
    const workingDaysConfig: WorkingDaysConfig = {
      workMonday: workConfig.workMonday,
      workTuesday: workConfig.workTuesday,
      workWednesday: workConfig.workWednesday,
      workThursday: workConfig.workThursday,
      workFriday: workConfig.workFriday,
      workSaturday: workConfig.workSaturday,
      workSunday: workConfig.workSunday,
      hoursPerDay: parseFloat(workConfig.hoursPerDay) || 8
    };

    return calculateWorkingDaysClient(workingDaysConfig);
  }, [workConfig]);

  // Carregar configurações do backend
  const { data: currentSettings, isLoading } = useQuery({
    queryKey: ["/api/settings"],
    queryFn: async () => {
      const response = await fetch("/api/settings");
      if (!response.ok) throw new Error("Erro ao carregar configurações");
      return response.json();
    }
  });

  // Carregar configuração de trabalho
  const { data: currentWorkConfig, isLoading: isLoadingWorkConfig } = useQuery({
    queryKey: ["/api/work-config/work-configuration"],
    queryFn: async () => {
      const response = await fetch("/api/work-config/work-configuration");
      if (!response.ok) throw new Error("Erro ao carregar configuração de trabalho");
      return response.json();
    }
  });

  // Atualizar configurações quando dados carregarem
  useEffect(() => {
    if (currentSettings && !isLoading) {
      console.log('🔄 ===== CARREGANDO SETTINGS =====');
      console.log('📊 Dados recebidos do backend:', JSON.stringify(currentSettings, null, 2));
      console.log('📊 Estado atual (antes):', JSON.stringify(settings, null, 2));

      setSettings(currentSettings);

      console.log('📊 Novo estado definido');

      // Sincronizar o campo formatado
      setCostThresholdDisplayValue(currentSettings.highCostAlertThreshold.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }));
      if (!dataLoaded) {
        setDataLoaded(true);
        console.log('✅ DataLoaded definido como true');
      }
      console.log('🔄 ===== FIM CARREGANDO SETTINGS =====');
    }
  }, [currentSettings, isLoading]);  // Removido dataLoaded da dependência para permitir atualizações  // Atualizar configuração de trabalho quando carregar
  useEffect(() => {
    if (currentWorkConfig && !isLoadingWorkConfig) {
      setWorkConfig(currentWorkConfig);
    }
  }, [currentWorkConfig, isLoadingWorkConfig]);

  const saveAllConfigurationsMutation = useMutation({
    mutationFn: async () => {
      console.log('=== INÍCIO SAVE SETTINGS ===');
      console.log('Settings atuais:', settings);

      // Preparar dados das configurações gerais
      let settingsEndpoint = "/api/settings";
      let settingsToSend = settings;

      if (!isAdmin) {
        // Usuário comum só pode alterar configurações pessoais
        settingsToSend = {
          enablePriceAlerts: settings.enablePriceAlerts,
          enableCostAlerts: settings.enableCostAlerts
        } as SystemSettings;
      }

      console.log('Endpoint:', settingsEndpoint);
      console.log('=== DEBUG SETTINGS ===');
      console.log('Settings para enviar:', JSON.stringify(settingsToSend, null, 2));
      console.log('É admin?', isAdmin);
      console.log('======================');

      // TESTE: Aguardar um momento antes de fazer o request
      await new Promise(resolve => setTimeout(resolve, 500));

      // Salvar APENAS as configurações gerais (sem workConfig)
      const response = await apiRequest("PUT", settingsEndpoint, settingsToSend);
      const savedData = await response.json();
      console.log('Settings salvos:', savedData);

      console.log('=== FIM SAVE SETTINGS ===');
      return { settings: savedData };
    },
    onSuccess: (data) => {
      console.log('💾 onSuccess - Dados retornados pelo backend:', data);

      // Atualizar estados locais
      console.log('📝 Atualizando estado local settings:', data.settings);
      setSettings(data.settings);

      // Invalidar queries gerais
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });

      // Forçar recarregamento das configurações com refetch
      console.log('🔄 Invalidando e forçando refetch das configurações...');
      queryClient.invalidateQueries({
        queryKey: ["/api/settings"],
        refetchType: 'all'
      });

      // Fazer refetch manual das configurações para garantir
      queryClient.refetchQueries({
        queryKey: ["/api/settings"]
      });

      successToast(
        "Configurações Atualizadas",
        "As alterações foram salvas com sucesso!"
      );
    },
    onError: (error: any) => {
      errorToast(
        "Erro ao Salvar",
        error.message || "Não foi possível salvar as configurações. Tente novamente."
      );
    }
  });

  // Mutação separada para salvar apenas a configuração de trabalho
  const saveWorkConfigurationMutation = useMutation({
    mutationFn: async () => {
      console.log('=== INÍCIO SAVE WORK CONFIG ===');
      console.log('WorkConfig atual:', workConfig);

      // Verificar validação dos dias da semana
      if (!validateWorkingDaysConfig({
        workMonday: workConfig.workMonday,
        workTuesday: workConfig.workTuesday,
        workWednesday: workConfig.workWednesday,
        workThursday: workConfig.workThursday,
        workFriday: workConfig.workFriday,
        workSaturday: workConfig.workSaturday,
        workSunday: workConfig.workSunday,
        hoursPerDay: parseFloat(workConfig.hoursPerDay) || 8
      })) {
        throw new Error('Pelo menos um dia da semana deve estar selecionado como dia de trabalho');
      }

      // Preparar dados da configuração de trabalho
      const { id, createdAt, updatedAt, workDaysPerWeek, weeksPerMonth, annualWorkingDays, annualWorkingHours, monthlyWorkingHours, ...configData } = workConfig as any;
      const cleanWorkConfigData = {
        ...configData,
        hoursPerDay: parseFloat(configData.hoursPerDay) || 8
      };

      console.log('Dados para enviar (workConfig):', cleanWorkConfigData);

      // Salvar configuração de trabalho
      const workConfigResponse = await apiRequest("PUT", "/api/work-config/work-configuration", cleanWorkConfigData);
      const savedWorkConfig = await workConfigResponse.json();
      console.log('WorkConfig salvo:', savedWorkConfig);

      console.log('=== FIM SAVE WORK CONFIG ===');
      return savedWorkConfig;
    },
    onSuccess: (savedWorkConfig) => {
      console.log('💾 Work Config salvo com sucesso:', savedWorkConfig);

      // Atualizar estado local
      setWorkConfig(savedWorkConfig);

      // Invalidar cache de configuração de trabalho
      costInvalidation.invalidateOnWorkConfigChange();
      queryClient.invalidateQueries({
        queryKey: ["/api/work-config/work-configuration"],
        exact: true,
        refetchType: 'active'
      });

      // Invalidar queries relacionadas
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });

      successToast(
        "Jornada de Trabalho Atualizada",
        "As alterações foram salvas com sucesso!"
      );
    },
    onError: (error: any) => {
      errorToast(
        "Erro ao Salvar Configuração de Trabalho",
        error.message || "Não foi possível salvar a configuração de trabalho. Tente novamente."
      );
    }
  });

  const handleSaveAll = () => {
    saveAllConfigurationsMutation.mutate();
  };

  const handleSaveWorkConfig = () => {
    saveWorkConfigurationMutation.mutate();
  };

  // Função para alterar dias da semana
  const handleWorkingDayChange = (day: keyof Omit<WorkConfiguration, 'hoursPerDay' | 'workDaysPerWeek' | 'weeksPerMonth' | 'annualWorkingDays' | 'annualWorkingHours' | 'monthlyWorkingHours'>, value: boolean) => {
    setWorkConfig(prev => ({
      ...prev,
      [day]: value
    }));
  };

  const handleReset = () => {
    setShowResetDialog(true);
  };

  const handleResetWorkConfig = () => {
    setShowResetWorkConfigDialog(true);
  };

  const confirmReset = async () => {
    try {
      // Resetar APENAS as configurações gerais (não as de trabalho)
      setSettings(defaultSettings);

      // Resetar também o campo formatado de limite de custo
      setCostThresholdDisplayValue(defaultSettings.highCostAlertThreshold.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }));

      // Salvar as configurações resetadas automaticamente
      await saveAllConfigurationsMutation.mutateAsync();

      successToast(
        "Configurações Restauradas",
        "Todas as configurações gerais foram restauradas aos valores padrão e salvas!"
      );
    } catch (error) {
      errorToast(
        "Erro ao Resetar",
        "Não foi possível resetar e salvar as configurações. Tente novamente."
      );
    } finally {
      setShowResetDialog(false);
    }
  };

  const confirmResetWorkConfig = async () => {
    try {
      // Resetar APENAS as configurações de trabalho
      const defaultWorkConfig = {
        workDaysPerWeek: 5, // compatibilidade
        hoursPerDay: "8.00",
        weeksPerMonth: "4.0", // compatibilidade
        // Configuração padrão: seg-sex
        workMonday: true,
        workTuesday: true,
        workWednesday: true,
        workThursday: true,
        workFriday: true,
        workSaturday: false,
        workSunday: false,
      };

      setWorkConfig(defaultWorkConfig);

      // Salvar a configuração de trabalho resetada automaticamente
      await saveWorkConfigurationMutation.mutateAsync();

      successToast(
        "Jornada de Trabalho Restaurada",
        "Sua jornada de trabalho foi restaurada aos valores padrão e salva!"
      );
    } catch (error) {
      errorToast(
        "Erro ao Resetar",
        "Não foi possível resetar e salvar a configuração de trabalho. Tente novamente."
      );
    } finally {
      setShowResetWorkConfigDialog(false);
    }
  };

  if (isLoading || isLoadingWorkConfig) {
    return (
      <div className="p-4 lg:p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 max-w-4xl w-full min-w-0 overflow-x-hidden">
      <div className="mb-5">
        <h2 className="text-3xl font-bold text-gray-900 flex items-center">
          <SettingsIcon className="w-8 h-8 mr-3 text-blue-600" />
          Configurações
        </h2>
        <p className="text-gray-600 mt-2">
          {isAdmin
            ? 'Gerencie todas as configurações e parâmetros do seu negócio de confeitaria'
            : 'Visualize as configurações do sistema (algumas alterações requerem permissão de administrador)'
          }
        </p>
        {!isAdmin && (
          <Alert className="mt-4">
            <Info className="h-4 w-4" />
            <AlertDescription>
              <strong>Acesso limitado:</strong> Apenas administradores podem fazer alterações críticas no sistema.
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Sistema de Abas para Configurações */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="general" className="flex items-center space-x-2">
            <SettingsIcon className="h-4 w-4" />
            <span>Configurações Gerais</span>
          </TabsTrigger>
          <TabsTrigger value="work" className="flex items-center space-x-2">
            <Clock className="h-4 w-4" />
            <span>Horários de Trabalho</span>
          </TabsTrigger>
        </TabsList>

        {/* Aba: Configurações Gerais do Sistema */}
        <TabsContent value="general" className="space-y-6">
          {/* Configurações Gerais */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Info className="w-5 h-5 mr-2 text-blue-600" />
                Informações da Empresa
              </CardTitle>
              <p className="text-sm text-gray-600 mt-2">
                Dados básicos da sua confeitaria e formatação de valores
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="businessName">Nome da Empresa</Label>
                  <Input
                    id="businessName"
                    value={settings.businessName}
                    onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                    placeholder="Ex: Doces da Maria"
                    disabled={!isAdmin}
                  />
                </div>
                <div>
                  <Label htmlFor="currencySymbol">Símbolo da Moeda</Label>
                  <Select
                    value={settings.currencySymbol}
                    onValueChange={(value) => setSettings({ ...settings, currencySymbol: value })}
                    disabled={!isAdmin}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-[200px] overflow-y-auto">
                      <SelectItem value="R$">R$ (Real)</SelectItem>
                      <SelectItem value="$">$ (Dólar)</SelectItem>
                      <SelectItem value="€">€ (Euro)</SelectItem>
                      <SelectItem value="£">£ (Libra)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Configurações de Cálculo */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Calculator className="w-5 h-5 mr-2 text-green-600" />
                Configurações de Precificação
              </CardTitle>
              <p className="text-sm text-gray-600 mt-2">
                Definições padrão para cálculo de preços de produtos
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="defaultMargin">Margem Padrão (%)</Label>
                <div className="flex items-center space-x-2">
                  <Input
                    id="defaultMargin"
                    type="number"
                    min="0"
                    max="500"
                    value={settings.defaultMarginPercentage}
                    onChange={(e) => setSettings({ ...settings, defaultMarginPercentage: parseInt(e.target.value) || 0 })}
                    onFocus={e => e.target.select()}
                    disabled={!isAdmin}
                  />
                  <Percent className="w-4 h-4 text-gray-500" />
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Margem aplicada automaticamente em novos produtos
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Configurações de Alertas */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Bell className="w-5 h-5 mr-2 text-orange-600" />
                Notificações e Alertas
              </CardTitle>
              <p className="text-sm text-gray-600 mt-2">
                Configure alertas automáticos para monitoramento de custos e preços
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Switch
                      id="priceAlerts"
                      checked={settings.enablePriceAlerts}
                      onCheckedChange={(checked) => setSettings({ ...settings, enablePriceAlerts: checked })}
                    />
                    <Label htmlFor="priceAlerts">Alertas de aumento de preço</Label>
                  </div>

                  {settings.enablePriceAlerts && (
                    <div>
                      <Label htmlFor="priceThreshold">Limite de aumento (%)</Label>
                      <div className="flex items-center space-x-2">
                        <Input
                          id="priceThreshold"
                          type="number"
                          min="1"
                          max="100"
                          value={settings.priceIncreaseAlertThreshold}
                          onChange={(e) => setSettings({ ...settings, priceIncreaseAlertThreshold: parseInt(e.target.value) || 0 })}
                          onFocus={e => e.target.select()}
                          disabled={!isAdmin}
                        />
                        <TrendingUp className="w-4 h-4 text-gray-500" />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Alertar quando preço aumentar mais que este percentual
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Switch
                      id="costAlerts"
                      checked={settings.enableCostAlerts}
                      onCheckedChange={(checked) => setSettings({ ...settings, enableCostAlerts: checked })}
                    />
                    <Label htmlFor="costAlerts">Alertas de custo elevado</Label>
                  </div>

                  {settings.enableCostAlerts && (
                    <div>
                      <Label htmlFor="costThreshold">Limite de custo ({settings.currencySymbol})</Label>
                      <div className="flex items-center space-x-2">
                        <Input
                          id="costThreshold"
                          type="text"
                          value={costThresholdDisplayValue}
                          onChange={(e) => {
                            const formattedValue = formatCurrency(e.target.value);
                            setCostThresholdDisplayValue(formattedValue);
                            // Atualizar o valor numérico no settings
                            const numericValue = parseCurrencyToNumber(formattedValue);
                            setSettings({ ...settings, highCostAlertThreshold: numericValue });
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
                          disabled={!isAdmin}
                        />
                        <DollarSign className="w-4 h-4 text-gray-500" />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Alertar quando custo por unidade for maior que este valor
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Informações Importantes */}
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Informações importantes:</strong> Alterações nas configurações gerais afetam todo o sistema.
              A margem padrão será aplicada apenas a produtos criados após o salvamento.
            </AlertDescription>
          </Alert>

          {/* Botões de Ação */}
          <div className="flex justify-start gap-4 pt-6">
            <Button
              onClick={handleSaveAll}
              disabled={saveAllConfigurationsMutation.isPending || (!isAdmin ? false : !validateWorkingDaysConfig({
                workMonday: workConfig.workMonday,
                workTuesday: workConfig.workTuesday,
                workWednesday: workConfig.workWednesday,
                workThursday: workConfig.workThursday,
                workFriday: workConfig.workFriday,
                workSaturday: workConfig.workSaturday,
                workSunday: workConfig.workSunday,
                hoursPerDay: parseFloat(workConfig.hoursPerDay) || 8
              }))}
              className="min-w-32"
            >
              {saveAllConfigurationsMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Salvar Configurações"
              )}
            </Button>

            <Button
              variant="outline"
              onClick={handleReset}
              disabled={saveAllConfigurationsMutation.isPending || !isAdmin}
            >
              Restaurar Padrões
            </Button>
          </div>
        </TabsContent>

        {/* Aba: Horários e Dias de Trabalho */}
        <TabsContent value="work" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Clock className="w-5 h-5 mr-2 text-purple-600" />
                Jornada de Trabalho
              </CardTitle>
              <p className="text-sm text-gray-600">
                Defina sua agenda de trabalho para cálculos precisos dos custos fixos por hora
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Seleção de dias da semana */}
              <div>
                <Label className="text-base font-medium mb-3 block">Dias da Semana de Funcionamento</Label>
                <div className="grid grid-cols-7 gap-3">
                  {[
                    { key: 'workMonday' as const, label: getDayAbbreviation('workMonday'), fullName: 'Segunda-feira' },
                    { key: 'workTuesday' as const, label: getDayAbbreviation('workTuesday'), fullName: 'Terça-feira' },
                    { key: 'workWednesday' as const, label: getDayAbbreviation('workWednesday'), fullName: 'Quarta-feira' },
                    { key: 'workThursday' as const, label: getDayAbbreviation('workThursday'), fullName: 'Quinta-feira' },
                    { key: 'workFriday' as const, label: getDayAbbreviation('workFriday'), fullName: 'Sexta-feira' },
                    { key: 'workSaturday' as const, label: getDayAbbreviation('workSaturday'), fullName: 'Sábado' },
                    { key: 'workSunday' as const, label: getDayAbbreviation('workSunday'), fullName: 'Domingo' }
                  ].map(day => (
                    <div key={day.key} className="flex flex-col items-center">
                      <div className="mb-2">
                        <Switch
                          checked={workConfig[day.key]}
                          onCheckedChange={(checked) => handleWorkingDayChange(day.key, checked)}
                          disabled={!isAdmin}
                        />
                      </div>
                      <span className="text-xs text-center font-medium">{day.label}</span>
                      <span className="text-xs text-gray-500 text-center">{day.fullName}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-600 mt-2">
                  Marque os dias em que sua confeitaria funciona para cálculos precisos dos custos
                </p>
              </div>

              {/* Horas por dia */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="hoursPerDay">Horas Trabalhadas por Dia</Label>
                  <div className="flex items-center space-x-2">
                    <Input
                      id="hoursPerDay"
                      type="number"
                      min="0.5"
                      max="24"
                      step="0.5"
                      value={workConfig.hoursPerDay}
                      onChange={(e) => setWorkConfig(prev => ({ ...prev, hoursPerDay: e.target.value }))}
                      onFocus={e => e.target.select()}
                      disabled={!isAdmin}
                    />
                    <Clock className="w-4 h-4 text-gray-500" />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Número de horas trabalhadas por dia
                  </p>
                </div>
              </div>

              {/* Resumo dos Cálculos */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="flex items-center space-x-2 mb-3">
                  <Info className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-800">Estatísticas de Trabalho Calculadas</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-blue-700">Dias de trabalho por ano:</span>
                    <span className="font-semibold text-blue-800">{workingDaysCalculation.annualWorkingDays} dias</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700">Horas de trabalho por ano:</span>
                    <span className="font-semibold text-blue-800">{workingDaysCalculation.annualWorkingHours.toFixed(0)} horas</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700">Média de horas por mês:</span>
                    <span className="font-semibold text-blue-800">{workingDaysCalculation.monthlyWorkingHours.toFixed(1)} horas</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700">Média de dias por mês:</span>
                    <span className="font-semibold text-blue-800">{workingDaysCalculation.averageWorkingDaysPerMonth.toFixed(1)} dias</span>
                  </div>
                </div>
                <p className="text-xs text-blue-600 mt-2">
                  Estas estatísticas são automaticamente utilizadas para rateio preciso dos custos fixos
                </p>
              </div>

              {/* Validação */}
              {!validateWorkingDaysConfig({
                workMonday: workConfig.workMonday,
                workTuesday: workConfig.workTuesday,
                workWednesday: workConfig.workWednesday,
                workThursday: workConfig.workThursday,
                workFriday: workConfig.workFriday,
                workSaturday: workConfig.workSaturday,
                workSunday: workConfig.workSunday,
                hoursPerDay: parseFloat(workConfig.hoursPerDay) || 8
              }) && (
                  <Alert className="mt-4">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Configuração obrigatória:</strong> Selecione pelo menos um dia da semana de funcionamento.
                    </AlertDescription>
                  </Alert>
                )}

              {/* Botões para Jornada de Trabalho */}
              <div className="flex justify-start gap-4 mt-6 pt-4 border-t">
                <Button
                  onClick={() => saveWorkConfigurationMutation.mutate()}
                  disabled={saveWorkConfigurationMutation.isPending || !validateWorkingDaysConfig({
                    workMonday: workConfig.workMonday,
                    workTuesday: workConfig.workTuesday,
                    workWednesday: workConfig.workWednesday,
                    workThursday: workConfig.workThursday,
                    workFriday: workConfig.workFriday,
                    workSaturday: workConfig.workSaturday,
                    workSunday: workConfig.workSunday,
                    hoursPerDay: parseFloat(workConfig.hoursPerDay) || 8
                  }) || !isAdmin}
                  className="px-6 py-2"
                >
                  {saveWorkConfigurationMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar Jornada de Trabalho"
                  )}
                </Button>

                <Button
                  variant="outline"
                  onClick={handleResetWorkConfig}
                  disabled={!isAdmin}
                  className="px-4 py-2"
                >
                  Restaurar Padrões
                </Button>
              </div>

            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal de confirmação para reset das configurações gerais */}
      <ConfirmationDialog
        open={showResetDialog}
        onOpenChange={setShowResetDialog}
        title="Restaurar Configurações Padrão"
        description="Tem certeza que deseja restaurar todas as configurações gerais (informações da empresa, precificação e alertas) para os valores padrão? Esta ação será salva automaticamente."
        confirmText="Sim, Restaurar e Salvar"
        cancelText="Cancelar"
        onConfirm={confirmReset}
      />

      {/* Modal de confirmação para reset das configurações de trabalho */}
      <ConfirmationDialog
        open={showResetWorkConfigDialog}
        onOpenChange={setShowResetWorkConfigDialog}
        title="Restaurar Jornada de Trabalho Padrão"
        description="Tem certeza que deseja restaurar a jornada de trabalho (dias da semana e horários) para os valores padrão? Esta ação será salva automaticamente."
        confirmText="Sim, Restaurar e Salvar"
        cancelText="Cancelar"
        onConfirm={confirmResetWorkConfig}
      />
    </div>
  );
}
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect, type ReactNode } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  Cell, ReferenceLine
} from 'recharts';
import { 
  TrendingUp, Clock, DollarSign, Plus, Trash2, 
  AlertTriangle, CheckCircle2, Info, LayoutDashboard, 
  Settings, ListChecks, Target, Calculator, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const rub = (v: number) => 
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(v);

const pct = (v: number) => 
  (isFinite(v) ? v : 0).toFixed(1) + '%';

// --- Types ---
type ServiceType = 'solo' | 'bundle' | 'upsell';

interface Service {
  id: string;
  name: string;
  type: ServiceType;
  price: number;
  minutes: number;
  chemistry: number;
  consumables: number;
  laborExtra: number;
}

interface BusinessSettings {
  posts: number;
  hoursPerDay: number;
  daysPerMonth: number;
  targetProfitHour: number;
  salaryPct: number;
  utilitiesPct: number;
  otherFixedDay: number;
  loadScenario: number;
  strongThreshold: number;
  okThreshold: number;
  chemThreshold: number;
  marginThreshold: number;
}

// --- Constants ---
const DEFAULT_SERVICES: Service[] = [
  { id: '1', name: 'Экспресс-мойка', type: 'solo', price: 700, minutes: 20, chemistry: 55, consumables: 25, laborExtra: 0 },
  { id: '2', name: 'Двухфазная мойка', type: 'solo', price: 1100, minutes: 35, chemistry: 85, consumables: 35, laborExtra: 0 },
  { id: '3', name: 'Трехфазная мойка', type: 'solo', price: 2200, minutes: 55, chemistry: 180, consumables: 60, laborExtra: 0 },
  { id: '4', name: 'Комплекс стандарт', type: 'bundle', price: 4200, minutes: 110, chemistry: 260, consumables: 110, laborExtra: 150 },
  { id: '5', name: 'Уборка салона', type: 'upsell', price: 900, minutes: 25, chemistry: 60, consumables: 35, laborExtra: 0 },
  { id: '6', name: 'Чернение резины', type: 'upsell', price: 350, minutes: 7, chemistry: 35, consumables: 10, laborExtra: 0 },
  { id: '7', name: 'Полимер / быстрый защитный состав', type: 'upsell', price: 1200, minutes: 18, chemistry: 140, consumables: 30, laborExtra: 0 },
  { id: '8', name: 'Химчистка салона', type: 'solo', price: 16500, minutes: 480, chemistry: 1200, consumables: 450, laborExtra: 500 },
  { id: '9', name: 'Мойка двигателя', type: 'upsell', price: 1800, minutes: 35, chemistry: 130, consumables: 45, laborExtra: 100 },
  { id: '10', name: 'Антидождь стекол', type: 'upsell', price: 2000, minutes: 25, chemistry: 180, consumables: 40, laborExtra: 0 },
];

const DEFAULT_SETTINGS: BusinessSettings = {
  posts: 3,
  hoursPerDay: 10,
  daysPerMonth: 26,
  targetProfitHour: 600,
  salaryPct: 50,
  utilitiesPct: 10,
  otherFixedDay: 3000,
  loadScenario: 0.7,
  strongThreshold: 1200,
  okThreshold: 700,
  chemThreshold: 10,
  marginThreshold: 25,
};

// --- Components ---

export default function App() {
  const [services, setServices] = useState<Service[]>(() => {
    const saved = localStorage.getItem('goh-services');
    return saved ? JSON.parse(saved) : DEFAULT_SERVICES;
  });

  const [settings, setSettings] = useState<BusinessSettings>(() => {
    const saved = localStorage.getItem('goh-settings');
    return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
  });

  const [activeTab, setActiveTab] = useState<'dashboard' | 'services' | 'settings'>('dashboard');

  useEffect(() => {
    localStorage.setItem('goh-services', JSON.stringify(services));
  }, [services]);

  useEffect(() => {
    localStorage.setItem('goh-settings', JSON.stringify(settings));
  }, [settings]);

  // --- Calculations ---
  const calculatedServices = useMemo(() => {
    return services.map(s => {
      const salary = s.price * (settings.salaryPct / 100);
      const utilities = s.price * (settings.utilitiesPct / 100);
      const cost = salary + utilities + s.chemistry + s.consumables + s.laborExtra;
      const profit = s.price - cost;
      const profitHour = s.minutes > 0 ? profit / (s.minutes / 60) : 0;
      const margin = s.price > 0 ? (profit / s.price) * 100 : 0;
      const chemPct = s.price > 0 ? (s.chemistry / s.price) * 100 : 0;
      
      const recommendedPrice = (s.chemistry + s.consumables + s.laborExtra + settings.targetProfitHour * (s.minutes / 60)) / 
                               (1 - (settings.salaryPct / 100) - (settings.utilitiesPct / 100));

      let status: 'strong' | 'ok' | 'bundle' | 'bad' = 'ok';
      if (profitHour >= settings.strongThreshold && margin >= settings.marginThreshold && chemPct <= settings.chemThreshold) {
        status = 'strong';
      } else if ((s.type === 'bundle' || s.type === 'upsell') && (profitHour < settings.okThreshold || margin < settings.marginThreshold)) {
        status = 'bundle';
      } else if (profitHour < settings.okThreshold || margin < settings.marginThreshold || chemPct > settings.chemThreshold) {
        status = 'bad';
      }

      return { ...s, salary, utilities, cost, profit, profitHour, margin, chemPct, recommendedPrice, status };
    });
  }, [services, settings]);

  const stats = useMemo(() => {
    const avgProfitHour = calculatedServices.reduce((a, b) => a + b.profitHour, 0) / calculatedServices.length;
    const avgMargin = calculatedServices.reduce((a, b) => a + b.margin, 0) / calculatedServices.length;
    const bestService = [...calculatedServices].sort((a, b) => b.profitHour - a.profitHour)[0];
    const badCount = calculatedServices.filter(s => s.status === 'bad').length;
    
    const dailyPostHours = settings.posts * settings.hoursPerDay * settings.loadScenario;
    const targetDayProfit = dailyPostHours * settings.targetProfitHour;
    const targetMonthProfit = targetDayProfit * settings.daysPerMonth;
    
    return { avgProfitHour, avgMargin, bestService, badCount, targetMonthProfit };
  }, [calculatedServices, settings]);

  const handleUpdateService = (id: string, field: keyof Service, value: any) => {
    setServices(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleAddService = () => {
    const newService: Service = {
      id: Math.random().toString(36).substr(2, 9),
      name: 'Новая услуга',
      type: 'solo',
      price: 1000,
      minutes: 30,
      chemistry: 70,
      consumables: 25,
      laborExtra: 0
    };
    setServices([...services, newService]);
  };

  const handleDeleteService = (id: string) => {
    setServices(services.filter(s => s.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#090b14] text-slate-200 font-sans selection:bg-indigo-500/30">
      <nav className="fixed top-0 left-0 h-full w-64 bg-[#0d111d] border-r border-slate-800/50 p-6 hidden lg:flex flex-col gap-8 z-50">
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Calculator className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight text-white">Goh Analytics</h1>
            <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">Car Wash v2.5</p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <NavItem 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')}
            icon={<LayoutDashboard size={20} />}
            label="Дашборд"
          />
          <NavItem 
            active={activeTab === 'services'} 
            onClick={() => setActiveTab('services')}
            icon={<ListChecks size={20} />}
            label="Услуги и Прайс"
          />
          <NavItem 
            active={activeTab === 'settings'} 
            onClick={() => setActiveTab('settings')}
            icon={<Settings size={20} />}
            label="Настройки"
          />
        </div>

        <div className="mt-auto">
          <div className="p-4 rounded-2xl bg-indigo-600/10 border border-indigo-500/20">
            <p className="text-xs text-indigo-300 font-medium mb-1">Цель на месяц</p>
            <p className="text-lg font-bold text-white">{rub(stats.targetMonthProfit)}</p>
            <div className="w-full bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
              <div className="bg-indigo-500 h-full w-[70%]" />
            </div>
          </div>
        </div>
      </nav>

      <main className="lg:ml-64 p-6 lg:p-10 pb-24">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-10">
          <div>
            <h2 className="text-3xl font-bold text-white tracking-tight">
              {activeTab === 'dashboard' && 'Обзор эффективности'}
              {activeTab === 'services' && 'Управление услугами'}
              {activeTab === 'settings' && 'Параметры бизнеса'}
            </h2>
            <p className="text-slate-400 mt-1">
              {activeTab === 'dashboard' && 'Анализ рентабельности постов в реальном времени'}
              {activeTab === 'services' && 'Редактирование прайса, времени и затрат на химию'}
              {activeTab === 'settings' && 'Настройка ФОТ, коммуналки и целевых показателей'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-4 py-2 bg-slate-800/50 border border-slate-700 rounded-xl text-sm font-medium flex items-center gap-2">
              <Target size={16} className="text-indigo-400" />
              Цель: {rub(settings.targetProfitHour)}/час
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard 
                  label="Ср. прибыль / час" 
                  value={rub(stats.avgProfitHour)} 
                  sub="на один пост"
                  icon={<TrendingUp className="text-emerald-400" />}
                />
                <StatCard 
                  label="Средняя маржа" 
                  value={pct(stats.avgMargin)} 
                  sub="от выручки"
                  icon={<DollarSign className="text-indigo-400" />}
                />
                <StatCard 
                  label="Лучшая услуга" 
                  value={stats.bestService?.name || '—'} 
                  sub={rub(stats.bestService?.profitHour || 0) + '/час'}
                  icon={<Target className="text-amber-400" />}
                />
                <StatCard 
                  label="Нужна ревизия" 
                  value={stats.badCount.toString()} 
                  sub="услуг под риском"
                  icon={<AlertTriangle className="text-rose-400" />}
                  trend="negative"
                />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <div className="xl:col-span-2 bg-[#121625] border border-slate-800 rounded-3xl p-8 shadow-xl">
                  <div className="flex items-center justify-between mb-8">
                    <h3 className="text-xl font-bold text-white">Прибыль в час по услугам</h3>
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <div className="w-3 h-3 bg-indigo-500 rounded-full" /> Сильные
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-3 h-3 bg-slate-600 rounded-full" /> Остальные
                      </div>
                    </div>
                  </div>
                  <div className="h-[400px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={calculatedServices} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                        <XAxis 
                          dataKey="name" 
                          stroke="#64748b" 
                          fontSize={11} 
                          tickLine={false} 
                          axisLine={false}
                          angle={-45}
                          textAnchor="end"
                          interval={0}
                        />
                        <YAxis 
                          stroke="#64748b" 
                          fontSize={11} 
                          tickLine={false} 
                          axisLine={false}
                          tickFormatter={(v) => `${v}₽`}
                        />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', fontSize: '12px' }}
                          itemStyle={{ color: '#fff' }}
                        />
                        <ReferenceLine y={settings.targetProfitHour} stroke="#f59e0b" strokeDasharray="5 5" label={{ value: 'Цель', position: 'right', fill: '#f59e0b', fontSize: 10 }} />
                        <Bar dataKey="profitHour" radius={[6, 6, 0, 0]} barSize={32}>
                          {calculatedServices.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.profitHour >= settings.strongThreshold ? '#6366f1' : entry.profitHour < settings.okThreshold ? '#f43f5e' : '#334155'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-[#121625] border border-slate-800 rounded-3xl p-8 shadow-xl flex flex-col">
                  <h3 className="text-xl font-bold text-white mb-6">Аналитика Goh</h3>
                  <div className="space-y-6 flex-1">
                    <InsightItem 
                      title="Локомотив прибыли"
                      desc={`${stats.bestService?.name} приносит ${rub(stats.bestService?.profitHour || 0)}/час. Фокусируйте маркетинг здесь.`}
                      type="success"
                    />
                    <InsightItem 
                      title="Риск по химии"
                      desc={`${calculatedServices.filter(s => s.chemPct > settings.chemThreshold).length} услуг превышают порог затрат на химию в ${settings.chemThreshold}%.`}
                      type="warning"
                    />
                    <InsightItem 
                      title="Эффективность постов"
                      desc={`При текущей загрузке ${settings.loadScenario * 100}% вы достигаете ${rub(stats.avgProfitHour)}/час в среднем.`}
                      type="info"
                    />
                  </div>
                  <div className="mt-8 pt-8 border-t border-slate-800">
                    <button 
                      onClick={() => setActiveTab('services')}
                      className="w-full py-4 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
                    >
                      Оптимизировать прайс <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'services' && (
            <motion.div 
              key="services"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="bg-[#121625] border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
                <div className="p-6 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-xl font-bold text-white">Прайс-лист и себестоимость</h3>
                  <button 
                    onClick={handleAddService}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold transition-all flex items-center gap-2"
                  >
                    <Plus size={18} /> Добавить услугу
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-900/50 text-slate-400 text-[11px] uppercase tracking-wider">
                        <th className="px-6 py-4 font-semibold">Услуга</th>
                        <th className="px-6 py-4 font-semibold">Тип</th>
                        <th className="px-6 py-4 font-semibold">Цена (₽)</th>
                        <th className="px-6 py-4 font-semibold">Время (мин)</th>
                        <th className="px-6 py-4 font-semibold">Химия (₽)</th>
                        <th className="px-6 py-4 font-semibold">Прибыль/час</th>
                        <th className="px-6 py-4 font-semibold">Статус</th>
                        <th className="px-6 py-4 font-semibold"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {calculatedServices.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-800/30 transition-colors group">
                          <td className="px-6 py-4">
                            <input 
                              type="text" 
                              value={s.name} 
                              onChange={(e) => handleUpdateService(s.id, 'name', e.target.value)}
                              className="bg-transparent border-none focus:ring-0 text-white font-medium w-full p-0"
                            />
                          </td>
                          <td className="px-6 py-4">
                            <select 
                              value={s.type} 
                              onChange={(e) => handleUpdateService(s.id, 'type', e.target.value as ServiceType)}
                              className="bg-slate-800 border-slate-700 rounded-lg text-xs py-1 px-2 focus:ring-indigo-500"
                            >
                              <option value="solo">Отдельно</option>
                              <option value="bundle">Пакет</option>
                              <option value="upsell">Допродажа</option>
                            </select>
                          </td>
                          <td className="px-6 py-4">
                            <input 
                              type="number" 
                              value={s.price} 
                              onChange={(e) => handleUpdateService(s.id, 'price', Number(e.target.value))}
                              className="bg-slate-800/50 border border-slate-700 rounded-lg text-xs py-1 px-2 w-20 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="px-6 py-4">
                            <input 
                              type="number" 
                              value={s.minutes} 
                              onChange={(e) => handleUpdateService(s.id, 'minutes', Number(e.target.value))}
                              className="bg-slate-800/50 border border-slate-700 rounded-lg text-xs py-1 px-2 w-16 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="px-6 py-4">
                            <input 
                              type="number" 
                              value={s.chemistry} 
                              onChange={(e) => handleUpdateService(s.id, 'chemistry', Number(e.target.value))}
                              className="bg-slate-800/50 border border-slate-700 rounded-lg text-xs py-1 px-2 w-16 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="px-6 py-4 font-bold text-white">
                            {rub(s.profitHour)}
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={s.status} />
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button 
                              onClick={() => handleDeleteService(s.id)}
                              className="p-2 text-slate-500 hover:text-rose-400 transition-colors opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 size={18} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div 
              key="settings"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-8"
            >
              <div className="bg-[#121625] border border-slate-800 rounded-3xl p-8 shadow-xl space-y-8">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Settings className="text-indigo-400" /> Базовые настройки
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <InputGroup 
                    label="Кол-во постов" 
                    value={settings.posts} 
                    onChange={(v) => setSettings({ ...settings, posts: Number(v) })} 
                    type="number"
                  />
                  <InputGroup 
                    label="Часов в день" 
                    value={settings.hoursPerDay} 
                    onChange={(v) => setSettings({ ...settings, hoursPerDay: Number(v) })} 
                    type="number"
                  />
                  <InputGroup 
                    label="Дней в месяц" 
                    value={settings.daysPerMonth} 
                    onChange={(v) => setSettings({ ...settings, daysPerMonth: Number(v) })} 
                    type="number"
                  />
                  <InputGroup 
                    label="Загрузка (%)" 
                    value={settings.loadScenario * 100} 
                    onChange={(v) => setSettings({ ...settings, loadScenario: Number(v) / 100 })} 
                    type="number"
                  />
                  <InputGroup 
                    label="ФОТ (%)" 
                    value={settings.salaryPct} 
                    onChange={(v) => setSettings({ ...settings, salaryPct: Number(v) })} 
                    type="number"
                  />
                  <InputGroup 
                    label="Коммуналка (%)" 
                    value={settings.utilitiesPct} 
                    onChange={(v) => setSettings({ ...settings, utilitiesPct: Number(v) })} 
                    type="number"
                  />
                </div>
              </div>

              <div className="bg-[#121625] border border-slate-800 rounded-3xl p-8 shadow-xl space-y-8">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Target className="text-amber-400" /> Цели и Пороги
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <InputGroup 
                    label="Цель ₽/час" 
                    value={settings.targetProfitHour} 
                    onChange={(v) => setSettings({ ...settings, targetProfitHour: Number(v) })} 
                    type="number"
                  />
                  <InputGroup 
                    label="Порог 'Сильной' ₽/час" 
                    value={settings.strongThreshold} 
                    onChange={(v) => setSettings({ ...settings, strongThreshold: Number(v) })} 
                    type="number"
                  />
                  <InputGroup 
                    label="Макс. доля химии (%)" 
                    value={settings.chemThreshold} 
                    onChange={(v) => setSettings({ ...settings, chemThreshold: Number(v) })} 
                    type="number"
                  />
                  <InputGroup 
                    label="Мин. маржа (%)" 
                    value={settings.marginThreshold} 
                    onChange={(v) => setSettings({ ...settings, marginThreshold: Number(v) })} 
                    type="number"
                  />
                </div>
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-sm">
                  <p className="flex items-start gap-2">
                    <Info size={18} className="shrink-0 mt-0.5" />
                    Эти параметры определяют автоматическую оценку услуг. "Сильные" услуги подсвечиваются синим на графике.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <div className="lg:hidden fixed bottom-0 left-0 w-full bg-[#0d111d] border-t border-slate-800 p-4 flex justify-around items-center z-50">
        <button onClick={() => setActiveTab('dashboard')} className={cn("p-2 rounded-xl", activeTab === 'dashboard' ? "text-indigo-400 bg-indigo-500/10" : "text-slate-500")}>
          <LayoutDashboard size={24} />
        </button>
        <button onClick={() => setActiveTab('services')} className={cn("p-2 rounded-xl", activeTab === 'services' ? "text-indigo-400 bg-indigo-500/10" : "text-slate-500")}>
          <ListChecks size={24} />
        </button>
        <button onClick={() => setActiveTab('settings')} className={cn("p-2 rounded-xl", activeTab === 'settings' ? "text-indigo-400 bg-indigo-500/10" : "text-slate-500")}>
          <Settings size={24} />
        </button>
      </div>
    </div>
  );
}

function NavItem({ active, icon, label, onClick }: { active: boolean, icon: ReactNode, label: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 font-medium w-full",
        active 
          ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20" 
          : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
      )}
    >
      {icon}
      <span>{label}</span>
      {active && <motion.div layoutId="active-pill" className="ml-auto w-1.5 h-1.5 bg-white rounded-full" />}
    </button>
  );
}

function StatCard({ label, value, sub, icon, trend = 'positive' }: { label: string, value: string, sub: string, icon: ReactNode, trend?: 'positive' | 'negative' }) {
  return (
    <div className="bg-[#121625] border border-slate-800 rounded-3xl p-6 shadow-lg hover:border-slate-700 transition-colors">
      <div className="flex items-center justify-between mb-4">
        <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center">
          {icon}
        </div>
        <div className={cn("text-[10px] font-bold px-2 py-1 rounded-lg uppercase tracking-wider", trend === 'positive' ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400")}>
          {trend === 'positive' ? 'Live' : 'Check'}
        </div>
      </div>
      <p className="text-slate-400 text-xs font-medium uppercase tracking-widest">{label}</p>
      <h4 className="text-2xl font-bold text-white mt-1">{value}</h4>
      <p className="text-slate-500 text-xs mt-1">{sub}</p>
    </div>
  );
}

function InsightItem({ title, desc, type }: { title: string, desc: string, type: 'success' | 'warning' | 'info' }) {
  const colors = {
    success: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    warning: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    info: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20'
  };
  
  const icons = {
    success: <CheckCircle2 size={18} />,
    warning: <AlertTriangle size={18} />,
    info: <Info size={18} />
  };

  return (
    <div className={cn("p-4 rounded-2xl border flex gap-3", colors[type])}>
      <div className="shrink-0 mt-0.5">{icons[type]}</div>
      <div>
        <h5 className="font-bold text-sm leading-none mb-1">{title}</h5>
        <p className="text-xs opacity-80 leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: 'strong' | 'ok' | 'bundle' | 'bad' }) {
  const config = {
    strong: { label: 'Сильная', class: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
    ok: { label: 'Норма', class: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
    bundle: { label: 'В комплекс', class: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
    bad: { label: 'Ревизия', class: 'bg-rose-500/10 text-rose-400 border-rose-500/20' }
  };
  
  return (
    <span className={cn("px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border", config[status].class)}>
      {config[status].label}
    </span>
  );
}

function InputGroup({ label, value, onChange, type = 'text' }: { label: string, value: any, onChange: (v: string) => void, type?: string }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</label>
      <input 
        type={type} 
        value={value} 
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-800 border-slate-700 rounded-xl text-white text-sm py-2.5 px-4 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
      />
    </div>
  );
}

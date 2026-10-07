import React, { useState, useEffect, useRef } from 'react';
import type { SimulationInput, SimulationResult } from './types';
import { simulate } from './api';
import { Sidebar } from './components/Sidebar';
import { SimulationTab } from './components/SimulationTab';
import { OptimizationTab } from './components/OptimizationTab';
import { ToolsTab } from './components/ToolsTab';
import {
  Activity,
  Sparkles,
  Wrench,
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';

const DEFAULT_INPUT: SimulationInput = {
  t_cal: 50.0,
  t_ducha: 40.0,
  t_fe: 10.0,
  delta_t_desague: 5.0,
  v_ducha_lmin: 12.0,
  l: 0.60,
  n: 4,
  d_e: 0.006,
  espesor_tubo: 0.001,
  d_des: 0.034,
  s: 0.02,
  p_c: 1.0,
  n_pt: 4,
  n_m: 0.010,
  k_w: 385.0,
  config_flujo: 'contracorriente',
  tol_mf: 1.0e-5,
  tol_t: 1.0e-3,
  max_iter_ext: 60,
  max_iter_int: 120,
  alpha_sub: 0.50,
  metodo_mf: 'subrelajado',
  re_trans_sup: 3000.0,
};

export const App: React.FC = () => {
  const [input, setInput] = useState<SimulationInput>(DEFAULT_INPUT);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'sim' | 'opt' | 'tools'>(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab');
    if (t === 'opt' || t === 'tools') return t;
    return 'sim';
  });

  // Tema Claro / Oscuro con persistencia en localStorage
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('dwhr_theme') === 'dark';
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('dwhr_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('dwhr_theme', 'light');
    }
  }, [darkMode]);

  // Debounced simulation trigger
  const debounceTimerRef = useRef<number | null>(null);

  const runSimulation = async (inp: SimulationInput) => {
    setLoading(true);
    setError(null);
    try {
      const res = await simulate(inp);
      setResult(res);
    } catch (err: any) {
      console.error('Error simulando:', err);
      setError(err.message || 'Error en la simulación');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      runSimulation(input);
    }, 280);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [input]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans">
      {/* Barra Lateral Izquierda de Parámetros y Validaciones */}
      <Sidebar
        input={input}
        onChange={setInput}
        loading={loading}
        onReset={() => setInput(DEFAULT_INPUT)}
      />

      {/* Contenedor Principal Derecho */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Barra Superior de Navegación */}
        <header className="h-16 px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 z-20">
          {/* Pestañas Principales */}
          <nav className="flex items-center space-x-1 sm:space-x-2">
            <button
              onClick={() => setActiveTab('sim')}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs md:text-sm font-semibold transition ${
                activeTab === 'sim'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Simulación</span>
            </button>

            <button
              onClick={() => setActiveTab('opt')}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs md:text-sm font-semibold transition ${
                activeTab === 'opt'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Optimización Multiobjetivo</span>
            </button>

            <button
              onClick={() => setActiveTab('tools')}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs md:text-sm font-semibold transition ${
                activeTab === 'tools'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Wrench className="w-4 h-4" />
              <span>Herramientas de Análisis</span>
            </button>
          </nav>

          {/* Estado Rápido y Acciones */}
          <div className="flex items-center space-x-3">
            {/* Badges de Estado del Cálculo */}
            {loading ? (
              <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs">
                <RotateCcw className="w-3 h-3 animate-spin" />
                <span className="font-medium hidden sm:inline">Calculando...</span>
              </div>
            ) : result && result.factible ? (
              <div className="hidden lg:flex items-center space-x-2">
                <div className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-mono">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Conv: OK</span>
                </div>
                <div className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-mono font-semibold">
                  Q: {result.q_final.toFixed(1)} W
                </div>
                <div className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-mono font-semibold">
                  Ahorro: {result.ahorro_pct.toFixed(1)}%
                </div>
              </div>
            ) : (
              <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
                <AlertTriangle className="w-3 h-3" />
                <span className="font-medium">No factible</span>
              </div>
            )}

            {/* Alternador de Tema */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Área de Visualización con Scroll */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm flex items-center space-x-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-semibold">Fallo en la simulación</p>
                <p className="text-xs">{error}</p>
              </div>
            </div>
          )}

          {activeTab === 'sim' && result && (
            <SimulationTab input={input} result={result} />
          )}

          {activeTab === 'opt' && (
            <OptimizationTab
              baseInput={input}
              onApplyDesign={(candidateInput) => {
                setInput(candidateInput);
                setActiveTab('sim');
              }}
            />
          )}

          {activeTab === 'tools' && result && (
            <ToolsTab
              currentInput={input}
              currentResult={result}
              onApplyInput={(newInp) => {
                setInput(newInp);
                setActiveTab('sim');
              }}
            />
          )}
        </main>
      </div>
      <Analytics />
    </div>
  );
};

export default App;

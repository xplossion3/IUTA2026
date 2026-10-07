import React, { useState, useRef, useEffect } from 'react';
import type {
  SimulationInput,
  SimulationResult,
  Sweep1DResponse,
  TornadoItem,
} from '../types';
import { sweep1D, sensitivityTornado, downloadReportPdf } from '../api';
import Plotly from 'plotly.js-dist-min';
import {
  Sliders,
  GitCompare,
  FileDown,
  Upload,
  Download,
  Play,
  RotateCcw,
  Trash2,
  FileText,
  BarChart3,
  Layers,
} from 'lucide-react';

interface ComparedDesign {
  id: string;
  name: string;
  input: SimulationInput;
  result: SimulationResult;
}

interface ToolsTabProps {
  currentInput: SimulationInput;
  currentResult: SimulationResult;
  onApplyInput: (newInput: SimulationInput) => void;
}

export const ToolsTab: React.FC<ToolsTabProps> = ({
  currentInput,
  currentResult,
  onApplyInput,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'sweep' | 'compare' | 'tornado' | 'scenarios'>('sweep');

  // ==========================================
  // ESTADO: BARRIDO 1D
  // ==========================================
  const [sweepVar, setSweepVar] = useState<string>('l');
  const [sweepMin, setSweepMin] = useState<number>(0.3);
  const [sweepMax, setSweepMax] = useState<number>(2.0);
  const [sweepPasos, setSweepPasos] = useState<number>(15);
  const [sweepLoading, setSweepLoading] = useState<boolean>(false);
  const [sweepData, setSweepData] = useState<Sweep1DResponse | null>(null);
  const [sweepMetric, setSweepMetric] = useState<'q_ahorro' | 'eps' | 'delta_p' | 'h_star'>('q_ahorro');
  const sweepPlotRef = useRef<HTMLDivElement>(null);

  // Configuración de rangos predeterminados por variable
  const handleVarChange = (v: string) => {
    setSweepVar(v);
    if (v === 'l') {
      setSweepMin(0.3);
      setSweepMax(2.0);
      setSweepPasos(15);
    } else if (v === 'n') {
      setSweepMin(1);
      setSweepMax(6);
      setSweepPasos(6);
    } else if (v === 's') {
      setSweepMin(0.005);
      setSweepMax(0.05);
      setSweepPasos(10);
    } else if (v === 'v_ducha_lmin') {
      setSweepMin(4.0);
      setSweepMax(20.0);
      setSweepPasos(12);
    } else if (v === 't_fe') {
      setSweepMin(5.0);
      setSweepMax(25.0);
      setSweepPasos(11);
    }
  };

  const handleRunSweep = async () => {
    setSweepLoading(true);
    try {
      const res = await sweep1D({
        base_input: currentInput,
        variable: sweepVar,
        min_val: sweepMin,
        max_val: sweepMax,
        pasos: sweepPasos,
      });
      setSweepData(res);
    } catch (err) {
      console.error(err);
      alert('Error al ejecutar el barrido paramétrico');
    } finally {
      setSweepLoading(false);
    }
  };

  useEffect(() => {
    if (!sweepData || !sweepPlotRef.current) return;

    let trace1: any;
    let trace2: any;
    let layout: any;

    const varLabels: Record<string, string> = {
      l: 'Longitud L (m)',
      n: 'Número de tubos N',
      s: 'Pendiente S (m/m)',
      v_ducha_lmin: 'Caudal Ducha (L/min)',
      t_fe: 'Temp. Fría Tfe (°C)',
    };
    const xTitle = varLabels[sweepData.variable] || sweepData.variable;

    if (sweepMetric === 'q_ahorro') {
      trace1 = {
        x: sweepData.valores,
        y: sweepData.q_w,
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Potencia Q (W)',
        line: { color: '#2563eb', width: 3 },
        marker: { size: 6, color: '#1d4ed8' },
        yaxis: 'y1',
      };
      trace2 = {
        x: sweepData.valores,
        y: sweepData.ahorro_pct,
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Ahorro (%)',
        line: { color: '#f59e0b', width: 2, dash: 'dot' },
        marker: { size: 6, color: '#d97706' },
        yaxis: 'y2',
      };
      layout = {
        title: { text: `Desempeño Térmico vs ${xTitle}`, font: { size: 14 } },
        xaxis: { title: xTitle, gridcolor: '#e2e8f0' },
        yaxis: { title: 'Potencia Q (W)', gridcolor: '#e2e8f0', titlefont: { color: '#2563eb' } },
        yaxis2: {
          title: 'Ahorro (%)',
          overlaying: 'y',
          side: 'right',
          titlefont: { color: '#f59e0b' },
        },
        margin: { l: 60, r: 60, t: 40, b: 50 },
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
        legend: { orientation: 'h', y: -0.2 },
      };
    } else if (sweepMetric === 'eps') {
      trace1 = {
        x: sweepData.valores,
        y: sweepData.eps_val.map((e) => e * 100),
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Efectividad ε (%)',
        line: { color: '#10b981', width: 3 },
        marker: { size: 6 },
      };
      layout = {
        title: { text: `Efectividad ε (%) vs ${xTitle}`, font: { size: 14 } },
        xaxis: { title: xTitle, gridcolor: '#e2e8f0' },
        yaxis: { title: 'Efectividad (%)', gridcolor: '#e2e8f0' },
        margin: { l: 60, r: 30, t: 40, b: 50 },
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
      };
    } else if (sweepMetric === 'delta_p') {
      trace1 = {
        x: sweepData.valores,
        y: sweepData.delta_p_bar.map((dp) => dp * 1000), // mbar
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Pérdida de carga ΔP (mbar)',
        line: { color: '#ef4444', width: 3 },
        marker: { size: 6 },
      };
      layout = {
        title: { text: `Caída de Presión en Tubos vs ${xTitle}`, font: { size: 14 } },
        xaxis: { title: xTitle, gridcolor: '#e2e8f0' },
        yaxis: { title: 'ΔP (mbar)', gridcolor: '#e2e8f0' },
        margin: { l: 60, r: 30, t: 40, b: 50 },
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
      };
    } else {
      trace1 = {
        x: sweepData.valores,
        y: sweepData.h_star_mm,
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Lámina h* (mm)',
        line: { color: '#06b6d4', width: 3 },
        marker: { size: 6 },
      };
      layout = {
        title: { text: `Altura de Lámina Hidráulica h* vs ${xTitle}`, font: { size: 14 } },
        xaxis: { title: xTitle, gridcolor: '#e2e8f0' },
        yaxis: { title: 'h* (mm)', gridcolor: '#e2e8f0' },
        margin: { l: 60, r: 30, t: 40, b: 50 },
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
      };
    }

    const data = trace2 ? [trace1, trace2] : [trace1];
    Plotly.newPlot(sweepPlotRef.current, data, layout, { responsive: true, displaylogo: false });
  }, [sweepData, sweepMetric]);

  // ==========================================
  // ESTADO: COMPARADOR DE DISEÑOS (Hasta 4)
  // ==========================================
  const [comparedList, setComparedList] = useState<ComparedDesign[]>([
    {
      id: 'diseno-1',
      name: 'Diseño Base (Actual)',
      input: currentInput,
      result: currentResult,
    },
  ]);

  const addCurrentToComparison = () => {
    if (comparedList.length >= 4) {
      alert('Se pueden comparar un máximo de 4 diseños simultáneamente.');
      return;
    }
    const newId = `diseno-${Date.now()}`;
    const newName = `Diseño ${comparedList.length + 1} (L=${currentInput.l}m, N=${currentInput.n})`;
    setComparedList([
      ...comparedList,
      {
        id: newId,
        name: newName,
        input: { ...currentInput },
        result: { ...currentResult },
      },
    ]);
  };

  const removeCompared = (id: string) => {
    if (comparedList.length <= 1) {
      alert('Debe mantenerse al menos un diseño de referencia.');
      return;
    }
    setComparedList(comparedList.filter((d) => d.id !== id));
  };

  // ==========================================
  // ESTADO: SENSIBILIDAD TORNADO
  // ==========================================
  const [tornadoItems, setTornadoItems] = useState<TornadoItem[] | null>(null);
  const [tornadoLoading, setTornadoLoading] = useState<boolean>(false);
  const tornadoPlotRef = useRef<HTMLDivElement>(null);

  const handleRunTornado = async () => {
    setTornadoLoading(true);
    try {
      const items = await sensitivityTornado(currentInput);
      setTornadoItems(items);
    } catch (err) {
      console.error(err);
      alert('Error al calcular el análisis Tornado');
    } finally {
      setTornadoLoading(false);
    }
  };

  useEffect(() => {
    if (!tornadoItems || !tornadoPlotRef.current || tornadoItems.length === 0) return;

    // Invertir para que el más influyente quede arriba en horizontal bar chart
    const revItems = [...tornadoItems].reverse();
    const categories = revItems.map((item) => item.nombre);
    const deltasBajo = revItems.map((item) => item.delta_q_bajo);
    const deltasAlto = revItems.map((item) => item.delta_q_alto);

    const traceBajo: any = {
      y: categories,
      x: deltasBajo,
      name: '-10% Parámetro',
      type: 'bar',
      orientation: 'h',
      marker: { color: '#3b82f6', opacity: 0.85 },
    };

    const traceAlto: any = {
      y: categories,
      x: deltasAlto,
      name: '+10% Parámetro',
      type: 'bar',
      orientation: 'h',
      marker: { color: '#f59e0b', opacity: 0.85 },
    };

    const qBase = tornadoItems[0].q_base;
    const layout: any = {
      title: {
        text: `Diagrama de Tornado: Impacto en Q (Base = ${qBase.toFixed(1)} W)`,
        font: { size: 14 },
      },
      barmode: 'relative',
      xaxis: {
        title: 'Variación de Potencia Térmica ΔQ (W)',
        gridcolor: '#e2e8f0',
        zerolinecolor: '#475569',
        zerolinewidth: 2,
      },
      yaxis: { automargin: true },
      margin: { l: 150, r: 40, t: 50, b: 50 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      legend: { orientation: 'h', y: -0.2 },
    };

    Plotly.newPlot(tornadoPlotRef.current, [traceBajo, traceAlto], layout, {
      responsive: true,
      displaylogo: false,
    });
  }, [tornadoItems]);

  // ==========================================
  // ESTADO: GESTIÓN DE ESCENARIOS (JSON & PDF)
  // ==========================================
  const [pdfDownloading, setPdfDownloading] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportJson = () => {
    const dataStr = JSON.stringify(currentInput, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `escenario_DWHR_L${currentInput.l.toFixed(2)}m_N${currentInput.n}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (typeof parsed.l === 'number' && typeof parsed.n === 'number') {
          onApplyInput(parsed);
          alert('Escenario cargado exitosamente.');
        } else {
          alert('El archivo JSON no contiene un escenario DWHR válido.');
        }
      } catch (err) {
        alert('Error al leer o interpretar el archivo JSON.');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDownloadPdf = async () => {
    setPdfDownloading(true);
    try {
      await downloadReportPdf(currentInput);
    } catch (err) {
      console.error(err);
      alert('Error al generar el informe técnico en PDF');
    } finally {
      setPdfDownloading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Subnavegación de herramientas */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setActiveSubTab('sweep')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeSubTab === 'sweep'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Barridos Paramétricos 1D</span>
        </button>

        <button
          onClick={() => setActiveSubTab('compare')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeSubTab === 'compare'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <GitCompare className="w-4 h-4" />
          <span>Comparador de Diseños ({comparedList.length}/4)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('tornado')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeSubTab === 'tornado'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Sensibilidad Tornado (±10%)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('scenarios')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeSubTab === 'scenarios'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Escenarios & Exportación</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* SECCIÓN 1: BARRIDOS PARAMÉTRICOS 1D */}
      {/* ========================================================================= */}
      {activeSubTab === 'sweep' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm flex items-center space-x-2">
              <Sliders className="w-4 h-4 text-blue-600" />
              <span>Configuración del Barrido</span>
            </h3>

            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Variable a estudiar
              </label>
              <select
                value={sweepVar}
                onChange={(e) => handleVarChange(e.target.value)}
                className="mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-800 dark:text-slate-200"
              >
                <option value="l">Longitud L (m)</option>
                <option value="n">Número de tubos N</option>
                <option value="s">Pendiente S (m/m)</option>
                <option value="v_ducha_lmin">Caudal Ducha (L/min)</option>
                <option value="t_fe">Temperatura Fría Tfe (°C)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Valor Mínimo
                </label>
                <input
                  type="number"
                  step="any"
                  value={sweepMin}
                  onChange={(e) => setSweepMin(parseFloat(e.target.value) || 0)}
                  className="mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-slate-800 dark:text-slate-200"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Valor Máximo
                </label>
                <input
                  type="number"
                  step="any"
                  value={sweepMax}
                  onChange={(e) => setSweepMax(parseFloat(e.target.value) || 0)}
                  className="mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Número de Pasos: <span className="font-semibold text-blue-600">{sweepPasos}</span>
              </label>
              <input
                type="range"
                min="5"
                max="30"
                step="1"
                value={sweepPasos}
                onChange={(e) => setSweepPasos(parseInt(e.target.value, 10))}
                className="mt-1 w-full accent-blue-600"
              />
            </div>

            <button
              onClick={handleRunSweep}
              disabled={sweepLoading}
              className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition shadow-sm disabled:opacity-50"
            >
              {sweepLoading ? (
                <>
                  <RotateCcw className="w-4 h-4 animate-spin" />
                  <span>Calculando...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Ejecutar Barrido 1D</span>
                </>
              )}
            </button>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              Permite analizar el punto de rendimientos decrecientes y saturación térmica al variar un parámetro individual.
            </div>
          </div>

          <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                Curvas de Sensibilidad y Comportamiento Físico
              </h3>

              {sweepData && (
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Métrica:</span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800 text-xs">
                    <button
                      onClick={() => setSweepMetric('q_ahorro')}
                      className={`px-2.5 py-1 rounded-md font-medium transition ${
                        sweepMetric === 'q_ahorro'
                          ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Potencia & Ahorro
                    </button>
                    <button
                      onClick={() => setSweepMetric('eps')}
                      className={`px-2.5 py-1 rounded-md font-medium transition ${
                        sweepMetric === 'eps'
                          ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Efectividad ε
                    </button>
                    <button
                      onClick={() => setSweepMetric('delta_p')}
                      className={`px-2.5 py-1 rounded-md font-medium transition ${
                        sweepMetric === 'delta_p'
                          ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Pérdida ΔP
                    </button>
                    <button
                      onClick={() => setSweepMetric('h_star')}
                      className={`px-2.5 py-1 rounded-md font-medium transition ${
                        sweepMetric === 'h_star'
                          ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Lámina h*
                    </button>
                  </div>
                </div>
              )}
            </div>

            {sweepData ? (
              <div ref={sweepPlotRef} className="w-full h-[400px]" />
            ) : (
              <div className="h-[400px] flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 space-y-2">
                <Sliders className="w-10 h-10 stroke-1 text-slate-300 dark:text-slate-600" />
                <p className="text-sm">Configura los parámetros a la izquierda y pulsa "Ejecutar Barrido 1D"</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECCIÓN 2: COMPARADOR DE DISEÑOS (HASTA 4) */}
      {/* ========================================================================= */}
      {activeSubTab === 'compare' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
            <div>
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                Comparación Multicriterio de Diseños
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compara en paralelo hasta 4 alternativas geométricas y operativas frente a la configuración base.
              </p>
            </div>

            <button
              onClick={addCurrentToComparison}
              disabled={comparedList.length >= 4}
              className="flex items-center space-x-2 py-2 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition disabled:opacity-50"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Añadir Configuración Actual</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {comparedList.map((item, idx) => {
              const isBase = idx === 0;
              const baseQ = comparedList[0].result.q_final;
              const deltaQPct = baseQ > 0 ? ((item.result.q_final - baseQ) / baseQ) * 100 : 0;

              return (
                <div
                  key={item.id}
                  className={`bg-white dark:bg-slate-900 border ${
                    isBase
                      ? 'border-blue-300 dark:border-blue-800 ring-1 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-800'
                  } rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-4`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isBase
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {isBase ? 'Ref. Base' : `Variante ${idx}`}
                      </span>

                      {!isBase && (
                        <button
                          onClick={() => removeCompared(item.id)}
                          className="text-slate-400 hover:text-red-500 transition"
                          title="Eliminar de la comparación"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">
                      {item.name}
                    </h4>

                    {/* Geometría clave */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-2.5 text-xs space-y-1 font-mono">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>L:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{item.input.l.toFixed(2)} m</span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>N tubos:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{item.input.n}</span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>de × espesor:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {(item.input.d_e * 1000).toFixed(0)} × {(item.input.espesor_tubo * 1000).toFixed(1)} mm
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Pendiente S:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {(item.input.s * 100).toFixed(1)} %
                        </span>
                      </div>
                    </div>

                    {/* Resultados térmicos e hidráulicos */}
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Potencia Q:</span>
                        <div className="text-right">
                          <span className="font-bold text-blue-600 dark:text-blue-400 font-mono">
                            {item.result.q_final.toFixed(1)} W
                          </span>
                          {!isBase && (
                            <span
                              className={`ml-1 text-[10px] font-semibold ${
                                deltaQPct >= 0 ? 'text-emerald-500' : 'text-red-500'
                              }`}
                            >
                              ({deltaQPct >= 0 ? '+' : ''}
                              {deltaQPct.toFixed(1)}%)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Ahorro:</span>
                        <span className="font-bold text-amber-600 dark:text-amber-400 font-mono">
                          {item.result.ahorro_pct.toFixed(1)} %
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Efectividad ε:</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {(item.result.eps_val * 100).toFixed(1)} %
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Tfs precalentada:</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {item.result.tfs.toFixed(2)} °C
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">ΔP tubos:</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {(item.result.delta_p_tubo_bar * 1000).toFixed(1)} mbar
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Masa Cobre:</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {item.result.masa_cobre_kg.toFixed(2)} kg
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Lámina h*:</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {(item.result.h_star * 1000).toFixed(1)} mm
                        </span>
                      </div>

                      <div className="flex justify-between items-center py-1">
                        <span className="text-slate-500 dark:text-slate-400">Inmersión:</span>
                        <span
                          className={`font-semibold ${
                            item.result.totalmente_sumergidos
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-500'
                          }`}
                        >
                          {item.result.totalmente_sumergidos ? 'Total (100%)' : 'Parcial'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => onApplyInput(item.input)}
                    className="w-full py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition"
                  >
                    Cargar en Simulación
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECCIÓN 3: ANÁLISIS DE SENSIBILIDAD TORNADO */}
      {/* ========================================================================= */}
      {activeSubTab === 'tornado' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm flex items-center space-x-2">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                <span>Análisis de Sensibilidad Paramétrica Local (±10%)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Evalúa qué variables del sistema tienen mayor influencia sobre la potencia térmica recuperada Q.
              </p>
            </div>

            <button
              onClick={handleRunTornado}
              disabled={tornadoLoading}
              className="flex items-center space-x-2 py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition shadow-sm disabled:opacity-50"
            >
              {tornadoLoading ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                  <span>Calculando perturbaciones...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Calcular Sensibilidad (±10%)</span>
                </>
              )}
            </button>
          </div>

          {tornadoItems ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <div ref={tornadoPlotRef} className="w-full h-[450px]" />
              </div>

              <div className="lg:col-span-1 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 lg:pl-6 space-y-4">
                <h4 className="font-semibold text-xs text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Jerarquía de Impacto Térmico
                </h4>

                <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                  {tornadoItems.map((item, index) => (
                    <div
                      key={item.variable}
                      className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-2.5 border border-slate-200 dark:border-slate-700 text-xs"
                    >
                      <div className="flex justify-between items-center font-medium">
                        <span className="text-slate-800 dark:text-slate-200">
                          {index + 1}. {item.nombre}
                        </span>
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                          ΔQ = {item.rango_q.toFixed(1)} W
                        </span>
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>-10%: {item.delta_q_bajo >= 0 ? '+' : ''}{item.delta_q_bajo.toFixed(1)} W</span>
                        <span>+10%: {item.delta_q_alto >= 0 ? '+' : ''}{item.delta_q_alto.toFixed(1)} W</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-lg border border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-300">
                  <strong>Conclusión Física:</strong> Los parámetros con barras más anchas dominan la tasa de transferencia térmica y deben ser priorizados en la etapa de diseño de ingeniería.
                </div>
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 space-y-2">
              <BarChart3 className="w-10 h-10 stroke-1 text-slate-300 dark:text-slate-600" />
              <p className="text-sm">
                Haz clic en "Calcular Sensibilidad (±10%)" para evaluar la respuesta de todas las variables
              </p>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECCIÓN 4: ESCENARIOS & EXPORTACIÓN TÉCNICA */}
      {/* ========================================================================= */}
      {activeSubTab === 'scenarios' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tarjeta JSON */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-indigo-600">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                  Gestión de Escenarios (JSON)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Guarda la configuración actual para reutilizarla o carga un diseño previo.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p>
                <strong>Configuración activa:</strong> Longitud L = {currentInput.l} m, N = {currentInput.n} tubos, d_e = {(currentInput.d_e * 1000).toFixed(0)} mm.
              </p>
              <p>Incluye condiciones de contorno de ducha, caldera, desagüe y parámetros numéricos.</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handleExportJson}
                className="flex items-center justify-center space-x-2 py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar JSON</span>
              </button>

              <label className="flex items-center justify-center space-x-2 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer transition">
                <Upload className="w-3.5 h-3.5" />
                <span>Cargar JSON</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Tarjeta PDF Técnico */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-rose-50 dark:bg-rose-950 flex items-center justify-center text-rose-600">
                <FileDown className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                  Informe Técnico Oficial (PDF)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Genera una memoria de cálculo formal con ReportLab lista para anexos de ingeniería.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p>El informe técnico contiene:</p>
              <ul className="list-disc list-inside space-y-0.5 text-slate-500 dark:text-slate-400">
                <li>Resumen ejecutivo con indicadores clave (Q, ahorro %, ε, NTU).</li>
                <li>Tablas completas de balances, hidráulica de desagüe y convección.</li>
                <li>Verificación numérica y estado de convergencia iterativa.</li>
              </ul>
            </div>

            <button
              onClick={handleDownloadPdf}
              disabled={pdfDownloading}
              className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition shadow-sm disabled:opacity-50"
            >
              {pdfDownloading ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                  <span>Compilando documento PDF...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4" />
                  <span>Descargar Informe Técnico Oficial (PDF)</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

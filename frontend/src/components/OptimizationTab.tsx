import React, { useState, useEffect, useRef } from 'react';
import type {
  SimulationInput,
  CommercialTube,
  OptimizationResponse,
} from '../types';
import { optimizeSync, getCatalog } from '../api';
import Plotly from 'plotly.js-dist-min';
import {
  Sparkles,
  TrendingUp,
  Cpu,
  Layers,
  Filter,
} from 'lucide-react';

interface OptimizationTabProps {
  baseInput: SimulationInput;
  onApplyDesign: (candidateInput: SimulationInput) => void;
}

export const OptimizationTab: React.FC<OptimizationTabProps> = ({
  baseInput,
  onApplyDesign,
}) => {
  const [catalog, setCatalog] = useState<CommercialTube[]>([]);
  const [selectedTubeIndices, setSelectedTubeIndices] = useState<number[]>([0, 1, 2, 3]);

  // Rangos de optimización
  const [nMin, setNMin] = useState<number>(1);
  const [nMax, setNMax] = useState<number>(6);
  const [lMin, setLMin] = useState<number>(0.30);
  const [lMax, setLMax] = useState<number>(1.20);
  const [lPasos, setLPasos] = useState<number>(7);

  // Restricciones
  const [maxPctLlenado, setMaxPctLlenado] = useState<number>(80.0);
  const [maxDeltaPBar, setMaxDeltaPBar] = useState<number>(0.15);
  const [requerirSumergidos, setRequerirSumergidos] = useState<boolean>(false);
  const [maxNtu, setMaxNtu] = useState<number>(5.0);

  // Pesos
  const [pesoQ, setPesoQ] = useState<number>(0.60);
  const [pesoDp, setPesoDp] = useState<number>(0.25);
  const [pesoMasa, setPesoMasa] = useState<number>(0.15);

  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<OptimizationResponse | null>(null);

  const paretoPlotRef = useRef<HTMLDivElement | null>(null);
  const heatmapPlotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getCatalog()
      .then((data) => setCatalog(data))
      .catch((err) => console.error('Error al cargar catálogo', err));
  }, []);

  const handleRunOptimization = async () => {
    setLoading(true);
    try {
      const payload = {
        base_input: baseInput,
        n_min: nMin,
        n_max: nMax,
        l_min: lMin,
        l_max: lMax,
        l_pasos: lPasos,
        diametros_indices: selectedTubeIndices,
        max_pct_llenado: maxPctLlenado,
        max_delta_p_bar: maxDeltaPBar,
        requerir_sumergidos: requerirSumergidos,
        max_ntu: maxNtu,
        max_l: lMax,
        peso_q: pesoQ,
        peso_delta_p: pesoDp,
        peso_masa_cu: pesoMasa,
      };
      const res = await optimizeSync(payload);
      setResult(res);
    } catch (err) {
      alert(`Error en la optimización: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  // Renderizar Gráfica de Pareto 3D
  useEffect(() => {
    if (!paretoPlotRef.current || !result || result.candidatos.length === 0) return;

    const noPareto = result.candidatos.filter((c) => !c.es_pareto);
    const pareto = result.candidatos.filter((c) => c.es_pareto);

    const traceNoPareto = {
      x: noPareto.map((c) => c.q_w),
      y: noPareto.map((c) => c.delta_p_bar * 1000), // mbar
      z: noPareto.map((c) => c.masa_cu_kg),
      mode: 'markers',
      type: 'scatter3d',
      name: 'Diseños Dominados',
      marker: { size: 4, color: '#94a3b8', opacity: 0.6 },
      text: noPareto.map(
        (c) => `N=${c.n}, de=${c.d_e_mm}mm, L=${c.l_m}m | Q=${c.q_w}W, ΔP=${c.delta_p_bar}bar, Masa=${c.masa_cu_kg}kg`
      ),
      hoverinfo: 'text',
    };

    const tracePareto = {
      x: pareto.map((c) => c.q_w),
      y: pareto.map((c) => c.delta_p_bar * 1000),
      z: pareto.map((c) => c.masa_cu_kg),
      mode: 'markers',
      type: 'scatter3d',
      name: 'Frente de Pareto (Óptimos)',
      marker: { size: 7, color: '#2563eb', symbol: 'diamond' },
      text: pareto.map(
        (c) =>
          `★ PARETO: N=${c.n}, de=${c.d_e_mm}mm, L=${c.l_m}m | Q=${c.q_w}W, ΔP=${c.delta_p_bar}bar, Masa=${c.masa_cu_kg}kg`
      ),
      hoverinfo: 'text',
    };

    const layout = {
      title: { text: 'Frente de Pareto 3D: Q (W) vs ΔP (mbar) vs Masa Cobre (kg)', font: { size: 13, family: 'Inter' } },
      margin: { l: 0, r: 0, t: 30, b: 0 },
      paper_bgcolor: 'transparent',
      scene: {
        xaxis: { title: 'Q [W] (Max)', gridcolor: '#cbd5e1' },
        yaxis: { title: 'ΔP [mbar] (Min)', gridcolor: '#cbd5e1' },
        zaxis: { title: 'Masa [kg] (Min)', gridcolor: '#cbd5e1' },
      },
      legend: { orientation: 'h', y: 0 },
      autosize: true,
    };

    Plotly.react(paretoPlotRef.current, [traceNoPareto, tracePareto] as any, layout as any, {
      responsive: true,
      displayModeBar: false,
    });
  }, [result]);

  // Renderizar Mapa de Calor (N vs Diametro -> Q)
  useEffect(() => {
    if (!heatmapPlotRef.current || !result || !result.heatmap) return;

    const nKeys = Object.keys(result.heatmap);
    if (nKeys.length === 0) return;
    const deKeys = Object.keys(result.heatmap[nKeys[0]] || {});

    const zValues = nKeys.map((n) => deKeys.map((de) => result.heatmap[n][de] || 0));

    const traceHeatmap = {
      x: deKeys,
      y: nKeys,
      z: zValues,
      type: 'heatmap',
      colorscale: 'Viridis',
      hoverongaps: false,
    };

    const layout = {
      title: { text: 'Mapa de Calor: Potencia Recuperada Q [W] según N y Diámetro', font: { size: 13, family: 'Inter' } },
      margin: { l: 50, r: 20, t: 35, b: 40 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      xaxis: { title: 'Tubo de cobre' },
      yaxis: { title: 'Número de tubos N' },
      autosize: true,
    };

    Plotly.react(heatmapPlotRef.current, [traceHeatmap] as any, layout as any, {
      responsive: true,
      displayModeBar: false,
    });
  }, [result]);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. PANEL DE CONFIGURACIÓN DE OPTIMIZACIÓN */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4 text-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 gap-3">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Optimización Multiobjetivo del Recuperador DWHR</span>
            </h3>
            <p className="text-slate-500 text-[11px] mt-0.5">
              Barrido exhaustivo sobre catálogo comercial de cobre y longitud axial con clasificación de Pareto.
            </p>
          </div>

          <button
            onClick={handleRunOptimization}
            disabled={loading}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md shadow-blue-500/20 disabled:opacity-50 transition shrink-0"
          >
            <Cpu className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Evaluando diseños...' : 'Buscar Diseño Óptimo'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          {/* Columna A: Variables discretas y continuas */}
          <div className="space-y-3">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-500" />
              <span>Variables de Diseño</span>
            </h4>

            <div>
              <label className="text-slate-500 block mb-1">Rango de tubos N (mín - máx):</label>
              <div className="flex space-x-2">
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={nMin}
                  onChange={(e) => setNMin(parseInt(e.target.value) || 1)}
                  className="w-1/2 p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={nMax}
                  onChange={(e) => setNMax(parseInt(e.target.value) || 6)}
                  className="w-1/2 p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-500 block mb-1">Rango longitud L (mín - máx) [m]:</label>
              <div className="flex space-x-2">
                <input
                  type="number"
                  step="0.05"
                  value={lMin}
                  onChange={(e) => setLMin(parseFloat(e.target.value) || 0.3)}
                  className="w-1/2 p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
                <input
                  type="number"
                  step="0.05"
                  value={lMax}
                  onChange={(e) => setLMax(parseFloat(e.target.value) || 1.2)}
                  className="w-1/2 p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-500 block mb-1">Puntos de discretización de L:</label>
              <input
                type="number"
                min="3"
                max="20"
                value={lPasos}
                onChange={(e) => setLPasos(parseInt(e.target.value) || 5)}
                className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>

            <div>
              <label className="text-slate-500 block mb-1">Catálogo comercial de cobre a ensayar:</label>
              <div className="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded p-1.5">
                {catalog.map((t) => {
                  const checked = selectedTubeIndices.includes(t.index);
                  return (
                    <label key={t.index} className="flex items-center space-x-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          if (checked) {
                            setSelectedTubeIndices(selectedTubeIndices.filter((i) => i !== t.index));
                          } else {
                            setSelectedTubeIndices([...selectedTubeIndices, t.index]);
                          }
                        }}
                        className="rounded text-blue-600"
                      />
                      <span>{t.nombre}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Columna B: Restricciones editables */}
          <div className="space-y-3">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
              <Filter className="w-3.5 h-3.5 text-rose-500" />
              <span>Restricciones de Factibilidad</span>
            </h4>

            <div>
              <label className="text-slate-500 block mb-1">Llenado máximo sección (%):</label>
              <input
                type="number"
                step="5"
                value={maxPctLlenado}
                onChange={(e) => setMaxPctLlenado(parseFloat(e.target.value) || 80)}
                className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>

            <div>
              <label className="text-slate-500 block mb-1">Pérdida de carga máx. tubo (bar):</label>
              <input
                type="number"
                step="0.01"
                value={maxDeltaPBar}
                onChange={(e) => setMaxDeltaPBar(parseFloat(e.target.value) || 0.15)}
                className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>

            <div>
              <label className="text-slate-500 block mb-1">NTU máximo admisible:</label>
              <input
                type="number"
                step="0.5"
                value={maxNtu}
                onChange={(e) => setMaxNtu(parseFloat(e.target.value) || 5.0)}
                className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>

            <div className="pt-2">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requerirSumergidos}
                  onChange={(e) => setRequerirSumergidos(e.target.checked)}
                  className="rounded text-blue-600"
                />
                <span className="text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                  Exigir que los tubos estén 100% sumergidos
                </span>
              </label>
            </div>
          </div>

          {/* Columna C: Ponderaciones de optimización */}
          <div className="space-y-3">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              <span>Objetivos y Ponderaciones</span>
            </h4>

            <div>
              <div className="flex justify-between text-slate-600 mb-1">
                <span>Maximizar Potencia Q:</span>
                <strong>{(pesoQ * 100).toFixed(0)}%</strong>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={pesoQ}
                onChange={(e) => setPesoQ(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 rounded appearance-none accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-600 mb-1">
                <span>Minimizar Pérdida de carga ΔP:</span>
                <strong>{(pesoDp * 100).toFixed(0)}%</strong>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={pesoDp}
                onChange={(e) => setPesoDp(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 rounded appearance-none accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-600 mb-1">
                <span>Minimizar Masa de Cobre:</span>
                <strong>{(pesoMasa * 100).toFixed(0)}%</strong>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={pesoMasa}
                onChange={(e) => setPesoMasa(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 rounded appearance-none accent-blue-600"
              />
            </div>

            <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-500 space-y-1">
              <div>• Rendimientos decrecientes: ε &lt; 1% por cada +10 cm.</div>
              <div>• Extensiones incorporadas: Pérdida ΔP interior y masa del haz.</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. RESULTADOS DE LA OPTIMIZACIÓN */}
      {result && (
        <div className="space-y-6">
          {/* Resumen estadístico */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400">Total evaluados:</span>
              <div className="text-lg font-bold font-mono">{result.total_evaluados}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400">Diseños factibles:</span>
              <div className="text-lg font-bold font-mono text-emerald-600">{result.total_factibles}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400">Descartados por restricciones:</span>
              <div className="text-lg font-bold font-mono text-rose-600">{result.total_descartados}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-slate-400">Diseños en Frente de Pareto:</span>
              <div className="text-lg font-bold font-mono text-blue-600">{result.pareto_ids.length}</div>
            </div>
          </div>

          {/* Gráficas: Pareto 3D y Mapa de Calor */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm h-[380px]">
              <div ref={paretoPlotRef} className="w-full h-full" />
            </div>
            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm h-[380px]">
              <div ref={heatmapPlotRef} className="w-full h-full" />
            </div>
          </div>

          {/* Tabla ordenada de candidatos */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100">
                Ranking de Candidatos Óptimos ({result.candidatos.length} diseños factibles)
              </h4>
              <span className="text-slate-400 text-[11px]">Ordenados por puntuación multicriterio ponderada</span>
            </div>

            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="p-2">Rank / Pareto</th>
                    <th className="p-2">Geometría (N × Ø × L)</th>
                    <th className="p-2">Q Recuperada [W]</th>
                    <th className="p-2">Ahorro [%]</th>
                    <th className="p-2">Pérdida ΔP [bar]</th>
                    <th className="p-2">Masa Cu [kg]</th>
                    <th className="p-2">Llenado [%]</th>
                    <th className="p-2">Sumergencia</th>
                    <th className="p-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {result.candidatos.map((c, index) => (
                    <tr
                      key={c.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                        c.es_pareto ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <td className="p-2 font-semibold">
                        {index === 0 && <span className="text-amber-500 mr-1">👑</span>}
                        #{index + 1}
                        {c.es_pareto && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                            Pareto
                          </span>
                        )}
                      </td>
                      <td className="p-2">
                        {c.n} tubos × Ø{c.d_e_mm} mm × {c.l_m} m
                      </td>
                      <td className="p-2 font-bold text-slate-900 dark:text-slate-100">{c.q_w} W</td>
                      <td className="p-2 text-emerald-600 font-semibold">{c.ahorro_pct}%</td>
                      <td className="p-2 text-blue-600">{c.delta_p_bar} bar</td>
                      <td className="p-2 text-amber-600">{c.masa_cu_kg} kg</td>
                      <td className="p-2">{c.pct_llenado}%</td>
                      <td className="p-2">
                        {c.totalmente_sumergidos ? (
                          <span className="text-emerald-600 font-medium">100% mojado</span>
                        ) : (
                          <span className="text-amber-600 font-medium">Parcial</span>
                        )}
                      </td>
                      <td className="p-2 text-right">
                        <button
                          onClick={() => {
                            const newInp = {
                              ...baseInput,
                              n: c.n,
                              n_pt: c.n,
                              d_e: c.d_e_mm / 1000,
                              espesor_tubo: c.espesor_mm / 1000,
                              l: c.l_m,
                            };
                            onApplyDesign(newInp);
                          }}
                          className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white rounded border border-blue-200 dark:border-blue-800 font-sans text-[11px] transition"
                        >
                          Cargar en Simulación
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

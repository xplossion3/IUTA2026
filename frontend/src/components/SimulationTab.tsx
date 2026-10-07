import React, { useState } from 'react';
import type { SimulationResult, SimulationInput } from '../types';
import { DrainCrossSection } from './DrainCrossSection';
import { InteractivePlots } from './InteractivePlots';
import {
  Flame,
  Droplets,
  Percent,
  Gauge,
  Activity,
  AlertCircle,
  Download,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

interface SimulationTabProps {
  input: SimulationInput;
  result: SimulationResult;
}

export const SimulationTab: React.FC<SimulationTabProps> = ({ input, result }) => {
  const [showHistoryTable, setShowHistoryTable] = useState(false);

  const exportHistoryCsv = () => {
    if (!result.historial || result.historial.length === 0) return;
    const headers = 'Iter_Ext,Iter_Int,mf_kg_s,Tfs_C,Tcs_C,Tsi_C,Tse_C,Q_W,Res_mf\n';
    const rows = result.historial
      .map(
        (h) =>
          `${h.iter_ext},${h.iter_int},${h.mf.toFixed(5)},${h.tfs.toFixed(2)},${h.tcs.toFixed(2)},${h.tsi.toFixed(2)},${h.tse.toFixed(2)},${h.q.toFixed(1)},${h.res_mf.toExponential(2)}`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `historial_iteraciones_DWHR.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. TARJETAS DE INDICADORES CLAVE (KPIS) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* KPI 1: Potencia Q */}
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Potencia Q</span>
            <Flame className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 font-mono">
            {result.q_final.toFixed(1)} <span className="text-xs font-normal text-slate-500">W</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5">{(result.q_final / 1000).toFixed(3)} kW recuperados</span>
        </div>

        {/* KPI 2: Ahorro % */}
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Ahorro Ducha</span>
            <Percent className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {result.ahorro_pct.toFixed(2)} <span className="text-xs font-normal text-slate-500">%</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5">s/ demanda de {(result.q_demanda_ducha / 1000).toFixed(1)} kW</span>
        </div>

        {/* KPI 3: Temp salida fría Tfs */}
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Salida Fría (Tfs)</span>
            <Droplets className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-xl font-bold text-blue-600 dark:text-blue-400 font-mono">
            {result.tfs.toFixed(2)} <span className="text-xs font-normal text-slate-500">°C</span>
          </div>
          <span className="text-[10px] text-blue-500 font-medium mt-0.5">+{result.salto_frio.toFixed(2)} °C de elevación</span>
        </div>

        {/* KPI 4: Caudal frío precalentado */}
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Caudal Frío (mf)</span>
            <Activity className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 font-mono">
            {result.vf_lmin.toFixed(2)} <span className="text-xs font-normal text-slate-500">L/min</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5">{result.fraccion_fria_pct.toFixed(1)}% del caudal total</span>
        </div>

        {/* KPI 5: Efectividad térmica */}
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Efectividad (ε)</span>
            <Gauge className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 font-mono">
            {(result.eps_val * 100).toFixed(1)} <span className="text-xs font-normal text-slate-500">%</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5">ε-NTU contracorriente</span>
        </div>

        {/* KPI 6: Coeficiente UA */}
        <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Global UA</span>
            <CheckCircle2 className="w-4 h-4 text-teal-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 font-mono">
            {result.ua.toFixed(1)} <span className="text-xs font-normal text-slate-500">W/K</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5">NTU = {result.ntu.toFixed(3)}</span>
        </div>
      </div>

      {/* 2. PANEL DE AVISOS Y WARNINGS */}
      {result.warnings && result.warnings.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl p-3.5 space-y-1.5 text-xs">
          <div className="flex items-center space-x-2 font-semibold text-amber-800 dark:text-amber-300">
            <AlertCircle className="w-4 h-4" />
            <span>Avisos de Diseño y Diagnóstico Físico:</span>
          </div>
          <div className="space-y-1 pl-6">
            {result.warnings.map((w, idx) => (
              <div key={idx} className="flex items-start space-x-1.5 text-amber-900 dark:text-amber-200">
                <span className="uppercase text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200">
                  {w.severidad}
                </span>
                <span>{w.mensaje}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. VISUALIZACIÓN DINÁMICA: SECCIÓN TRANSVERSAL Y GRÁFICAS */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-start">
        {/* Sección transversal dinámica */}
        <div className="lg:col-span-1">
          <DrainCrossSection
            dDesMm={input.d_des * 1000}
            n={input.n}
            deMm={input.d_e * 1000}
            diMm={(input.d_e - 2 * input.espesor_tubo) * 1000}
            hMm={result.h_libre * 1000}
            hStarMm={result.h_star * 1000}
            xTubosM={result.x_tubos}
            yTubosM={result.y_tubos}
            totalmenteSumergidos={result.totalmente_sumergidos}
            pctLlenado={result.pct_llenado}
          />
        </div>

        {/* 3 Gráficas interactivas con Plotly */}
        <div className="lg:col-span-3">
          <InteractivePlots
            historial={result.historial}
            xAxial={result.x_axial}
            tcAxial={result.t_c_axial}
            tfAxial={result.t_f_axial}
            configFlujo={input.config_flujo}
          />
        </div>
      </div>

      {/* 4. TABLAS ESTRUCTURADAS (IDÉNTICAS A LA CONSOLA DE MATLAB) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-6 text-xs">
        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
          <span>Tablas de Resultados y Verificación Numérica</span>
          <button
            onClick={() => setShowHistoryTable(!showHistoryTable)}
            className="text-xs text-blue-600 dark:text-blue-400 font-normal hover:underline flex items-center space-x-1"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{showHistoryTable ? 'Ocultar historial de iteraciones' : 'Ver historial de iteraciones'}</span>
          </button>
        </h3>

        {/* Tabla del Historial de Iteraciones si está expandida */}
        {showHistoryTable && (
          <div className="space-y-2 border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50 dark:bg-slate-950">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Historial del Bucle Exterior (Convergencia de mf):
              </span>
              <button
                onClick={exportHistoryCsv}
                className="flex items-center space-x-1 px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-300 hover:bg-slate-100 text-[11px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV</span>
              </button>
            </div>
            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-slate-200 dark:bg-slate-800 sticky top-0">
                  <tr>
                    <th className="p-1.5">Iter.Ext</th>
                    <th className="p-1.5">Iter.Int</th>
                    <th className="p-1.5">mf [kg/s]</th>
                    <th className="p-1.5">Tfs [°C]</th>
                    <th className="p-1.5">Tcs [°C]</th>
                    <th className="p-1.5">Tsi [°C]</th>
                    <th className="p-1.5">Tse [°C]</th>
                    <th className="p-1.5">Q [W]</th>
                    <th className="p-1.5">Residuo mf</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {result.historial.map((h, i) => (
                    <tr key={i} className="hover:bg-slate-100 dark:hover:bg-slate-900">
                      <td className="p-1.5">{h.iter_ext}</td>
                      <td className="p-1.5">{h.iter_int}</td>
                      <td className="p-1.5">{h.mf.toFixed(5)}</td>
                      <td className="p-1.5">{h.tfs.toFixed(2)}</td>
                      <td className="p-1.5">{h.tcs.toFixed(2)}</td>
                      <td className="p-1.5">{h.tsi.toFixed(2)}</td>
                      <td className="p-1.5">{h.tse.toFixed(2)}</td>
                      <td className="p-1.5">{h.q.toFixed(1)}</td>
                      <td className="p-1.5">{h.res_mf.toExponential(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* SECCIÓN A: BALANCE DE CAUDALES Y VÁLVULA */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1">
              Caudales y Válvula Mezcladora
            </h4>
            <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Caudal total en ducha (m_ducha):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {result.m_ducha.toFixed(4)} kg/s ({input.v_ducha_lmin.toFixed(1)} L/min)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Caudal frío red (mf):</span>
                <strong className="text-blue-600 dark:text-blue-400 font-mono">
                  {result.mf.toFixed(5)} kg/s ({result.vf_lmin.toFixed(2)} L/min)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Caudal caliente caldera (mc):</span>
                <strong className="text-rose-600 dark:text-rose-400 font-mono">
                  {result.mc.toFixed(5)} kg/s ({result.vc_lmin.toFixed(2)} L/min)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Fracción precalentada:</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">{result.fraccion_fria_pct.toFixed(2)} %</strong>
              </div>
            </div>
          </div>

          {/* SECCIÓN B: TEMPERATURAS Y RENDIMIENTO */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1">
              Temperaturas y Rendimiento
            </h4>
            <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Salida agua fría (Tfs):</span>
                <strong className="text-blue-600 dark:text-blue-400 font-mono">
                  {result.tfs.toFixed(2)} °C (+{result.salto_frio.toFixed(2)} °C)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Salida agua caliente (Tcs):</span>
                <strong className="text-amber-600 dark:text-amber-400 font-mono">
                  {result.tcs.toFixed(2)} °C (-{result.salto_caliente.toFixed(2)} °C)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Pared interior / exterior (Tsi, Tse):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {result.tsi.toFixed(2)} °C / {result.tse.toFixed(2)} °C
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Potencia recuperada (Q):</span>
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                  {result.q_final.toFixed(2)} W ({(result.q_final / 1000).toFixed(3)} kW)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Ahorro energético relativo:</span>
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{result.ahorro_pct.toFixed(2)} %</strong>
              </div>
            </div>
          </div>

          {/* SECCIÓN C: COEFICIENTES CONVECTIVOS */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1">
              Convección y Regímenes
            </h4>
            <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Corriente interior (por tubo):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  Re={result.re_i.toFixed(1)} | Nu={result.nu_i.toFixed(2)} [{result.reg_i}]
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Coef. película interior (hi):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {result.hi.toFixed(1)} W/(m²·K)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Corriente exterior (desagüe):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  Re={result.re_e.toFixed(1)} | Nu={result.nu_e.toFixed(2)} [{result.reg_e}]
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Coef. película exterior (he):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {result.he.toFixed(1)} W/(m²·K)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Factores de fricción (fi / fe):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {result.f_i.toFixed(5)} / {result.f_e.toFixed(5)}
                </strong>
              </div>
            </div>
          </div>

          {/* SECCIÓN D: PARÁMETROS HIDRÁULICOS DEL DESAGÜE */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1">
              Hidráulica y Área Libre (GTCA)
            </h4>
            <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Área libre de paso (Slp):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {(result.s_lp * 1e6).toFixed(2)} mm²
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Calado sin tubos (h) / con tubos (h*):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {(result.h_libre * 1000).toFixed(2)} mm / {(result.h_star * 1000).toFixed(2)} mm
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Cota superior tubos (z_max):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {(result.z_tubos_max * 1000).toFixed(2)} mm ({result.totalmente_sumergidos ? '100% sumergidos' : 'Parcial'})
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Diámetro ficticio D / Equivalente De:</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {(result.d_fict * 1000).toFixed(2)} mm / {(result.d_e_equiv * 1000).toFixed(2)} mm
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Velocidad flujo exterior:</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">{result.v_ext.toFixed(3)} m/s</strong>
              </div>
            </div>
          </div>

          {/* SECCIÓN E: PARÁMETROS GLOBALES EPS-NTU */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1">
              Método eps-NTU
            </h4>
            <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Conductancia global (UA):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">{result.ua.toFixed(2)} W/K</strong>
              </div>
              <div className="flex justify-between">
                <span>Unidades de transferencia (NTU):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">{result.ntu.toFixed(3)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Relación de capacidades (Cr):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {result.cr.toFixed(3)} (Cmin={result.c_min.toFixed(1)} W/K)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Efectividad térmica (ε):</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">{(result.eps_val * 100).toFixed(2)} %</strong>
              </div>
              <div className="flex justify-between">
                <span>Área interior Ai / exterior Ae:</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {result.ai.toFixed(3)} m² / {result.ae.toFixed(3)} m²
                </strong>
              </div>
            </div>
          </div>

          {/* SECCIÓN F: VERIFICACIÓN NUMÉRICA Y EXTENSIONES */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1">
              Verificaciones & Extensiones
            </h4>
            <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Discrepancia balance térmico:</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">{result.error_balance_term.toExponential(2)} W</strong>
              </div>
              <div className="flex justify-between">
                <span>Discrepancia mezcla en ducha:</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">{result.error_valvula.toExponential(2)} K</strong>
              </div>
              <div className="flex justify-between">
                <span>Residuo relativo final mf:</span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono">{result.res_mf_final.toExponential(2)}</strong>
              </div>
              <div className="flex justify-between">
                <span>Pérdida de carga tubo (ΔP) [Ext.]:</span>
                <strong className="text-blue-600 dark:text-blue-400 font-mono">
                  {result.delta_p_tubo_bar.toFixed(4)} bar ({result.delta_p_tubo_pa.toFixed(1)} Pa)
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Masa de cobre del haz [Ext.]:</span>
                <strong className="text-amber-600 dark:text-amber-400 font-mono">{result.masa_cobre_kg.toFixed(3)} kg</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import Plotly from 'plotly.js-dist-min';
import { Activity, Thermometer, GitCompare, CheckCircle2 } from 'lucide-react';
import type { IterationHistoryItem } from '../types';

interface InteractivePlotsProps {
  historial: IterationHistoryItem[];
  xAxial: number[];
  tcAxial: number[];
  tfAxial: number[];
  configFlujo: string;
}

export const InteractivePlots: React.FC<InteractivePlotsProps> = ({
  historial,
  xAxial,
  tcAxial,
  tfAxial,
  configFlujo,
}) => {
  const plotConvRef = useRef<HTMLDivElement | null>(null);
  const plotTempRef = useRef<HTMLDivElement | null>(null);
  const plotAxialRef = useRef<HTMLDivElement | null>(null);

  // Sincronizar colores de ejes/rejilla/tooltips con el modo claro/oscuro de la UI
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setIsDark(root.classList.contains('dark'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const lastIter = historial.length > 0 ? historial[historial.length - 1] : null;
  const esContra = configFlujo.toLowerCase() === 'contracorriente';

  const tc0 = tcAxial.length > 0 ? tcAxial[0] : 0;
  const tcL = tcAxial.length > 0 ? tcAxial[tcAxial.length - 1] : 0;
  const tf0 = tfAxial.length > 0 ? tfAxial[0] : 0;
  const tfL = tfAxial.length > 0 ? tfAxial[tfAxial.length - 1] : 0;
  const gananciaFria = esContra ? tf0 - tfL : tfL - tf0;
  const cesionGris = tc0 - tcL;

  const axisColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : '#e2e8f0';
  const hoverBg = isDark ? '#0f172a' : '#ffffff';
  const hoverBorder = isDark ? '#334155' : '#cbd5e1';
  const hoverText = isDark ? '#f8fafc' : '#0f172a';
  const markerBorder = isDark ? '#0f172a' : '#ffffff';

  // 1. Gráfica de convergencia de caudal frío (mf) y error relativo
  useEffect(() => {
    if (!plotConvRef.current || historial.length === 0) return;

    const iters = historial.map((h) => h.iter_ext);
    const mfs = historial.map((h) => h.mf);
    const mfsLmin = mfs.map((v) => v * 60);
    const resMfs = historial.map((h) => Math.max(h.res_mf, 1e-12));

    const minMf = Math.min(...mfs);
    const maxMf = Math.max(...mfs);
    const padMf = Math.max((maxMf - minMf) * 0.18, 0.002);

    const traceTol = {
      x: [iters[0], iters[iters.length - 1]],
      y: [1e-5, 1e-5],
      name: 'Umbral convergencia (10⁻⁵)',
      type: 'scatter',
      mode: 'lines',
      line: { color: '#10b981', width: 1.4, dash: 'dash' },
      yaxis: 'y2',
      hoverinfo: 'skip',
    };

    const traceMf = {
      x: iters,
      y: mfs,
      customdata: mfsLmin,
      name: 'Caudal frío mf',
      type: 'scatter',
      mode: 'lines+markers',
      line: { color: '#2563eb', width: 2.6, shape: 'spline', smoothing: 0.5 },
      marker: {
        size: iters.map((_, i) => (i === iters.length - 1 ? 8 : 5)),
        color: '#2563eb',
        line: { color: markerBorder, width: 1.5 },
      },
      yaxis: 'y',
      hovertemplate: 'Caudal frío: <b>%{y:.4f} kg/s</b> (%{customdata:.2f} L/min)<extra></extra>',
    };

    const traceRes = {
      x: iters,
      y: resMfs,
      name: 'Error relativo',
      type: 'scatter',
      mode: 'lines+markers',
      line: { color: '#e11d48', width: 2, dash: 'dot' },
      marker: {
        size: iters.map((_, i) => (i === iters.length - 1 ? 7 : 4.5)),
        symbol: 'diamond',
        color: '#e11d48',
      },
      yaxis: 'y2',
      hovertemplate: 'Error relativo: <b>%{y:.2e}</b><extra></extra>',
    };

    const layout = {
      margin: { l: 48, r: 46, t: 10, b: 34 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: { family: 'Inter, system-ui, sans-serif', size: 10.5, color: axisColor },
      hovermode: 'x unified',
      hoverlabel: {
        bgcolor: hoverBg,
        bordercolor: hoverBorder,
        font: { family: 'Inter, system-ui, sans-serif', size: 11, color: hoverText },
      },
      xaxis: {
        title: { text: 'Iteración de cálculo', font: { size: 10.5, color: axisColor }, standoff: 6 },
        gridcolor: gridColor,
        zeroline: false,
        dtick: iters.length > 12 ? 2 : 1,
      },
      yaxis: {
        title: { text: 'Caudal mf [kg/s]', font: { size: 10.5, color: '#2563eb' }, standoff: 4 },
        tickfont: { color: isDark ? '#60a5fa' : '#2563eb', size: 10 },
        gridcolor: gridColor,
        zeroline: false,
        range: [Math.max(0, minMf - padMf), maxMf + padMf],
      },
      yaxis2: {
        title: { text: 'Error rel. (log)', font: { size: 10.5, color: '#e11d48' }, standoff: 4 },
        tickfont: { color: isDark ? '#fb7185' : '#e11d48', size: 9.5 },
        overlaying: 'y',
        side: 'right',
        type: 'log',
        exponentformat: 'power',
        showgrid: false,
        zeroline: false,
      },
      showlegend: false,
      autosize: true,
    };

    Plotly.react(plotConvRef.current, [traceTol, traceMf, traceRes] as any, layout as any, {
      responsive: true,
      displayModeBar: false,
    });
  }, [historial, isDark, axisColor, gridColor, hoverBg, hoverBorder, hoverText, markerBorder]);

  // 2. Gráfica de equilibrio de temperaturas por iteración
  useEffect(() => {
    if (!plotTempRef.current || historial.length === 0) return;

    const iters = historial.map((h) => h.iter_ext);
    const tfs = historial.map((h) => h.tfs);
    const tcs = historial.map((h) => h.tcs);
    const tsi = historial.map((h) => h.tsi);
    const tse = historial.map((h) => h.tse);

    const allTemps = [...tfs, ...tcs, ...tsi, ...tse];
    const minT = Math.min(...allTemps);
    const maxT = Math.max(...allTemps);
    const spanT = Math.max(maxT - minT, 2);

    const traces = [
      {
        x: iters,
        y: tcs,
        name: 'Agua gris salida (Tcs)',
        type: 'scatter',
        mode: 'lines+markers',
        line: { color: '#ea580c', width: 2.5, shape: 'spline', smoothing: 0.4 },
        marker: { size: 4.5, color: '#ea580c' },
        hovertemplate: 'Gris salida (Tcs): <b>%{y:.2f} °C</b><extra></extra>',
      },
      {
        x: iters,
        y: tse,
        name: 'Pared exterior (Tse)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#d97706', width: 1.7, dash: 'dash' },
        hovertemplate: 'Pared ext. (Tse): <b>%{y:.2f} °C</b><extra></extra>',
      },
      {
        x: iters,
        y: tsi,
        name: 'Pared interior (Tsi)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#0d9488', width: 1.7, dash: 'dot' },
        hovertemplate: 'Pared int. (Tsi): <b>%{y:.2f} °C</b><extra></extra>',
      },
      {
        x: iters,
        y: tfs,
        name: 'Agua fría salida (Tfs)',
        type: 'scatter',
        mode: 'lines+markers',
        line: { color: '#2563eb', width: 2.5, shape: 'spline', smoothing: 0.4 },
        marker: { size: 4.5, color: '#2563eb' },
        hovertemplate: 'Fría salida (Tfs): <b>%{y:.2f} °C</b><extra></extra>',
      },
    ];

    const last = historial[historial.length - 1];
    const wallAvg = (last.tsi + last.tse) / 2;
    const annotations: any[] = [];

    if (Math.abs(last.tcs - wallAvg) > 2.5 && Math.abs(wallAvg - last.tfs) > 2.5) {
      const pillBg = isDark ? 'rgba(15, 23, 42, 0.82)' : 'rgba(255, 255, 255, 0.86)';
      annotations.push(
        {
          xref: 'paper',
          x: 0.98,
          y: last.tcs,
          xanchor: 'right',
          yshift: 10,
          text: `<b>${last.tcs.toFixed(1)} °C</b>`,
          showarrow: false,
          font: { size: 10, color: isDark ? '#fb923c' : '#c2410c' },
          bgcolor: pillBg,
          borderpad: 2,
        },
        {
          xref: 'paper',
          x: 0.98,
          y: wallAvg,
          xanchor: 'right',
          yshift: 10,
          text: `Pared ${wallAvg.toFixed(1)} °C`,
          showarrow: false,
          font: { size: 9.5, color: isDark ? '#2dd4bf' : '#0f766e' },
          bgcolor: pillBg,
          borderpad: 2,
        },
        {
          xref: 'paper',
          x: 0.98,
          y: last.tfs,
          xanchor: 'right',
          yshift: 10,
          text: `<b>${last.tfs.toFixed(1)} °C</b>`,
          showarrow: false,
          font: { size: 10, color: isDark ? '#60a5fa' : '#1d4ed8' },
          bgcolor: pillBg,
          borderpad: 2,
        }
      );
    }

    const layout = {
      margin: { l: 42, r: 14, t: 10, b: 34 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: { family: 'Inter, system-ui, sans-serif', size: 10.5, color: axisColor },
      hovermode: 'x unified',
      hoverlabel: {
        bgcolor: hoverBg,
        bordercolor: hoverBorder,
        font: { family: 'Inter, system-ui, sans-serif', size: 11, color: hoverText },
      },
      xaxis: {
        title: { text: 'Iteración de cálculo', font: { size: 10.5, color: axisColor }, standoff: 6 },
        gridcolor: gridColor,
        zeroline: false,
        dtick: iters.length > 12 ? 2 : 1,
      },
      yaxis: {
        title: { text: 'Temperatura [°C]', font: { size: 10.5, color: axisColor }, standoff: 4 },
        gridcolor: gridColor,
        zeroline: false,
        range: [minT - spanT * 0.14, maxT + spanT * 0.22],
      },
      annotations,
      showlegend: false,
      autosize: true,
    };

    Plotly.react(plotTempRef.current, traces as any, layout as any, {
      responsive: true,
      displayModeBar: false,
    });
  }, [historial, isDark, axisColor, gridColor, hoverBg, hoverBorder, hoverText]);

  // 3. Gráfica de perfil axial de temperaturas a lo largo del intercambiador
  useEffect(() => {
    if (!plotAxialRef.current || xAxial.length === 0) return;

    const lMax = xAxial[xAxial.length - 1] || 1;
    const localDeltaT = tcAxial.map((tc, i) => tc - (tfAxial[i] ?? 0));

    const allTemps = [...tcAxial, ...tfAxial];
    const minT = Math.min(...allTemps);
    const maxT = Math.max(...allTemps);
    const spanT = Math.max(maxT - minT, 2);

    const traces = [
      {
        x: xAxial,
        y: tfAxial,
        customdata: localDeltaT,
        name: 'Agua fría (tubos)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#2563eb', width: 3 },
        hovertemplate:
          'Agua fría (tubos): <b>%{y:.2f} °C</b><br>Salto local ΔT: <b>%{customdata:.2f} °C</b><extra></extra>',
      },
      {
        x: xAxial,
        y: tcAxial,
        name: 'Agua gris (desagüe)',
        type: 'scatter',
        mode: 'lines',
        fill: 'tonexty',
        fillcolor: isDark ? 'rgba(251, 146, 60, 0.14)' : 'rgba(249, 115, 22, 0.11)',
        line: { color: '#ea580c', width: 3 },
        hovertemplate: 'Agua gris (desagüe): <b>%{y:.2f} °C</b><extra></extra>',
      },
      {
        x: [xAxial[0], lMax],
        y: [tf0, tfL],
        type: 'scatter',
        mode: 'markers',
        marker: { size: 8, color: '#2563eb', line: { color: markerBorder, width: 2 } },
        hoverinfo: 'skip',
      },
      {
        x: [xAxial[0], lMax],
        y: [tc0, tcL],
        type: 'scatter',
        mode: 'markers',
        marker: { size: 8, color: '#ea580c', line: { color: markerBorder, width: 2 } },
        hoverinfo: 'skip',
      },
    ];

    const annotations: any[] = [
      // Extremos agua gris (siempre circula de x=0 a x=L)
      {
        x: xAxial[0],
        y: tc0,
        xanchor: 'left',
        yshift: 12,
        text: `<b>Entra ${tc0.toFixed(1)}°C →</b>`,
        showarrow: false,
        font: { size: 9.5, color: isDark ? '#fb923c' : '#c2410c' },
      },
      {
        x: lMax,
        y: tcL,
        xanchor: 'right',
        yshift: 12,
        text: `<b>→ Sale ${tcL.toFixed(1)}°C</b>`,
        showarrow: false,
        font: { size: 9.5, color: isDark ? '#fb923c' : '#c2410c' },
      },
      // Extremos agua fría (contracorriente L->0 vs paralelo 0->L)
      {
        x: xAxial[0],
        y: tf0,
        xanchor: 'left',
        yshift: -13,
        text: esContra ? `<b>← Sale ${tf0.toFixed(1)}°C</b>` : `<b>Entra ${tf0.toFixed(1)}°C →</b>`,
        showarrow: false,
        font: { size: 9.5, color: isDark ? '#60a5fa' : '#1d4ed8' },
      },
      {
        x: lMax,
        y: tfL,
        xanchor: 'right',
        yshift: -13,
        text: esContra ? `<b>← Entra ${tfL.toFixed(1)}°C</b>` : `<b>→ Sale ${tfL.toFixed(1)}°C</b>`,
        showarrow: false,
        font: { size: 9.5, color: isDark ? '#60a5fa' : '#1d4ed8' },
      },
    ];

    const midIdx = Math.floor(xAxial.length / 2);
    const midGap = (tcAxial[midIdx] ?? 0) - (tfAxial[midIdx] ?? 0);
    if (midGap > 4) {
      annotations.push({
        x: xAxial[midIdx],
        y: ((tcAxial[midIdx] ?? 0) + (tfAxial[midIdx] ?? 0)) / 2,
        text: `ΔT = ${midGap.toFixed(1)} °C`,
        showarrow: false,
        font: { size: 9.5, color: isDark ? '#fdba74' : '#9a3412' },
        bgcolor: isDark ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 247, 237, 0.9)',
        bordercolor: isDark ? 'rgba(251, 146, 60, 0.35)' : 'rgba(249, 115, 22, 0.3)',
        borderwidth: 1,
        borderpad: 3,
      });
    }

    const layout = {
      margin: { l: 42, r: 14, t: 10, b: 34 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: { family: 'Inter, system-ui, sans-serif', size: 10.5, color: axisColor },
      hovermode: 'x unified',
      hoverlabel: {
        bgcolor: hoverBg,
        bordercolor: hoverBorder,
        font: { family: 'Inter, system-ui, sans-serif', size: 11, color: hoverText },
      },
      xaxis: {
        title: { text: 'Posición en el tubo x [m]', font: { size: 10.5, color: axisColor }, standoff: 6 },
        gridcolor: gridColor,
        zeroline: false,
        range: [-lMax * 0.04, lMax * 1.04],
      },
      yaxis: {
        title: { text: 'Temperatura [°C]', font: { size: 10.5, color: axisColor }, standoff: 4 },
        gridcolor: gridColor,
        zeroline: false,
        range: [minT - spanT * 0.22, maxT + spanT * 0.22],
      },
      annotations,
      showlegend: false,
      autosize: true,
    };

    Plotly.react(plotAxialRef.current, traces as any, layout as any, {
      responsive: true,
      displayModeBar: false,
    });
  }, [
    xAxial,
    tcAxial,
    tfAxial,
    configFlujo,
    esContra,
    tc0,
    tcL,
    tf0,
    tfL,
    isDark,
    axisColor,
    gridColor,
    hoverBg,
    hoverBorder,
    hoverText,
    markerBorder,
  ]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 w-full">
      {/* TARJETA 1: CONVERGENCIA NUMÉRICA */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between h-[404px]">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <h4 className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-tight">
                Estabilidad del Cálculo
              </h4>
            </div>
            {lastIter && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70 shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                {lastIter.iter_ext} iter.
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Ajuste del caudal frío de red y reducción del error numérico
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-blue-600 rounded-full inline-block" />
              Caudal frío m<sub>f</sub>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rotate-45 bg-rose-600 inline-block" />
              Error rel.
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <span className="w-2.5 border-t border-dashed border-emerald-500 inline-block" />
              Tol. 10⁻⁵
            </span>
          </div>
        </div>

        <div className="flex-1 min-h-0 my-1">
          <div ref={plotConvRef} className="w-full h-full" />
        </div>

        {lastIter && (
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
            <div>
              <span className="text-slate-400">m<sub>f</sub> final:</span>{' '}
              <strong className="text-blue-600 dark:text-blue-400">
                {(lastIter.mf * 60).toFixed(2)} L/min
              </strong>
            </div>
            <div className="text-right">
              <span className="text-slate-400">Residuo:</span>{' '}
              <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                {lastIter.res_mf.toExponential(1)}
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* TARJETA 2: EQUILIBRIO TÉRMICO */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between h-[404px]">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Thermometer className="w-4 h-4 text-orange-500 dark:text-orange-400 shrink-0" />
              <h4 className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-tight">
                Equilibrio de Temperaturas
              </h4>
            </div>
            {lastIter && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/70 shrink-0">
                {(lastIter.q / 1000).toFixed(2)} kW
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Estabilización térmica en salidas de agua y paredes del tubo
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-orange-600 inline-block" />
              Gris salida
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 border-t-2 border-dashed border-teal-600 inline-block" />
              Pared tubo
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" />
              Fría salida
            </span>
          </div>
        </div>

        <div className="flex-1 min-h-0 my-1">
          <div ref={plotTempRef} className="w-full h-full" />
        </div>

        {lastIter && (
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
            <div>
              <span className="text-slate-400">Fría precalentada:</span>{' '}
              <strong className="text-blue-600 dark:text-blue-400">{lastIter.tfs.toFixed(2)} °C</strong>
            </div>
            <div className="text-right">
              <span className="text-slate-400">Gris desagüe:</span>{' '}
              <strong className="text-orange-600 dark:text-orange-400">{lastIter.tcs.toFixed(2)} °C</strong>
            </div>
          </div>
        )}
      </div>

      {/* TARJETA 3: PERFIL AXIAL DE TEMPERATURAS */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between h-[404px] md:col-span-2 xl:col-span-1">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <GitCompare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <h4 className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-tight">
                Perfil a lo largo del Tubo
              </h4>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70 shrink-0">
              {esContra ? '⇄ Contracorriente' : '⇉ Paralelo'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {esContra
              ? 'Flujos opuestos: el agua fría gana calor al acercarse a x = 0'
              : 'Ambos flujos avanzan en el mismo sentido desde x = 0'}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-1 rounded bg-orange-600 inline-block" />
              Agua gris (→)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-1 rounded bg-blue-600 inline-block" />
              Agua fría ({esContra ? '←' : '→'})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2 rounded-sm bg-orange-500/20 border border-orange-500/40 inline-block" />
              Zona ΔT
            </span>
          </div>
        </div>

        <div className="flex-1 min-h-0 my-1">
          <div ref={plotAxialRef} className="w-full h-full" />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
          <div>
            <span className="text-slate-400">Ganancia fría:</span>{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              +{gananciaFria.toFixed(2)} °C
            </strong>
          </div>
          <div className="text-right">
            <span className="text-slate-400">Cesión gris:</span>{' '}
            <strong className="text-orange-600 dark:text-orange-400">
              -{cesionGris.toFixed(2)} °C
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
};

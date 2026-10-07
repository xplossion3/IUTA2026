import React, { useEffect, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';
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

  // 1. Gráfica de convergencia de mf y residuo
  useEffect(() => {
    if (!plotConvRef.current || historial.length === 0) return;

    const iters = historial.map((h) => h.iter_ext);
    const mfs = historial.map((h) => h.mf);
    const resMfs = historial.map((h) => h.res_mf);

    const traceMf = {
      x: iters,
      y: mfs,
      name: 'mf [kg/s]',
      type: 'scatter',
      mode: 'lines+markers',
      line: { color: '#2563eb', width: 2.5 },
      marker: { size: 6 },
      yaxis: 'y1',
    };

    const traceRes = {
      x: iters,
      y: resMfs,
      name: 'Residuo relativo',
      type: 'scatter',
      mode: 'lines+markers',
      line: { color: '#dc2626', width: 2, dash: 'dot' },
      marker: { size: 5, symbol: 'diamond' },
      yaxis: 'y2',
    };

    const layout = {
      title: { text: '(a) Convergencia de caudal frío (mf) y residuo', font: { size: 13, family: 'Inter, sans-serif' } },
      margin: { l: 55, r: 55, t: 35, b: 40 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      xaxis: { title: 'Iteración exterior', gridcolor: '#e2e8f0', zeroline: false },
      yaxis: { title: 'mf [kg/s]', titlefont: { color: '#2563eb' }, tickfont: { color: '#2563eb' }, gridcolor: '#e2e8f0' },
      yaxis2: {
        title: 'Residuo (-)',
        titlefont: { color: '#dc2626' },
        tickfont: { color: '#dc2626' },
        overlaying: 'y',
        side: 'right',
        type: 'log',
      },
      legend: { orientation: 'h', y: -0.25 },
      autosize: true,
    };

    Plotly.react(plotConvRef.current, [traceMf, traceRes] as any, layout as any, { responsive: true, displayModeBar: false });
  }, [historial]);

  // 2. Gráfica de evolución de temperaturas por iteración
  useEffect(() => {
    if (!plotTempRef.current || historial.length === 0) return;

    const iters = historial.map((h) => h.iter_ext);
    const tfs = historial.map((h) => h.tfs);
    const tcs = historial.map((h) => h.tcs);
    const tsi = historial.map((h) => h.tsi);
    const tse = historial.map((h) => h.tse);

    const traces = [
      { x: iters, y: tfs, name: 'Tfs (fría salida)', mode: 'lines+markers', line: { color: '#3b82f6', width: 2 } },
      { x: iters, y: tcs, name: 'Tcs (caliente salida)', mode: 'lines+markers', line: { color: '#ea580c', width: 2 } },
      { x: iters, y: tsi, name: 'Tsi (pared int)', mode: 'lines', line: { color: '#0d9488', width: 1.5, dash: 'dash' } },
      { x: iters, y: tse, name: 'Tse (pared ext)', mode: 'lines', line: { color: '#d97706', width: 1.5, dash: 'dash' } },
    ];

    const layout = {
      title: { text: '(b) Evolución de temperaturas por iteración', font: { size: 13, family: 'Inter, sans-serif' } },
      margin: { l: 50, r: 25, t: 35, b: 40 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      xaxis: { title: 'Iteración exterior', gridcolor: '#e2e8f0' },
      yaxis: { title: 'Temperatura [°C]', gridcolor: '#e2e8f0' },
      legend: { orientation: 'h', y: -0.25 },
      autosize: true,
    };

    Plotly.react(plotTempRef.current, traces as any, layout as any, { responsive: true, displayModeBar: false });
  }, [historial]);

  // 3. Gráfica de perfil axial de temperaturas
  useEffect(() => {
    if (!plotAxialRef.current || xAxial.length === 0) return;

    const traces = [
      {
        x: xAxial,
        y: tcAxial,
        name: 'Agua caliente (desagüe)',
        mode: 'lines',
        line: { color: '#ea580c', width: 3 },
      },
      {
        x: xAxial,
        y: tfAxial,
        name: 'Agua fría (tubos)',
        mode: 'lines',
        line: { color: '#2563eb', width: 3 },
      },
    ];

    const layout = {
      title: {
        text: `(c) Perfil axial de temperaturas (${configFlujo.toUpperCase()})`,
        font: { size: 13, family: 'Inter, sans-serif' },
      },
      margin: { l: 50, r: 25, t: 35, b: 40 },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      xaxis: { title: 'Posición axial x [m]', gridcolor: '#e2e8f0' },
      yaxis: { title: 'Temperatura [°C]', gridcolor: '#e2e8f0' },
      legend: { orientation: 'h', y: -0.25 },
      autosize: true,
    };

    Plotly.react(plotAxialRef.current, traces as any, layout as any, { responsive: true, displayModeBar: false });
  }, [xAxial, tcAxial, tfAxial, configFlujo]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
      <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm h-[320px]">
        <div ref={plotConvRef} className="w-full h-full" />
      </div>
      <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm h-[320px]">
        <div ref={plotTempRef} className="w-full h-full" />
      </div>
      <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm h-[320px]">
        <div ref={plotAxialRef} className="w-full h-full" />
      </div>
    </div>
  );
};

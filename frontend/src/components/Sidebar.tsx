import React, { useState } from 'react';
import type { SimulationInput } from '../types';
import { Settings, Sliders, Thermometer, Box, AlertTriangle, RefreshCw } from 'lucide-react';

interface SidebarProps {
  input: SimulationInput;
  onChange: (newInput: SimulationInput) => void;
  loading: boolean;
  onReset: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ input, onChange, loading, onReset }) => {
  const [openSection, setOpenSection] = useState<'geom' | 'oper' | 'model' | 'adv'>('geom');

  const update = (field: keyof SimulationInput, value: any) => {
    onChange({ ...input, [field]: value });
  };

  // Validaciones geométricas y térmicas inmediatas en UI
  const diMm = (input.d_e - 2 * input.espesor_tubo) * 1000;
  const tce = input.t_ducha - input.delta_t_desague;

  const errorDi = diMm <= 0 ? 'Espesor excesivo (di ≤ 0 mm)' : null;
  const errorTcal = input.t_cal <= input.t_ducha ? 'Tcal debe ser > Tducha' : null;
  const errorTducha = input.t_ducha <= input.t_fe ? 'Tducha debe ser > Tfe' : null;
  const errorTce = tce <= input.t_fe ? 'Tce debe ser > Tfe' : null;

  // Comprobar arco radial de tubos en UI
  const rDes = input.d_des / 2;
  const re = input.d_e / 2;
  const rCentro = rDes - re - 0.0005;
  const sinVal = (re + 0.00075) / (rCentro > 0 ? rCentro : 1);
  const anguloMaxGrad = sinVal < 1.0 ? (((input.n - 1) / 2) * 2 * Math.asin(sinVal) * 180) / Math.PI : 180;
  const errorTubos = anguloMaxGrad > 90.05 ? `Tubos sobrepasan el fondo (${anguloMaxGrad.toFixed(0)}° > 90°)` : null;

  const hayErrores = Boolean(errorDi || errorTcal || errorTducha || errorTce || errorTubos);

  return (
    <aside className="w-80 md:w-96 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col h-screen overflow-y-auto shrink-0 select-none">
      {/* Cabecera del panel */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur z-10">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
            DW
          </div>
          <div>
            <h1 className="font-bold text-sm text-slate-900 dark:text-slate-100 leading-tight">DWHR Thermal Design</h1>
            <p className="text-[11px] text-slate-500">Recuperador de Ducha</p>
          </div>
        </div>

        <button
          onClick={onReset}
          title="Restablecer caso base"
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
        </button>
      </div>

      {/* Alerta de restricciones si se incumple alguna */}
      {hayErrores && (
        <div className="m-3 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300 text-xs flex items-start space-x-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <div className="space-y-0.5">
            <strong>Restricción incumplida:</strong>
            {errorDi && <div>• {errorDi}</div>}
            {errorTcal && <div>• {errorTcal}</div>}
            {errorTducha && <div>• {errorTducha}</div>}
            {errorTce && <div>• {errorTce}</div>}
            {errorTubos && <div>• {errorTubos}</div>}
          </div>
        </div>
      )}

      {/* Acordeones de parámetros */}
      <div className="p-3 space-y-2 flex-1">
        {/* SECCIÓN 1: GEOMETRÍA */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <button
            onClick={() => setOpenSection(openSection === 'geom' ? ('' as any) : 'geom')}
            className="w-full flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-semibold text-xs tracking-wide text-slate-700 dark:text-slate-200"
          >
            <span className="flex items-center space-x-2">
              <Box className="w-4 h-4 text-blue-600" />
              <span>GEOMETRÍA DEL EQUIPO</span>
            </span>
            <span className="text-slate-400">{openSection === 'geom' ? '▲' : '▼'}</span>
          </button>

          {openSection === 'geom' && (
            <div className="p-3 space-y-3 bg-white dark:bg-slate-900 text-xs">
              {/* Longitud L */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Longitud (L):</span>
                  <strong className="text-slate-900 dark:text-slate-100">{input.l.toFixed(2)} m</strong>
                </div>
                <input
                  type="range"
                  min="0.20"
                  max="2.50"
                  step="0.05"
                  value={input.l}
                  onChange={(e) => update('l', parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              {/* Número de tubos N */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Número de tubos (N):</span>
                  <strong className="text-slate-900 dark:text-slate-100">{input.n} tubos</strong>
                </div>
                <input
                  type="range"
                  min="1"
                  max="8"
                  step="1"
                  value={input.n}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    onChange({ ...input, n: val, n_pt: val });
                  }}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              {/* Diámetro exterior de_mm */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Diámetro ext. tubo (de):</span>
                  <strong className="text-slate-900 dark:text-slate-100">{(input.d_e * 1000).toFixed(1)} mm</strong>
                </div>
                <input
                  type="range"
                  min="4.0"
                  max="18.0"
                  step="1.0"
                  value={input.d_e * 1000}
                  onChange={(e) => update('d_e', parseFloat(e.target.value) / 1000)}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              {/* Espesor de tubo */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Espesor de pared (e):</span>
                  <strong className="text-slate-900 dark:text-slate-100">{(input.espesor_tubo * 1000).toFixed(1)} mm</strong>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={input.espesor_tubo * 1000}
                  onChange={(e) => update('espesor_tubo', parseFloat(e.target.value) / 1000)}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
                <span className="text-[10px] text-slate-400">Diámetro interior di = {diMm.toFixed(1)} mm</span>
              </div>

              {/* Diámetro desagüe D_des */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Diámetro desagüe (D_des):</span>
                  <strong className="text-slate-900 dark:text-slate-100">{(input.d_des * 1000).toFixed(0)} mm</strong>
                </div>
                <input
                  type="range"
                  min="25"
                  max="60"
                  step="1"
                  value={input.d_des * 1000}
                  onChange={(e) => update('d_des', parseFloat(e.target.value) / 1000)}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              {/* Pendiente S */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Pendiente (S):</span>
                  <strong className="text-slate-900 dark:text-slate-100">{(input.s * 100).toFixed(1)} %</strong>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="5.0"
                  step="0.1"
                  value={input.s * 100}
                  onChange={(e) => update('s', parseFloat(e.target.value) / 100)}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            </div>
          )}
        </div>

        {/* SECCIÓN 2: OPERACIÓN Y TEMPERATURAS */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <button
            onClick={() => setOpenSection(openSection === 'oper' ? ('' as any) : 'oper')}
            className="w-full flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-semibold text-xs tracking-wide text-slate-700 dark:text-slate-200"
          >
            <span className="flex items-center space-x-2">
              <Thermometer className="w-4 h-4 text-amber-500" />
              <span>CONDICIONES DE OPERACIÓN</span>
            </span>
            <span className="text-slate-400">{openSection === 'oper' ? '▲' : '▼'}</span>
          </button>

          {openSection === 'oper' && (
            <div className="p-3 space-y-3 bg-white dark:bg-slate-900 text-xs">
              {/* Caudal de ducha */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Caudal en ducha:</span>
                  <strong className="text-blue-600 dark:text-blue-400">{input.v_ducha_lmin.toFixed(1)} L/min</strong>
                </div>
                <input
                  type="range"
                  min="5.0"
                  max="20.0"
                  step="0.5"
                  value={input.v_ducha_lmin}
                  onChange={(e) => update('v_ducha_lmin', parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              {/* Tcal */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Temp. caldera (Tcal):</span>
                  <strong className="text-rose-600">{input.t_cal.toFixed(1)} °C</strong>
                </div>
                <input
                  type="range"
                  min="45.0"
                  max="65.0"
                  step="0.5"
                  value={input.t_cal}
                  onChange={(e) => update('t_cal', parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
                />
              </div>

              {/* Tducha */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Temp. ducha (Tducha):</span>
                  <strong className="text-amber-600">{input.t_ducha.toFixed(1)} °C</strong>
                </div>
                <input
                  type="range"
                  min="35.0"
                  max="45.0"
                  step="0.5"
                  value={input.t_ducha}
                  onChange={(e) => update('t_ducha', parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
                />
              </div>

              {/* Tfe */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Temp. red fría (Tfe):</span>
                  <strong className="text-sky-600">{input.t_fe.toFixed(1)} °C</strong>
                </div>
                <input
                  type="range"
                  min="5.0"
                  max="20.0"
                  step="0.5"
                  value={input.t_fe}
                  onChange={(e) => update('t_fe', parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600"
                />
              </div>

              {/* Delta T desagüe */}
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
                  <span>Pérdida en trayecto (ΔT):</span>
                  <strong className="text-slate-700 dark:text-slate-300">{input.delta_t_desague.toFixed(1)} °C</strong>
                </div>
                <input
                  type="range"
                  min="1.0"
                  max="8.0"
                  step="0.5"
                  value={input.delta_t_desague}
                  onChange={(e) => update('delta_t_desague', parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-600"
                />
                <span className="text-[10px] text-slate-400">Entrada desagüe Tce = {tce.toFixed(1)} °C</span>
              </div>
            </div>
          )}
        </div>

        {/* SECCIÓN 3: MODELO Y CONFIGURACIÓN */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <button
            onClick={() => setOpenSection(openSection === 'model' ? ('' as any) : 'model')}
            className="w-full flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-semibold text-xs tracking-wide text-slate-700 dark:text-slate-200"
          >
            <span className="flex items-center space-x-2">
              <Sliders className="w-4 h-4 text-indigo-500" />
              <span>MODELO Y CONFIGURACIÓN</span>
            </span>
            <span className="text-slate-400">{openSection === 'model' ? '▲' : '▼'}</span>
          </button>

          {openSection === 'model' && (
            <div className="p-3 space-y-3 bg-white dark:bg-slate-900 text-xs">
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Configuración de corrientes:</label>
                <select
                  value={input.config_flujo}
                  onChange={(e) => update('config_flujo', e.target.value)}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                >
                  <option value="contracorriente">Contracorriente (Diseño estándar)</option>
                  <option value="equicorriente">Equicorriente (Flujo paralelo)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Rugosidad Manning n:</label>
                <input
                  type="number"
                  step="0.001"
                  value={input.n_m}
                  onChange={(e) => update('n_m', parseFloat(e.target.value))}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Conductividad térmica tubo [W/mK]:</label>
                <input
                  type="number"
                  step="5"
                  value={input.k_w}
                  onChange={(e) => update('k_w', parseFloat(e.target.value))}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
            </div>
          )}
        </div>

        {/* SECCIÓN 4: PARÁMETROS AVANZADOS */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <button
            onClick={() => setOpenSection(openSection === 'adv' ? ('' as any) : 'adv')}
            className="w-full flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-semibold text-xs tracking-wide text-slate-700 dark:text-slate-200"
          >
            <span className="flex items-center space-x-2">
              <Settings className="w-4 h-4 text-slate-500" />
              <span>AJUSTES NUMÉRICOS AVANZADOS</span>
            </span>
            <span className="text-slate-400">{openSection === 'adv' ? '▲' : '▼'}</span>
          </button>

          {openSection === 'adv' && (
            <div className="p-3 space-y-3 bg-white dark:bg-slate-900 text-xs">
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Factor de subrelajación (α_sub):</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="1.0"
                  value={input.alpha_sub}
                  onChange={(e) => update('alpha_sub', parseFloat(e.target.value))}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Actualización de caudal frío:</label>
                <select
                  value={input.metodo_mf}
                  onChange={(e) => update('metodo_mf', e.target.value)}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                >
                  <option value="subrelajado">Subrelajado con α_sub</option>
                  <option value="directo">Sustitución directa</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Tolerancia relativa mf:</label>
                <input
                  type="number"
                  step="1e-6"
                  value={input.tol_mf}
                  onChange={(e) => update('tol_mf', parseFloat(e.target.value))}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Tolerancia temperatura [K]:</label>
                <input
                  type="number"
                  step="1e-4"
                  value={input.tol_t}
                  onChange={(e) => update('tol_t', parseFloat(e.target.value))}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1">Límite Re transición superior:</label>
                <input
                  type="number"
                  step="500"
                  value={input.re_trans_sup}
                  onChange={(e) => update('re_trans_sup', parseFloat(e.target.value))}
                  className="w-full p-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

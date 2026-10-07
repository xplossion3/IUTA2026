export interface SimulationInput {
  t_cal: number;
  t_ducha: number;
  t_fe: number;
  delta_t_desague: number;
  v_ducha_lmin: number;
  l: number;
  n: number;
  d_e: number;
  espesor_tubo: number;
  d_des: number;
  s: number;
  p_c: number;
  n_pt?: number;
  n_m: number;
  k_w: number;
  config_flujo: string;
  tol_mf: number;
  tol_t: number;
  max_iter_ext: number;
  max_iter_int: number;
  alpha_sub: number;
  metodo_mf: string;
  re_trans_sup: number;
}

export interface IterationHistoryItem {
  iter_ext: number;
  iter_int: number;
  mf: number;
  tfs: number;
  tcs: number;
  tsi: number;
  tse: number;
  q: number;
  res_mf: number;
}

export interface WarningMessage {
  severidad: 'info' | 'warning' | 'critical';
  mensaje: string;
}

export interface SimulationResult {
  factible: boolean;
  mensaje_error: string;

  m_ducha: number;
  mf: number;
  mc: number;
  vf_lmin: number;
  vc_lmin: number;
  fraccion_fria_pct: number;

  tfs: number;
  tcs: number;
  salto_frio: number;
  salto_caliente: number;
  tsi: number;
  tse: number;
  q_final: number;
  q_demanda_ducha: number;
  ahorro_pct: number;

  re_i: number;
  nu_i: number;
  hi: number;
  reg_i: string;
  f_i: number;
  v_i: number;

  re_e: number;
  nu_e: number;
  he: number;
  reg_e: string;
  f_e: number;
  v_ext: number;

  s_lp: number;
  h_libre: number;
  h_star: number;
  z_tubos_max: number;
  totalmente_sumergidos: boolean;
  fraccion_mojada: number;
  pct_llenado: number;
  d_fict: number;
  d_e_equiv: number;

  ai: number;
  ae: number;
  ua: number;
  ntu: number;
  cr: number;
  c_min: number;
  c_max: number;
  eps_val: number;

  error_balance_term: number;
  error_valvula: number;
  res_tsi_final: number;
  res_tse_final: number;
  res_mf_final: number;
  conv_ext: boolean;
  conv_int: boolean;
  iter_ext_totales: number;
  iter_int_totales: number;

  delta_p_tubo_pa: number;
  delta_p_tubo_bar: number;
  masa_cobre_kg: number;
  l_rendimientos_decrecientes: number;

  historial: IterationHistoryItem[];
  x_axial: number[];
  t_c_axial: number[];
  t_f_axial: number[];
  x_tubos: number[];
  y_tubos: number[];

  warnings: WarningMessage[];
}

export interface CommercialTube {
  index: number;
  nombre: string;
  d_e_mm: number;
  espesor_mm: number;
  d_i_mm: number;
}

export interface DesignCandidate {
  id: number;
  n: number;
  d_e_mm: number;
  espesor_mm: number;
  d_i_mm: number;
  l_m: number;
  q_w: number;
  ahorro_pct: number;
  delta_p_bar: number;
  delta_p_pa: number;
  masa_cu_kg: number;
  pct_llenado: number;
  totalmente_sumergidos: boolean;
  ntu: number;
  eps_val: number;
  tfs: number;
  mf: number;
  es_pareto: boolean;
  puntuacion: number;
}

export interface OptimizationResponse {
  total_evaluados: number;
  total_factibles: number;
  total_descartados: number;
  candidatos: DesignCandidate[];
  pareto_ids: number[];
  mejor_diseno_id: number | null;
  heatmap: Record<string, Record<string, number>>;
}

export interface Sweep1DResponse {
  variable: string;
  valores: number[];
  q_w: number[];
  ahorro_pct: number[];
  eps_val: number[];
  delta_p_bar: number[];
  h_star_mm: number[];
  tfs: number[];
}

export interface TornadoItem {
  variable: string;
  nombre: string;
  valor_base: number;
  valor_bajo: number;
  valor_alto: number;
  q_base: number;
  q_bajo: number;
  q_alto: number;
  delta_q_bajo: number;
  delta_q_alto: number;
  rango_q: number;
}

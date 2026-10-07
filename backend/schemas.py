"""
Esquemas Pydantic para la API REST de FastAPI.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SimulationInputPayload(BaseModel):
    """Payload de entrada para simulación individual."""
    t_cal: float = Field(default=50.0, description="Temperatura de caldera [°C]")
    t_ducha: float = Field(default=40.0, description="Temperatura de consigna en ducha [°C]")
    t_fe: float = Field(default=10.0, description="Temperatura de agua fría de red [°C]")
    delta_t_desague: float = Field(default=5.0, description="Pérdida en caída al desagüe [°C]")
    v_ducha_lmin: float = Field(default=12.0, description="Caudal de ducha [L/min]")

    l: float = Field(default=0.60, description="Longitud axial del recuperador [m]")
    n: int = Field(default=4, description="Número de tubos interiores")
    d_e: float = Field(default=0.006, description="Diámetro exterior del tubo [m]")
    espesor_tubo: float = Field(default=0.001, description="Espesor de pared [m]")
    d_des: float = Field(default=0.034, description="Diámetro interior desagüe [m]")
    s: float = Field(default=0.02, description="Pendiente longitudinal [-]")

    p_c: float = Field(default=1.0, description="Número de pasos por carcasa / factor de compactación")
    n_pt: Optional[int] = Field(default=None, description="Número de tubos por paso")
    n_m: float = Field(default=0.010, description="Rugosidad de Manning")
    k_w: float = Field(default=385.0, description="Conductividad térmica del cobre [W/(m·K)]")
    config_flujo: str = Field(default="contracorriente", description="'contracorriente' o 'equicorriente'")

    tol_mf: float = Field(default=1.0e-5, description="Tolerancia relativa para mf")
    tol_t: float = Field(default=1.0e-3, description="Tolerancia absoluta para temperaturas [K]")
    max_iter_ext: int = Field(default=60, description="Máximo de iteraciones exteriores")
    max_iter_int: int = Field(default=120, description="Máximo de iteraciones interiores")
    alpha_sub: float = Field(default=0.50, description="Factor de subrelajación")
    metodo_mf: str = Field(default="subrelajado", description="'subrelajado' o 'directo'")
    re_trans_sup: float = Field(default=3000.0, description="Límite superior de transición de Re")


class WarningPayload(BaseModel):
    severidad: str
    mensaje: str


class HistoryItemPayload(BaseModel):
    iter_ext: int
    iter_int: int
    mf: float
    tfs: float
    tcs: float
    tsi: float
    tse: float
    q: float
    res_mf: float


class SimulationResultPayload(BaseModel):
    """Payload de resultados de simulación."""
    factible: bool
    mensaje_error: str = ""

    # Caudales y mezcla
    m_ducha: float
    mf: float
    mc: float
    vf_lmin: float
    vc_lmin: float
    fraccion_fria_pct: float

    # Temperaturas y potencia
    tfs: float
    tcs: float
    salto_frio: float
    salto_caliente: float
    tsi: float
    tse: float
    q_final: float
    q_demanda_ducha: float
    ahorro_pct: float

    # Convección
    re_i: float
    nu_i: float
    hi: float
    reg_i: str
    f_i: float
    v_i: float
    re_e: float
    nu_e: float
    he: float
    reg_e: str
    f_e: float
    v_ext: float

    # Hidráulica
    s_lp: float
    h_libre: float
    h_star: float
    z_tubos_max: float
    totalmente_sumergidos: bool
    fraccion_mojada: float
    pct_llenado: float
    d_fict: float
    d_e_equiv: float

    # eps-NTU
    ai: float
    ae: float
    ua: float
    ntu: float
    cr: float
    c_min: float
    c_max: float
    eps_val: float

    # Verificación
    error_balance_term: float
    error_valvula: float
    res_tsi_final: float
    res_tse_final: float
    res_mf_final: float
    conv_ext: bool
    conv_int: bool
    iter_ext_totales: int
    iter_int_totales: int

    # Extensiones
    delta_p_tubo_pa: float
    delta_p_tubo_bar: float
    masa_cobre_kg: float
    l_rendimientos_decrecientes: float

    # Curvas
    historial: List[HistoryItemPayload] = []
    x_axial: List[float] = []
    t_c_axial: List[float] = []
    t_f_axial: List[float] = []
    x_tubos: List[float] = []
    y_tubos: List[float] = []

    warnings: List[WarningPayload] = []


class OptimizeRequestPayload(BaseModel):
    """Petición de optimización."""
    base_input: SimulationInputPayload
    n_min: int = 1
    n_max: int = 6
    l_min: float = 0.30
    l_max: float = 1.20
    l_pasos: int = 7
    diametros_indices: Optional[List[int]] = None  # Índices del catálogo
    max_pct_llenado: float = 80.0
    max_delta_p_bar: float = 0.20
    requerir_sumergidos: bool = False
    max_ntu: float = 5.0
    max_l: float = 1.50
    peso_q: float = 0.60
    peso_delta_p: float = 0.25
    peso_masa_cu: float = 0.15


class Sweep1DRequestPayload(BaseModel):
    base_input: SimulationInputPayload
    variable: str = "l"
    min_val: float = 0.30
    max_val: float = 1.20
    pasos: int = 15


class SensitivityRequestPayload(BaseModel):
    base_input: SimulationInputPayload
    porcentaje: float = 10.0

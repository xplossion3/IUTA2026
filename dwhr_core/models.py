"""
Modelos de datos y estructuras tipadas para entradas y salidas del simulador DWHR.
"""

from dataclasses import dataclass, field
from typing import List, Optional


@dataclass
class SimulationInput:
    """Parámetros de entrada para la simulación termo-hidráulica DWHR."""
    # Temperaturas y condiciones de operación
    t_cal: float = 50.0            # [°C] Temperatura agua caliente de caldera
    t_ducha: float = 40.0          # [°C] Temperatura de consigna de uso en la ducha
    t_fe: float = 10.0             # [°C] Temperatura de entrada del agua fría de red
    delta_t_desague: float = 5.0   # [°C] Pérdida térmica en caída al desagüe (Tce = Tducha - deltaT)
    v_ducha_lmin: float = 12.0     # [L/min] Caudal nominal total en la ducha

    # Geometría del recuperador y desagüe
    l: float = 0.60                # [m] Longitud axial del recuperador
    n: int = 4                     # [-] Número de tubos interiores de cobre
    d_e: float = 0.006             # [m] Diámetro exterior de los tubos (6 mm)
    espesor_tubo: float = 0.001    # [m] Espesor de pared de los tubos (1 mm)
    d_des: float = 0.034           # [m] Diámetro interior del desagüe de PVC (34 mm)
    s: float = 0.02                # [m/m] Pendiente longitudinal del desagüe (2 %)

    # Parámetros del modelo físico
    p_c: int = 1                   # [-] Número de pasos por carcasa/desagüe
    n_pt: Optional[int] = None     # [-] Número de tubos por paso (si es None, igual a N)
    n_m: float = 0.010             # [s/m^(1/3)] Rugosidad de Manning (PVC liso)
    k_w: float = 385.0             # [W/(m·K)] Conductividad térmica del cobre
    config_flujo: str = "contracorriente"  # 'contracorriente' o 'equicorriente'

    # Parámetros numéricos y tolerancias avanzadas
    tol_mf: float = 1.0e-5         # [-] Tolerancia relativa para convergencia de mf
    tol_t: float = 1.0e-3          # [K] Tolerancia absoluta para convergencia de temperaturas
    max_iter_ext: int = 60         # [-] Máximo de iteraciones del bucle exterior
    max_iter_int: int = 120        # [-] Máximo de iteraciones del bucle interior
    alpha_sub: float = 0.50        # [-] Factor de subrelajación numérica
    metodo_mf: str = "subrelajado" # 'subrelajado' o 'directo'
    re_trans_sup: float = 3000.0   # [-] Límite superior de transición de Reynolds

    def __post_init__(self):
        if self.n_pt is None:
            self.n_pt = self.n

    @property
    def d_i(self) -> float:
        """Diámetro interior de los tubos [m]."""
        return self.d_e - 2.0 * self.espesor_tubo

    @property
    def t_ce(self) -> float:
        """Temperatura de entrada del agua caliente al desagüe [°C]."""
        return self.t_ducha - self.delta_t_desague


@dataclass
class IterationHistoryItem:
    """Registro de una iteración del bucle exterior."""
    iter_ext: int
    iter_int: int
    mf: float
    tfs: float
    tcs: float
    tsi: float
    tse: float
    q: float
    res_mf: float


@dataclass
class WarningMessage:
    """Mensaje de aviso o diagnóstico físico."""
    severidad: str  # 'info', 'warning', 'critical'
    mensaje: str


@dataclass
class SimulationResult:
    """Resultados completos de la simulación termo-hidráulica DWHR."""
    # Estado de factibilidad
    factible: bool
    mensaje_error: str = ""

    # Caudales y balance en válvula mezcladora
    m_ducha: float = 0.0           # [kg/s] Caudal másico total en ducha
    mf: float = 0.0                # [kg/s] Caudal másico frío por los tubos
    mc: float = 0.0                # [kg/s] Caudal caliente de caldera
    vf_lmin: float = 0.0           # [L/min] Caudal volumétrico frío
    vc_lmin: float = 0.0           # [L/min] Caudal volumétrico caliente
    fraccion_fria_pct: float = 0.0 # [%] Porcentaje de agua fría precalentada

    # Temperaturas y potencia
    tfs: float = 0.0               # [°C] Temperatura de salida agua fría
    tcs: float = 0.0               # [°C] Temperatura de salida agua caliente
    salto_frio: float = 0.0        # [°C] Elevación térmica agua fría
    salto_caliente: float = 0.0    # [°C] Caída térmica agua caliente
    tsi: float = 0.0               # [°C] Temperatura media pared interior
    tse: float = 0.0               # [°C] Temperatura media pared exterior
    q_final: float = 0.0           # [W] Potencia térmica recuperada
    q_demanda_ducha: float = 0.0   # [W] Demanda térmica total sin recuperador
    ahorro_pct: float = 0.0        # [%] Ahorro energético relativo

    # Convección e hidrodinámica interior
    re_i: float = 0.0              # [-] Reynolds interior por tubo
    nu_i: float = 0.0              # [-] Nusselt interior
    hi: float = 0.0                # [W/(m²·K)] Coeficiente convectivo interior
    reg_i: str = ""                # Régimen interior
    f_i: float = 0.0               # [-] Factor de fricción interior
    v_i: float = 0.0               # [m/s] Velocidad por tubo

    # Convección e hidrodinámica exterior (desagüe)
    re_e: float = 0.0              # [-] Reynolds exterior con De
    nu_e: float = 0.0              # [-] Nusselt exterior
    he: float = 0.0                # [W/(m²·K)] Coeficiente convectivo exterior
    reg_e: str = ""                # Régimen exterior
    f_e: float = 0.0               # [-] Factor de fricción exterior
    v_ext: float = 0.0             # [m/s] Velocidad media exterior

    # Hidráulica del desagüe y geometría
    s_lp: float = 0.0              # [m²] Superficie libre de paso
    h_libre: float = 0.0           # [m] Calado sin tubos
    h_star: float = 0.0            # [m] Calado con tubos sumergidos
    z_tubos_max: float = 0.0       # [m] Cota superior máxima de tubos
    totalmente_sumergidos: bool = False
    fraccion_mojada: float = 0.0   # [0, 1] Fracción mojada exterior de tubos
    pct_llenado: float = 0.0       # [%] Grado de llenado de la sección
    d_fict: float = 0.0            # [m] Diámetro del conducto ficticio GTCA
    d_e_equiv: float = 0.0         # [m] Diámetro equivalente GTCA (D_fict - d_e)

    # Parámetros globales eps-NTU
    ai: float = 0.0                # [m²] Área interior total
    ae: float = 0.0                # [m²] Área exterior mojada activa
    ua: float = 0.0                # [W/K] Conductancia global
    ntu: float = 0.0               # [-] Unidades de transferencia
    cr: float = 0.0                # [-] Relación de capacidades
    c_min: float = 0.0             # [W/K] Capacidad mínima
    c_max: float = 0.0             # [W/K] Capacidad máxima
    eps_val: float = 0.0           # [-] Efectividad térmica

    # Verificación de balances y residuos
    error_balance_term: float = 0.0 # [W] Discrepancia entre fluidos
    error_valvula: float = 0.0     # [K] Discrepancia mezcla en ducha
    res_tsi_final: float = 0.0     # [K] Residuo final de pared interior
    res_tse_final: float = 0.0     # [K] Residuo final de pared exterior
    res_mf_final: float = 0.0      # [-] Residuo relativo final de mf
    conv_ext: bool = False
    conv_int: bool = False
    iter_ext_totales: int = 0
    iter_int_totales: int = 0

    # Extensiones (para optimización)
    delta_p_tubo_pa: float = 0.0   # [Pa] Pérdida de carga por tubo
    delta_p_tubo_bar: float = 0.0  # [bar] Pérdida de carga por tubo
    masa_cobre_kg: float = 0.0     # [kg] Masa de cobre del haz de tubos
    l_rendimientos_decrecientes: float = 0.0 # [m] Longitud umbral de saturación

    # Datos para visualización gráfica
    historial: List[IterationHistoryItem] = field(default_factory=list)
    x_axial: List[float] = field(default_factory=list)
    t_c_axial: List[float] = field(default_factory=list)
    t_f_axial: List[float] = field(default_factory=list)
    x_tubos: List[float] = field(default_factory=list)
    y_tubos: List[float] = field(default_factory=list)

    # Avisos y diagnósticos
    warnings: List[WarningMessage] = field(default_factory=list)

"""
Módulo hidráulico de lámina libre (Ecuación de Manning y geometría de segmento circular).
Portado fielmente de reference/V1_iteracion_anidada.m.
"""

import math
from dataclasses import dataclass
from typing import Tuple
from scipy.optimize import root_scalar


@dataclass(frozen=True)
class SegmentGeometry:
    """Geometría de un segmento circular parcialmente lleno."""
    a: float      # Área transversal [m²]
    p: float      # Perímetro mojado [m]
    rh: float     # Radio hidráulico [m]
    theta: float  # Ángulo central subtendido [rad]


def manning_segmento(h: float, d: float) -> SegmentGeometry:
    """
    Calcula la geometría de un segmento circular parcialmente lleno de altura h y diámetro D.

    Parámetros:
        h: Calado o altura de la lámina de agua [m].
        d: Diámetro interior del conducto [m].

    Retorna:
        SegmentGeometry con a, p, rh y theta.
    """
    if h <= 0.0:
        return SegmentGeometry(a=1e-14, p=1e-14, rh=1e-14, theta=0.0)

    if h >= d:
        a_full = math.pi * (d**2) / 4.0
        p_full = math.pi * d
        rh_full = d / 4.0
        return SegmentGeometry(a=a_full, p=p_full, rh=rh_full, theta=2.0 * math.pi)

    # Relación geométrica circular exacta
    cos_val = max(min(1.0 - 2.0 * (h / d), 1.0), -1.0)
    theta = 2.0 * math.acos(cos_val)
    a = (d**2 / 8.0) * (theta - math.sin(theta))
    p = (d / 2.0) * theta
    rh = a / p if p > 0 else 1e-14

    return SegmentGeometry(a=a, p=p, rh=rh, theta=theta)


def manning_residual(h: float, d: float, n_m: float, s: float, q_target: float) -> float:
    """
    Función objetivo residual de caudal de Manning para root_scalar (brentq).
    """
    geom = manning_segmento(h, d)
    q_calc = (1.0 / n_m) * geom.a * (geom.rh ** (2.0 / 3.0)) * math.sqrt(s)
    return q_calc - q_target


def calcular_h_libre(d_des: float, n_m: float, s: float, q_c: float) -> Tuple[float, float, float, float]:
    """
    Calcula numéricamente la altura de lámina libre h_libre y superficie libre S_lp (A_libre)
    utilizando el método de Brent (equivalente riguroso a fzero en MATLAB).

    Parámetros:
        d_des: Diámetro interior del desagüe [m].
        n_m: Coeficiente de Manning de rugosidad [s/m^(1/3)].
        s: Pendiente longitudinal del desagüe [m/m].
        q_c: Caudal volumétrico del agua residual caliente [m³/s].

    Retorna:
        Tuple (h_libre, a_libre, p_libre, rh_libre)
    """
    # Verificación de capacidad a tubo lleno (2*pi)
    geom_full = manning_segmento(d_des, d_des)
    q_max = (1.0 / n_m) * geom_full.a * (geom_full.rh ** (2.0 / 3.0)) * math.sqrt(s)
    if q_c >= q_max:
        return d_des, geom_full.a, geom_full.p, geom_full.rh

    def f_obj(h_val: float) -> float:
        return manning_residual(h_val, d_des, n_m, s, q_c)

    # Intervalo idéntico al script de MATLAB: [1e-6, D_des * 0.999]
    res = root_scalar(f_obj, bracket=[1e-6, d_des * 0.999], method='brentq')
    h_libre = res.root
    geom = manning_segmento(h_libre, d_des)

    return h_libre, geom.a, geom.p, geom.rh

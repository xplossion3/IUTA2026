"""
Módulo de geometría de tubos en el fondo del desagüe y cálculo de la altura h*.
Portado fielmente de reference/V1_iteracion_anidada.m.
"""

import math
from dataclasses import dataclass
from typing import List, Tuple
from scipy.optimize import root_scalar
from dwhr_core.hydraulics import manning_segmento


@dataclass(frozen=True)
class TubeLayoutResult:
    """Resultados de la disposición de tubos y grado de sumergencia."""
    p_tubos_mojado: float    # Perímetro mojado total de los tubos [m]
    fraccion_mojada: float   # Fracción exterior mojada de los tubos [0, 1]
    z_tubos_max: float       # Cota superior máxima de la corona de los tubos [m]
    x_tubos: List[float]     # Coordenadas horizontales de los centros de los tubos [m]
    y_tubos: List[float]     # Coordenadas verticales de los centros de los tubos [m]
    totalmente_sumergidos: bool  # True si h* >= z_tubos_max
    angulo_max_rad: float    # Ángulo máximo del tubo más extremo respecto a la vertical inferior [rad]


def verificar_viabilidad_tubos(n: int, d_e: float, d_des: float) -> Tuple[bool, str]:
    """
    Verifica si los N tubos caben físicamente en una cuna radial sin solaparse
    y sin superar un ángulo máximo desde el fondo de 90° (pi/2).
    """
    r_des = d_des / 2.0
    re = d_e / 2.0
    gap_fondo = 0.0005  # 0.5 mm
    gap_entre = 0.0015  # 1.5 mm

    r_centro = r_des - re - gap_fondo
    if r_centro <= re:
        return False, f"El radio del desagüe ({d_des*1000:.1f} mm) es insuficiente para albergar tubos de {d_e*1000:.1f} mm."

    sin_val = (re + gap_entre / 2.0) / r_centro
    if sin_val >= 1.0:
        return False, "La separación física entre tubos excede la curvatura del fondo del desagüe."

    d_theta = 2.0 * math.asin(sin_val)
    angulo_max = ((n - 1) / 2.0) * d_theta

    if angulo_max > (math.pi / 2.0 + 1e-4):
        return False, (
            f"Los {n} tubos sobrepasan el semi-cilindro inferior del desagüe "
            f"(ángulo máximo {math.degrees(angulo_max):.1f}° > 90°). Reduzca N o el diámetro exterior."
        )

    return True, "Geometría factible."


def disposicion_tubos(n: int, d_e: float, d_des: float, h_star: float) -> TubeLayoutResult:
    """
    Calcula la distribución radial simétrica de los N tubos en el fondo del desagüe
    y su estado de inmersión para un calado h*.

    Parámetros:
        n: Número de tubos interiores de cobre.
        d_e: Diámetro exterior de los tubos [m].
        d_des: Diámetro interior del desagüe [m].
        h_star: Calado de la lámina libre con los tubos presentes [m].

    Retorna:
        TubeLayoutResult con coordenadas, cotas, perímetros mojados y fracción mojada.
    """
    r_des = d_des / 2.0
    re = d_e / 2.0
    gap_fondo = 0.0005  # [m] 0.5 mm separación al fondo
    gap_entre = 0.0015  # [m] 1.5 mm separación física entre tubos

    r_centro = max(r_des - re - gap_fondo, 1e-6)
    sin_val = (re + gap_entre / 2.0) / r_centro
    sin_val = min(max(sin_val, -1.0), 1.0)
    d_theta = 2.0 * math.asin(sin_val)

    x_tubos: List[float] = []
    y_tubos: List[float] = []

    p_tubos_mojado = 0.0
    z_tubos_max = 0.0

    for i in range(1, n + 1):
        theta_i = (i - 1.0 - (n - 1.0) / 2.0) * d_theta
        xi = r_centro * math.sin(theta_i)
        yi = -r_centro * math.cos(theta_i)
        x_tubos.append(xi)
        y_tubos.append(yi)

        # Cotas verticales respecto a la rasante inferior del desagüe (y = -R_des)
        z_inf_i = r_des + yi - re
        z_sup_i = r_des + yi + re
        if z_sup_i > z_tubos_max:
            z_tubos_max = z_sup_i

        # Calado local de agua en el tubo i
        h_loc_i = h_star - z_inf_i
        if h_loc_i >= d_e:
            p_i = math.pi * d_e
        elif h_loc_i > 0.0:
            cos_b = max(min(1.0 - (h_loc_i / re), 1.0), -1.0)
            beta_i = 2.0 * math.acos(cos_b)
            p_i = re * beta_i
        else:
            p_i = 0.0

        p_tubos_mojado += p_i

    area_perim_total = n * math.pi * d_e
    fraccion_mojada = min(max(p_tubos_mojado / area_perim_total if area_perim_total > 0 else 0.0, 0.0), 1.0)
    totalmente_sumergidos = (h_star >= z_tubos_max)
    angulo_max = ((n - 1.0) / 2.0) * d_theta

    return TubeLayoutResult(
        p_tubos_mojado=p_tubos_mojado,
        fraccion_mojada=fraccion_mojada,
        z_tubos_max=z_tubos_max,
        x_tubos=x_tubos,
        y_tubos=y_tubos,
        totalmente_sumergidos=totalmente_sumergidos,
        angulo_max_rad=angulo_max,
    )


def calcular_h_star(n: int, d_e: float, d_des: float, a_libre: float, h_libre: float) -> Tuple[float, float, float]:
    """
    Calcula la nueva altura de la lámina libre h* considerando el área sólida ocupada por los N tubos.

    Parámetros:
        n: Número de tubos.
        d_e: Diámetro exterior de los tubos [m].
        d_des: Diámetro interior del desagüe [m].
        a_libre: Superficie libre de paso de agua residual [m²].
        h_libre: Altura de lámina libre previa sin tubos [m].

    Retorna:
        Tuple (h_star, a_ocupada, pct_llenado)
    """
    a_tubos = n * (math.pi * (d_e**2) / 4.0)
    a_ocupada = a_libre + a_tubos
    a_total_desague = math.pi * (d_des**2) / 4.0
    pct_llenado = (a_ocupada / a_total_desague) * 100.0

    if a_ocupada >= a_total_desague:
        # Tubería completamente llena / presurizada
        return d_des, a_ocupada, pct_llenado

    def f_area_target(h_val: float) -> float:
        geom = manning_segmento(h_val, d_des)
        return geom.a - a_ocupada

    # Intervalo idéntico a MATLAB: [h_libre, D_des * 0.999]
    res = root_scalar(f_area_target, bracket=[h_libre, d_des * 0.999], method='brentq')
    h_star = res.root

    return h_star, a_ocupada, pct_llenado

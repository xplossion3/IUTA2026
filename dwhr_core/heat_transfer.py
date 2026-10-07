"""
Módulo de cálculo de transferencia de calor por el método eps-NTU y perfiles axiales de temperatura.
Portado fielmente de reference/V1_iteracion_anidada.m.
"""

import math
from dataclasses import dataclass
from typing import List, Tuple


@dataclass(frozen=True)
class EpsNTUResult:
    """Resultados del cálculo mediante el método eps-NTU."""
    eps_val: float  # Efectividad térmica [-]
    c_min: float    # Capacidad calorífica mínima [W/K]
    c_max: float    # Capacidad calorífica máxima [W/K]
    cr: float       # Relación de capacidades C_min / C_max [-]
    ntu: float      # Número de unidades de transferencia [-]
    q_rec: float    # Calor recuperado [W]


def eps_ntu(ua: float, c_f: float, c_c: float, config_flujo: str = "contracorriente") -> EpsNTUResult:
    """
    Calcula la efectividad térmica y calor transferido mediante el método eps-NTU.

    Parámetros:
        ua: Coeficiente global de transmisión de calor por área [W/K].
        c_f: Capacidad calorífica de la corriente fría (mf * cp_f) [W/K].
        c_c: Capacidad calorífica de la corriente caliente (m_c * cp_c) [W/K].
        config_flujo: 'contracorriente' (defecto) o 'equicorriente'.

    Retorna:
        EpsNTUResult con eps_val, c_min, c_max, cr, ntu.
    """
    c_min = min(c_f, c_c)
    c_max = max(c_f, c_c)
    cr = c_min / c_max if c_max > 0 else 0.0
    ntu = ua / c_min if c_min > 0 else 0.0

    es_contra = config_flujo.lower() == "contracorriente"

    if es_contra:
        if abs(1.0 - cr) < 1.0e-5:
            # Caso singular Cr = 1 resuelto por la regla de L'Hôpital
            eps_val = ntu / (1.0 + ntu)
        else:
            gamma = math.exp(-ntu * (1.0 - cr))
            eps_val = (1.0 - gamma) / (1.0 - cr * gamma)
    else:
        # Equicorriente / Flujo paralelo
        eps_val = (1.0 - math.exp(-ntu * (1.0 + cr))) / (1.0 + cr)

    return EpsNTUResult(
        eps_val=eps_val,
        c_min=c_min,
        c_max=c_max,
        cr=cr,
        ntu=ntu,
        q_rec=0.0,
    )


def calcular_perfil_axial(
    l_total: float,
    ua: float,
    c_min: float,
    c_max: float,
    cr: float,
    tce: float,
    tcs: float,
    tfe: float,
    tfs: float,
    config_flujo: str = "contracorriente",
    n_puntos: int = 100,
) -> Tuple[List[float], List[float], List[float]]:
    """
    Genera el perfil axial analítico de temperaturas para las dos corrientes a lo largo del tubo.

    Retorna:
        Tuple (x_axial, t_c_axial, t_f_axial) con listas de valores para graficar.
    """
    x_axial = [i * l_total / (n_puntos - 1) for i in range(n_puntos)]
    t_c_axial: List[float] = []
    t_f_axial: List[float] = []

    es_contra = config_flujo.lower() == "contracorriente"

    if es_contra:
        if abs(1.0 - cr) < 1.0e-5:
            for x in x_axial:
                tc = tce - (tce - tcs) * (x / l_total)
                tf = tfs - (tfs - tfe) * (x / l_total)
                t_c_axial.append(tc)
                t_f_axial.append(tf)
        else:
            denom = 1.0 - math.exp(-ua * (1.0 - cr) / c_min)
            for x in x_axial:
                term_x = (1.0 - math.exp(-ua * (1.0 - cr) * (l_total - x) / (l_total * c_min))) / denom
                tc = tcs + (tce - tcs) * term_x
                tf = tfe + (tfs - tfe) * term_x
                t_c_axial.append(tc)
                t_f_axial.append(tf)
    else:
        delta_t_in = tce - tfe
        for x in x_axial:
            term_x = (1.0 - math.exp(-ua * (1.0 + cr) * (x / l_total) / c_min)) / (1.0 + cr)
            tc = tce - (c_min / c_max) * delta_t_in * term_x
            tf = tfe + (c_min / c_min) * delta_t_in * term_x
            t_c_axial.append(tc)
            t_f_axial.append(tf)

    return x_axial, t_c_axial, t_f_axial

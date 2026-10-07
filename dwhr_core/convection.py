"""
Módulo de correlaciones de convección térmica (Gnielinski, Petukhov, Sieder-Tate)
y formulación del diámetro equivalente GTCA.
Portado fielmente de reference/V1_iteracion_anidada.m.
"""

import math
from dataclasses import dataclass
from typing import Tuple


@dataclass(frozen=True)
class NusseltResult:
    """Resultado del cálculo de convección en un conducto."""
    nu: float       # Número de Nusselt [-]
    f: float        # Factor de fricción de Darcy [-]
    regimen: str    # Régimen hidrodinámico ('Laminar', 'Transición', 'Turbulento')


def f_petukhov(re: float) -> float:
    """Factor de fricción de Petukhov (1970) para tubos lisos en turbulento."""
    re_val = max(re, 1000.0)
    return (0.79 * math.log(re_val) - 1.64) ** (-2)


def nu_gnielinski(re: float, pr_b: float, pr_w: float) -> float:
    """Correlación de Gnielinski (1976) con corrección de pared para turbulento."""
    re_val = max(re, 1000.0)
    f_val = f_petukhov(re_val)
    f8 = f_val / 8.0

    numerador = f8 * (re_val - 1000.0) * pr_b
    denominador = 1.0 + 12.7 * math.sqrt(f8) * ((pr_b ** (2.0 / 3.0)) - 1.0)
    correccion_pared = (pr_b / pr_w) ** 0.11 if pr_w > 0 else 1.0

    return (numerador / denominador) * correccion_pared


def correlacion_nu(
    re: float,
    pr: float,
    pr_wall: float,
    mu: float,
    mu_wall: float,
    re_trans_sup: float = 3000.0,
) -> NusseltResult:
    """
    Calcula el número de Nusselt y el factor de fricción de Darcy según el régimen de flujo.

    Parámetros:
        re: Número de Reynolds [-].
        pr: Número de Prandtl del fluido a temperatura media [-].
        pr_wall: Número de Prandtl a temperatura de pared [-].
        mu: Viscosidad dinámica del fluido a temperatura media [Pa·s].
        mu_wall: Viscosidad dinámica a temperatura de pared [Pa·s].
        re_trans_sup: Límite superior de transición (4000.0 por defecto del script de MATLAB).

    Retorna:
        NusseltResult(nu, f, regimen).
    """
    re_clean = max(re, 1e-6)
    ratio_mu = (mu / mu_wall) ** 0.14 if mu_wall > 0 else 1.0

    if re_clean >= re_trans_sup:
        f = f_petukhov(re_clean)
        nu = nu_gnielinski(re_clean, pr, pr_wall)
        regimen = "Turbulento"
    elif re_clean < 2300.0:
        f = 64.0 / max(re_clean, 1.0)
        nu = 3.66 * ratio_mu
        regimen = "Laminar"
    else:
        # Interpolación lineal continua en la zona de transición
        f_sup = f_petukhov(re_trans_sup)
        nu_lam = 3.66 * ratio_mu
        nu_turb = nu_gnielinski(re_trans_sup, pr, pr_wall)

        fraccion = (re_clean - 2300.0) / (re_trans_sup - 2300.0)
        nu = nu_lam + fraccion * (nu_turb - nu_lam)
        f = (64.0 / 2300.0) + fraccion * (f_sup - (64.0 / 2300.0))
        regimen = "Transición"

    return NusseltResult(nu=nu, f=f, regimen=regimen)


def calcular_gtca(s_lp: float, d_e: float, p_c: int, n_pt: int) -> Tuple[float, float]:
    """
    Calcula el diámetro del conducto ficticio D_fict y el diámetro equivalente D_e
    según la formulación del GTCA (Paso 7).

    Parámetros:
        s_lp: Superficie libre de paso (A_libre) [m²].
        d_e: Diámetro exterior de cada tubo [m].
        p_c: Número de pasos por carcasa/desagüe [-].
        n_pt: Número de tubos por paso [-].

    Retorna:
        Tuple (D_fict, D_e) en metros.
    """
    area_tubo_ext = math.pi * (d_e**2) / 4.0
    numerador = 4.0 * (p_c * s_lp + n_pt * area_tubo_ext)
    denominador = math.pi * n_pt
    d_fict = math.sqrt(numerador / denominador)
    d_e_equiv = d_fict - d_e
    return d_fict, d_e_equiv

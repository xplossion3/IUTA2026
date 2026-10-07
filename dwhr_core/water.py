"""
Propiedades termofísicas del agua líquida (0 a 100 °C, 1 atm).
Portado fielmente de la función 'agua(T_C)' de reference/V1_iteracion_anidada.m.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class WaterProperties:
    """Propiedades termofísicas del agua líquida."""
    rho: float  # Densidad [kg/m³]
    cp: float   # Calor específico a presión constante [J/(kg·K)]
    mu: float   # Viscosidad dinámica [Pa·s]
    k: float    # Conductividad térmica [W/(m·K)]
    pr: float   # Número de Prandtl [-]


def agua(t_c: float) -> WaterProperties:
    """
    Calcula las propiedades termofísicas del agua líquida a presión atmosférica.

    Parámetros:
        t_c: Temperatura en grados Celsius [°C].

    Retorna:
        Instancia de WaterProperties con densidad, calor específico, viscosidad dinámica,
        conductividad térmica y número de Prandtl.
    """
    # Acotación preventiva al rango líquido [0, 100] °C
    t = max(min(float(t_c), 100.0), 0.0)

    # Densidad [kg/m³] - Formulación Tanaka et al. / Kell (1975)
    rho = (
        999.84
        + 0.067932 * t
        - 0.0090953 * (t**2)
        + 0.00010017 * (t**3)
        - 1.1201e-6 * (t**4)
        + 6.5363e-9 * (t**5)
    )

    # Calor específico a presión constante [J/(kg·K)]
    cp = (
        4217.4
        - 3.720283 * t
        + 0.1412855 * (t**2)
        - 2.654387e-3 * (t**3)
        + 2.09186e-5 * (t**4)
    )

    # Viscosidad dinámica [Pa·s] - Ecuación de Vogel (VDI-Wärmeatlas)
    mu = 2.414e-5 * (10.0 ** (247.8 / (t + 133.15)))

    # Conductividad térmica [W/(m·K)] - Ramires et al. (1995)
    k = 0.565 + 0.00263638 * t - 0.00001251 * (t**2) - 1.515e-8 * (t**3)

    # Número de Prandtl [-]
    pr = mu * cp / k

    return WaterProperties(rho=rho, cp=cp, mu=mu, k=k, pr=pr)

"""
Módulo de barridos paramétricos (1D y 2D) y análisis de sensibilidad Tornado (±10%).
"""

import copy
from dataclasses import dataclass
from typing import Any, Dict, List, Tuple
from dwhr_core.models import SimulationInput, SimulationResult
from dwhr_core.solver import simular_recuperador


@dataclass
class Sweep1DResult:
    """Resultados de un barrido paramétrico unidimensional."""
    variable: str
    valores: List[float]
    q_w: List[float]
    ahorro_pct: List[float]
    eps_val: List[float]
    delta_p_bar: List[float]
    h_star_mm: List[float]
    tfs: List[float]


@dataclass
class TornadoItem:
    """Resultado de sensibilidad para una variable individual."""
    variable: str
    nombre_legible: str
    valor_base: float
    valor_bajo: float
    valor_alto: float
    q_base: float
    q_bajo: float
    q_alto: float
    delta_q_bajo: float  # q_bajo - q_base
    delta_q_alto: float  # q_alto - q_base
    rango_q: float       # abs(q_alto - q_bajo)


def ejecutar_barrido_1d(
    base_input: SimulationInput, variable: str, min_val: float, max_val: float, pasos: int = 15
) -> Sweep1DResult:
    """
    Ejecuta un barrido paramétrico 1D variando la variable indicada en [min_val, max_val].
    """
    valores = [min_val + i * (max_val - min_val) / (pasos - 1) for i in range(pasos)]
    q_w: List[float] = []
    ahorro_pct: List[float] = []
    eps_val: List[float] = []
    delta_p_bar: List[float] = []
    h_star_mm: List[float] = []
    tfs: List[float] = []

    for v in valores:
        inp = copy.copy(base_input)
        if variable == "n":
            inp.n = int(round(v))
            inp.n_pt = inp.n
        elif hasattr(inp, variable):
            setattr(inp, variable, v)

        res = simular_recuperador(inp)
        if res.factible and res.conv_ext:
            q_w.append(round(res.q_final, 2))
            ahorro_pct.append(round(res.ahorro_pct, 2))
            eps_val.append(round(res.eps_val, 3))
            delta_p_bar.append(round(res.delta_p_tubo_bar, 4))
            h_star_mm.append(round(res.h_star * 1000.0, 2))
            tfs.append(round(res.tfs, 2))
        else:
            q_w.append(0.0)
            ahorro_pct.append(0.0)
            eps_val.append(0.0)
            delta_p_bar.append(0.0)
            h_star_mm.append(0.0)
            tfs.append(0.0)

    return Sweep1DResult(
        variable=variable,
        valores=[round(x, 4) for x in valores],
        q_w=q_w,
        ahorro_pct=ahorro_pct,
        eps_val=eps_val,
        delta_p_bar=delta_p_bar,
        h_star_mm=h_star_mm,
        tfs=tfs,
    )


def ejecutar_analisis_tornado(
    base_input: SimulationInput, porcentaje_variacion: float = 10.0
) -> List[TornadoItem]:
    """
    Ejecuta el análisis de sensibilidad tipo Tornado variando cada entrada clave en ±porcentaje_variacion.
    Ordena los resultados de mayor a menor impacto en Q.
    """
    res_base = simular_recuperador(base_input)
    q_base = res_base.q_final if res_base.factible else 0.0

    variables_estudio = [
        ("l", "Longitud L", 0.05),
        ("d_e", "Diámetro tubo d_e", 0.001),
        ("n", "Número de tubos N", 1),
        ("v_ducha_lmin", "Caudal de ducha", 1.0),
        ("t_cal", "Temp. caldera Tcal", 1.0),
        ("t_ducha", "Temp. ducha Tducha", 1.0),
        ("t_fe", "Temp. agua fría Tfe", 1.0),
        ("d_des", "Diámetro desagüe D_des", 0.002),
        ("s", "Pendiente S", 0.002),
    ]

    items: List[TornadoItem] = []
    factor = porcentaje_variacion / 100.0

    for var_name, nombre_leg, paso_min in variables_estudio:
        val_base = getattr(base_input, var_name)

        if var_name == "n":
            val_bajo = max(1, int(round(val_base * (1.0 - factor))))
            val_alto = int(round(val_base * (1.0 + factor)))
            if val_bajo == val_alto:
                val_bajo = max(1, val_base - 1)
                val_alto = val_base + 1
        else:
            val_bajo = val_base * (1.0 - factor)
            val_alto = val_base * (1.0 + factor)

        # Simular caso bajo
        inp_bajo = copy.copy(base_input)
        setattr(inp_bajo, var_name, val_bajo)
        if var_name == "n":
            inp_bajo.n_pt = inp_bajo.n
        res_bajo = simular_recuperador(inp_bajo)
        q_bajo = res_bajo.q_final if (res_bajo.factible and res_bajo.conv_ext) else q_base

        # Simular caso alto
        inp_alto = copy.copy(base_input)
        setattr(inp_alto, var_name, val_alto)
        if var_name == "n":
            inp_alto.n_pt = inp_alto.n
        res_alto = simular_recuperador(inp_alto)
        q_alto = res_alto.q_final if (res_alto.factible and res_alto.conv_ext) else q_base

        rango = abs(q_alto - q_bajo)
        items.append(
            TornadoItem(
                variable=var_name,
                nombre_legible=nombre_leg,
                valor_base=round(val_base, 4),
                valor_bajo=round(val_bajo, 4),
                valor_alto=round(val_alto, 4),
                q_base=round(q_base, 2),
                q_bajo=round(q_bajo, 2),
                q_alto=round(q_alto, 2),
                delta_q_bajo=round(q_bajo - q_base, 2),
                delta_q_alto=round(q_alto - q_base, 2),
                rango_q=round(rango, 2),
            )
        )

    # Ordenar de mayor a menor sensibilidad
    items.sort(key=lambda x: x.rango_q, reverse=True)
    return items

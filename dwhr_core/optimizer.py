"""
Módulo de optimización multiobjetivo, catálogo comercial y análisis de Pareto para el recuperador DWHR.
"""

import copy
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional, Tuple
from dwhr_core.models import SimulationInput, SimulationResult
from dwhr_core.geometry import verificar_viabilidad_tubos
from dwhr_core.solver import simular_recuperador


@dataclass(frozen=True)
class CommercialTube:
    """Tubería comercial de cobre normalizada (diámetro exterior x espesor)."""
    nombre: str          # ej. "6x1 mm"
    d_e: float           # [m] Diámetro exterior
    espesor: float       # [m] Espesor de pared

    @property
    def d_i(self) -> float:
        return self.d_e - 2.0 * self.espesor


CATALOGO_TUBOS_COMERCIALES: List[CommercialTube] = [
    CommercialTube("6x1 mm", 0.006, 0.001),
    CommercialTube("8x1 mm", 0.008, 0.001),
    CommercialTube("10x1 mm", 0.010, 0.001),
    CommercialTube("12x1 mm", 0.012, 0.001),
    CommercialTube("14x1 mm", 0.014, 0.001),
    CommercialTube("15x1 mm", 0.015, 0.001),
    CommercialTube("16x1 mm", 0.016, 0.001),
    CommercialTube("18x1 mm", 0.018, 0.001),
]


@dataclass
class OptimizationConstraints:
    """Restricciones de diseño para la optimización."""
    max_pct_llenado: float = 80.0       # [%] Llenado máximo de sección admisible
    max_delta_p_bar: float = 0.20       # [bar] Pérdida de carga máxima por tubo
    requerir_sumergidos: bool = False   # [-] Exigir que todos los tubos estén 100% mojados
    max_ntu: float = 5.0                # [-] NTU máximo permitido
    max_l: float = 1.50                 # [m] Longitud máxima admisible


@dataclass
class OptimizationWeights:
    """Ponderaciones para el modo de optimización mono-objetivo."""
    peso_q: float = 0.60                # Ponderación potencia recuperada (maximizar)
    peso_delta_p: float = 0.25          # Ponderación pérdida de carga (minimizar)
    peso_masa_cu: float = 0.15          # Ponderación masa de cobre (minimizar)


@dataclass
class DesignCandidate:
    """Candidato evaluado en el proceso de optimización."""
    id: int
    n: int
    d_e_mm: float
    espesor_mm: float
    d_i_mm: float
    l_m: float
    q_w: float
    ahorro_pct: float
    delta_p_bar: float
    delta_p_pa: float
    masa_cu_kg: float
    pct_llenado: float
    totalmente_sumergidos: bool
    ntu: float
    eps_val: float
    tfs: float
    mf: float
    factible: bool
    cumple_restricciones: bool
    motivo_descarte: str = ""
    es_pareto: bool = False
    puntuacion_ponderada: float = 0.0
    input_params: Optional[SimulationInput] = None


@dataclass
class OptimizationResult:
    """Resultado global del proceso de optimización."""
    total_evaluados: int = 0
    total_factibles: int = 0
    total_descartados: int = 0
    candidatos_validos: List[DesignCandidate] = field(default_factory=list)
    frente_pareto: List[DesignCandidate] = field(default_factory=list)
    mejor_diseno: Optional[DesignCandidate] = None
    heatmap_n_de_q: Dict[str, Dict[str, float]] = field(default_factory=dict)
    cancelado: bool = False


def ejecutar_optimizacion(
    base_input: SimulationInput,
    n_min: int = 1,
    n_max: int = 6,
    l_min: float = 0.30,
    l_max: float = 1.20,
    l_pasos: int = 7,
    tubos_seleccionados: Optional[List[CommercialTube]] = None,
    restricciones: Optional[OptimizationConstraints] = None,
    pesos: Optional[OptimizationWeights] = None,
    callback_progreso: Optional[Callable[[float, int, int, int], bool]] = None,
) -> OptimizationResult:
    """
    Ejecuta el barrido exhaustivo de optimización con filtrado geométrico,
    comprobación de restricciones y cálculo del frente de Pareto no dominado.

    Parámetros:
        base_input: Plantilla de condiciones operativas y de modelo fijas.
        n_min, n_max: Rango entero para número de tubos N.
        l_min, l_max: Rango de longitudes [m].
        l_pasos: Número de divisiones discretas para la longitud L.
        tubos_seleccionados: Lista de diámetros a ensayar (por defecto CATALOGO_TUBOS_COMERCIALES).
        restricciones: OptimizationConstraints.
        pesos: OptimizationWeights.
        callback_progreso: Función (progreso_0_1, evaluados, validos, descartados) -> bool (cancelar si True).
    """
    if tubos_seleccionados is None:
        tubos_seleccionados = CATALOGO_TUBOS_COMERCIALES[:6]
    if restricciones is None:
        restricciones = OptimizationConstraints()
    if pesos is None:
        pesos = OptimizationWeights()

    # Generación de la malla de longitudes
    if l_pasos <= 1:
        longitudes = [l_min]
    else:
        paso_l = (l_max - l_min) / (l_pasos - 1)
        longitudes = [l_min + i * paso_l for i in range(l_pasos)]

    total_combinaciones = (n_max - n_min + 1) * len(tubos_seleccionados) * len(longitudes)
    evaluados = 0
    descartados = 0
    validos_list: List[DesignCandidate] = []
    heatmap: Dict[str, Dict[str, float]] = {}

    id_counter = 0

    for n in range(n_min, n_max + 1):
        str_n = f"N={n}"
        if str_n not in heatmap:
            heatmap[str_n] = {}

        for tubo in tubos_seleccionados:
            str_de = tubo.nombre
            mejor_q_combinacion = 0.0

            # 1. Filtro geométrico rápido previo
            viable_geom, msg_geom = verificar_viabilidad_tubos(n, tubo.d_e, base_input.d_des)

            for l in longitudes:
                evaluados += 1
                id_counter += 1

                if not viable_geom:
                    descartados += 1
                    continue

                # Preparar configuración
                inp = copy.copy(base_input)
                inp.n = n
                inp.n_pt = n
                inp.d_e = tubo.d_e
                inp.espesor_tubo = tubo.espesor
                inp.l = l

                # Ejecutar simulación térmica
                res = simular_recuperador(inp)

                if not res.factible or not res.conv_ext:
                    descartados += 1
                    continue

                # 2. Comprobación de restricciones editables
                motivo = ""
                cumple = True
                if res.pct_llenado > restricciones.max_pct_llenado:
                    cumple = False
                    motivo = f"Llenado ({res.pct_llenado:.1f}%) > máx ({restricciones.max_pct_llenado:.1f}%)"
                elif res.delta_p_tubo_bar > restricciones.max_delta_p_bar:
                    cumple = False
                    motivo = f"Pérdida de carga ({res.delta_p_tubo_bar:.3f} bar) > máx ({restricciones.max_delta_p_bar:.3f} bar)"
                elif restricciones.requerir_sumergidos and not res.totalmente_sumergidos:
                    cumple = False
                    motivo = "Tubos no están 100% sumergidos"
                elif res.ntu > restricciones.max_ntu:
                    cumple = False
                    motivo = f"NTU ({res.ntu:.2f}) > máx ({restricciones.max_ntu:.2f})"
                elif l > restricciones.max_l:
                    cumple = False
                    motivo = f"Longitud ({l:.2f} m) > máx ({restricciones.max_l:.2f} m)"

                cand = DesignCandidate(
                    id=id_counter,
                    n=n,
                    d_e_mm=tubo.d_e * 1000.0,
                    espesor_mm=tubo.espesor * 1000.0,
                    d_i_mm=tubo.d_i * 1000.0,
                    l_m=round(l, 3),
                    q_w=round(res.q_final, 2),
                    ahorro_pct=round(res.ahorro_pct, 2),
                    delta_p_bar=round(res.delta_p_tubo_bar, 4),
                    delta_p_pa=round(res.delta_p_tubo_pa, 1),
                    masa_cu_kg=round(res.masa_cobre_kg, 3),
                    pct_llenado=round(res.pct_llenado, 1),
                    totalmente_sumergidos=res.totalmente_sumergidos,
                    ntu=round(res.ntu, 3),
                    eps_val=round(res.eps_val, 3),
                    tfs=round(res.tfs, 2),
                    mf=round(res.mf, 5),
                    factible=True,
                    cumple_restricciones=cumple,
                    motivo_descarte=motivo,
                    input_params=inp,
                )

                if cumple:
                    validos_list.append(cand)
                    if cand.q_w > mejor_q_combinacion:
                        mejor_q_combinacion = cand.q_w
                else:
                    descartados += 1

                # Comprobar cancelación o reportar progreso
                if callback_progreso is not None and evaluados % 5 == 0:
                    progreso = evaluados / total_combinaciones
                    debe_cancelar = callback_progreso(progreso, evaluados, len(validos_list), descartados)
                    if debe_cancelar:
                        return OptimizationResult(
                            total_evaluados=evaluados,
                            total_factibles=len(validos_list),
                            total_descartados=descartados,
                            candidatos_validos=validos_list,
                            cancelado=True,
                        )

            heatmap[str_n][str_de] = round(mejor_q_combinacion, 1)

    # 3. Cálculo de puntuación ponderada y clasificación de Pareto
    if validos_list:
        max_q = max(c.q_w for c in validos_list)
        min_q = min(c.q_w for c in validos_list)
        max_dp = max(c.delta_p_pa for c in validos_list)
        min_dp = min(c.delta_p_pa for c in validos_list)
        max_m = max(c.masa_cu_kg for c in validos_list)
        min_m = min(c.masa_cu_kg for c in validos_list)

        rango_q = max(max_q - min_q, 1.0)
        rango_dp = max(max_dp - min_dp, 1.0)
        rango_m = max(max_m - min_m, 0.01)

        for c in validos_list:
            norm_q = (c.q_w - min_q) / rango_q
            norm_dp = (c.delta_p_pa - min_dp) / rango_dp
            norm_m = (c.masa_cu_kg - min_m) / rango_m
            # Maximizar Q, minimizar delta_p y masa
            c.puntuacion_ponderada = round(
                pesos.peso_q * norm_q - pesos.peso_delta_p * norm_dp - pesos.peso_masa_cu * norm_m,
                4,
            )

        # Ordenar por puntuación ponderada descendente
        validos_list.sort(key=lambda x: x.puntuacion_ponderada, reverse=True)

        # 4. Cálculo del Frente de Pareto no dominado (Q max, dP min, Masa min)
        pareto_list: List[DesignCandidate] = []
        for c1 in validos_list:
            es_dominado = False
            for c2 in validos_list:
                if c1.id == c2.id:
                    continue
                # c2 domina a c1 si es al menos tan bueno en todo y estrictamente mejor en uno
                if (
                    c2.q_w >= c1.q_w
                    and c2.delta_p_pa <= c1.delta_p_pa
                    and c2.masa_cu_kg <= c1.masa_cu_kg
                    and (
                        c2.q_w > c1.q_w
                        or c2.delta_p_pa < c1.delta_p_pa
                        or c2.masa_cu_kg < c1.masa_cu_kg
                    )
                ):
                    es_dominado = True
                    break
            if not es_dominado:
                c1.es_pareto = True
                pareto_list.append(c1)

        mejor_diseno = validos_list[0] if validos_list else None
    else:
        pareto_list = []
        mejor_diseno = None

    return OptimizationResult(
        total_evaluados=evaluados,
        total_factibles=len(validos_list),
        total_descartados=descartados,
        candidatos_validos=validos_list,
        frente_pareto=pareto_list,
        mejor_diseno=mejor_diseno,
        heatmap_n_de_q=heatmap,
        cancelado=False,
    )

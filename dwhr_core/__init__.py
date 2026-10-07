"""
dwhr_core: Núcleo de cálculo científico y térmico para el recuperador de calor DWHR.
"""

from dwhr_core.water import agua, WaterProperties
from dwhr_core.hydraulics import manning_segmento, manning_residual, calcular_h_libre, SegmentGeometry
from dwhr_core.geometry import disposicion_tubos, calcular_h_star, verificar_viabilidad_tubos, TubeLayoutResult
from dwhr_core.convection import correlacion_nu, calcular_gtca, NusseltResult
from dwhr_core.heat_transfer import eps_ntu, calcular_perfil_axial, EpsNTUResult
from dwhr_core.models import SimulationInput, SimulationResult, IterationHistoryItem, WarningMessage
from dwhr_core.solver import simular_recuperador

__all__ = [
    "agua",
    "WaterProperties",
    "manning_segmento",
    "manning_residual",
    "calcular_h_libre",
    "SegmentGeometry",
    "disposicion_tubos",
    "calcular_h_star",
    "verificar_viabilidad_tubos",
    "TubeLayoutResult",
    "correlacion_nu",
    "calcular_gtca",
    "NusseltResult",
    "eps_ntu",
    "calcular_perfil_axial",
    "EpsNTUResult",
    "SimulationInput",
    "SimulationResult",
    "IterationHistoryItem",
    "WarningMessage",
    "simular_recuperador",
]

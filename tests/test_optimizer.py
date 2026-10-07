"""
Tests del módulo de optimización y barridos paramétricos.
"""

from dwhr_core import SimulationInput
from dwhr_core.optimizer import ejecutar_optimizacion, CATALOGO_TUBOS_COMERCIALES
from dwhr_core.sweeps import ejecutar_barrido_1d, ejecutar_analisis_tornado


def test_optimizacion_ejecucion():
    inp = SimulationInput()
    # Optimización reducida rápida para test
    res_opt = ejecutar_optimizacion(
        base_input=inp,
        n_min=2,
        n_max=4,
        l_min=0.4,
        l_max=0.8,
        l_pasos=3,
        tubos_seleccionados=CATALOGO_TUBOS_COMERCIALES[:2],
    )

    assert res_opt.total_evaluados > 0
    assert res_opt.total_factibles > 0
    assert len(res_opt.candidatos_validos) > 0
    assert res_opt.mejor_diseno is not None
    assert len(res_opt.frente_pareto) > 0


def test_barrido_1d_y_tornado():
    inp = SimulationInput()
    sweep = ejecutar_barrido_1d(inp, "l", 0.4, 0.8, pasos=5)
    assert len(sweep.valores) == 5
    assert len(sweep.q_w) == 5
    # Comprobar que Q crece al aumentar L
    assert sweep.q_w[-1] > sweep.q_w[0]

    tornado = ejecutar_analisis_tornado(inp, porcentaje_variacion=10.0)
    assert len(tornado) > 0
    # El primer elemento debe tener el rango mayor
    assert tornado[0].rango_q >= tornado[-1].rango_q

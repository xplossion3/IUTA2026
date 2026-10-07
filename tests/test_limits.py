"""
Tests de casos límite, errores físicos y geometrías no factibles.
"""

from dwhr_core import SimulationInput, simular_recuperador


def test_espesor_excesivo():
    # d_i <= 0
    inp = SimulationInput(d_e=0.006, espesor_tubo=0.0035)  # d_i = 6 - 7 = -1 mm
    res = simular_recuperador(inp)
    assert res.factible is False
    assert "Espesor" in res.mensaje_error


def test_temperaturas_incoherentes():
    # Tcal <= Tducha
    inp1 = SimulationInput(t_cal=40.0, t_ducha=40.0)
    res1 = simular_recuperador(inp1)
    assert res1.factible is False
    assert "caldera" in res1.mensaje_error

    # Tducha <= Tfe
    inp2 = SimulationInput(t_ducha=10.0, t_fe=10.0)
    res2 = simular_recuperador(inp2)
    assert res2.factible is False
    assert "consigna" in res2.mensaje_error


def test_demasiados_tubos_en_cuna():
    # N excesivo para el desagüe dado
    inp = SimulationInput(n=12, d_e=0.012, d_des=0.034)
    res = simular_recuperador(inp)
    assert res.factible is False
    assert "tubos" in res.mensaje_error.lower()

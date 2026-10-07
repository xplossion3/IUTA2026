"""
Tests de balance de masa y energía en diversas condiciones operativas.
"""

import pytest
from dwhr_core import SimulationInput, simular_recuperador


def test_balance_termico_y_valvula():
    # Probar con caudales y temperaturas variadas
    casos = [
        SimulationInput(v_ducha_lmin=8.0, t_ducha=38.0, config_flujo="contracorriente"),
        SimulationInput(v_ducha_lmin=15.0, t_ducha=42.0, config_flujo="contracorriente"),
        SimulationInput(v_ducha_lmin=12.0, t_ducha=40.0, config_flujo="equicorriente"),
        SimulationInput(l=1.2, n=3, d_e=0.008, config_flujo="contracorriente"),
    ]

    for inp in casos:
        res = simular_recuperador(inp)
        assert res.factible is True
        assert res.conv_ext is True
        # Discrepancia del balance térmico estricto (< 0.1 W)
        assert res.error_balance_term < 0.1
        # Discrepancia en la válvula mezcladora (< 0.005 K)
        assert res.error_valvula < 0.005
        # Comprobación de suma de caudales
        assert res.m_ducha == pytest.approx(res.mf + res.mc, rel=1e-5)
        # Comprobación de que Tfs > Tfe y Tcs < Tce
        assert res.tfs > inp.t_fe
        assert res.tcs < inp.t_ce

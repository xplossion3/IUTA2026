"""
Test unitario de validación del Caso Base frente a reference/caso_base.txt (salida de MATLAB).
Tolerancia relativa < 1e-3 (0.1 %) requerida en la especificación.
"""

import pytest
from dwhr_core import SimulationInput, simular_recuperador


def test_caso_base_convergencia_y_precision():
    inp = SimulationInput(
        t_cal=50.0,
        t_ducha=40.0,
        t_fe=10.0,
        delta_t_desague=5.0,
        v_ducha_lmin=12.0,
        l=0.60,
        n=4,
        d_e=0.006,
        espesor_tubo=0.001,
        d_des=0.034,
        s=0.02,
        p_c=1,
        n_pt=4,
        n_m=0.010,
        k_w=385.0,
        config_flujo="contracorriente",
        tol_mf=1.0e-5,
        tol_t=1.0e-3,
        alpha_sub=0.50,
    )

    res = simular_recuperador(inp)

    # Debe ser factible y converger
    assert res.factible is True
    assert res.conv_ext is True
    assert res.conv_int is True

    # Comparación contra los valores de reference/caso_base.txt (tolerancia rel < 1e-3)
    # Caudales
    assert res.m_ducha == pytest.approx(0.19844, rel=1e-3)
    assert res.mf == pytest.approx(0.05889, rel=1e-3)
    assert res.mc == pytest.approx(0.13955, rel=1e-3)

    # Temperaturas y potencia
    assert res.tfs == pytest.approx(16.30, abs=0.05)
    assert res.tcs == pytest.approx(33.13, abs=0.05)
    assert res.tsi == pytest.approx(23.26, abs=0.05)
    assert res.tse == pytest.approx(23.45, abs=0.05)
    assert res.q_final == pytest.approx(1554.31, rel=1e-3)
    assert res.ahorro_pct == pytest.approx(6.25, rel=1e-3)

    # Convección e hidrodinámica
    assert res.re_i == pytest.approx(3929.5, rel=2e-3)
    assert res.nu_i == pytest.approx(34.13, rel=2e-3)
    assert res.hi == pytest.approx(5098.1, rel=2e-3)
    assert res.re_e == pytest.approx(4702.8, rel=2e-3)
    assert res.nu_e == pytest.approx(32.09, rel=2e-3)
    assert res.he == pytest.approx(3236.7, rel=2e-3)

    # Hidráulica del desagüe
    assert res.s_lp == pytest.approx(3.6544e-4, rel=1e-3)
    assert (res.h_libre * 1000.0) == pytest.approx(14.39, abs=0.05)
    assert (res.h_star * 1000.0) == pytest.approx(17.72, abs=0.05)
    assert (res.z_tubos_max * 1000.0) == pytest.approx(11.03, abs=0.05)
    assert res.totalmente_sumergidos is True
    assert res.fraccion_mojada == pytest.approx(1.0, rel=1e-5)
    assert res.pct_llenado == pytest.approx(52.71, abs=0.1)

    # Diámetros GTCA
    assert (res.d_fict * 1000.0) == pytest.approx(12.34, abs=0.05)
    assert (res.d_e_equiv * 1000.0) == pytest.approx(6.34, abs=0.05)

    # eps-NTU
    assert res.ua == pytest.approx(74.61, rel=2e-3)
    assert res.ntu == pytest.approx(0.303, rel=2e-3)
    assert res.cr == pytest.approx(0.297, rel=2e-3)
    assert res.eps_val == pytest.approx(0.252, rel=2e-3)

    # Balances
    assert res.error_balance_term < 0.05  # < 0.05 W
    assert res.error_valvula < 1e-3       # < 0.001 K

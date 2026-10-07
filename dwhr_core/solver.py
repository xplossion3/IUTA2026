"""
Módulo del Solver termo-hidráulico de doble bucle anidado.
Portado fielmente de reference/V1_iteracion_anidada.m.
"""

import math
from typing import List
from dwhr_core.water import agua
from dwhr_core.hydraulics import calcular_h_libre, manning_segmento
from dwhr_core.geometry import (
    disposicion_tubos,
    calcular_h_star,
    verificar_viabilidad_tubos,
)
from dwhr_core.convection import correlacion_nu, calcular_gtca
from dwhr_core.heat_transfer import eps_ntu, calcular_perfil_axial
from dwhr_core.models import (
    SimulationInput,
    SimulationResult,
    IterationHistoryItem,
    WarningMessage,
)


def simular_recuperador(inp: SimulationInput) -> SimulationResult:
    """
    Ejecuta la simulación termo-hidráulica completa del recuperador de calor de ducha.

    Parámetros:
        inp: SimulationInput con geometría, condiciones operativas y opciones numéricas.

    Retorna:
        SimulationResult con todos los resultados térmicos, hidráulicos, balances y avisos.
    """
    # -------------------------------------------------------------------------
    # VALIDACIONES FÍSICAS PREVIAS
    # -------------------------------------------------------------------------
    if inp.d_i <= 0.0:
        return SimulationResult(
            factible=False,
            mensaje_error=f"Espesor de pared excesivo: d_i = d_e - 2*e = {inp.d_i*1000:.2f} mm <= 0.",
        )

    if inp.t_cal <= inp.t_ducha:
        return SimulationResult(
            factible=False,
            mensaje_error=f"Temperatura de caldera ({inp.t_cal}°C) debe ser estrictamente superior a la ducha ({inp.t_ducha}°C).",
        )

    if inp.t_ducha <= inp.t_fe:
        return SimulationResult(
            factible=False,
            mensaje_error=f"Temperatura de consigna en ducha ({inp.t_ducha}°C) debe ser mayor que el agua fría de red ({inp.t_fe}°C).",
        )

    if inp.t_ce <= inp.t_fe:
        return SimulationResult(
            factible=False,
            mensaje_error=f"Temperatura de entrada al desagüe Tce ({inp.t_ce}°C) debe ser mayor que el agua fría Tfe ({inp.t_fe}°C).",
        )

    viable_tubos, msg_tubos = verificar_viabilidad_tubos(inp.n, inp.d_e, inp.d_des)
    if not viable_tubos:
        return SimulationResult(
            factible=False,
            mensaje_error=msg_tubos,
        )

    # -------------------------------------------------------------------------
    # 3. CONDICIONES INICIALES Y CONVERSIÓN DE CAUDAL
    # -------------------------------------------------------------------------
    props_ducha = agua(inp.t_ducha)
    m_ducha = (inp.v_ducha_lmin / 60000.0) * props_ducha.rho  # [kg/s]

    # Estimaciones iniciales idénticas a MATLAB
    mf = m_ducha * 0.50
    tfs = inp.t_fe + 5.0
    tcs = inp.t_ce - 2.0
    tsi = (inp.t_fe + tfs) / 2.0
    tse = (inp.t_ce + tcs) / 2.0

    conv_ext = False
    iter_ext = 0
    historial: List[IterationHistoryItem] = []

    # Variables que persistirán al final
    q_rec = 0.0
    hi = 0.0
    he = 0.0
    re_i = 0.0
    re_e = 0.0
    nu_i = 0.0
    nu_e = 0.0
    f_i = 0.0
    f_e = 0.0
    reg_i = ""
    reg_e = ""
    s_lp = 0.0
    h_libre = 0.0
    h_star = 0.0
    pct_llenado = 0.0
    z_tubos_max = 0.0
    totalmente_sumergidos = False
    fraccion_mojada = 1.0
    x_tubos: List[float] = []
    y_tubos: List[float] = []
    d_fict = 0.0
    d_e_equiv = 0.0
    v_ext = 0.0
    ai = 0.0
    ae = 0.0
    ua = 0.0
    ntu = 0.0
    cr = 0.0
    c_min = 0.0
    c_max = 0.0
    eps_val = 0.0
    pf = props_ducha
    pc = props_ducha
    res_mf = 1.0
    iter_int_totales = 0
    conv_int = False

    # -------------------------------------------------------------------------
    # 4. ALGORITMO TERMO-HIDRÁULICO DE DOBLE BUCLE
    # -------------------------------------------------------------------------
    while not conv_ext and iter_ext < inp.max_iter_ext:
        iter_ext += 1
        conv_int = False
        iter_int = 0

        # PASO 3: Hipótesis iniciales de temperaturas en cada iteración exterior
        tfs = inp.t_fe
        tcs = inp.t_ce
        tf_m_init = (inp.t_fe + tfs) / 2.0
        tc_m_init = (inp.t_ce + tcs) / 2.0
        tsi = tf_m_init + 0.5 * (tc_m_init - tf_m_init)
        tse = tc_m_init - 0.5 * (tc_m_init - tf_m_init)

        # BUCLE INTERIOR
        while not conv_int and iter_int < inp.max_iter_int:
            iter_int += 1
            iter_int_totales += 1

            # Temperaturas medias de bulto
            tf_m = (inp.t_fe + tfs) / 2.0
            tc_m = (inp.t_ce + tcs) / 2.0

            pf = agua(tf_m)
            pc = agua(tc_m)

            # PASO 4: Coeficiente interior (hi)
            mf_tubo = mf / inp.n
            re_i = (4.0 * mf_tubo) / (math.pi * inp.d_i * pf.mu)
            p_si = agua(tsi)
            res_nu_i = correlacion_nu(re_i, pf.pr, p_si.pr, pf.mu, p_si.mu, inp.re_trans_sup)
            nu_i = res_nu_i.nu
            f_i = res_nu_i.f
            reg_i = res_nu_i.regimen
            hi = nu_i * pf.k / inp.d_i

            # PASO 5: Geometría de lámina libre SIN tubos (Manning)
            q_c = m_ducha / pc.rho
            h_libre, a_libre, _, _ = calcular_h_libre(inp.d_des, inp.n_m, inp.s, q_c)
            s_lp = a_libre

            # PASO 6: Altura h* con tubos sumergidos
            h_star, a_ocupada, pct_llenado = calcular_h_star(inp.n, inp.d_e, inp.d_des, s_lp, h_libre)

            layout = disposicion_tubos(inp.n, inp.d_e, inp.d_des, h_star)
            fraccion_mojada = layout.fraccion_mojada
            z_tubos_max = layout.z_tubos_max
            totalmente_sumergidos = layout.totalmente_sumergidos
            x_tubos = layout.x_tubos
            y_tubos = layout.y_tubos

            # PASO 7: Coeficiente de película exterior (he) - Formulación GTCA
            d_fict, d_e_equiv = calcular_gtca(s_lp, inp.d_e, inp.p_c, inp.n_pt)
            v_ext = q_c / s_lp if s_lp > 0 else 0.0
            re_e = pc.rho * v_ext * d_e_equiv / pc.mu if pc.mu > 0 else 0.0
            p_se = agua(tse)
            res_nu_e = correlacion_nu(re_e, pc.pr, p_se.pr, pc.mu, p_se.mu, inp.re_trans_sup)
            nu_e = res_nu_e.nu
            f_e = res_nu_e.f
            reg_e = res_nu_e.regimen
            he = nu_e * pc.k / d_e_equiv

            # PASO 8: Método eps-NTU
            ai = inp.n * math.pi * inp.d_i * inp.l
            ae = inp.n * math.pi * inp.d_e * inp.l * fraccion_mojada
            r_cond = math.log(inp.d_e / inp.d_i) / (2.0 * math.pi * inp.k_w * inp.l * inp.n)

            res_convec_i = 1.0 / (hi * ai) if (hi * ai) > 0 else 1e9
            res_convec_e = 1.0 / (he * ae) if (he * ae) > 0 else 1e9
            ua = 1.0 / (res_convec_i + r_cond + res_convec_e)

            c_f = mf * pf.cp
            c_c = m_ducha * pc.cp

            res_eps = eps_ntu(ua, c_f, c_c, inp.config_flujo)
            eps_val = res_eps.eps_val
            c_min = res_eps.c_min
            c_max = res_eps.c_max
            cr = res_eps.cr
            ntu = res_eps.ntu

            q_rec = eps_val * c_min * (inp.t_ce - inp.t_fe)
            tfs_calc = inp.t_fe + q_rec / c_f if c_f > 0 else inp.t_fe
            tcs_calc = inp.t_ce - q_rec / c_c if c_c > 0 else inp.t_ce

            # PASO 9: Temperaturas de pared
            tsi_calc = tf_m + q_rec / (hi * ai) if (hi * ai) > 0 else tsi
            tse_calc = tc_m - q_rec / (he * ae) if (he * ae) > 0 else tse

            # Residuos térmicos
            res_tfs = abs(tfs_calc - tfs)
            res_tcs = abs(tcs_calc - tcs)
            res_tsi = abs(tsi_calc - tsi)
            res_tse = abs(tse_calc - tse)
            max_res_t = max(res_tfs, res_tcs, res_tsi, res_tse)

            if max_res_t < inp.tol_t:
                conv_int = True
                tfs = tfs_calc
                tcs = tcs_calc
                tsi = tsi_calc
                tse = tse_calc
            else:
                tfs += inp.alpha_sub * (tfs_calc - tfs)
                tcs += inp.alpha_sub * (tcs_calc - tcs)
                tsi += inp.alpha_sub * (tsi_calc - tsi)
                tse += inp.alpha_sub * (tse_calc - tse)

        # PASO 10: Actualización de mf en bucle exterior
        denom_mf = inp.t_cal - tfs
        if denom_mf <= 0.0:
            denom_mf = 1e-6
        mf_calc = m_ducha * (inp.t_cal - inp.t_ducha) / denom_mf
        res_mf = abs(mf_calc - mf) / mf if mf > 0 else 1.0

        historial.append(
            IterationHistoryItem(
                iter_ext=iter_ext,
                iter_int=iter_int,
                mf=mf,
                tfs=tfs,
                tcs=tcs,
                tsi=tsi,
                tse=tse,
                q=q_rec,
                res_mf=res_mf,
            )
        )

        if res_mf < inp.tol_mf:
            conv_ext = True
            mf = mf_calc
        else:
            if inp.metodo_mf.lower() == "subrelajado":
                mf += inp.alpha_sub * (mf_calc - mf)
            else:
                mf = mf_calc

    # -------------------------------------------------------------------------
    # 5. BALANCES FINALES Y COMPROBACIONES
    # -------------------------------------------------------------------------
    mc = m_ducha - mf
    props_salida_fria = agua(tfs)
    vf_lmin = (mf / props_salida_fria.rho) * 60000.0
    vc_lmin = (mc / props_ducha.rho) * 60000.0
    fraccion_fria_pct = (mf / m_ducha) * 100.0

    q_demanda_ducha = m_ducha * props_ducha.cp * (inp.t_ducha - inp.t_fe)
    ahorro_pct = (q_rec / q_demanda_ducha) * 100.0 if q_demanda_ducha > 0 else 0.0

    # Discrepancias de balance
    q_cedido_caliente = m_ducha * pc.cp * (inp.t_ce - tcs)
    q_recibido_frio = mf * pf.cp * (tfs - inp.t_fe)
    error_balance_term = abs(q_cedido_caliente - q_recibido_frio)

    tducha_mezcla = (mc * inp.t_cal + mf * tfs) / m_ducha if m_ducha > 0 else inp.t_ducha
    error_valvula = abs(tducha_mezcla - inp.t_ducha)

    tsi_verif = ((inp.t_fe + tfs) / 2.0) + q_rec / (hi * ai) if (hi * ai) > 0 else tsi
    tse_verif = ((inp.t_ce + tcs) / 2.0) - q_rec / (he * ae) if (he * ae) > 0 else tse
    res_tsi_final = abs(tsi_verif - tsi)
    res_tse_final = abs(tse_verif - tse)

    # Velocidad interior por tubo
    area_flujo_tubo = math.pi * (inp.d_i**2) / 4.0
    v_i = (mf / inp.n) / (pf.rho * area_flujo_tubo) if (pf.rho * area_flujo_tubo) > 0 else 0.0

    # Extensiones: Pérdida de carga interior por tubo y masa de cobre
    delta_p_tubo_pa = f_i * (inp.l / inp.d_i) * (pf.rho * (v_i**2) / 2.0)
    delta_p_tubo_bar = delta_p_tubo_pa / 1.0e5
    densidad_cobre = 8960.0  # [kg/m³]
    volumen_cobre = inp.n * (math.pi * (inp.d_e**2 - inp.d_i**2) / 4.0) * inp.l
    masa_cobre_kg = densidad_cobre * volumen_cobre

    # Rendimientos decrecientes en longitud (longitud donde dEps/dL < 1% por 10 cm)
    # Evaluamos variando analíticamente L manteniendo las demás variables
    l_rendimientos = calcular_longitud_saturacion(inp, ua / inp.l if inp.l > 0 else 0.0, c_min, cr)

    # Perfil axial para gráficos
    x_axial, t_c_axial, t_f_axial = calcular_perfil_axial(
        l_total=inp.l,
        ua=ua,
        c_min=c_min,
        c_max=c_max,
        cr=cr,
        tce=inp.t_ce,
        tcs=tcs,
        tfe=inp.t_fe,
        tfs=tfs,
        config_flujo=inp.config_flujo,
    )

    # -------------------------------------------------------------------------
    # AVISOS Y DIAGNÓSTICOS (WARNINGS)
    # -------------------------------------------------------------------------
    warnings_list: List[WarningMessage] = []
    if not conv_ext:
        warnings_list.append(WarningMessage(
            severidad="warning",
            mensaje=f"El bucle exterior NO convergió tras alcanzar el límite de {inp.max_iter_ext} iteraciones."
        ))
    if not conv_int:
        warnings_list.append(WarningMessage(
            severidad="warning",
            mensaje=f"El bucle interior NO convergió tras alcanzar el límite de {inp.max_iter_int} iteraciones."
        ))
    if pct_llenado > 100.0 or (h_star > inp.d_des):
        warnings_list.append(WarningMessage(
            severidad="critical",
            mensaje=f"Porcentaje de llenado = {pct_llenado:.1f} % (> 100 %) o h* = {h_star*1000:.2f} mm > D_des = {inp.d_des*1000:.2f} mm. Desagüe bajo carga hidrostática."
        ))
    if ntu <= 0.0 or ntu > 10.0:
        warnings_list.append(WarningMessage(
            severidad="info",
            mensaje=f"NTU = {ntu:.3f} fuera del rango típico de diseño práctico (0 < NTU <= 10)."
        ))
    if reg_i == "Turbulento" and (re_i < 3000.0 or re_i > 5.0e6 or pf.pr < 0.5 or pf.pr > 2000.0):
        warnings_list.append(WarningMessage(
            severidad="info",
            mensaje="Reynolds/Prandtl interior fuera del rango ideal de Gnielinski (3000 <= Re <= 5e6, 0.5 <= Pr <= 2000)."
        ))
    if reg_e == "Turbulento" and (re_e < 3000.0 or re_e > 5.0e6 or pc.pr < 0.5 or pc.pr > 2000.0):
        warnings_list.append(WarningMessage(
            severidad="info",
            mensaje="Reynolds/Prandtl exterior fuera del rango ideal de Gnielinski (3000 <= Re <= 5e6, 0.5 <= Pr <= 2000)."
        ))

    return SimulationResult(
        factible=True,
        m_ducha=m_ducha,
        mf=mf,
        mc=mc,
        vf_lmin=vf_lmin,
        vc_lmin=vc_lmin,
        fraccion_fria_pct=fraccion_fria_pct,
        tfs=tfs,
        tcs=tcs,
        salto_frio=tfs - inp.t_fe,
        salto_caliente=inp.t_ce - tcs,
        tsi=tsi,
        tse=tse,
        q_final=q_rec,
        q_demanda_ducha=q_demanda_ducha,
        ahorro_pct=ahorro_pct,
        re_i=re_i,
        nu_i=nu_i,
        hi=hi,
        reg_i=reg_i,
        f_i=f_i,
        v_i=v_i,
        re_e=re_e,
        nu_e=nu_e,
        he=he,
        reg_e=reg_e,
        f_e=f_e,
        v_ext=v_ext,
        s_lp=s_lp,
        h_libre=h_libre,
        h_star=h_star,
        z_tubos_max=z_tubos_max,
        totalmente_sumergidos=totalmente_sumergidos,
        fraccion_mojada=fraccion_mojada,
        pct_llenado=pct_llenado,
        d_fict=d_fict,
        d_e_equiv=d_e_equiv,
        ai=ai,
        ae=ae,
        ua=ua,
        ntu=ntu,
        cr=cr,
        c_min=c_min,
        c_max=c_max,
        eps_val=eps_val,
        error_balance_term=error_balance_term,
        error_valvula=error_valvula,
        res_tsi_final=res_tsi_final,
        res_tse_final=res_tse_final,
        res_mf_final=res_mf,
        conv_ext=conv_ext,
        conv_int=conv_int,
        iter_ext_totales=iter_ext,
        iter_int_totales=iter_int_totales,
        delta_p_tubo_pa=delta_p_tubo_pa,
        delta_p_tubo_bar=delta_p_tubo_bar,
        masa_cobre_kg=masa_cobre_kg,
        l_rendimientos_decrecientes=l_rendimientos,
        historial=historial,
        x_axial=x_axial,
        t_c_axial=t_c_axial,
        t_f_axial=t_f_axial,
        x_tubos=x_tubos,
        y_tubos=y_tubos,
        warnings=warnings_list,
    )


def calcular_longitud_saturacion(
    inp: SimulationInput, ua_por_metro: float, c_min: float, cr: float, umbral_pct_10cm: float = 1.0
) -> float:
    """
    Determina la longitud L a partir de la cual la efectividad térmica sube menos de un umbral
    (por defecto 1 % por cada +10 cm = 0.1 m).
    """
    if ua_por_metro <= 0 or c_min <= 0:
        return inp.l

    delta_l = 0.10  # 10 cm
    umbral_derivada = (umbral_pct_10cm / 100.0) / delta_l  # [1/m]

    l_test = 0.10
    l_sat = inp.l
    while l_test <= 3.0:
        ua_test = ua_por_metro * l_test
        ntu_test = ua_test / c_min
        res_eps = eps_ntu(ua_test, c_min, c_min / cr if cr > 0 else c_min, inp.config_flujo)

        ua_next = ua_por_metro * (l_test + delta_l)
        res_eps_next = eps_ntu(ua_next, c_min, c_min / cr if cr > 0 else c_min, inp.config_flujo)

        derivada = (res_eps_next.eps_val - res_eps.eps_val) / delta_l
        if derivada < umbral_derivada:
            l_sat = l_test
            break
        l_test += 0.05

    return l_sat

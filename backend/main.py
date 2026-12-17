"""
Servidor API FastAPI para el simulador y optimizador termo-hidráulico DWHR.
"""

import asyncio
import io
import uuid
from typing import Any, Dict
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse

from dwhr_core.models import SimulationInput, SimulationResult
from dwhr_core.solver import simular_recuperador
from dwhr_core.optimizer import (
    CATALOGO_TUBOS_COMERCIALES,
    OptimizationConstraints,
    OptimizationWeights,
    ejecutar_optimizacion,
)
from dwhr_core.sweeps import ejecutar_barrido_1d, ejecutar_analisis_tornado
from backend.schemas import (
    SimulationInputPayload,
    SimulationResultPayload,
    OptimizeRequestPayload,
    Sweep1DRequestPayload,
    SensitivityRequestPayload,
)
from backend.pdf_report import generar_informe_pdf

app = FastAPI(
    title="DWHR Heat Exchanger API",
    description="API de simulación termo-hidráulica y optimización multiobjetivo de recuperadores de calor de ducha",
    version="1.0.0",
)

# Configuración de CORS para desarrollo y producción con React/Vite
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Estado de tareas asíncronas en segundo plano
active_tasks: Dict[str, Dict[str, Any]] = {}


def payload_to_input(payload: SimulationInputPayload) -> SimulationInput:
    """Convierte el schema de Pydantic al dataclass del núcleo dwhr_core."""
    return SimulationInput(
        t_cal=payload.t_cal,
        t_ducha=payload.t_ducha,
        t_fe=payload.t_fe,
        delta_t_desague=payload.delta_t_desague,
        v_ducha_lmin=payload.v_ducha_lmin,
        l=payload.l,
        n=payload.n,
        d_e=payload.d_e,
        espesor_tubo=payload.espesor_tubo,
        d_des=payload.d_des,
        s=payload.s,
        p_c=payload.p_c,
        n_pt=payload.n_pt or payload.n,
        n_m=payload.n_m,
        k_w=payload.k_w,
        config_flujo=payload.config_flujo,
        tol_mf=payload.tol_mf,
        tol_t=payload.tol_t,
        max_iter_ext=payload.max_iter_ext,
        max_iter_int=payload.max_iter_int,
        alpha_sub=payload.alpha_sub,
        metodo_mf=payload.metodo_mf,
        re_trans_sup=payload.re_trans_sup,
    )


@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": "DWHR Heat Exchanger Simulation & Optimization"}


@app.get("/api/catalog")
def get_catalog():
    """Retorna el catálogo normalizado de tuberías de cobre comerciales."""
    return [
        {
            "index": idx,
            "nombre": t.nombre,
            "d_e_mm": t.d_e * 1000.0,
            "espesor_mm": t.espesor * 1000.0,
            "d_i_mm": t.d_i * 1000.0,
        }
        for idx, t in enumerate(CATALOGO_TUBOS_COMERCIALES)
    ]


@app.post("/api/simulate", response_model=SimulationResultPayload)
def simulate_endpoint(payload: SimulationInputPayload):
    """Ejecuta una simulación termo-hidráulica completa con los parámetros suministrados."""
    inp = payload_to_input(payload)
    res = simular_recuperador(inp)

    # Conversión a dict compatible con SimulationResultPayload
    return SimulationResultPayload(
        factible=res.factible,
        mensaje_error=res.mensaje_error,
        m_ducha=res.m_ducha,
        mf=res.mf,
        mc=res.mc,
        vf_lmin=res.vf_lmin,
        vc_lmin=res.vc_lmin,
        fraccion_fria_pct=res.fraccion_fria_pct,
        tfs=res.tfs,
        tcs=res.tcs,
        salto_frio=res.salto_frio,
        salto_caliente=res.salto_caliente,
        tsi=res.tsi,
        tse=res.tse,
        q_final=res.q_final,
        q_demanda_ducha=res.q_demanda_ducha,
        ahorro_pct=res.ahorro_pct,
        re_i=res.re_i,
        nu_i=res.nu_i,
        hi=res.hi,
        reg_i=res.reg_i,
        f_i=res.f_i,
        v_i=res.v_i,
        re_e=res.re_e,
        nu_e=res.nu_e,
        he=res.he,
        reg_e=res.reg_e,
        f_e=res.f_e,
        v_ext=res.v_ext,
        s_lp=res.s_lp,
        h_libre=res.h_libre,
        h_star=res.h_star,
        z_tubos_max=res.z_tubos_max,
        totalmente_sumergidos=res.totalmente_sumergidos,
        fraccion_mojada=res.fraccion_mojada,
        pct_llenado=res.pct_llenado,
        d_fict=res.d_fict,
        d_e_equiv=res.d_e_equiv,
        ai=res.ai,
        ae=res.ae,
        ua=res.ua,
        ntu=res.ntu,
        cr=res.cr,
        c_min=res.c_min,
        c_max=res.c_max,
        eps_val=res.eps_val,
        error_balance_term=res.error_balance_term,
        error_valvula=res.error_valvula,
        res_tsi_final=res.res_tsi_final,
        res_tse_final=res.res_tse_final,
        res_mf_final=res.res_mf_final,
        conv_ext=res.conv_ext,
        conv_int=res.conv_int,
        iter_ext_totales=res.iter_ext_totales,
        iter_int_totales=res.iter_int_totales,
        delta_p_tubo_pa=res.delta_p_tubo_pa,
        delta_p_tubo_bar=res.delta_p_tubo_bar,
        masa_cobre_kg=res.masa_cobre_kg,
        l_rendimientos_decrecientes=res.l_rendimientos_decrecientes,
        historial=[
            {
                "iter_ext": item.iter_ext,
                "iter_int": item.iter_int,
                "mf": item.mf,
                "tfs": item.tfs,
                "tcs": item.tcs,
                "tsi": item.tsi,
                "tse": item.tse,
                "q": item.q,
                "res_mf": item.res_mf,
            }
            for item in res.historial
        ],
        x_axial=res.x_axial,
        t_c_axial=res.t_c_axial,
        t_f_axial=res.t_f_axial,
        x_tubos=res.x_tubos,
        y_tubos=res.y_tubos,
        warnings=[
            {"severidad": w.severidad, "mensaje": w.mensaje}
            for w in res.warnings
        ],
    )


@app.post("/api/optimize/sync")
def optimize_sync_endpoint(req: OptimizeRequestPayload):
    """Ejecuta la optimización de forma síncrona y retorna los resultados inmediatamente."""
    base_inp = payload_to_input(req.base_input)
    restr = OptimizationConstraints(
        max_pct_llenado=req.max_pct_llenado,
        max_delta_p_bar=req.max_delta_p_bar,
        requerir_sumergidos=req.requerir_sumergidos,
        max_ntu=req.max_ntu,
        max_l=req.max_l,
    )
    pesos = OptimizationWeights(
        peso_q=req.peso_q,
        peso_delta_p=req.peso_delta_p,
        peso_masa_cu=req.peso_masa_cu,
    )

    tubos = None
    if req.diametros_indices:
        tubos = [CATALOGO_TUBOS_COMERCIALES[i] for i in req.diametros_indices if i < len(CATALOGO_TUBOS_COMERCIALES)]

    res_opt = ejecutar_optimizacion(
        base_input=base_inp,
        n_min=req.n_min,
        n_max=req.n_max,
        l_min=req.l_min,
        l_max=req.l_max,
        l_pasos=req.l_pasos,
        tubos_seleccionados=tubos,
        restricciones=restr,
        pesos=pesos,
    )

    return {
        "total_evaluados": res_opt.total_evaluados,
        "total_factibles": res_opt.total_factibles,
        "total_descartados": res_opt.total_descartados,
        "candidatos": [
            {
                "id": c.id,
                "n": c.n,
                "d_e_mm": c.d_e_mm,
                "espesor_mm": c.espesor_mm,
                "d_i_mm": c.d_i_mm,
                "l_m": c.l_m,
                "q_w": c.q_w,
                "ahorro_pct": c.ahorro_pct,
                "delta_p_bar": c.delta_p_bar,
                "delta_p_pa": c.delta_p_pa,
                "masa_cu_kg": c.masa_cu_kg,
                "pct_llenado": c.pct_llenado,
                "totalmente_sumergidos": c.totalmente_sumergidos,
                "ntu": c.ntu,
                "eps_val": c.eps_val,
                "tfs": c.tfs,
                "mf": c.mf,
                "es_pareto": c.es_pareto,
                "puntuacion": c.puntuacion_ponderada,
            }
            for c in res_opt.candidatos_validos
        ],
        "pareto_ids": [c.id for c in res_opt.frente_pareto],
        "mejor_diseno_id": res_opt.mejor_diseno.id if res_opt.mejor_diseno else None,
        "heatmap": res_opt.heatmap_n_de_q,
    }


@app.post("/api/sweep/1d")
def sweep_1d_endpoint(req: Sweep1DRequestPayload):
    """Ejecuta un barrido paramétrico unidimensional."""
    base_inp = payload_to_input(req.base_input)
    res_sweep = ejecutar_barrido_1d(
        base_input=base_inp,
        variable=req.variable,
        min_val=req.min_val,
        max_val=req.max_val,
        pasos=req.pasos,
    )
    return {
        "variable": res_sweep.variable,
        "valores": res_sweep.valores,
        "q_w": res_sweep.q_w,
        "ahorro_pct": res_sweep.ahorro_pct,
        "eps_val": res_sweep.eps_val,
        "delta_p_bar": res_sweep.delta_p_bar,
        "h_star_mm": res_sweep.h_star_mm,
        "tfs": res_sweep.tfs,
    }


@app.post("/api/sensitivity/tornado")
def sensitivity_tornado_endpoint(req: SensitivityRequestPayload):
    """Ejecuta el análisis de sensibilidad tipo Tornado (±10%)."""
    base_inp = payload_to_input(req.base_input)
    items = ejecutar_analisis_tornado(base_inp, req.porcentaje)
    return [
        {
            "variable": item.variable,
            "nombre": item.nombre_legible,
            "valor_base": item.valor_base,
            "valor_bajo": item.valor_bajo,
            "valor_alto": item.valor_alto,
            "q_base": item.q_base,
            "q_bajo": item.q_bajo,
            "q_alto": item.q_alto,
            "delta_q_bajo": item.delta_q_bajo,
            "delta_q_alto": item.delta_q_alto,
            "rango_q": item.rango_q,
        }
        for item in items
    ]


@app.post("/api/export/pdf")
def export_pdf_endpoint(payload: SimulationInputPayload):
    """Genera y descarga un informe técnico en formato PDF con ReportLab."""
    inp = payload_to_input(payload)
    res = simular_recuperador(inp)
    pdf_buffer = generar_informe_pdf(inp, res)

    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=informe_recuperador_dwhr.pdf"},
    )

"""
Generador de informe técnico profesional en PDF mediante ReportLab.
"""

import io
from typing import Any
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from dwhr_core.models import SimulationInput, SimulationResult


def generar_informe_pdf(inp: SimulationInput, res: SimulationResult) -> io.BytesIO:
    """
    Genera un documento PDF estructurado y estilizado con los resultados de la simulación.
    Retorna un buffer en memoria BytesIO listo para descarga.
    """
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36,
    )

    styles = getSampleStyleSheet()

    # Estilos tipográficos personalizados
    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#0f172a"),  # slate-900
        alignment=0,
    )
    subtitle_style = ParagraphStyle(
        "DocSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#475569"),  # slate-600
    )
    h2_style = ParagraphStyle(
        "Heading2Custom",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#1e3a8a"),  # blue-900
        spaceBefore=10,
        spaceAfter=6,
    )
    cell_style = ParagraphStyle(
        "CellNormal",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#1e293b"),
    )
    cell_bold = ParagraphStyle(
        "CellBold",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#0f172a"),
    )

    elements = []

    # Cabecera institucional
    elements.append(Paragraph("Informe Técnico de Diseño Termo-Hidráulico (DWHR)", title_style))
    elements.append(Paragraph(
        "Recuperador de Calor de Aguas Grises de Ducha en Régimen de Lámina Libre | Modelo GTCA & ε-NTU",
        subtitle_style,
    ))
    elements.append(Spacer(1, 4))
    elements.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#2563eb"), spaceAfter=12))

    # Tarjetas KPI Principales
    kpi_data = [
        [
            Paragraph("<b>Potencia Recuperada</b>", cell_style),
            Paragraph("<b>Ahorro Térmico</b>", cell_style),
            Paragraph("<b>Salida Fría (Tfs)</b>", cell_style),
            Paragraph("<b>Efectividad (ε)</b>", cell_style),
            Paragraph("<b>Masa Cobre</b>", cell_style),
        ],
        [
            Paragraph(f"<b>{res.q_final:.1f} W</b>", ParagraphStyle("KPI1", parent=cell_bold, fontSize=12, textColor=colors.HexColor("#1e3a8a"))),
            Paragraph(f"<b>{res.ahorro_pct:.2f} %</b>", ParagraphStyle("KPI2", parent=cell_bold, fontSize=12, textColor=colors.HexColor("#047857"))),
            Paragraph(f"<b>{res.tfs:.2f} °C</b>", ParagraphStyle("KPI3", parent=cell_bold, fontSize=12, textColor=colors.HexColor("#2563eb"))),
            Paragraph(f"<b>{res.eps_val*100:.1f} %</b>", ParagraphStyle("KPI4", parent=cell_bold, fontSize=12)),
            Paragraph(f"<b>{res.masa_cobre_kg:.3f} kg</b>", ParagraphStyle("KPI5", parent=cell_bold, fontSize=12)),
        ],
    ]
    t_kpi = Table(kpi_data, colWidths=[105] * 5)
    t_kpi.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ("BOX", (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(t_kpi)
    elements.append(Spacer(1, 10))

    # 1. Parámetros de Entrada
    elements.append(Paragraph("1. Parámetros de Entrada del Diseño", h2_style))
    inputs_table_data = [
        [Paragraph("<b>Variable</b>", cell_bold), Paragraph("<b>Valor</b>", cell_bold), Paragraph("<b>Unidad</b>", cell_bold),
         Paragraph("<b>Variable</b>", cell_bold), Paragraph("<b>Valor</b>", cell_bold), Paragraph("<b>Unidad</b>", cell_bold)],
        [Paragraph("Longitud axial (L)", cell_style), Paragraph(f"{inp.l:.2f}", cell_style), Paragraph("m", cell_style),
         Paragraph("Temp. Caldera (Tcal)", cell_style), Paragraph(f"{inp.t_cal:.1f}", cell_style), Paragraph("°C", cell_style)],
        [Paragraph("Número de tubos (N)", cell_style), Paragraph(f"{inp.n}", cell_style), Paragraph("-", cell_style),
         Paragraph("Temp. Ducha (Tducha)", cell_style), Paragraph(f"{inp.t_ducha:.1f}", cell_style), Paragraph("°C", cell_style)],
        [Paragraph("Diámetro ext. tubo (de)", cell_style), Paragraph(f"{inp.d_e*1000:.1f}", cell_style), Paragraph("mm", cell_style),
         Paragraph("Temp. Red Fría (Tfe)", cell_style), Paragraph(f"{inp.t_fe:.1f}", cell_style), Paragraph("°C", cell_style)],
        [Paragraph("Espesor de pared (e)", cell_style), Paragraph(f"{inp.espesor_tubo*1000:.1f}", cell_style), Paragraph("mm", cell_style),
         Paragraph("Caída en desagüe (ΔT)", cell_style), Paragraph(f"{inp.delta_t_desague:.1f}", cell_style), Paragraph("°C", cell_style)],
        [Paragraph("Diámetro desagüe (D_des)", cell_style), Paragraph(f"{inp.d_des*1000:.1f}", cell_style), Paragraph("mm", cell_style),
         Paragraph("Caudal ducha (V_ducha)", cell_style), Paragraph(f"{inp.v_ducha_lmin:.1f}", cell_style), Paragraph("L/min", cell_style)],
        [Paragraph("Pendiente desagüe (S)", cell_style), Paragraph(f"{inp.s*100:.1f}", cell_style), Paragraph("%", cell_style),
         Paragraph("Configuración de flujo", cell_style), Paragraph(f"{inp.config_flujo.capitalize()}", cell_style), Paragraph("-", cell_style)],
    ]
    t_inputs = Table(inputs_table_data, colWidths=[120, 60, 50, 150, 90, 50])
    t_inputs.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    elements.append(t_inputs)
    elements.append(Spacer(1, 10))

    # 2. Resultados Termo-Hidráulicos
    elements.append(Paragraph("2. Resultados Numéricos de la Simulación", h2_style))
    results_table_data = [
        [Paragraph("<b>Subsistema</b>", cell_bold), Paragraph("<b>Magnitud</b>", cell_bold), Paragraph("<b>Valor Calculado</b>", cell_bold), Paragraph("<b>Unidad</b>", cell_bold)],
        [Paragraph("Válvula mezcladora", cell_style), Paragraph("Caudal frío de red (mf)", cell_style), Paragraph(f"{res.mf:.5f} ({res.vf_lmin:.2f} L/min)", cell_style), Paragraph("kg/s", cell_style)],
        [Paragraph("Válvula mezcladora", cell_style), Paragraph("Caudal caldera (mc)", cell_style), Paragraph(f"{res.mc:.5f} ({res.vc_lmin:.2f} L/min)", cell_style), Paragraph("kg/s", cell_style)],
        [Paragraph("Válvula mezcladora", cell_style), Paragraph("Fracción de agua precalentada", cell_style), Paragraph(f"{res.fraccion_fria_pct:.2f}", cell_style), Paragraph("%", cell_style)],
        [Paragraph("Térmico", cell_style), Paragraph("Temp. salida caliente (Tcs)", cell_style), Paragraph(f"{res.tcs:.2f}", cell_style), Paragraph("°C", cell_style)],
        [Paragraph("Térmico", cell_style), Paragraph("Temp. pared interior / exterior", cell_style), Paragraph(f"{res.tsi:.2f} / {res.tse:.2f}", cell_style), Paragraph("°C", cell_style)],
        [Paragraph("Térmico", cell_style), Paragraph("Coeficiente global (UA)", cell_style), Paragraph(f"{res.ua:.2f}", cell_style), Paragraph("W/K", cell_style)],
        [Paragraph("Térmico", cell_style), Paragraph("Número unidades transferencia (NTU)", cell_style), Paragraph(f"{res.ntu:.3f}", cell_style), Paragraph("-", cell_style)],
        [Paragraph("Convección interior", cell_style), Paragraph("Reynolds / Nusselt interior", cell_style), Paragraph(f"Re={res.re_i:.1f} | Nu={res.nu_i:.2f} [{res.reg_i}]", cell_style), Paragraph("-", cell_style)],
        [Paragraph("Convección interior", cell_style), Paragraph("Coef. película hi / Pérdida carga", cell_style), Paragraph(f"{res.hi:.1f} W/(m²K) | ΔP={res.delta_p_tubo_bar:.4f} bar", cell_style), Paragraph("-", cell_style)],
        [Paragraph("Convección exterior", cell_style), Paragraph("Reynolds / Nusselt exterior", cell_style), Paragraph(f"Re={res.re_e:.1f} | Nu={res.nu_e:.2f} [{res.reg_e}]", cell_style), Paragraph("-", cell_style)],
        [Paragraph("Convección exterior", cell_style), Paragraph("Coef. película exterior he", cell_style), Paragraph(f"{res.he:.1f}", cell_style), Paragraph("W/(m²·K)", cell_style)],
        [Paragraph("Hidráulica Manning", cell_style), Paragraph("Área libre de paso (Slp = A_libre)", cell_style), Paragraph(f"{res.s_lp*1e6:.2f}", cell_style), Paragraph("mm²", cell_style)],
        [Paragraph("Hidráulica Manning", cell_style), Paragraph("Calado sin tubos (h) / con tubos (h*)", cell_style), Paragraph(f"{res.h_libre*1000:.2f} / {res.h_star*1000:.2f}", cell_style), Paragraph("mm", cell_style)],
        [Paragraph("Hidráulica Manning", cell_style), Paragraph("Llenado sección / Estado tubos", cell_style), Paragraph(f"{res.pct_llenado:.1f}% | {'100% Sumergidos' if res.totalmente_sumergidos else 'Parcial'}", cell_style), Paragraph("-", cell_style)],
        [Paragraph("Formulación GTCA", cell_style), Paragraph("Diámetro ficticio D / Equivalente De", cell_style), Paragraph(f"{res.d_fict*1000:.2f} / {res.d_e_equiv*1000:.2f}", cell_style), Paragraph("mm", cell_style)],
    ]
    t_res = Table(results_table_data, colWidths=[120, 170, 180, 50])
    t_res.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 2.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
    ]))
    elements.append(t_res)
    elements.append(Spacer(1, 10))

    # 3. Verificaciones de Balances y Diagnósticos
    elements.append(Paragraph("3. Verificación de Balances y Convergencia", h2_style))
    verif_text = (
        f"<b>Discrepancia térmica fluidos:</b> {res.error_balance_term:.2e} W | "
        f"<b>Error válvula mezcladora:</b> {res.error_valvula:.2e} K | "
        f"<b>Residuo relativo mf:</b> {res.res_mf_final:.2e}<br/>"
        f"<b>Convergencia bucles:</b> Exterior = {'SÍ' if res.conv_ext else 'NO'} ({res.iter_ext_totales} iter.) | "
        f"Interior = {'SÍ' if res.conv_int else 'NO'} ({res.iter_int_totales} iter. acumuladas)"
    )
    elements.append(Paragraph(verif_text, cell_style))

    if res.warnings:
        elements.append(Spacer(1, 6))
        elements.append(Paragraph("<b>Diagnósticos y Avisos Emitidos:</b>", cell_bold))
        for w in res.warnings:
            color_badge = "#b91c1c" if w.severidad == "critical" else "#d97706" if w.severidad == "warning" else "#2563eb"
            elements.append(Paragraph(
                f"<font color='{color_badge}'><b>[{w.severidad.upper()}]</b></font> {w.mensaje}",
                cell_style,
            ))

    doc.build(elements)
    buffer.seek(0)
    return buffer

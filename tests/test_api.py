"""
Tests de integración para los endpoints de la API FastAPI.
"""

from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_catalog():
    res = client.get("/api/catalog")
    assert res.status_code == 200
    catalog = res.json()
    assert len(catalog) > 0
    assert catalog[0]["nombre"] == "6x1 mm"


def test_simulate_api():
    payload = {
        "t_cal": 50.0,
        "t_ducha": 40.0,
        "t_fe": 10.0,
        "delta_t_desague": 5.0,
        "v_ducha_lmin": 12.0,
        "l": 0.60,
        "n": 4,
        "d_e": 0.006,
        "espesor_tubo": 0.001,
        "d_des": 0.034,
        "s": 0.02,
    }
    res = client.post("/api/simulate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["factible"] is True
    assert abs(data["q_final"] - 1554.31) < 1.0
    assert abs(data["tfs"] - 16.30) < 0.05
    assert len(data["historial"]) > 0
    assert len(data["x_axial"]) > 0


def test_export_pdf_api():
    payload = {
        "t_cal": 50.0,
        "t_ducha": 40.0,
        "t_fe": 10.0,
        "delta_t_desague": 5.0,
        "v_ducha_lmin": 12.0,
        "l": 0.60,
        "n": 4,
        "d_e": 0.006,
        "espesor_tubo": 0.001,
        "d_des": 0.034,
        "s": 0.02,
    }
    res = client.post("/api/export/pdf", json=payload)
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert len(res.content) > 1000  # PDF generado correctamente

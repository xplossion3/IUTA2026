import type {
  SimulationInput,
  SimulationResult,
  CommercialTube,
  OptimizationResponse,
  Sweep1DResponse,
  TornadoItem,
} from './types';

const API_BASE = '/api';

export async function simulate(input: SimulationInput): Promise<SimulationResult> {
  const res = await fetch(`${API_BASE}/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Error en el servidor: ${res.statusText}`);
  }
  return res.json();
}

export async function getCatalog(): Promise<CommercialTube[]> {
  const res = await fetch(`${API_BASE}/catalog`);
  if (!res.ok) {
    throw new Error('Error al obtener el catálogo');
  }
  return res.json();
}

export async function optimizeSync(payload: any): Promise<OptimizationResponse> {
  const res = await fetch(`${API_BASE}/optimize/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Error en la optimización: ${res.statusText}`);
  }
  return res.json();
}

export async function sweep1D(payload: any): Promise<Sweep1DResponse> {
  const res = await fetch(`${API_BASE}/sweep/1d`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Error en el barrido: ${res.statusText}`);
  }
  return res.json();
}

export async function sensitivityTornado(input: SimulationInput): Promise<TornadoItem[]> {
  const res = await fetch(`${API_BASE}/sensitivity/tornado`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base_input: input, porcentaje: 10.0 }),
  });
  if (!res.ok) {
    throw new Error(`Error en el análisis de sensibilidad: ${res.statusText}`);
  }
  return res.json();
}

export async function downloadReportPdf(input: SimulationInput): Promise<void> {
  const res = await fetch(`${API_BASE}/export/pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error('Error al generar el informe en PDF');
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `informe_recuperador_DWHR_L${input.l.toFixed(2)}m_N${input.n}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

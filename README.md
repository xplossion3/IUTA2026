# Simulador y Optimizador Termo-Hidráulico DWHR (Drain Water Heat Recovery)

Aplicación profesional de ingeniería térmica y diseño interactivo para la simulación, análisis de sensibilidad y optimización multiobjetivo de recuperadores de calor de agua de ducha en desagüe horizontal.

El núcleo de cálculo matemático reproduce **fielmente y al milímetro** el modelo de transferencia de calor y mecánica de fluidos desarrollado en MATLAB (`reference/V1_iteracion_anidada.m`), desacoplado de la interfaz y con verificación numérica rigurosa.

---

## 🏗️ Arquitectura del Sistema

```
IUTA 2026/
├── dwhr_core/                    # Núcleo de cálculo científico en Python puro (NumPy, SciPy)
│   ├── water.py                  # Propiedades termofísicas del agua (IAPWS, Vogel, Tanaka)
│   ├── hydraulics.py             # Hidráulica de Manning para sección circular parcialmente llena
│   ├── geometry.py               # Disposición de tubos en cuna radial, inmersión y calado h*
│   ├── convection.py             # Gnielinski, Petukhov, Sieder-Tate y formulación GTCA
│   ├── heat_transfer.py          # Método ε-NTU y perfiles analíticos axiales de temperatura
│   ├── solver.py                 # Algoritmo de doble bucle anidado (válvula y temperaturas)
│   ├── optimizer.py              # Algoritmo de optimización multiobjetivo y Frente de Pareto 3D
│   ├── sweeps.py                 # Barridos paramétricos 1D y análisis de sensibilidad Tornado
│   └── models.py                 # Dataclasses fuertemente tipadas de entrada/salida
│
├── backend/                      # API REST en FastAPI
│   ├── main.py                   # Enpoints: simulación, optimización, barridos, sensibilidad y PDF
│   ├── schemas.py                # Validación estricta con Pydantic v2
│   └── pdf_report.py             # Generación de informe técnico oficial en PDF (ReportLab)
│
├── frontend/                     # Aplicación web SPA (React 19 + TypeScript + Vite + Tailwind)
│   ├── src/
│   │   ├── components/
│   │   │   ├── DrainCrossSection.tsx   # Visualización 2D Canvas en tiempo real de la sección transversal
│   │   │   ├── InteractivePlots.tsx    # Gráficas interactivas de convergencia y perfiles (Plotly)
│   │   │   ├── Sidebar.tsx             # Panel de controles, sliders y validaciones geométricas
│   │   │   ├── SimulationTab.tsx       # KPIs, tablas de balance completas y exportación CSV
│   │   │   ├── OptimizationTab.tsx     # Frente de Pareto 3D, catálogo de tubos comerciales y mapa de calor
│   │   │   └── ToolsTab.tsx            # Barridos 1D, comparador de 4 diseños, Tornado ±10% y gestión de escenarios
│   │   ├── App.tsx                     # Orquestador principal, debounce y modo claro/oscuro
│   │   ├── types.ts                    # Tipado TypeScript compartido
│   │   └── api.ts                      # Cliente HTTP para la API FastAPI
│   └── package.json
│
├── tests/                        # Batería de pruebas automatizadas (11 tests unitarios e integración)
│   ├── test_base_case.py         # Comparación contra caso_base.txt de MATLAB (< 0.05% tolerancia)
│   ├── test_balances.py          # Verificación de conservación de energía y balance de válvula
│   ├── test_limits.py            # Casos asintóticos y geometrías extremas
│   ├── test_optimizer.py         # Validación del filtro de Pareto y restricciones
│   └── test_api.py               # Verificación integral de todos los endpoints de FastAPI
│
├── reference/                    # Códigos de referencia originales y archivos de salida
│   ├── V1_iteracion_anidada.m    # Script de referencia original de MATLAB
│   └── caso_base.txt             # Salida textual oficial generada por MATLAB para el caso base
└── requirements.txt              # Dependencias de Python
```

---

## 🎯 Verificación Numérica vs. MATLAB (`reference/caso_base.txt`)

Todos los cálculos del núcleo de Python fueron validados contra la ejecución real de `V1_iteracion_anidada.m` en MATLAB con las condiciones de diseño estándar:

| Variable | Descripción | MATLAB (`caso_base.txt`) | Python (`dwhr_core`) | Error Relativo |
| :--- | :--- | :---: | :---: | :---: |
| **$Q$** | Potencia térmica recuperada | **$1554.31\text{ W}$** | **$1554.32\text{ W}$** | $< 0.001\,\%$ |
| **$T_{fs}$** | Temp. salida agua precalentada | **$16.30\text{ }^\circ\text{C}$** | **$16.30\text{ }^\circ\text{C}$** | $0.000\,\%$ |
| **$T_{cs}$** | Temp. salida agua en desagüe | **$33.13\text{ }^\circ\text{C}$** | **$33.13\text{ }^\circ\text{C}$** | $0.000\,\%$ |
| **$\dot{m}_f$** | Caudal frío de red por tubos | **$0.05889\text{ kg/s}$** | **$0.05889\text{ kg/s}$** | $0.000\,\%$ |
| **$\dot{m}_c$** | Caudal caliente de caldera | **$0.13955\text{ kg/s}$** | **$0.13955\text{ kg/s}$** | $0.000\,\%$ |
| **$h^*$** | Calado del agua con tubos | **$17.72\text{ mm}$** | **$17.72\text{ mm}$** | $0.000\,\%$ |
| **$h_{\text{libre}}$** | Calado libre sin tubos | **$14.39\text{ mm}$** | **$14.39\text{ mm}$** | $0.000\,\%$ |
| **$\varepsilon$** | Efectividad del intercambiador | **$25.21\,\%$** | **$25.21\,\%$** | $0.000\,\%$ |
| **$UA$** | Coeficiente global de transferencia | **$74.6\text{ W/K}$** | **$74.6\text{ W/K}$** | $0.000\,\%$ |
| **$Re_i$** | Reynolds interior por tubo | **$3929.5$** | **$3929.5$** | $0.000\,\%$ |
| **$Re_e$** | Reynolds exterior (GTCA) | **$4702.8$** | **$4702.8$** | $0.000\,\%$ |
| **$h_i$** | Coeficiente película interior | **$5098.1\text{ W/m}^2\text{K}$** | **$5098.1\text{ W/m}^2\text{K}$** | $0.000\,\%$ |
| **$h_e$** | Coeficiente película exterior | **$3236.7\text{ W/m}^2\text{K}$** | **$3236.7\text{ W/m}^2\text{K}$** | $0.000\,\%$ |

---

## 🚀 Guía de Instalación y Puesta en Marcha

### Prerrequisitos
- **Python 3.10+**
- **Node.js 18+** y **npm**

### 1. Backend (Python + FastAPI)

1. Crear y activar un entorno virtual (opcional pero recomendado):
   ```bash
   python -m venv .venv
   # En Windows:
   .venv\Scripts\activate
   # En Linux/macOS:
   source .venv/bin/activate
   ```

2. Instalar dependencias:
   ```bash
   pip install -r requirements.txt
   ```

3. Iniciar el servidor API de FastAPI:
   ```bash
   python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
   ```
   *La API estará disponible en `http://127.0.0.1:8000` y la documentación interactiva OpenAPI/Swagger en `http://127.0.0.1:8000/docs`.*

### 2. Frontend (React + Vite + TypeScript)

1. Acceder al directorio frontend e instalar dependencias:
   ```bash
   cd frontend
   npm install
   ```

2. Iniciar el servidor de desarrollo Vite:
   ```bash
   npm run dev -- --host 127.0.0.1 --port 5173
   ```
   *Abrir en el navegador: [http://127.0.0.1:5173](http://127.0.0.1:5173)*

3. Para compilar el paquete optimizado de producción:
   ```bash
   npm run build
   ```

### 3. Ejecución de la Batería de Tests

Para verificar la integridad matemática y física de todo el sistema:
```bash
python -m pytest tests/ -v
```

---

## 🔬 Módulos Principales de la Aplicación

### 1. Pestaña de Simulación Termo-Hidráulica
- **Tarjetas KPI**: Potencia recuperada $Q$, ahorro energético relativo de ducha $\%$, temperatura precalentada $T_{fs}$, caudal frío $m_f$, efectividad $\varepsilon$ y coeficiente global $UA$.
- **Corte Transversal 2D Interactivo**: Dibujado dinámico en Canvas del desagüe circular, lámina de agua libre $h_{\text{libre}}$, lámina incrementada $h^*$, y disposición geométrica radial exacta de los $N$ tubos de cobre con cálculo de sumergencia.
- **Gráficas de Simulación**:
  1. Convergencia del bucle exterior de caudal frío $m_f$ y residuo relativo por iteración.
  2. Evolución de temperaturas de corrientes y paredes interiores/exteriores.
  3. Perfil analítico longitudinal $T(x)$ para corrientes caliente y fría.
- **Tablas de Ingeniería**: Reproducción estructurada de las 6 secciones de consola de MATLAB con balance de caudales, regímenes convectivos, hidráulica y verificación de residuos.

### 2. Pestaña de Optimización Multiobjetivo
- **Catálogo Comercial de Cobre**: Selección interactiva de tuberías normalizadas (desde $6\times1\text{ mm}$ hasta $18\times1\text{ mm}$).
- **Filtro de Pareto Tridimensional**: Análisis simultáneo entre Maximizar Potencia $Q$, Minimizar Pérdida de Carga $\Delta P$ y Minimizar Masa de Cobre utilizado.
- **Visualización 3D y Mapa de Calor**: Gráfica de dispersión 3D con resaltado de la frontera de Pareto y matriz de calor $N$ vs Diámetro exterior.
- **Inyección Inmediata**: Botón "Cargar en Simulación" para inspeccionar cualquier candidato óptimo seleccionado.

### 3. Pestaña de Herramientas de Análisis
- **Barridos Paramétricos 1D**: Análisis de sensibilidad univariable ($L$, $N$, $S$, $V_{\text{ducha}}$, $T_{fe}$) para detectar rendimientos decrecientes y saturación de intercambio térmico.
- **Comparador Multidiseño**: Comparación paralela de hasta 4 configuraciones con cálculo de incrementos relativos ($\Delta\%$) frente al diseño base.
- **Diagrama de Tornado ($\pm10\%$)**: Análisis de perturbación local para jerarquizar qué parámetros dominan el comportamiento térmico del recuperador.
- **Gestión de Escenarios y Descarga PDF**: Guardado/carga de archivos `.json` y generación con ReportLab de una memoria técnica formal en PDF.

import React, { useEffect, useRef } from 'react';

interface DrainCrossSectionProps {
  dDesMm: number;
  n: number;
  deMm: number;
  diMm: number;
  hMm: number;
  hStarMm: number;
  xTubosM: number[];
  yTubosM: number[];
  totalmenteSumergidos: boolean;
  pctLlenado: number;
}

export const DrainCrossSection: React.FC<DrainCrossSectionProps> = ({
  dDesMm,
  n,
  deMm,
  diMm,
  hMm,
  hStarMm,
  xTubosM,
  yTubosM,
  totalmenteSumergidos,
  pctLlenado,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Dimensiones lógicas
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const centerX = width / 2;
    const centerY = height / 2;

    // Escala: radio del desagüe ocupa el 72% del espacio disponible
    const rDesMm = dDesMm / 2;
    const scale = (Math.min(width, height) * 0.38) / rDesMm; // px por mm

    const rDesPx = rDesMm * scale;
    const hStarPx = hStarMm * scale;
    const hLibrePx = hMm * scale;

    // 1. Trazar fondo de tubería de PVC
    ctx.beginPath();
    ctx.arc(centerX, centerY, rDesPx, 0, 2 * Math.PI);
    ctx.fillStyle = '#f8fafc'; // slate-50
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#64748b'; // slate-500 (pared de PVC)
    ctx.stroke();

    // 2. Trazar el agua hasta la altura h* (lámina libre con tubos)
    if (hStarMm > 0) {
      ctx.save();
      // Clip al círculo interior del desagüe
      ctx.beginPath();
      ctx.arc(centerX, centerY, rDesPx, 0, 2 * Math.PI);
      ctx.clip();

      const yWaterLevel = centerY + rDesPx - hStarPx;

      ctx.fillStyle = 'rgba(59, 130, 246, 0.45)'; // blue-500 transparente
      ctx.fillRect(centerX - rDesPx, yWaterLevel, 2 * rDesPx, hStarPx);

      // Línea de la superficie libre h*
      ctx.beginPath();
      ctx.moveTo(centerX - rDesPx, yWaterLevel);
      ctx.lineTo(centerX + rDesPx, yWaterLevel);
      ctx.strokeStyle = '#2563eb'; // blue-600
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Línea discontinua para h_libre (sin tubos)
      const yLibreLevel = centerY + rDesPx - hLibrePx;
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(centerX - rDesPx, yLibreLevel);
      ctx.lineTo(centerX + rDesPx, yLibreLevel);
      ctx.strokeStyle = '#0284c7'; // sky-600
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    }

    // 3. Dibujar los N tubos de cobre en sus posiciones radiales
    const rTuboExtPx = (deMm / 2) * scale;
    const rTuboIntPx = (diMm / 2) * scale;

    for (let i = 0; i < n; i++) {
      const xm = xTubosM && xTubosM[i] !== undefined ? xTubosM[i] * 1000 : 0;
      const ym = yTubosM && yTubosM[i] !== undefined ? yTubosM[i] * 1000 : 0;

      // Coordenadas en canvas: el fondo en MATLAB es y = -R_des
      // En canvas: centerY es (0,0), hacia abajo es +Y
      const px = centerX + xm * scale;
      const py = centerY - ym * scale; // Invertir Y para que arriba sea positivo

      // Pared exterior de cobre (aro exterior)
      ctx.beginPath();
      ctx.arc(px, py, rTuboExtPx, 0, 2 * Math.PI);
      ctx.fillStyle = '#f59e0b'; // amber-500 (cobre exterior)
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#b45309'; // amber-700
      ctx.stroke();

      // Interior del tubo por donde circula el agua fría (azul claro)
      ctx.beginPath();
      ctx.arc(px, py, rTuboIntPx, 0, 2 * Math.PI);
      ctx.fillStyle = '#93c5fd'; // blue-300 (agua fría interior)
      ctx.fill();
      ctx.strokeStyle = '#1e3a8a'; // blue-900
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 4. Marcadores de cotas y etiquetas
    ctx.fillStyle = '#334155'; // slate-700
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';

    // Cota de h*
    const yStar = centerY + rDesPx - hStarPx;
    ctx.fillStyle = '#1e3a8a';
    ctx.fillText(`h* = ${hStarMm.toFixed(1)} mm`, centerX, yStar - 6);

    // Diámetro desagüe
    ctx.fillStyle = '#475569';
    ctx.fillText(`Øint = ${dDesMm.toFixed(0)} mm`, centerX, centerY + rDesPx + 16);
  }, [dDesMm, n, deMm, diMm, hMm, hStarMm, xTubosM, yTubosM]);

  return (
    <div className="flex flex-col items-center bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
      <div className="flex justify-between items-center w-full mb-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Sección Transversal Dinámica
        </span>
        <span
          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
            totalmenteSumergidos
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
          }`}
        >
          {totalmenteSumergidos ? 'Tubos 100% sumergidos' : 'Sumergencia parcial'}
        </span>
      </div>

      <div className="relative">
        <canvas
          ref={canvasRef}
          width={280}
          height={280}
          className="rounded-lg border border-slate-100 dark:border-slate-800/60"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 w-full mt-3 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
        <div>
          <span className="text-slate-400">Llenado:</span>{' '}
          <strong className="text-slate-800 dark:text-slate-200">{pctLlenado.toFixed(1)}%</strong>
        </div>
        <div>
          <span className="text-slate-400">Calado libre h:</span>{' '}
          <strong className="text-slate-800 dark:text-slate-200">{hMm.toFixed(1)} mm</strong>
        </div>
        <div>
          <span className="text-slate-400">Calado con tubos h*:</span>{' '}
          <strong className="text-blue-600 dark:text-blue-400">{hStarMm.toFixed(1)} mm</strong>
        </div>
        <div>
          <span className="text-slate-400">Tubos:</span>{' '}
          <strong className="text-amber-600 dark:text-amber-400">{n} × Ø{deMm} mm</strong>
        </div>
      </div>
    </div>
  );
};

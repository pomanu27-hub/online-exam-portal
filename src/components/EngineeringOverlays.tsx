'use client';

import React, { useEffect, useRef } from 'react';

interface EngineeringOverlaysProps {
  reducedMotion?: boolean;
  subtle?: boolean;
}

/**
 * Renders subtle peripheral 3D CAD wireframes (via HTML5 canvas), mechanical gears,
 * structural bridge truss & skyscraper blueprints, fluid streamlines, circuit schematic,
 * molecular bond lattice, and mathematical equations without obstructing campus photography.
 */
export default function EngineeringOverlays({
  reducedMotion = false,
  subtle = false,
}: EngineeringOverlaysProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let angleX = 0.4;
    let angleY = 0.7;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    // 3D Polyhedron geometries positioned in screen corners
    const cubeVerts = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ];
    const cubeEdges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
      [0, 2], [4, 6], // diagonal CAD truss bracing
    ];

    const octVerts = [
      [0, 1.35, 0], [0, -1.35, 0],
      [1.1, 0, 0], [-1.1, 0, 0],
      [0, 0, 1.1], [0, 0, -1.1],
    ];
    const octEdges = [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2],
    ];

    const projectModel = (
      verts: number[][],
      edges: number[][],
      cx: number,
      cy: number,
      scale: number,
      rx: number,
      ry: number,
      strokeColor: string
    ) => {
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);

      const projected = verts.map(([x, y, z]) => {
        // Rotate Y
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;
        // Rotate X
        const y2 = y * cosX - z1 * sinX;
        const z2 = y * sinX + z1 * cosX;
        const perspective = 3.2 / (3.2 - z2 * 0.65);
        return [cx + x1 * scale * perspective, cy + y2 * scale * perspective];
      });

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const [a, b] of edges) {
        ctx.moveTo(projected[a][0], projected[a][1]);
        ctx.lineTo(projected[b][0], projected[b][1]);
      }
      ctx.stroke();

      ctx.fillStyle = strokeColor;
      for (const [px, py] of projected) {
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawFrame = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const strokeAlpha = subtle ? 0.16 : 0.28;
      // Top-right 3D CAD Truss Cube
      projectModel(
        cubeVerts,
        cubeEdges,
        w > 768 ? w - 125 : w - 65,
        w > 768 ? 135 : 90,
        w > 768 ? 46 : 28,
        angleX,
        angleY,
        `rgba(56, 189, 248, ${strokeAlpha})`
      );

      // Bottom-left 3D Octahedral Crystal Lattice
      projectModel(
        octVerts,
        octEdges,
        w > 768 ? 120 : 62,
        h - (w > 768 ? 135 : 95),
        w > 768 ? 44 : 26,
        -angleX * 0.85,
        angleY * 1.15,
        `rgba(129, 140, 248, ${strokeAlpha})`
      );

      if (!reducedMotion) {
        angleX += 0.0045;
        angleY += 0.007;
        animId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion, subtle]);

  const opacityClass = subtle ? 'opacity-30' : 'opacity-55';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${opacityClass}`}
    >
      {/* Subtle Blueprint Coordinate Grid */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56, 189, 248, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.06) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Real-time 3D CAD & Lattice Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Top-Left: Suspension Bridge & Skyscraper Structural Blueprint */}
      <svg
        viewBox="0 0 360 150"
        className="hidden sm:block absolute top-14 left-6 w-64 md:w-80 text-cyan-300/35"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      >
        {/* Bridge Deck & Towers */}
        <line x1="10" y1="120" x2="250" y2="120" />
        <line x1="10" y1="127" x2="250" y2="127" strokeDasharray="3 3" />
        <rect x="65" y="42" width="8" height="78" />
        <rect x="180" y="42" width="8" height="78" />
        {/* Suspension Parabolic Cables */}
        <path d="M12 120 Q38 80 69 42 Q126 112 184 42 Q215 80 246 120" />
        {Array.from({ length: 11 }).map((_, idx) => {
          const x = 82 + idx * 9;
          return <line key={idx} x1={x} y1="78" x2={x} y2="120" strokeOpacity="0.6" />;
        })}
        {/* Skyscraper Wireframe */}
        <rect x="275" y="25" width="42" height="102" />
        <line x1="275" y1="45" x2="317" y2="45" />
        <line x1="275" y1="65" x2="317" y2="65" />
        <line x1="275" y1="85" x2="317" y2="85" />
        <line x1="275" y1="105" x2="317" y2="105" />
        <line x1="296" y1="12" x2="296" y2="25" />
        <line x1="275" y1="45" x2="317" y2="65" strokeOpacity="0.45" />
        <line x1="317" y1="45" x2="275" y2="65" strokeOpacity="0.45" />
        <text x="14" y="22" fill="currentColor" stroke="none" fontSize="9" fontFamily="monospace">
          CAD-STRUCT // TRUSS &amp; ELEVATION 1:500
        </text>
      </svg>

      {/* Top-Left Equations */}
      <div className="hidden lg:flex flex-col gap-1.5 absolute top-52 left-8 text-[11px] font-mono text-cyan-200/35">
        <span>∇ × E = −∂B/∂t</span>
        <span>σ = (M · y) / I</span>
        <span>ρ(∂u/∂t + u·∇u) = −∇p + μ∇²u</span>
      </div>

      {/* Bottom-Right: Mechanical Interlocking Gears + Circuit Traces */}
      <div className="hidden sm:flex items-center gap-2 absolute bottom-16 right-8 text-sky-300/30">
        <svg
          viewBox="0 0 100 100"
          className={`w-20 h-20 ${reducedMotion ? '' : 'animate-spin-slow'}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="50" cy="50" r="24" />
          <circle cx="50" cy="50" r="10" />
          {Array.from({ length: 12 }).map((_, i) => (
            <rect
              key={i}
              x="46"
              y="12"
              width="8"
              height="10"
              transform={`rotate(${i * 30} 50 50)`}
            />
          ))}
        </svg>

        <svg
          viewBox="0 0 100 100"
          className={`w-14 h-14 -ml-5 mt-8 ${reducedMotion ? '' : 'animate-spin-reverse-slow'}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="50" cy="50" r="20" />
          <circle cx="50" cy="50" r="7" />
          {Array.from({ length: 8 }).map((_, i) => (
            <rect
              key={i}
              x="45"
              y="14"
              width="10"
              height="10"
              transform={`rotate(${i * 45} 50 50)`}
            />
          ))}
        </svg>
      </div>

      {/* Mid-Right: Circuit Schematic + Molecular Ring + Formulas */}
      <div className="hidden lg:flex flex-col items-end gap-3 absolute top-56 right-8 text-indigo-200/35 font-mono text-[11px]">
        <svg viewBox="0 0 160 55" className="w-40" fill="none" stroke="currentColor" strokeWidth="1.4">
          <path d="M5 28 H32 L38 18 L46 38 L54 18 L62 38 L68 28 H98" />
          <rect x="98" y="16" width="24" height="24" rx="3" />
          <path d="M122 28 H155" />
          <circle cx="20" cy="28" r="2.5" fill="currentColor" />
          <circle cx="145" cy="28" r="2.5" fill="currentColor" />
        </svg>
        <svg viewBox="0 0 80 70" className="w-16" fill="none" stroke="currentColor" strokeWidth="1.4">
          <polygon points="40,10 62,22 62,48 40,60 18,48 18,22" />
          <circle cx="40" cy="35" r="12" strokeDasharray="3 3" />
          <line x1="40" y1="10" x2="40" y2="2" />
          <line x1="62" y1="22" x2="72" y2="16" />
        </svg>
        <span>e^(iπ) + 1 = 0  •  V = I·R</span>
      </div>

      {/* Bottom: Fluid Mechanics Laminar/Wave Streamlines */}
      <svg
        viewBox="0 0 1200 110"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-24 text-cyan-400/25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      >
        <path d="M0 70 Q 150 30, 300 70 T 600 70 T 900 70 T 1200 70" />
        <path d="M0 84 Q 150 50, 300 84 T 600 84 T 900 84 T 1200 84" strokeOpacity="0.6" />
        <path d="M0 54 Q 150 14, 300 54 T 600 54 T 900 54 T 1200 54" strokeDasharray="6 6" />
      </svg>
    </div>
  );
}

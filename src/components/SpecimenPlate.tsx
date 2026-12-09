import React from 'react';
import type { RamaCientifica, TipoBitacora } from '../types.ts';

interface PlateCornersProps {
  toneClass?: string;
}

export function PlateCorners({ toneClass = 'text-teal-400/55' }: PlateCornersProps) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${toneClass}`}>
      <span className="absolute top-2 left-2 h-2 w-2 border-t border-l border-current" />
      <span className="absolute top-2 right-2 h-2 w-2 border-t border-r border-current" />
      <span className="absolute bottom-2 left-2 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-2 right-2 h-2 w-2 border-b border-r border-current" />
    </div>
  );
}

interface DisciplineMotifProps {
  rama: RamaCientifica;
  className?: string;
}

export function DisciplineMotif({ rama, className = 'w-20 h-20' }: DisciplineMotifProps) {
  if (rama === 'Química') {
    return (
      <svg viewBox="0 0 80 80" fill="none" aria-hidden="true" className={className}>
        <polygon
          points="40,10 64,24 64,52 40,66 16,52 16,24"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <polygon
          points="40,18 57,28 57,48 40,58 23,48 23,28"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeDasharray="3 3"
        />
        <circle cx="40" cy="38" r="9" stroke="currentColor" strokeWidth="1.1" />
        <circle cx="40" cy="10" r="2.2" fill="currentColor" />
        <circle cx="64" cy="52" r="2.2" fill="currentColor" />
        <circle cx="16" cy="52" r="2.2" fill="currentColor" />
      </svg>
    );
  }

  if (rama === 'Física') {
    return (
      <svg viewBox="0 0 80 80" fill="none" aria-hidden="true" className={className}>
        <ellipse
          cx="40"
          cy="40"
          rx="30"
          ry="12"
          transform="rotate(-28 40 40)"
          stroke="currentColor"
          strokeWidth="1.15"
        />
        <ellipse
          cx="40"
          cy="40"
          rx="30"
          ry="12"
          transform="rotate(28 40 40)"
          stroke="currentColor"
          strokeWidth="1.15"
        />
        <path
          d="M12 40 Q26 24 40 40 T68 40"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeDasharray="2.5 2.5"
        />
        <circle cx="40" cy="40" r="3.5" fill="currentColor" />
      </svg>
    );
  }

  if (rama === 'Matemáticas') {
    return (
      <svg viewBox="0 0 80 80" fill="none" aria-hidden="true" className={className}>
        <line x1="14" y1="62" x2="68" y2="62" stroke="currentColor" strokeWidth="1.15" />
        <line x1="20" y1="12" x2="20" y2="68" stroke="currentColor" strokeWidth="1.15" />
        <path
          d="M20 56 C30 56, 36 20, 48 22 C58 24, 60 44, 68 18"
          stroke="currentColor"
          strokeWidth="1.35"
        />
        <line x1="34" y1="26" x2="34" y2="62" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2.5 2.5" />
        <line x1="54" y1="27" x2="54" y2="62" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2.5 2.5" />
        <circle cx="48" cy="22" r="2.6" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 80 80" fill="none" aria-hidden="true" className={className}>
      <path
        d="M22 12 C22 28, 58 28, 58 40 C58 52, 22 52, 22 68"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <path
        d="M58 12 C58 28, 22 28, 22 40 C22 52, 58 52, 58 68"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <line x1="26" y1="20" x2="54" y2="20" stroke="currentColor" strokeWidth="1" />
      <line x1="30" y1="30" x2="50" y2="30" stroke="currentColor" strokeWidth="1" />
      <line x1="30" y1="50" x2="50" y2="50" stroke="currentColor" strokeWidth="1" />
      <line x1="26" y1="60" x2="54" y2="60" stroke="currentColor" strokeWidth="1" />
      <circle cx="40" cy="40" r="2.6" fill="currentColor" />
    </svg>
  );
}

export interface LabSceneAsset {
  src: string;
  alt: string;
  caption: string;
  rama?: RamaCientifica;
}

export const LAB_SCENES: LabSceneAsset[] = [
  {
    src: '/src/assets/images/lab_chemistry_titration_1796796556641.jpg',
    alt: 'Mesada de química analítica con bureta de titulación, matraces y medidor de pH',
    caption: 'Banco de titulación y análisis químico',
    rama: 'Química',
  },
  {
    src: '/src/assets/images/lab_physics_optics_1796796557437.jpg',
    alt: 'Mesa de física óptica con prisma de refracción, láser cian y osciloscopio',
    caption: 'Óptica, metrología y osciloscopio',
    rama: 'Física',
  },
  {
    src: '/src/assets/images/lab_biology_microscopy_1796796557537.jpg',
    alt: 'Estación de biología con microscopio binocular, placas de Petri y muestras serranas',
    caption: 'Microscopía y muestras biológicas',
    rama: 'Biología',
  },
  {
    src: '/src/assets/images/lab_mathematics_modeling_1796796559129.jpg',
    alt: 'Escritorio de modelado matemático con pizarra de cálculo, brújula y cuaderno cuadriculado',
    caption: 'Modelado y cálculo analítico',
    rama: 'Matemáticas',
  },
  {
    src: '/src/assets/images/lab_workbench_cordoba_1796715468777.jpg',
    alt: 'Mesada principal de laboratorio en las Sierras de Córdoba con material volumétrico',
    caption: 'Mesada central de la estación',
  },
  {
    src: '/src/assets/images/field_station_cordoba_1796712353357.jpg',
    alt: 'Estación de campo científica aislada en las Sierras de Córdoba al anochecer',
    caption: 'Estación de campo · Sierras de Córdoba',
  },
];

export function getSceneIndexForChapter(rama: RamaCientifica, chapterSeed: number): number {
  const branchMatchingIndices = LAB_SCENES.map((scene, idx) =>
    scene.rama === rama ? idx : -1,
  ).filter((idx) => idx >= 0);

  if (chapterSeed <= 1 && branchMatchingIndices.length > 0) {
    return branchMatchingIndices[0];
  }
  const pool = [...branchMatchingIndices, 4, 5];
  return pool[Math.abs(chapterSeed) % pool.length];
}

export function extractSpecimenSymbol(expresion: string, nombre: string, tipo: TipoBitacora): string {
  const cleanExp = expresion.trim();
  if (tipo === 'Elemento') {
    const match = cleanExp.match(/[A-Z][a-z]?/);
    if (match) return match[0];
  }
  if (cleanExp.length > 0 && cleanExp.length <= 6 && !cleanExp.includes(' ')) {
    return cleanExp;
  }
  const firstToken = cleanExp.split(/[\s=:,()]+/).find((token) => token.length > 0);
  if (firstToken && firstToken.length <= 5) {
    return firstToken;
  }
  const initials = nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
  return initials || 'FC';
}

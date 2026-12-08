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

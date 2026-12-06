import React from 'react';
import { Flame, AlertTriangle, AlertCircle, Info, Cpu, Cloud } from 'lucide-react';
import { getSeverityDetails } from '../utils/formatters';

const SEVERITY_ICONS = {
  CRITICAL: Flame,
  HIGH: AlertTriangle,
  MEDIUM: AlertCircle,
  LOW: Info,
};

/**
 * Renders a severity badge pairing color, icon, and explicit severity text.
 */
export function SeverityBadge({ severity, suffix = '' }) {
  const info = getSeverityDetails(severity);
  const Icon = SEVERITY_ICONS[info.category] || Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-mono font-bold uppercase tracking-wider shrink-0 ${info.badgeBg}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{suffix ? `${info.label} ${suffix}` : info.label}</span>
    </span>
  );
}

/**
 * Renders an explicit type badge distinguishing ML models from cloud infra events.
 */
export function SourceTypeBadge({ isMlModel }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border uppercase tracking-wider shrink-0 ${
        isMlModel
          ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/40'
          : 'bg-slate-700/50 text-slate-200 border-slate-500/50'
      }`}
    >
      {isMlModel ? (
        <Cpu className="w-3 h-3 shrink-0" aria-hidden="true" />
      ) : (
        <Cloud className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      <span>{isMlModel ? 'ML MODEL' : 'CLOUD EVENT'}</span>
    </span>
  );
}

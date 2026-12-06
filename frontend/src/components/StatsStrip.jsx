import React from 'react';
import { Layers, ShieldAlert, Activity, ClipboardList, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export default function StatsStrip({ stats }) {
  if (!stats) return null;

  const totalModels = stats.total_models ?? 0;
  const flaggedModels = stats.models_at_risk ?? stats.flagged_count ?? 0;
  const totalIncidents = stats.total_incidents ?? stats.suspicious_events ?? 0;
  const unreviewedIncidents = stats.unreviewed_incidents ?? totalIncidents;
  const fleetPct = totalModels > 0 ? Math.min(100, Math.round((flaggedModels / totalModels) * 100)) : 0;

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {/* 1. Models Monitored */}
      <div
        className="bg-panel/90 border border-socBorder rounded-lg p-5 relative overflow-hidden transition-all hover:border-socBorderLight group"
        title="Total registered ML models tracked in ModelVault metadata inventory."
      >
        <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-cyan-500/10 transition-all"></div>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono tracking-wider uppercase mb-1">
              <span>Models Monitored</span>
              <Info className="w-3 h-3 text-slate-500" />
            </div>
            <div className="text-3xl font-bold font-mono text-slate-100 tracking-tight">
              {totalModels}
            </div>
            <div className="flex items-center gap-1.5 mt-2.5 text-xs text-slate-400">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>100% telemetry coverage</span>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-surface border border-socBorder text-cyberCyan group-hover:border-cyan-500/40 transition-colors">
            <Layers className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2. Flagged Models */}
      <div
        className="bg-panel/90 border border-socBorder rounded-lg p-5 relative overflow-hidden transition-all hover:border-red-500/40 group"
        title="Distinct ML models with at least one CRITICAL or HIGH severity incident."
      >
        <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-red-500/15 transition-all"></div>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-red-400 text-xs font-mono tracking-wider uppercase mb-1">
              <span>Flagged Models</span>
              <Info className="w-3 h-3 text-red-400/70" />
            </div>
            <div className="text-3xl font-bold font-mono text-red-400 tracking-tight flex items-baseline gap-2">
              {flaggedModels}
              <span className="text-xs font-normal text-slate-400 font-sans">
                ({fleetPct}% of fleet)
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-2.5 text-xs text-red-400/90 font-mono">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>CRITICAL / HIGH model risk</span>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/40 text-red-400 group-hover:shadow-glow-red transition-all">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. Total Incidents */}
      <div
        className="bg-panel/90 border border-socBorder rounded-lg p-5 relative overflow-hidden transition-all hover:border-socBorderLight group"
        title="Total evaluated security and model-access incidents returned by the analysis pipeline."
      >
        <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-indigo-500/10 transition-all"></div>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-slate-300 text-xs font-mono tracking-wider uppercase mb-1">
              <span>Total Incidents</span>
              <Info className="w-3 h-3 text-slate-500" />
            </div>
            <div className="text-3xl font-bold font-mono text-slate-100 tracking-tight">
              {totalIncidents}
            </div>
            <div className="flex items-center gap-1.5 mt-2.5 text-xs text-slate-400 font-mono">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span>Full cross-source audit log</span>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-surface border border-socBorder text-slate-300 group-hover:border-socBorderLight transition-colors">
            <Activity className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 4. Unreviewed Incidents */}
      <div
        className="bg-panel/90 border border-socBorder rounded-lg p-5 relative overflow-hidden transition-all hover:border-amber-500/40 group"
        title="Incidents still marked unreviewed and awaiting analyst triage."
      >
        <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-amber-500/15 transition-all"></div>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-amber-400 text-xs font-mono tracking-wider uppercase mb-1">
              <span>Unreviewed Incidents</span>
              <Info className="w-3 h-3 text-amber-400/70" />
            </div>
            <div className="text-3xl font-bold font-mono text-amber-400 tracking-tight">
              {unreviewedIncidents}
            </div>
            <div className="flex items-center gap-1.5 mt-2.5 text-xs text-amber-400/90 font-mono">
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Pending SOC triage</span>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-500/40 text-amber-400 group-hover:shadow-glow-amber transition-all">
            <ClipboardList className="w-5 h-5" />
          </div>
        </div>
      </div>
    </section>
  );
}

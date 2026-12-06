import React, { useState } from 'react';
import { Flame, ChevronRight, Eye, ShieldAlert, Clock, User, HardDrive, Terminal, Info } from 'lucide-react';
import {
  getSeverityDetails,
  formatTimestamp,
  formatRelativeTime,
  formatBytes,
  ANOMALY_SCORE_TOOLTIP,
  RISK_SCORE_TOOLTIP,
} from '../utils/formatters';
import { SeverityBadge, SourceTypeBadge } from './SeverityBadge';

export default function TopSuspiciousPanel({ topSuspicious, onSelectModel }) {
  const [expandedCard, setExpandedCard] = useState(null);

  if (!topSuspicious || topSuspicious.length === 0) return null;

  const toggleExpand = (rowKey, e) => {
    e.stopPropagation();
    setExpandedCard(expandedCard === rowKey ? null : rowKey);
  };

  return (
    <section className="mb-10">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-6 h-6 rounded bg-red-950/80 border border-red-500/50 text-red-400">
            <Flame className="w-3.5 h-3.5 animate-pulse" />
          </div>
          <h2 className="text-sm font-mono font-bold tracking-wider uppercase text-slate-100">
            Top 3 High-Threat Suspicious Incidents
          </h2>
        </div>
        <span className="text-xs font-mono text-red-400/80 uppercase tracking-widest hidden sm:inline">
          PRIORITY 1 ESCALATIONS
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {topSuspicious.map((item, index) => {
          const rowKey = item.id || item.event_id || item.model_id;
          const severityInfo = getSeverityDetails(item.severity);
          const isExpanded = expandedCard === rowKey;
          const primaryEvidence = item.evidence?.[0];
          const isMlModel = item.has_model !== false && item.model_id && item.model_id !== 'mdl-unknown';

          return (
            <div
              key={rowKey}
              onClick={() => onSelectModel(item)}
              className="bg-panel border border-red-500/30 hover:border-red-500/70 rounded-lg p-5 shadow-card-subtle hover:shadow-glow-red transition-all cursor-pointer flex flex-col justify-between group relative overflow-hidden"
            >
              {/* Subtle top red glow bar */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-red-500/20 via-red-500 to-red-500/20"></div>

              <div>
                {/* Header: Rank + Model/Source + Severity Badge */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center justify-center w-5 h-5 rounded bg-red-500/20 border border-red-500/40 text-[11px] font-mono font-bold text-red-400 shrink-0">
                        #{index + 1}
                      </span>
                      <h3 className="font-mono text-sm font-semibold text-slate-100 truncate group-hover:text-red-300 transition-colors" title={item.model_name}>
                        {item.model_name}
                      </h3>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 pl-7 flex-wrap">
                      <SourceTypeBadge isMlModel={isMlModel} />
                      <span className="text-[11px] font-mono text-slate-300 truncate">{item.event_id}</span>
                    </div>
                  </div>
                  <SeverityBadge severity={item.severity} />
                </div>

                {/* Anomaly Score Bar + Separate Risk Score Value */}
                <div className="mb-4 bg-void/80 p-3 rounded-md border border-socBorder space-y-2.5">
                  <div>
                    <div className="flex justify-between items-center text-xs font-mono mb-1.5">
                      <span className="text-slate-300 flex items-center gap-1" title={ANOMALY_SCORE_TOOLTIP}>
                        <ShieldAlert className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Anomaly Score</span>
                        <Info className="w-3 h-3 text-slate-400" />
                      </span>
                      <span className="text-slate-100 font-bold text-sm" title={ANOMALY_SCORE_TOOLTIP}>
                        {(item.anomaly_score * 100).toFixed(1)}%
                        <span className="text-slate-300 text-xs ml-1">({item.anomaly_score.toFixed(2)})</span>
                      </span>
                    </div>
                    {/* Anomaly Score Gauge Bar (visible minimum width for low scores) */}
                    <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden p-[1px]">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${severityInfo.barColor}`}
                        style={{ width: `${Math.max(4, Math.min((item.anomaly_score || 0) * 100, 100))}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Distinct Composite Risk Score Label */}
                  <div className="flex items-center justify-between pt-2 border-t border-socBorder/60 text-xs font-mono">
                    <span className="text-slate-300 flex items-center gap-1" title={RISK_SCORE_TOOLTIP}>
                      <span>Risk Score</span>
                      <Info className="w-3 h-3 text-slate-400" />
                    </span>
                    <span className={`font-bold ${severityInfo.textAccent}`} title={RISK_SCORE_TOOLTIP}>
                      {item.risk_score.toFixed(1)} / 100
                    </span>
                  </div>
                </div>

                {/* Reason */}
                <p className="text-xs text-slate-200 leading-relaxed mb-4 line-clamp-2" title={item.reason}>
                  {item.reason}
                </p>

                {/* Metadata tags */}
                <div className="flex flex-col gap-1.5 text-[11px] font-mono text-slate-300 mb-4 bg-surface/50 p-2.5 rounded border border-socBorder/60">
                  <div className="flex items-center gap-1.5 truncate">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{item.owner}</span>
                  </div>
                  <div
                    className="flex items-center justify-between gap-2"
                    title={`Relative age: ${formatRelativeTime(item.flagged_at)}`}
                  >
                    <span className="flex items-center gap-1.5 text-slate-200 truncate">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{formatTimestamp(item.flagged_at)}</span>
                    </span>
                    <span className="text-slate-400 shrink-0">({formatRelativeTime(item.flagged_at)})</span>
                  </div>
                </div>
              </div>

              {/* Expandable Evidence Snippet */}
              <div>
                <div className="flex items-center justify-between pt-2 border-t border-socBorder/80">
                  <button
                    type="button"
                    onClick={(e) => toggleExpand(rowKey, e)}
                    className="text-xs font-mono text-slate-300 hover:text-slate-100 flex items-center gap-1 transition-colors"
                  >
                    <span>{isExpanded ? 'Hide' : 'Quick Evidence'}</span>
                    <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-90 text-red-400' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectModel(item);
                    }}
                    className="px-2.5 py-1 rounded bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 hover:text-red-200 text-xs font-mono flex items-center gap-1.5 transition-all"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Evidence</span>
                  </button>
                </div>

                {/* Inline Expanded Log Card */}
                {isExpanded && primaryEvidence && (
                  <div className="mt-3 p-3 bg-void border border-socBorder rounded font-mono text-[11px] space-y-1.5 text-slate-200 animate-fadeIn">
                    <div className="text-red-300 font-bold flex items-center gap-1">
                      <Terminal className="w-3 h-3" />
                      <span>{primaryEvidence.source} // {primaryEvidence.event_name}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 text-slate-300">
                      <span>IP: <span className="text-slate-100">{primaryEvidence.ip_address}</span></span>
                      <span title={formatRelativeTime(primaryEvidence.event_time_reconciled)}>
                        {formatTimestamp(primaryEvidence.event_time_reconciled)}
                      </span>
                    </div>
                    {primaryEvidence.extra?.bytes_transferred && (
                      <div className="text-amber-400/90 flex items-center gap-1">
                        <HardDrive className="w-3 h-3" />
                        <span>Transferred: {formatBytes(primaryEvidence.extra.bytes_transferred)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

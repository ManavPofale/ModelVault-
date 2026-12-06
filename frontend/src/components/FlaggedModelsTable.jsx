import React from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  User,
  UserCheck,
  UserPlus,
  Terminal,
  Info,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from 'lucide-react';
import {
  getSeverityDetails,
  formatRelativeTime,
  formatTimestamp,
  ANOMALY_SCORE_TOOLTIP,
  RISK_SCORE_TOOLTIP,
} from '../utils/formatters';
import { SeverityBadge, SourceTypeBadge } from './SeverityBadge';

export default function FlaggedModelsTable({
  models,
  totalCount,
  onSelectModel,
  onToggleReviewed,
  onAssignToMe,
  currentOperator = 'soc-analyst',
  selectedModelId,
  sortField,
  sortDirection,
  onSort,
  hasMore = false,
  onLoadMore,
}) {
  const renderSortIcon = (field) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
    );
  };

  const getAriaSort = (field) => {
    if (sortField !== field) return 'none';
    return sortDirection === 'asc' ? 'ascending' : 'descending';
  };
  if (!models || models.length === 0) {
    return (
      <div className="bg-panel border border-socBorder rounded-lg p-12 text-center">
        <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h3 className="text-sm font-mono font-bold text-slate-200 uppercase">
          No Security Incidents Matched
        </h3>
        <p className="text-xs text-slate-300 mt-1 max-w-sm mx-auto">
          Try adjusting your search keywords, owner filter, or time range selection.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-panel border border-socBorder rounded-lg overflow-hidden shadow-card-subtle">
      {/* Table header bar */}
      <div className="px-5 py-3.5 border-b border-socBorder bg-surface/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-cyberCyan" />
          <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
            Tracked ML Model Access Audit Log ({models.length})
          </h3>
        </div>
        <span className="text-xs font-mono text-slate-300">
          Click any row to inspect forensic evidence
        </span>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-socBorder bg-void/50 text-[11px] font-mono uppercase tracking-wider text-slate-300">
              <th className="py-3 px-4 font-semibold">Model / Source</th>
              <th className="py-3 px-4 font-semibold">Owner / Identity</th>
              <th className="py-3 px-4 font-semibold" aria-sort={getAriaSort('severity')}>
                <button
                  type="button"
                  onClick={() => onSort?.('severity')}
                  className="inline-flex items-center gap-1 hover:text-cyan-300 transition-colors uppercase"
                  title="Sort by severity rank (CRITICAL > HIGH > MEDIUM > LOW)"
                >
                  <span>Severity</span>
                  {renderSortIcon('severity')}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold" aria-sort={getAriaSort('anomaly_score')}>
                <button
                  type="button"
                  onClick={() => onSort?.('anomaly_score')}
                  className="inline-flex items-center gap-1 hover:text-cyan-300 transition-colors uppercase"
                  title={`${ANOMALY_SCORE_TOOLTIP} Click to sort.`}
                >
                  <span>Anomaly Score</span>
                  {renderSortIcon('anomaly_score')}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold">
                <span className="inline-flex items-center gap-1" title={RISK_SCORE_TOOLTIP}>
                  <span>Risk Score</span>
                  <Info className="w-3 h-3 text-slate-400" />
                </span>
              </th>
              <th className="py-3 px-4 font-semibold hidden md:table-cell">Primary Reason</th>
              <th className="py-3 px-4 font-semibold" aria-sort={getAriaSort('timestamp')}>
                <button
                  type="button"
                  onClick={() => onSort?.('timestamp')}
                  className="inline-flex items-center gap-1 hover:text-cyan-300 transition-colors uppercase"
                  title="Sort by incident timestamp"
                >
                  <span>Last Flagged</span>
                  {renderSortIcon('timestamp')}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold text-center">Triage &amp; Assignment</th>
              <th className="py-3 px-4 font-semibold text-right">Forensics</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-socBorder/60 text-xs font-mono">
            {models.map((item) => {
              const rowKey = item.id || item.event_id || item.model_id;
              const severityInfo = getSeverityDetails(item.severity);
              const isSelected = selectedModelId === rowKey;
              const isMlModel = item.has_model !== false && item.model_id && item.model_id !== 'mdl-unknown';

              return (
                <tr
                  key={rowKey}
                  onClick={() => onSelectModel(item)}
                  className={`cursor-pointer transition-colors group ${
                    isSelected
                      ? 'bg-surfaceHover border-l-2 border-l-cyan-400'
                      : 'hover:bg-surface/70 hover:border-l-2 hover:border-l-red-500/80'
                  }`}
                >
                  {/* 1. Model / Source with Type Tag */}
                  <td className="py-3.5 px-4 font-mono">
                    <div className="flex items-center gap-2 flex-wrap">
                      <SourceTypeBadge isMlModel={isMlModel} />
                      <span className="font-semibold text-slate-100 group-hover:text-cyan-300 transition-colors">
                        {item.model_name}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 font-mono truncate max-w-[260px] mt-1">
                      {!isMlModel ? item.event_id : `${item.model_id}${item.event_id && item.event_id !== item.model_id ? ` • ${item.event_id}` : ''}`}
                    </div>
                  </td>

                  {/* 2. Owner */}
                  <td className="py-3.5 px-4 text-slate-200">
                    <div className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>{item.owner}</span>
                    </div>
                  </td>

                  {/* 3. Backend Severity Badge with Icon + Text */}
                  <td className="py-3.5 px-4">
                    <SeverityBadge severity={item.severity} />
                  </td>

                  {/* 4. Anomaly Score Bar (0-1 shown as %, visible minimum width) */}
                  <td className="py-3.5 px-4" title={ANOMALY_SCORE_TOOLTIP}>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-100 font-bold text-xs w-12">
                        {(item.anomaly_score * 100).toFixed(0)}%
                      </span>
                      <div className="w-16 bg-slate-800 rounded-full h-2 overflow-hidden hidden sm:block">
                        <div
                          className={`h-full rounded-full ${severityInfo.barColor}`}
                          style={{ width: `${Math.max(4, Math.min((item.anomaly_score || 0) * 100, 100))}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>

                  {/* 5. Composite Risk Score (/100) */}
                  <td className="py-3.5 px-4 whitespace-nowrap" title={RISK_SCORE_TOOLTIP}>
                    <span className={`font-bold text-xs ${severityInfo.textAccent}`}>
                      {item.risk_score.toFixed(1)}
                    </span>
                    <span className="text-[11px] text-slate-300"> / 100</span>
                  </td>

                  {/* 6. Primary Reason with line-clamp-2 & full tooltip */}
                  <td className="py-3.5 px-4 text-slate-200 font-sans text-xs max-w-sm hidden md:table-cell">
                    <div className="line-clamp-2 leading-relaxed" title={item.reason}>
                      {item.reason}
                    </div>
                  </td>

                  {/* 7. Timestamp: Absolute UTC primary, relative secondary */}
                  <td className="py-3.5 px-4 text-slate-200 whitespace-nowrap" title={`Relative age: ${formatRelativeTime(item.flagged_at)}`}>
                    <div className="text-slate-100 text-xs">{formatTimestamp(item.flagged_at)}</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">{formatRelativeTime(item.flagged_at)}</div>
                  </td>

                  {/* 8. Triage Review & Assign Actions */}
                  <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleReviewed(rowKey)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium transition-all ${
                          item.reviewed
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900/60'
                            : 'bg-red-950/60 text-red-300 border border-red-500/40 hover:bg-red-900/60'
                        }`}
                        title={item.reviewed ? 'Mark as unreviewed' : 'Mark reviewed'}
                      >
                        {item.reviewed ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Reviewed</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-3 h-3 text-red-400" />
                            <span>Mark reviewed</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onAssignToMe?.(rowKey)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono transition-all border ${
                          item.assigned_to
                            ? 'bg-cyan-950/50 text-cyan-300 border-cyan-500/40 hover:bg-cyan-900/50'
                            : 'bg-surface text-slate-300 border-socBorder hover:border-cyan-500/40 hover:text-cyan-300'
                        }`}
                        title={
                          item.assigned_to === currentOperator
                            ? `Assigned to ${item.assigned_to} (click to unassign)`
                            : item.assigned_to
                              ? `Assigned to ${item.assigned_to} (click to reassign to ${currentOperator})`
                              : `Assign incident to ${currentOperator}`
                        }
                      >
                        {item.assigned_to ? (
                          <>
                            <UserCheck className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[120px]">{item.assigned_to}</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3 h-3 shrink-0" />
                            <span>Assign to me</span>
                          </>
                        )}
                      </button>
                    </div>
                  </td>

                  {/* 9. Action / Forensics button */}
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectModel(item);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface hover:bg-surfaceHover border border-socBorder text-slate-200 hover:text-cyan-300 text-xs transition-all"
                    >
                      <span>Evidence</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination / Load More Footer when list exceeds page slice */}
      {(hasMore || (totalCount ?? models.length) > 25) && (
        <div className="px-5 py-3 border-t border-socBorder bg-surface/60 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-300">
          <span>
            Displaying {models.length} of {totalCount ?? models.length} incidents
          </span>
          {hasMore && onLoadMore && (
            <button
              type="button"
              onClick={onLoadMore}
              className="px-3.5 py-1.5 rounded bg-panel hover:bg-surfaceHover border border-socBorder hover:border-cyan-500/50 text-cyan-300 font-semibold transition-all"
            >
              Load 25 more
            </button>
          )}
        </div>
      )}
    </div>
  );
}

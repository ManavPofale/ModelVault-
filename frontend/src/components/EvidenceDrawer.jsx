import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  X,
  ShieldAlert,
  Terminal,
  Clock,
  User,
  UserCheck,
  UserPlus,
  HardDrive,
  Network,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  Radio,
  RefreshCw,
  Info,
  KeyRound,
  Cpu,
  Download,
  Server,
} from 'lucide-react';
import { api } from '../api/client';
import {
  getSeverityDetails,
  formatBytes,
  formatTimestamp,
  formatRelativeTime,
  ANOMALY_SCORE_TOOLTIP,
  RISK_SCORE_TOOLTIP,
} from '../utils/formatters';
import { SeverityBadge, SourceTypeBadge } from './SeverityBadge';

const STAGE_STYLES = {
  IDENTITY_COMPROMISE: {
    label: 'Identity Compromise',
    badgeClass: 'bg-amber-950/70 text-amber-300 border-amber-500/50',
    dotClass: 'bg-amber-400 border-amber-300',
    cardClass: 'border-amber-500/40 bg-amber-950/10',
    Icon: KeyRound,
  },
  MODEL_ACCESS: {
    label: 'Model Access',
    badgeClass: 'bg-cyan-950/70 text-cyan-300 border-cyan-500/50',
    dotClass: 'bg-cyan-400 border-cyan-300',
    cardClass: 'border-cyan-500/40 bg-cyan-950/10',
    Icon: Cpu,
  },
  EXFILTRATION_ATTEMPT: {
    label: 'Exfiltration Attempt',
    badgeClass: 'bg-red-950/80 text-red-300 border-red-500/60',
    dotClass: 'bg-red-500 border-red-300',
    cardClass: 'border-red-500/50 bg-red-950/20',
    Icon: Download,
  },
  COMPUTE_PIVOT: {
    label: 'Compute Pivot',
    badgeClass: 'bg-orange-950/70 text-orange-300 border-orange-500/50',
    dotClass: 'bg-orange-400 border-orange-300',
    cardClass: 'border-orange-500/40 bg-orange-950/10',
    Icon: Server,
  },
  NORMAL_ACTIVITY: {
    label: 'Baseline Activity',
    badgeClass: 'bg-surface text-slate-300 border-socBorder',
    dotClass: 'bg-slate-400 border-slate-300',
    cardClass: 'border-socBorder bg-panel',
    Icon: CheckCircle2,
  },
};

export default function EvidenceDrawer({
  model,
  onClose,
  onToggleReviewed,
  onAssignToMe,
  currentOperator = 'soc-analyst',
}) {
  const [copiedId, setCopiedId] = useState(null);
  const [activeTab, setActiveTab] = useState('events'); // 'events' | 'identity_timeline' | 'raw_json'

  const incidentKey = model?.event_id || model?.id || model?.model_id;
  const targetUserId = model?.user_id;

  // On-demand evidence fetching via React Query
  const {
    data: evidenceList = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['evidence', incidentKey],
    queryFn: () => api.getModelEvidence(model),
    enabled: !!incidentKey,
    staleTime: 60000,
  });

  // Read-only chronological identity attack-chain timeline
  const {
    data: identityTimelineData,
    isLoading: isIdentityLoading,
    isError: isIdentityError,
    error: identityError,
    refetch: refetchIdentity,
  } = useQuery({
    queryKey: ['identity-timeline', targetUserId],
    queryFn: () => api.getIdentityTimeline(targetUserId),
    enabled: !!targetUserId && targetUserId !== 'usr-unknown',
    staleTime: 60000,
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!model) return null;

  const severityInfo = getSeverityDetails(model.severity);
  const isMlModel = model.has_model !== false && model.model_id && model.model_id !== 'mdl-unknown';

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(typeof text === 'object' ? JSON.stringify(text, null, 2) : text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const fullPayload = {
    ...model,
    evidence: evidenceList,
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity animate-fadeIn"
      ></div>

      {/* Drawer Panel */}
      <div className="relative z-10 w-full max-w-2xl bg-charcoal border-l border-socBorder shadow-2xl h-full flex flex-col overflow-hidden text-slate-200 animate-slideLeft">
        {/* Drawer Header */}
        <div className="p-5 border-b border-socBorder bg-panel/90 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
              <SeverityBadge severity={model.severity} suffix="SEVERITY" />
              <SourceTypeBadge isMlModel={isMlModel} />
              <span className="text-xs font-mono text-slate-300 inline-flex items-center gap-1" title={ANOMALY_SCORE_TOOLTIP}>
                <span>ANOMALY:</span>
                <strong className="text-slate-100">{(model.anomaly_score * 100).toFixed(1)}%</strong>
                <Info className="w-3 h-3 text-slate-400" />
              </span>
              <span className="text-xs font-mono text-slate-300 inline-flex items-center gap-1" title={RISK_SCORE_TOOLTIP}>
                <span>RISK:</span>
                <strong className={severityInfo.textAccent}>{(model.risk_score ?? 0).toFixed(1)} / 100</strong>
                <Info className="w-3 h-3 text-slate-400" />
              </span>
            </div>
            <h2 className="text-lg font-bold font-mono text-slate-100 flex items-center gap-2">
              <Terminal className="w-5 h-5 text-red-500" />
              <span>{model.model_name}</span>
            </h2>
            <div className="text-[11px] font-mono text-slate-300 mt-0.5">
              {model.has_model === false ? `EVENT_ID: ${model.event_id}` : `MODEL_ID: ${model.model_id}${model.event_id && model.event_id !== model.model_id ? ` • EVENT_ID: ${model.event_id}` : ''}`}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAssignToMe?.(incidentKey)}
              className={`px-3 py-1.5 rounded text-xs font-mono font-semibold flex items-center gap-1.5 transition-all border ${
                model.assigned_to
                  ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40 hover:bg-cyan-900/60'
                  : 'bg-surface text-slate-200 border-socBorder hover:border-cyan-500/50 hover:text-cyan-300'
              }`}
              title={
                model.assigned_to === currentOperator
                  ? `Assigned to ${model.assigned_to} (click to unassign)`
                  : `Assign incident to ${currentOperator}`
              }
            >
              {model.assigned_to ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
              <span>{model.assigned_to || 'Assign to me'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleReviewed(incidentKey)}
              className={`px-3 py-1.5 rounded text-xs font-mono font-semibold flex items-center gap-1.5 transition-all ${
                model.reviewed
                  ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900/60'
                  : 'bg-red-950/70 text-red-300 border border-red-500/40 hover:bg-red-900/60'
              }`}
            >
              {model.reviewed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
              <span>{model.reviewed ? 'Reviewed' : 'Mark reviewed'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-slate-100 hover:bg-surface border border-transparent hover:border-socBorder transition-colors"
              title="Close drawer (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Threat Summary Banner */}
        <div className="p-4 bg-red-950/20 border-b border-red-500/20">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-mono font-bold text-red-300 uppercase tracking-wide">
                Incident Indicator / Reason
              </h4>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                {model.reason}
              </p>
            </div>
          </div>
        </div>

        {/* Metadata Telemetry Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-4 bg-surface/40 border-b border-socBorder text-xs font-mono">
          <div className="bg-panel p-2.5 rounded border border-socBorder">
            <span className="text-slate-300 block text-[11px] uppercase">Identity / Assigned</span>
            <span className="text-slate-100 font-semibold truncate block mt-0.5">{model.owner}</span>
            <span className="text-cyan-300 text-[11px] truncate block">
              Assignee: {model.assigned_to || 'Unassigned'}
            </span>
          </div>
          <div className="bg-panel p-2.5 rounded border border-socBorder" title={`Relative age: ${formatRelativeTime(model.flagged_at)}`}>
            <span className="text-slate-300 block text-[11px] uppercase">Event Timestamp</span>
            <span className="text-slate-100 font-semibold block mt-0.5">{formatTimestamp(model.flagged_at)}</span>
            <span className="text-slate-300 text-[11px] block">{formatRelativeTime(model.flagged_at)}</span>
          </div>
          <div className="bg-panel p-2.5 rounded border border-socBorder">
            <span className="text-slate-300 block text-[11px] uppercase">Evidence Events</span>
            <span className="text-cyan-300 font-semibold block mt-0.5">
              {isLoading ? 'Querying...' : `${evidenceList.length} Recorded`}
            </span>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-3 bg-panel border-b border-socBorder flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-4 text-xs font-mono">
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className={`pb-2.5 font-bold transition-colors border-b-2 ${
                activeTab === 'events'
                  ? 'border-cyan-400 text-cyan-400'
                  : 'border-transparent text-slate-300 hover:text-slate-100'
              }`}
            >
              Access Events ({isLoading ? '...' : evidenceList.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('identity_timeline')}
              className={`pb-2.5 font-bold transition-colors border-b-2 ${
                activeTab === 'identity_timeline'
                  ? 'border-cyan-400 text-cyan-400'
                  : 'border-transparent text-slate-300 hover:text-slate-100'
              }`}
            >
              Identity Timeline ({isIdentityLoading ? '...' : (identityTimelineData?.total_events_count ?? 0)})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('raw_json')}
              className={`pb-2.5 font-bold transition-colors border-b-2 ${
                activeTab === 'raw_json'
                  ? 'border-cyan-400 text-cyan-400'
                  : 'border-transparent text-slate-300 hover:text-slate-100'
              }`}
            >
              Raw JSON Payload
            </button>
          </div>

          <button
            onClick={() => copyToClipboard(fullPayload, 'full-model')}
            className="flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-slate-200 pb-2 transition-colors"
          >
            {copiedId === 'full-model' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId === 'full-model' ? 'Copied' : 'Copy All'}</span>
          </button>
        </div>

        {/* Scrollable Evidence Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 font-mono text-xs">
          {isLoading ? (
            /* Loading Shimmer State */
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="bg-panel border border-socBorder rounded-lg p-4 space-y-3">
                  <div className="h-4 w-40 skeleton-shimmer rounded"></div>
                  <div className="h-3 w-full skeleton-shimmer rounded"></div>
                  <div className="h-20 w-full skeleton-shimmer rounded"></div>
                </div>
              ))}
            </div>
          ) : isError ? (
            /* Error State */
            <div className="p-8 text-center bg-red-950/20 border border-red-500/30 rounded-lg">
              <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-2" />
              <h4 className="font-bold text-red-300">Failed to load evidence telemetry</h4>
              <p className="text-xs text-slate-400 mt-1">{error?.message || 'Network request failed'}</p>
              <button
                onClick={() => refetch()}
                className="mt-3 px-3 py-1.5 rounded bg-surface hover:bg-surfaceHover border border-socBorder text-xs text-slate-200 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Query</span>
              </button>
            </div>
          ) : activeTab === 'events' ? (
            <div className="space-y-4">
              {evidenceList.length > 0 ? (
                evidenceList.map((evt, idx) => (
                  <div
                    key={evt.event_id || idx}
                    className="bg-panel border border-socBorder rounded-lg p-4 transition-all hover:border-socBorderLight relative"
                  >
                    {/* Event Header */}
                    <div className="flex items-center justify-between border-b border-socBorder/60 pb-2 mb-3 gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 font-bold text-[11px]">
                          {evt.source}
                        </span>
                        <span className="font-bold text-slate-100">{evt.event_name}</span>
                      </div>
                      <span className="text-[11px] text-slate-300" title={formatRelativeTime(evt.event_time_reconciled)}>
                        {formatTimestamp(evt.event_time_reconciled)}
                      </span>
                    </div>

                    {/* Telemetry Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-200 mb-3">
                      <div className="flex items-center gap-1.5">
                        <Network className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-slate-300">IP Origin:</span>
                        <span className="text-slate-100 font-semibold bg-surface px-1.5 py-0.5 rounded border border-socBorder">
                          {evt.ip_address}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-slate-300">Event ID:</span>
                        <span className="text-slate-200 truncate">{evt.event_id}</span>
                      </div>
                    </div>

                    {/* Extra Telemetry JSON Metadata */}
                    {evt.extra && (
                      <div className="bg-void/90 p-3 rounded border border-socBorder/80 text-[11px]">
                        <div className="flex justify-between items-center text-slate-300 mb-2 border-b border-socBorder/40 pb-1">
                          <span className="uppercase text-[11px] font-bold tracking-wider">
                            Payload Telemetry &amp; Flags
                          </span>
                          <button
                            onClick={() => copyToClipboard(evt.extra, evt.event_id)}
                            className="hover:text-slate-100 text-[11px] flex items-center gap-1"
                          >
                            {copiedId === evt.event_id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedId === evt.event_id ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        <pre className="text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed text-[11px]">
                          {JSON.stringify(evt.extra, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-300">
                  No individual access events attached to this record.
                </div>
              )}
            </div>
          ) : activeTab === 'identity_timeline' ? (
            /* Chronological Identity Attack-Chain Timeline */
            <div className="space-y-4">
              <div className="bg-panel border border-socBorder rounded-lg p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <div className="text-[11px] uppercase text-slate-300">Selected Identity</div>
                    <div className="text-sm font-bold text-slate-100 flex items-center gap-2 mt-0.5">
                      <User className="w-4 h-4 text-cyan-400" />
                      <span>{identityTimelineData?.username || model.owner}</span>
                      {identityTimelineData?.role && (
                        <span className="text-[11px] font-normal px-2 py-0.5 rounded bg-surface border border-socBorder text-slate-300">
                          {identityTimelineData.role}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-950/50 text-amber-300 font-bold">
                      Compromise: {identityTimelineData?.compromise_events_count ?? 0}
                    </span>
                    <span className="px-2 py-0.5 rounded border border-cyan-500/40 bg-cyan-950/50 text-cyan-300 font-bold">
                      Model Access: {identityTimelineData?.model_access_events_count ?? 0}
                    </span>
                    <span className="px-2 py-0.5 rounded border border-red-500/50 bg-red-950/60 text-red-300 font-bold">
                      Exfiltration: {identityTimelineData?.exfiltration_events_count ?? 0}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-300 font-sans">
                  Chronological cross-source activity reconstructed from correlated IAM, EC2, S3, and Model Access logs.
                </p>
              </div>

              {isIdentityLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-20 skeleton-shimmer rounded-lg border border-socBorder"></div>
                  ))}
                </div>
              ) : isIdentityError ? (
                <div className="p-6 text-center bg-red-950/20 border border-red-500/30 rounded-lg">
                  <AlertTriangle className="w-6 h-6 text-red-400 mx-auto mb-2" />
                  <p className="text-xs text-red-300 font-bold">Failed to load identity timeline</p>
                  <p className="text-xs text-slate-300 mt-1">{identityError?.message}</p>
                  <button
                    type="button"
                    onClick={() => refetchIdentity()}
                    className="mt-3 px-3 py-1.5 rounded bg-surface border border-socBorder text-xs text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : (identityTimelineData?.timeline || []).length > 0 ? (
                <div className="relative pl-6 space-y-3 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-socBorder">
                  {identityTimelineData.timeline.map((step, idx) => {
                    const stageKey = step.attack_stage || 'NORMAL_ACTIVITY';
                    const stage = STAGE_STYLES[stageKey] || STAGE_STYLES.NORMAL_ACTIVITY;
                    const StageIcon = stage.Icon;
                    const bytes = step.evidence?.bytes_transferred || 0;

                    return (
                      <div key={step.event_id || idx} className="relative">
                        <span
                          className={`absolute -left-[19px] top-4 w-3 h-3 rounded-full border-2 ${stage.dotClass}`}
                          aria-hidden="true"
                        ></span>
                        <div className={`border rounded-lg p-3.5 ${stage.cardClass}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold uppercase ${stage.badgeClass}`}>
                                <StageIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{stage.label}</span>
                              </span>
                              <span className="px-2 py-0.5 rounded bg-panel border border-socBorder text-slate-200 text-[11px] font-bold">
                                {step.source} // {step.event_name}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-300" title={formatRelativeTime(step.timestamp)}>
                              {formatTimestamp(step.timestamp)}
                            </span>
                          </div>

                          <p className="text-xs text-slate-200 font-sans leading-relaxed mb-2">
                            {step.correlation_reason}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                            <span>Event: <strong className="text-slate-100">{step.event_id}</strong></span>
                            {step.ip_address && (
                              <span>IP: <strong className="text-slate-100">{step.ip_address}</strong></span>
                            )}
                            {step.model_id && (
                              <span>Model: <strong className="text-cyan-300">{step.model_id}</strong></span>
                            )}
                            {bytes > 0 && (
                              <span className="text-amber-300 font-semibold">
                                Transfer: {formatBytes(bytes)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center text-slate-300 bg-panel border border-socBorder rounded-lg">
                  No correlated timeline events found for this identity.
                </div>
              )}
            </div>
          ) : (
            /* Full Raw JSON Tab */
            <div className="bg-void p-4 rounded-lg border border-socBorder">
              <pre className="text-cyan-300 overflow-x-auto text-[11px] leading-relaxed">
                {JSON.stringify(fullPayload, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-4 bg-panel border-t border-socBorder flex items-center justify-between text-xs font-mono">
          <div className="text-slate-400">
            INCIDENT STATUS:{' '}
            <span className={model.reviewed ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
              {model.reviewed ? 'TRIAGED / ACKNOWLEDGED' : 'ACTION REQUIRED'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-surface hover:bg-surfaceHover border border-socBorder text-slate-200 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

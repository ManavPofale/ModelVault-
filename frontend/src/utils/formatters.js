/**
 * Utility functions for formatting cybersecurity SOC metrics, timestamps, and scores.
 */

export const ANOMALY_SCORE_TOOLTIP =
  'Isolation Forest anomaly score (0–1, shown as %), normalized from unsupervised decision path lengths across 10 behavioral features.';

export const RISK_SCORE_TOOLTIP =
  'Composite risk score (0–100): Anomaly Score (30%) + Exfiltration Confidence (30%) + Model Sensitivity (20%) + Large Transfer >=1 GB (10%) + Cross-Source Correlation >=3 events (10%).';

export function getSeverityDetails(severity) {
  const normalized = String(severity || 'LOW').toUpperCase();
  switch (normalized) {
    case 'CRITICAL':
      return {
        category: 'CRITICAL',
        colorClass: 'text-red-400 bg-red-950/50 border-red-500/40',
        badgeBg: 'bg-red-500/10 text-red-400 border-red-500/30',
        barColor: 'bg-gradient-to-r from-red-500 to-rose-600',
        glowClass: 'shadow-glow-red border-red-500/50',
        textAccent: 'text-red-400',
        label: 'CRITICAL',
      };
    case 'HIGH':
      return {
        category: 'HIGH',
        colorClass: 'text-orange-400 bg-orange-950/50 border-orange-500/40',
        badgeBg: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
        barColor: 'bg-gradient-to-r from-orange-500 to-amber-500',
        glowClass: 'shadow-glow-amber border-orange-500/50',
        textAccent: 'text-orange-400',
        label: 'HIGH',
      };
    case 'MEDIUM':
      return {
        category: 'MEDIUM',
        colorClass: 'text-amber-400 bg-amber-950/50 border-amber-500/40',
        badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
        barColor: 'bg-gradient-to-r from-amber-400 to-yellow-500',
        glowClass: 'shadow-glow-amber border-amber-500/40',
        textAccent: 'text-amber-400',
        label: 'MEDIUM',
      };
    case 'LOW':
    default:
      return {
        category: 'LOW',
        colorClass: 'text-emerald-400 bg-emerald-950/50 border-emerald-500/40',
        badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
        barColor: 'bg-gradient-to-r from-emerald-400 to-teal-500',
        glowClass: 'border-emerald-500/30',
        textAccent: 'text-emerald-400',
        label: 'LOW',
      };
  }
}

export function formatBytes(bytes, decimals = 2) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function formatTimestamp(isoString) {
  if (!isoString) return '--';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return String(isoString);
    return d.toISOString().replace('T', ' ').replace('Z', ' UTC');
  } catch {
    return String(isoString);
  }
}

export function formatUtcTime(isoString) {
  if (!isoString) return '--:--:-- UTC';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '--:--:-- UTC';
    return `${d.toISOString().substring(11, 19)} UTC`;
  } catch {
    return '--:--:-- UTC';
  }
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '--';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return String(isoString);
    const now = new Date();
    const diffSec = Math.floor((now - d) / 1000);

    if (diffSec < 60) return `${Math.max(0, diffSec)}s ago`;
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  } catch {
    return String(isoString);
  }
}

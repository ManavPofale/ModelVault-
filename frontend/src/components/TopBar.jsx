import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert, RefreshCw, Radio, UserPlus, Wifi, WifiOff, AlertTriangle } from 'lucide-react';
import { api } from '../api/client';

export default function TopBar({ onRefresh, isRefreshing }) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const {
    data: healthData,
    isLoading: isHealthLoading,
    isError: isHealthError,
  } = useQuery({
    queryKey: ['health'],
    queryFn: () => api.getHealth(),
    refetchInterval: 15000,
    retry: 0,
  });

  const formatUtcTime = (date) => {
    return date.toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
  };

  const isOffline = isHealthError || (!isHealthLoading && !healthData);
  const isDegraded = !isHealthLoading && !isOffline && healthData?.status !== 'ok';
  const isOnline = !isHealthLoading && !isOffline && healthData?.status === 'ok';

  return (
    <header className="sticky top-0 z-30 bg-charcoal/95 backdrop-blur-md border-b border-socBorder px-4 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
      {/* Brand & Wordmark */}
      <div className="flex items-center gap-3">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-md bg-red-950/70 border border-red-500/50 shadow-glow-red group-hover:border-red-400 transition-colors">
            <ShieldAlert className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-wider text-slate-100 uppercase font-mono flex items-center gap-1.5 group-hover:text-red-300 transition-colors">
                MODEL<span className="text-red-500">VAULT</span>
              </h1>
              {healthData?.version && (
                <span className="text-[11px] font-mono tracking-wider px-2 py-0.5 rounded bg-surface border border-socBorder text-slate-300">
                  API v{healthData.version}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 tracking-tight hidden sm:block">
              ML Model Access Anomaly Detection &amp; Incident Response
            </p>
          </div>
        </Link>
      </div>

      {/* Right controls: Live Health Check Status, UTC Clock, Sign Up, Refresh */}
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Live /health Indicator */}
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md bg-surface border text-[11px] font-mono ${
            isOffline
              ? 'border-red-500/50 text-red-300'
              : isDegraded
                ? 'border-amber-500/50 text-amber-300'
                : 'border-socBorder text-emerald-300'
          }`}
          title={
            isOffline
              ? 'Backend /api/v1/health check failed'
              : `Backend status: ${healthData?.status || 'checking'} | Database: ${healthData?.database || 'checking'}`
          }
        >
          {isOffline ? (
            <>
              <WifiOff className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="text-red-300 font-semibold uppercase tracking-wider">
                TELEMETRY OFFLINE
              </span>
            </>
          ) : isDegraded ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-amber-300 font-semibold uppercase tracking-wider">
                TELEMETRY DEGRADED
              </span>
              {healthData?.database && (
                <>
                  <span className="text-slate-400 hidden md:inline">|</span>
                  <span className="text-slate-300 uppercase hidden md:inline">
                    DB: {healthData.database}
                  </span>
                </>
              )}
            </>
          ) : isOnline ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-emerald-300 font-semibold uppercase tracking-wider">
                TELEMETRY ONLINE
              </span>
              {healthData?.database && (
                <>
                  <span className="text-slate-400 hidden md:inline">|</span>
                  <span className="text-slate-300 uppercase hidden md:inline">
                    DB: {healthData.database}
                  </span>
                </>
              )}
            </>
          ) : (
            <>
              <Radio className="w-3.5 h-3.5 text-slate-300 animate-pulse shrink-0" />
              <span className="text-slate-300 font-semibold uppercase tracking-wider">
                CHECKING HEALTH
              </span>
            </>
          )}
        </div>

        {/* Real-time UTC Clock */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-md bg-panel border border-socBorder text-slate-300 font-mono text-xs">
          <Radio className="w-3.5 h-3.5 text-cyberCyan animate-pulse-slow" />
          <span className="text-slate-300">SYS_TIME:</span>
          <span className="text-slate-100 font-medium">{formatUtcTime(currentTime)}</span>
        </div>

        {/* Sign Up / Enroll Link */}
        <Link
          to="/signup"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-red-950/40 hover:bg-red-900/50 border border-red-500/30 hover:border-red-500/60 text-red-300 hover:text-red-200 text-xs font-mono transition-all"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Enroll Operator</span>
        </Link>

        {/* Refresh Action */}
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface hover:bg-surfaceHover border border-socBorder active:scale-95 transition-all text-xs font-mono text-slate-200 hover:text-slate-100"
          title="Refresh Threat Telemetry"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-cyberCyan' : 'text-slate-300'}`} />
          <span className="hidden sm:inline">SYNC</span>
        </button>
      </div>
    </header>
  );
}

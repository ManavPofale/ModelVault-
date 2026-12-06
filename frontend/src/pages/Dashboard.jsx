import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import TopBar from '../components/TopBar';
import StatsStrip from '../components/StatsStrip';
import TopSuspiciousPanel from '../components/TopSuspiciousPanel';
import FilterBar from '../components/FilterBar';
import FlaggedModelsTable from '../components/FlaggedModelsTable';
import EvidenceDrawer from '../components/EvidenceDrawer';
import { StatsSkeleton, TopSuspiciousSkeleton, TableSkeleton } from '../components/Skeletons';
import { api } from '../api/client';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import { formatTimestamp } from '../utils/formatters';
import { AlertCircle, RefreshCw, Calendar } from 'lucide-react';

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [selectedModelForDrawer, setSelectedModelForDrawer] = useState(null);

  // Raw Filter States
  const [selectedUser, setSelectedUser] = useState('ALL');
  const [selectedModel, setSelectedModel] = useState('ALL');
  const [timeRange, setTimeRange] = useState('ALL');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewedFilter, setReviewedFilter] = useState('ALL');

  // Debounced filters (300ms)
  const debouncedSearch = useDebounce(searchQuery, 300);
  const debouncedStartDate = useDebounce(customStartDate, 300);
  const debouncedEndDate = useDebounce(customEndDate, 300);

  // 1. Fetch Users for Filter Dropdown
  const { data: usersList = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.getUsers(),
    staleTime: 5 * 60 * 1000,
  });

  const uniqueUsers = useMemo(() => {
    const seen = new Set();
    return usersList
      .map((u) => {
        if (typeof u === 'string') return { value: u, label: u };
        const val = u.user_id || u.id || u.username || u.name;
        const label = u.username ? `${u.username} (${val})` : (u.name || val);
        return val ? { value: val, label } : null;
      })
      .filter((u) => {
        if (!u || seen.has(u.value)) return false;
        seen.add(u.value);
        return true;
      });
  }, [usersList]);

  const userMap = useMemo(() => {
    const map = {};
    usersList.forEach((u) => {
      if (u && typeof u === 'object') {
        const key = u.user_id || u.id;
        if (key) map[key] = u.username || u.name || u.email || key;
      }
    });
    return map;
  }, [usersList]);

  // 2. Fetch Models for Filter Dropdown
  const { data: modelsList = [] } = useQuery({
    queryKey: ['models'],
    queryFn: () => api.getModels(),
    staleTime: 5 * 60 * 1000,
  });

  const uniqueModels = useMemo(() => {
    const seen = new Set();
    return modelsList
      .map((m) => {
        if (typeof m === 'string') return { value: m, label: m };
        const val = m.model_id || m.id || m.name || m.model_name;
        const name = m.name || m.model_name;
        const label = name && name !== val ? `${name} (${val})` : val;
        return val ? { value: val, label } : null;
      })
      .filter((m) => {
        if (!m || seen.has(m.value)) return false;
        seen.add(m.value);
        return true;
      });
  }, [modelsList]);

  const modelMap = useMemo(() => {
    const map = {};
    modelsList.forEach((m) => {
      if (m && typeof m === 'object') {
        const key = m.model_id || m.id;
        if (key) map[key] = m.name || m.model_name || key;
      }
    });
    return map;
  }, [modelsList]);

  // 3. Fetch Telemetry Stats from /dashboard/summary
  const {
    data: stats,
    isLoading: isStatsLoading,
    isRefetching: isStatsRefetching,
    error: statsError,
  } = useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: () => api.getStats(),
    staleTime: 30 * 1000,
  });

  // 4. Fetch Top 3 Suspicious Incidents
  const {
    data: topSuspicious = [],
    isLoading: isTopLoading,
    isRefetching: isTopRefetching,
    error: topError,
  } = useQuery({
    queryKey: ['dashboard', 'top-suspicious'],
    queryFn: () => api.getTopSuspicious(),
    staleTime: 30 * 1000,
  });

  // 5. Fetch Flagged Models with dynamic queryKey for auto-refetching
  const flaggedModelsQueryKey = useMemo(() => [
    'dashboard',
    'flagged-models',
    {
      user: selectedUser,
      model: selectedModel,
      reviewed: reviewedFilter,
      timeRange,
      search: debouncedSearch,
      startDate: debouncedStartDate,
      endDate: debouncedEndDate,
    },
  ], [
    selectedUser,
    selectedModel,
    reviewedFilter,
    timeRange,
    debouncedSearch,
    debouncedStartDate,
    debouncedEndDate,
  ]);

  const {
    data: rawFlaggedModels = [],
    isLoading: isFlaggedLoading,
    isRefetching: isFlaggedRefetching,
    isError: isFlaggedError,
    error: flaggedError,
    refetch: refetchFlagged,
  } = useQuery({
    queryKey: flaggedModelsQueryKey,
    queryFn: () =>
      api.getFlaggedModels({
        user_id: selectedUser !== 'ALL' ? selectedUser : undefined,
        model_id: selectedModel !== 'ALL' ? selectedModel : undefined,
        reviewed: reviewedFilter,
        search: debouncedSearch || undefined,
        start_time: timeRange === 'CUSTOM' && debouncedStartDate ? `${debouncedStartDate}T00:00:00Z` : undefined,
        end_time: timeRange === 'CUSTOM' && debouncedEndDate ? `${debouncedEndDate}T23:59:59Z` : undefined,
      }),
    staleTime: 30 * 1000,
  });

  const enrichIncident = useMemo(() => {
    return (item) => {
      if (!item) return item;
      const resolvedOwner = (item.user_id && userMap[item.user_id]) || item.owner;
      const isCloudEvent = item.has_model === false || item.model_id === 'mdl-unknown';
      const cloudTitle = item.event_name
        ? `${item.source || 'CLOUD'} • ${item.event_name}`
        : `Cloud Event (${item.event_id || 'IAM/EC2'})`;
      const resolvedModelName = isCloudEvent
        ? cloudTitle
        : (item.model_id && modelMap[item.model_id]) || item.model_name;
      return {
        ...item,
        owner: resolvedOwner,
        model_name: resolvedModelName,
      };
    };
  }, [userMap, modelMap]);

  const enrichedTopSuspicious = useMemo(
    () => topSuspicious.map(enrichIncident),
    [topSuspicious, enrichIncident]
  );

  const enrichedFlaggedModels = useMemo(
    () => rawFlaggedModels.map(enrichIncident),
    [rawFlaggedModels, enrichIncident]
  );

  // Client-side supplementary filter
  const filteredModels = useMemo(() => {
    return enrichedFlaggedModels.filter((item) => {
      // 1. Search Query filter (name, reason, id, owner, event_id, severity)
      if (debouncedSearch.trim() !== '') {
        const query = debouncedSearch.toLowerCase();
        const matchesName = item.model_name?.toLowerCase().includes(query);
        const matchesReason = item.reason?.toLowerCase().includes(query);
        const matchesOwner = item.owner?.toLowerCase().includes(query) || item.user_id?.toLowerCase().includes(query);
        const matchesId = item.model_id?.toLowerCase().includes(query) || item.event_id?.toLowerCase().includes(query);
        const matchesSeverity = item.severity?.toLowerCase().includes(query);
        if (!matchesName && !matchesReason && !matchesOwner && !matchesId && !matchesSeverity) return false;
      }

      // 2. User Filter
      if (selectedUser !== 'ALL' && item.owner !== selectedUser && item.user_id !== selectedUser) {
        return false;
      }

      // 3. Model Filter
      if (selectedModel !== 'ALL' && item.model_name !== selectedModel && item.model_id !== selectedModel) {
        return false;
      }

      // 4. Reviewed Filter
      if (reviewedFilter === 'REVIEWED' && !item.reviewed) return false;
      if (reviewedFilter === 'UNREVIEWED' && item.reviewed) return false;

      // 5. Time Range Filter (24H, 7D, 30D)
      if (timeRange !== 'ALL' && item.flagged_at) {
        const itemTime = new Date(item.flagged_at).getTime();
        const now = Date.now();

        if (timeRange === '24H' && now - itemTime > 24 * 60 * 60 * 1000) return false;
        if (timeRange === '7D' && now - itemTime > 7 * 24 * 60 * 60 * 1000) return false;
        if (timeRange === '30D' && now - itemTime > 30 * 24 * 60 * 60 * 1000) return false;
        if (timeRange === 'CUSTOM') {
          if (debouncedStartDate && itemTime < new Date(`${debouncedStartDate}T00:00:00Z`).getTime()) return false;
          if (debouncedEndDate && itemTime > new Date(`${debouncedEndDate}T23:59:59Z`).getTime()) return false;
        }
      }

      return true;
    });
  }, [
    enrichedFlaggedModels,
    debouncedSearch,
    selectedUser,
    selectedModel,
    reviewedFilter,
    timeRange,
    debouncedStartDate,
    debouncedEndDate,
  ]);

  const matchesIncident = (item, targetId) =>
    item && (item.id === targetId || item.event_id === targetId || item.model_id === targetId);

  // Optimistic Reviewed Status Mutation
  const reviewMutation = useMutation({
    mutationFn: ({ modelId, newReviewed }) => api.reviewFlaggedModel(modelId, newReviewed),
    onMutate: async ({ modelId, newReviewed }) => {
      await queryClient.cancelQueries({ queryKey: ['dashboard'] });

      const previousFlagged = queryClient.getQueryData(flaggedModelsQueryKey);
      const previousTop = queryClient.getQueryData(['dashboard', 'top-suspicious']);
      const previousStats = queryClient.getQueryData(['dashboard', 'stats']);

      queryClient.setQueryData(flaggedModelsQueryKey, (old) => {
        if (!old) return [];
        return old.map((m) => (matchesIncident(m, modelId) ? { ...m, reviewed: newReviewed } : m));
      });

      queryClient.setQueryData(['dashboard', 'top-suspicious'], (old) => {
        if (!old) return [];
        return old.map((m) => (matchesIncident(m, modelId) ? { ...m, reviewed: newReviewed } : m));
      });

      setSelectedModelForDrawer((prev) =>
        matchesIncident(prev, modelId) ? { ...prev, reviewed: newReviewed } : prev
      );

      return { previousFlagged, previousTop, previousStats };
    },
    onError: (err, variables, context) => {
      if (context?.previousFlagged) {
        queryClient.setQueryData(flaggedModelsQueryKey, context.previousFlagged);
      }
      if (context?.previousTop) {
        queryClient.setQueryData(['dashboard', 'top-suspicious'], context.previousTop);
      }
      if (context?.previousStats) {
        queryClient.setQueryData(['dashboard', 'stats'], context.previousStats);
      }

      setSelectedModelForDrawer((prev) =>
        matchesIncident(prev, variables.modelId) ? { ...prev, reviewed: !variables.newReviewed } : prev
      );

      addToast({
        title: 'Triage Update Failed',
        message: `Could not sync triage status for incident ${variables.modelId}. Reverting changes. (${err.message})`,
        type: 'error',
      });
    },
    onSuccess: (data, variables) => {
      addToast({
        title: variables.newReviewed ? 'Incident Marked Reviewed' : 'Incident Re-Opened',
        message: `Triage record for incident ${variables.modelId} updated in audit log.`,
        type: 'success',
      });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleToggleReviewed = (incidentId) => {
    const target = enrichedFlaggedModels.find((m) => matchesIncident(m, incidentId)) ||
      enrichedTopSuspicious.find((m) => matchesIncident(m, incidentId)) ||
      selectedModelForDrawer;
    const currentReviewed = target?.reviewed || false;
    reviewMutation.mutate({ modelId: incidentId, newReviewed: !currentReviewed });
  };

  const isRefreshing = isStatsRefetching || isTopRefetching || isFlaggedRefetching;
  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    addToast({
      title: 'Telemetry Synced',
      message: 'Refreshed active threat vectors and SOC metrics.',
      type: 'info',
      duration: 2500,
    });
  };

  const handleResetFilters = () => {
    setSelectedUser('ALL');
    setSelectedModel('ALL');
    setTimeRange('ALL');
    setCustomStartDate('');
    setCustomEndDate('');
    setSearchQuery('');
    setReviewedFilter('ALL');
  };

  return (
    <div className="min-h-screen bg-void flex flex-col font-sans">
      {/* Top Bar */}
      <TopBar onRefresh={handleRefresh} isRefreshing={isRefreshing} />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Section 1: Stats Strip */}
        {isStatsLoading ? (
          <StatsSkeleton />
        ) : (
          <StatsStrip stats={stats} />
        )}

        {/* Section 2: Top 3 Suspicious Events Panel */}
        {isTopLoading ? (
          <TopSuspiciousSkeleton />
        ) : (
          <TopSuspiciousPanel
            topSuspicious={enrichedTopSuspicious}
            onSelectModel={setSelectedModelForDrawer}
          />
        )}

        {/* Section 3: Filter Bar & Main Flagged Models Table */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-100 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
              <span>All Flagged Model Incidents</span>
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-300">
              {stats?.dataset_window_start && stats?.dataset_window_end && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface border border-socBorder text-[11px] text-slate-200">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>
                    Dataset window: {formatTimestamp(stats.dataset_window_start)} to {formatTimestamp(stats.dataset_window_end)}
                  </span>
                </span>
              )}
              <span>
                Showing {filteredModels.length} of {enrichedFlaggedModels.length} incidents
              </span>
            </div>
          </div>

          <FilterBar
            users={uniqueUsers}
            models={uniqueModels}
            selectedUser={selectedUser}
            setSelectedUser={setSelectedUser}
            selectedModel={selectedModel}
            setSelectedModel={setSelectedModel}
            timeRange={timeRange}
            setTimeRange={setTimeRange}
            customStartDate={customStartDate}
            setCustomStartDate={setCustomStartDate}
            customEndDate={customEndDate}
            setCustomEndDate={setCustomEndDate}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            reviewedFilter={reviewedFilter}
            setReviewedFilter={setReviewedFilter}
            onResetFilters={handleResetFilters}
            totalResults={filteredModels.length}
          />

          {isFlaggedLoading ? (
            <TableSkeleton />
          ) : isFlaggedError ? (
            <div className="bg-panel border border-red-500/40 rounded-lg p-10 text-center">
              <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-2" />
              <h3 className="text-sm font-mono font-bold text-red-300">
                Failed to Retrieve Threat Audit Stream
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                {flaggedError?.message || 'The server returned an error while fetching flagged models.'}
              </p>
              <button
                onClick={() => refetchFlagged()}
                className="mt-4 px-3.5 py-1.5 rounded bg-surface hover:bg-surfaceHover border border-socBorder text-xs font-mono text-slate-200 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Stream Query</span>
              </button>
            </div>
          ) : (
            <FlaggedModelsTable
              models={filteredModels}
              onSelectModel={setSelectedModelForDrawer}
              onToggleReviewed={handleToggleReviewed}
              selectedModelId={selectedModelForDrawer?.id || selectedModelForDrawer?.event_id || selectedModelForDrawer?.model_id}
            />
          )}
        </section>
      </main>

      {/* Evidence Side Drawer Modal */}
      <EvidenceDrawer
        model={selectedModelForDrawer}
        onClose={() => setSelectedModelForDrawer(null)}
        onToggleReviewed={handleToggleReviewed}
      />

      {/* Security Footer */}
      <footer className="mt-16 border-t border-socBorder/60 bg-charcoal/40 py-6 px-4 text-center text-xs font-mono text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>MODELVAULT THREAT INTELLIGENCE &bull; CONTINUOUS AUDIT ENGINE</span>
          </div>
          <div className="text-slate-400 text-[11px]">
            CLASSIFIED // INTERNAL SEC-OPS ACCESS ONLY
          </div>
        </div>
      </footer>
    </div>
  );
}

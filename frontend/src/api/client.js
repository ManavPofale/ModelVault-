/**
 * ModelVault API Client
 * Consumes FastAPI REST endpoints under /api/v1 with centralized error handling,
 * response normalization, filter parameter formatting, and mock fallback option.
 */

import { mockData } from '../mockData';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
const USE_MOCK_FALLBACK = import.meta.env.VITE_USE_MOCK_FALLBACK === 'true';

// Local triage state storage
let localReviewedState = {};

/**
 * Custom API Error class with status code and error details.
 */
export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

/**
 * Shared fetch helper for JSON parsing, HTTP error checks, and timeouts.
 */
async function request(endpoint, options = {}) {
  const url = `${BASE_URL.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...options.headers,
    },
    ...options,
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  config.signal = controller.signal;

  try {
    const response = await fetch(url, config);
    clearTimeout(timeoutId);

    // Handle non-JSON or empty responses
    const contentType = response.headers.get('content-type');
    let data = null;
    if (contentType && contentType.includes('application/json')) {
      data = await response.json().catch(() => null);
    } else {
      const text = await response.text().catch(() => '');
      data = text ? { message: text } : null;
    }

    if (!response.ok) {
      const errorMessage =
        data?.error?.message || data?.detail || data?.message || `Request failed with HTTP status ${response.status}`;
      throw new ApiError(errorMessage, response.status, data);
    }

    return data;
  } catch (err) {
    clearTimeout(timeoutId);

    if (err.name === 'AbortError') {
      throw new ApiError(`Connection timed out after 10000ms connecting to ${url}`, 408);
    }

    if (err instanceof ApiError) {
      throw err;
    }

    if (USE_MOCK_FALLBACK) {
      console.warn(`[ModelVault API] Network issue for ${url}, falling back to mock mode.`, err);
      return null; // Signals fallback to caller
    }

    throw new ApiError(
      `Unable to reach backend at ${BASE_URL}. Verify backend service is running. (${err.message})`,
      0
    );
  }
}

/**
 * Helper to normalize backend SuspiciousEvent response objects
 * into the unified UI structure expected by frontend components.
 */
function normalizeSuspiciousEvent(item) {
  if (!item) return null;
  const itemKey = item.event_id || item.model_id || item.id;
  const isReviewed =
    item.reviewed !== undefined
      ? Boolean(item.reviewed)
      : (localReviewedState[itemKey] !== undefined ? localReviewedState[itemKey] : false);
  const validSeverities = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const rawSeverity = String(item.severity || 'LOW').toUpperCase();
  const normalizedSeverity = validSeverities.includes(rawSeverity) ? rawSeverity : 'LOW';
  const hasModel = Boolean(item.model_id && item.model_id !== 'mdl-unknown');

  // Parse evidence array into standard event objects if strings are returned
  const formattedEvidence = Array.isArray(item.evidence)
    ? item.evidence.map((ev, idx) => {
        if (typeof ev === 'string') {
          return {
            event_id: `ev-${idx + 1}`,
            source: item.source || (hasModel ? 'MODEL_ACCESS' : 'CLOUD'),
            event_name: item.event_name || 'SecurityActivity',
            ip_address: item.ip_address || 'N/A',
            event_time_reconciled: item.timestamp || new Date().toISOString(),
            extra: { detail: ev }
          };
        }
        return ev;
      })
    : [];

  return {
    ...item,
    id: itemKey,
    event_id: item.event_id || itemKey,
    model_id: item.model_id || 'mdl-unknown',
    has_model: hasModel,
    source: item.source || (hasModel ? 'MODEL' : 'CLOUD'),
    event_name: item.event_name || null,
    model_name:
      item.model_name ||
      (hasModel ? item.model_id : (item.event_name ? `${item.source || 'CLOUD'} • ${item.event_name}` : `Cloud Event (${item.event_id || itemKey})`)),
    owner: item.owner || item.user_id || 'usr-unknown',
    user_id: item.user_id || item.owner || 'usr-unknown',
    flagged_at: item.timestamp || item.flagged_at || new Date().toISOString(),
    timestamp: item.timestamp || item.flagged_at || new Date().toISOString(),
    anomaly_score: item.anomaly_score !== undefined && item.anomaly_score !== null ? Number(item.anomaly_score) : 0.0,
    risk_score: item.risk_score !== undefined && item.risk_score !== null ? Number(item.risk_score) : 0.0,
    severity: normalizedSeverity,
    reason: item.reason || (normalizedSeverity === 'LOW' ? 'Low-risk anomaly' : 'No details recorded.'),
    evidence: formattedEvidence,
    reviewed: isReviewed,
    assigned_to: item.assigned_to || null,
  };
}

/**
 * API Service Contract
 */
export const api = {
  /**
   * GET /api/v1/health
   * Live backend & database health check (never mocked offline/online).
   */
  async getHealth() {
    const url = `${BASE_URL.replace(/\/$/, '')}/health`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!response.ok) {
        throw new ApiError(`Health check returned HTTP ${response.status}`, response.status);
      }
      return await response.json();
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof ApiError) throw err;
      throw new ApiError(err?.message || 'Backend health check unreachable', 0);
    }
  },

  /**
   * GET /dashboard/summary
   * Returns complete telemetry stats and top suspicious incidents.
   */
  async getDashboardSummary() {
    try {
      const data = await request('/dashboard/summary');
      if (data) {
        return {
          total_models: data.total_models ?? 0,
          total_users: data.total_users ?? 0,
          total_events: data.total_events ?? 0,
          models_at_risk: data.models_at_risk ?? 0,
          flagged_count: data.models_at_risk ?? 0,
          total_incidents: data.suspicious_events ?? 0,
          unreviewed_incidents: data.unreviewed_incidents ?? data.suspicious_events ?? 0,
          active_anomalies: data.anomalous_events ?? 0,
          suspicious_events: data.suspicious_events ?? 0,
          exfiltration_events: data.exfiltration_suspected_events ?? 0,
          production_usage_events: data.production_usage_events ?? 0,
          dataset_window_start: data.dataset_window_start || null,
          dataset_window_end: data.dataset_window_end || null,
          top_suspicious: (data.top_suspicious_events || []).map(normalizeSuspiciousEvent),
        };
      }
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
    }
    const mockTimes = mockData.flaggedModels
      .map((m) => new Date(m.flagged_at).getTime())
      .filter((t) => !Number.isNaN(t));
    // Fallback if configured
    return {
      total_models: mockData.stats.total_models,
      models_at_risk: mockData.stats.flagged_count,
      flagged_count: mockData.stats.flagged_count,
      total_incidents: mockData.flaggedModels.length,
      unreviewed_incidents: mockData.flaggedModels.filter((m) => !m.reviewed).length,
      active_anomalies: mockData.stats.active_anomalies,
      dataset_window_start: mockTimes.length ? new Date(Math.min(...mockTimes)).toISOString() : null,
      dataset_window_end: mockTimes.length ? new Date(Math.max(...mockTimes)).toISOString() : null,
      top_suspicious: mockData.topSuspicious.map(normalizeSuspiciousEvent),
    };
  },

  /**
   * GET /dashboard/stats — Telemetry stats
   */
  async getStats() {
    try {
      const summary = await this.getDashboardSummary();
      return summary;
    } catch (err) {
      if (USE_MOCK_FALLBACK) {
        return {
          total_models: mockData.stats.total_models,
          flagged_count: mockData.stats.flagged_count,
          active_anomalies: mockData.stats.active_anomalies,
        };
      }
      throw err;
    }
  },

  /**
   * GET /dashboard/top-suspicious
   * Returns top 3 anomalous/suspicious incidents.
   */
  async getTopSuspicious() {
    try {
      const data = await request('/dashboard/top-suspicious');
      if (Array.isArray(data)) {
        return data.map(normalizeSuspiciousEvent);
      }
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
    }
    return mockData.topSuspicious.map(normalizeSuspiciousEvent);
  },

  /**
   * GET /suspicious-events?user_id=&model_id=&severity=&start_time=&end_time=&skip=&limit=
   * Lists all flagged suspicious model incidents with filtering.
   */
  async getFlaggedModels(filters = {}) {
    const params = new URLSearchParams();
    if (filters.user_id && filters.user_id !== 'ALL') params.append('user_id', filters.user_id);
    if (filters.model_id && filters.model_id !== 'ALL') params.append('model_id', filters.model_id);
    if (filters.severity && filters.severity !== 'ALL') params.append('severity', filters.severity);
    if (filters.reviewed === 'REVIEWED') params.append('reviewed', 'true');
    if (filters.reviewed === 'UNREVIEWED') params.append('reviewed', 'false');
    if (filters.sort_by) params.append('sort_by', filters.sort_by);
    if (filters.sort_order) params.append('sort_order', filters.sort_order);
    if (filters.start_time) params.append('start_time', filters.start_time);
    if (filters.end_time) params.append('end_time', filters.end_time);
    if (filters.limit) params.append('limit', filters.limit);
    if (filters.skip !== undefined) params.append('skip', filters.skip);

    const qs = params.toString() ? `?${params.toString()}` : '';
    try {
      const data = await request(`/suspicious-events${qs}`);
      if (Array.isArray(data)) {
        return data.map(normalizeSuspiciousEvent);
      }
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
    }

    // Mock fallback logic
    let list = mockData.flaggedModels.map(normalizeSuspiciousEvent);
    if (filters.reviewed === 'REVIEWED') {
      list = list.filter((m) => m.reviewed);
    } else if (filters.reviewed === 'UNREVIEWED') {
      list = list.filter((m) => !m.reviewed);
    }
    return list;
  },

  /**
   * GET /suspicious-events
   */
  async getSuspiciousEvents(filters = {}) {
    return this.getFlaggedModels(filters);
  },

  /**
   * GET /suspicious-events/{id}
   */
  async getSuspiciousEventById(id) {
    try {
      const data = await request(`/suspicious-events/${id}`);
      return normalizeSuspiciousEvent(data);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      const found = mockData.flaggedModels.find((m) => m.model_id === id || m.id === id);
      return normalizeSuspiciousEvent(found);
    }
  },

  /**
   * On-demand evidence and investigation timeline fetcher for a specific incident or model
   */
  async getModelEvidence(target) {
    const isObj = target && typeof target === 'object';
    const eventId = isObj ? target.event_id || target.id : null;
    const modelId = isObj ? target.model_id : target;

    const mapTimelineSteps = (timeline) =>
      timeline.map((step, idx) => ({
        event_id: step.event_id || `evt-${idx + 1}`,
        source: step.source || 'CLOUD',
        event_name: step.event_name || 'SecurityEvent',
        user_id: step.user_id || 'usr-unknown',
        ip_address: step.ip_address || 'N/A',
        event_time_reconciled: step.timestamp || new Date().toISOString(),
        extra: {
          ...(step.evidence && typeof step.evidence === 'object' ? step.evidence : {}),
          anomaly_score: step.anomaly_score,
          is_anomaly: step.is_anomaly,
          exfiltration_suspected: step.exfiltration_suspected,
          reconciled_offset_seconds: step.reconciled_offset_seconds,
          correlation_reason: step.correlation_reason,
        },
      }));

    try {
      // 1. Prefer exact event investigation timeline when eventId is available
      if (eventId && !String(eventId).startsWith('mod-')) {
        const eventTimeline = await request(`/investigations/event/${eventId}`);
        if (eventTimeline && Array.isArray(eventTimeline.timeline)) {
          return mapTimelineSteps(eventTimeline.timeline);
        }
      }

      // 2. Try model investigation timeline only when a real model_id is present
      if (modelId && modelId !== 'mdl-unknown') {
        const timelineData = await request(`/investigations/model/${modelId}`);
        if (timelineData && Array.isArray(timelineData.timeline)) {
          return mapTimelineSteps(timelineData.timeline);
        }
      }

      // 3. Fallback to suspicious event detail record
      const lookupId = eventId || modelId;
      if (lookupId && lookupId !== 'mdl-unknown') {
        const se = await request(`/suspicious-events/${lookupId}`);
        if (se && Array.isArray(se.evidence)) {
          return normalizeSuspiciousEvent(se).evidence;
        }
      }
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
    }
    const found = mockData.flaggedModels.find((m) => m.model_id === modelId || m.id === eventId);
    return found?.evidence || [];
  },

  /**
   * GET /models — List all registered ML models
   */
  async getModels() {
    try {
      const data = await request('/models');
      if (Array.isArray(data)) return data;
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
    }
    return mockData.flaggedModels.map((m) => ({
      id: m.model_id,
      model_id: m.model_id,
      name: m.model_name,
      model_name: m.model_name,
      owner: m.owner,
    }));
  },

  /**
   * GET /models/{id} — Detailed model metadata
   */
  async getModelById(id) {
    try {
      return await request(`/models/${id}`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return { id, model_id: id, name: id };
    }
  },

  /**
   * GET /users — List all system users / owners
   */
  async getUsers() {
    try {
      const data = await request('/users');
      if (Array.isArray(data)) return data;
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
    }
    const owners = Array.from(new Set(mockData.flaggedModels.map((m) => m.owner)));
    return owners.map((o, idx) => ({
      id: `usr-00${idx + 1}`,
      user_id: `usr-00${idx + 1}`,
      name: o,
      username: o,
      email: `${o}@modelvault.io`,
    }));
  },

  /**
   * GET /users/{id}/investigation
   */
  async getUserInvestigation(userId) {
    try {
      return await request(`/investigations/user/${userId}`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return { user_id: userId, timeline: [] };
    }
  },

  /**
   * GET /events — Raw/Normalized log events stream
   */
  async getEvents(filters = {}) {
    const params = new URLSearchParams();
    if (filters.user_id && filters.user_id !== 'ALL') params.append('user_id', filters.user_id);
    if (filters.model_id && filters.model_id !== 'ALL') params.append('model_id', filters.model_id);
    if (filters.source && filters.source !== 'ALL') params.append('source', filters.source);
    if (filters.start_time) params.append('start_time', filters.start_time);
    if (filters.end_time) params.append('end_time', filters.end_time);
    if (filters.anomaly_only) params.append('anomaly_only', true);
    if (filters.limit) params.append('limit', filters.limit);
    if (filters.skip !== undefined) params.append('skip', filters.skip);

    const qs = params.toString() ? `?${params.toString()}` : '';
    try {
      return await request(`/events${qs}`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return mockData.flaggedModels.flatMap((m) => m.evidence || []);
    }
  },

  /**
   * GET /events/{id}
   */
  async getEventById(id) {
    try {
      return await request(`/events/${id}`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return null;
    }
  },

  /**
   * GET /anomalies
   */
  async getAnomalies(filters = {}) {
    const params = new URLSearchParams();
    if (filters.anomalous_only) params.append('anomalous_only', true);
    if (filters.limit) params.append('limit', filters.limit);
    if (filters.skip !== undefined) params.append('skip', filters.skip);
    const qs = params.toString() ? `?${params.toString()}` : '';

    try {
      return await request(`/anomalies${qs}`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return [];
    }
  },

  /**
   * GET /anomalies/top
   */
  async getTopAnomalies(limit = 3) {
    try {
      return await request(`/anomalies/top?limit=${limit}`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return [];
    }
  },

  /**
   * GET /investigations/event/{id}
   */
  async getEventInvestigation(eventId) {
    try {
      return await request(`/investigations/event/${eventId}`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return { event_id: eventId, timeline: [] };
    }
  },

  /**
   * GET /investigations/model/{id}
   */
  async getModelInvestigation(modelId) {
    try {
      return await request(`/investigations/model/${modelId}`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return { model_id: modelId, timeline: [] };
    }
  },

  /**
   * GET /investigations/identity/{userId}/timeline
   * Read-only chronological attack-chain timeline for an identity.
   */
  async getIdentityTimeline(userId) {
    if (!userId || userId === 'usr-unknown') {
      return {
        user_id: userId || 'usr-unknown',
        username: userId || 'unknown',
        total_events_count: 0,
        compromise_events_count: 0,
        model_access_events_count: 0,
        exfiltration_events_count: 0,
        timeline: [],
      };
    }
    try {
      return await request(`/investigations/identity/${encodeURIComponent(userId)}/timeline`);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return {
        user_id: userId,
        username: userId,
        total_events_count: 0,
        compromise_events_count: 0,
        model_access_events_count: 0,
        exfiltration_events_count: 0,
        timeline: [],
      };
    }
  },

  /**
   * PATCH /suspicious-events/{id}/triage
   * Persists analyst triage review state and/or assignment in backend database.
   */
  async triageIncident(incidentId, payload) {
    if (payload.reviewed !== undefined) {
      localReviewedState[incidentId] = payload.reviewed;
    }
    try {
      const updated = await request(`/suspicious-events/${incidentId}/triage`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return normalizeSuspiciousEvent(updated);
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return { event_id: incidentId, model_id: incidentId, ...payload, status: 'success' };
    }
  },

  /**
   * PATCH /suspicious-events/{id}/triage (reviewed toggle convenience wrapper)
   */
  async reviewFlaggedModel(incidentId, reviewed = true) {
    return this.triageIncident(incidentId, { reviewed });
  },

  /**
   * POST /users
   */
  async signUp(userData) {
    try {
      return await request('/users', {
        method: 'POST',
        body: JSON.stringify(userData),
      });
    } catch (err) {
      if (!USE_MOCK_FALLBACK) throw err;
      return {
        id: `usr-${Date.now()}`,
        username: userData.username,
        email: userData.email,
        role: userData.role || 'SecOps Analyst',
        department: userData.department || 'Threat Intel',
        created_at: new Date().toISOString(),
      };
    }
  },
};

/**
 * Central VoltOps API service module.
 * Set VITE_API_BASE (or VITE_API_BASE_URL) to e.g. http://127.0.0.1:8000
 * when connecting to a separate FastAPI backend. Leave empty to use
 * same-origin /api routes.
 */
const RAW_BASE =
  import.meta.env.VITE_API_BASE ||
  import.meta.env.VITE_API_BASE_URL ||
  '';

export const API_BASE = RAW_BASE.replace(/\/+$/, '');

async function requestJson(path, options = {}) {
  const url = `${API_BASE}${path}`;
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error(
      API_BASE
        ? `Could not reach the VoltOps server at ${API_BASE}. Make sure the backend is running.`
        : 'Could not reach the VoltOps server. Check that the backend is running and try again.',
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.detail ||
      data?.message ||
      `Request failed (HTTP ${response.status}). Please try again.`;
    const error = new Error(message);
    error.status = response.status;
    error.payload = data;
    throw error;
  }

  return data;
}

export function fetchHealth() {
  return requestJson('/api/health');
}

export function fetchDemoFleet() {
  return requestJson('/api/demo');
}

export function optimizeChargingPlan(scenarioPayload) {
  return requestJson('/api/optimize', {
    method: 'POST',
    body: JSON.stringify(scenarioPayload),
  });
}

export function explainSchedule({ event, result, model, bay_id }) {
  const payload = {
    event,
    result,
  };
  if (model) payload.model = model;
  if (bay_id) payload.bay_id = bay_id;
  return requestJson('/api/agents/explain', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchLatestTelemetry() {
  return requestJson('/api/telemetry/latest');
}

export function fetchMqttStatus() {
  return requestJson('/api/mqtt/status');
}

export function simulateSampleTelemetry() {
  return requestJson('/api/telemetry/simulate', { method: 'POST' });
}

export function sendChargerCommand(bayId, command, maxPowerKw) {
  const body = { command };
  if (maxPowerKw !== undefined && maxPowerKw !== null) {
    body.max_power_kw = maxPowerKw;
  }
  return requestJson(`/api/chargers/${encodeURIComponent(bayId)}/command`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

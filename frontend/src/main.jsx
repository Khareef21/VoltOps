import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const LIVE_TELEMETRY_TTL_MS = 15000;
const BAY_BY_VEHICLE = { 'EV-01': 'BAY-01' };

function App() {
  const [scenario, setScenario] = useState(null);
  const [result, setResult] = useState(null);
  const [telemetry, setTelemetry] = useState([]);
  const [mqtt, setMqtt] = useState({ connected: false, error: null, topic_prefix: null });
  const [explanation, setExplanation] = useState('Run a charging plan to see VoltOps explain its recommendation.');
  const [explanationMeta, setExplanationMeta] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [activePage, setActivePage] = useState('overview');

  const loadDemo = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/demo`);
      if (!response.ok) throw new Error('Could not load demo fleet');
      setScenario(await response.json());
      setResult(null);
      setExplanation('Demo fleet loaded. Create a charging plan to see the recommended schedule.');
      setExplanationMeta(null);
      setNotice('Demo fleet restored.');
    } catch {
      setNotice('Backend not reachable. Start FastAPI on port 8000.');
    }
  }, []);

  const refreshTelemetry = useCallback(async () => {
    try {
      const [telemetryResponse, mqttResponse] = await Promise.all([
        fetch(`${API}/api/telemetry/latest`),
        fetch(`${API}/api/mqtt/status`),
      ]);
      if (telemetryResponse.ok) {
        const data = await telemetryResponse.json();
        setTelemetry(data.messages || []);
      }
      if (mqttResponse.ok) setMqtt(await mqttResponse.json());
    } catch {
      setMqtt(current => ({ ...current, connected: false, error: 'Backend unreachable' }));
    }
  }, []);

  useEffect(() => {
    loadDemo();
    refreshTelemetry();
    const timer = setInterval(refreshTelemetry, 4000);
    return () => clearInterval(timer);
  }, [loadDemo, refreshTelemetry]);

  const runOptimisation = async (nextScenario, eventLabel = 'Normal operation') => {
    if (!nextScenario) return;
    setBusy(true);
    setNotice('VoltOps is preparing a charging plan…');
    try {
      const response = await fetch(`${API}/api/optimize`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextScenario),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Optimisation failed');
      setResult(data);
      let liveReading = null;
      try {
        const telemetryResponse = await fetch(`${API}/api/telemetry/latest`);
        if (telemetryResponse.ok) {
          const telemetryData = await telemetryResponse.json();
          setTelemetry(telemetryData.messages || []);
          const currentMqtt = {
            connected: Boolean(telemetryData.mqtt_connected),
            topic_prefix: telemetryData.topic_prefix || mqtt.topic_prefix,
          };
          setMqtt(current => ({ ...current, ...currentMqtt }));
          liveReading = (telemetryData.messages || []).find(
            item => isFreshMqttReading(item, currentMqtt),
          ) || null;
        }
      } catch {
        liveReading = null;
      }
      const explainResponse = await fetch(`${API}/api/agents/explain`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: eventLabel, result: data, bay_id: liveReading?.bay_id }),
      });
      const explainData = await explainResponse.json();
      if (!explainResponse.ok) throw new Error(explainData.detail || 'Explanation request failed');
      setExplanation(explainData.explanation || data.message || 'No explanation available.');
      const receivedLiveTelemetry = Boolean(
        liveReading
        && explainData.observed_readings?.bay_id === liveReading.bay_id
        && explainData.observed_readings?.source === liveReading.source,
      );
      setExplanationMeta({
        source: explainData.source || 'unknown',
        model: explainData.model || null,
        telemetry: receivedLiveTelemetry
          ? { bayId: liveReading.bay_id, receivedAt: liveReading.received_at }
          : null,
      });
      setNotice(data.feasible ? 'Charging plan created.' : 'Some vehicles cannot meet their target under the current limits.');
    } catch (error) {
      setNotice(error.message || 'Could not connect to the VoltOps backend.');
    } finally {
      setBusy(false);
    }
  };

  const simulateChargerFailure = () => {
    if (!scenario) return;
    const next = { ...scenario, failed_chargers: Math.min(scenario.charger_count - 1, scenario.failed_chargers + 1) };
    setScenario(next);
    runOptimisation(next, 'A charging station has become unavailable. Replan using the remaining stations.');
  };

  const simulateUrgentDeparture = () => {
    if (!scenario) return;
    const next = {
      ...scenario,
      vehicles: scenario.vehicles.map(v => v.id === 'EV-02' ? { ...v, departure_slot: 12, priority: 5 } : v),
    };
    setScenario(next);
    runOptimisation(next, 'EV-02 has received an earlier departure request. Reprioritise the fleet and rebuild the plan.');
  };

  const createSampleTelemetry = async () => {
    try {
      const response = await fetch(`${API}/api/telemetry/simulate`, { method: 'POST' });
      if (!response.ok) throw new Error('Unable to create sample telemetry');
      await refreshTelemetry();
      setNotice('Sample charger telemetry added. This is an HTTP demo, not the Wokwi device.');
    } catch (error) { setNotice(error.message); }
  };

  const sendCommand = async (command) => {
    try {
      const response = await fetch(`${API}/api/chargers/BAY-01/command`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Command could not be sent');
      setNotice(`${command} command published to BAY-01.`);
    } catch (error) { setNotice(error.message); }
  };

  const readyCount = result?.metrics?.ready_vehicles ?? 0;
  const totalCount = scenario?.vehicles?.length ?? 0;
  const peak = result?.metrics?.peak_kw;
  const latestTelemetry = telemetry.find(
    item => item.bay_id === 'BAY-01' || item.device_id === 'BAY-01',
  ) || null;
  const latestTelemetryMode = getTelemetryMode(latestTelemetry, mqtt, 'BAY-01');
  const hasLiveTelemetry = telemetry.some(item => isFreshMqttReading(item, mqtt));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">V</div><div><strong>VoltOps</strong><small>FLEET ENERGY MANAGER</small></div></div>
        <div className="site-picker"><small>YOUR DEPOT</small><strong>Central Delivery Hub</strong><span>⌄</span></div>
        <nav>
          <button className={activePage === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setActivePage('overview')}>▦ <span>Overview</span></button>
          <button className={activePage === 'schedule' ? 'nav-item active' : 'nav-item'} onClick={() => setActivePage('schedule')}>◷ <span>Charging plan</span></button>
          <button className={activePage === 'energy' ? 'nav-item active' : 'nav-item'} onClick={() => setActivePage('energy')}>ϟ <span>Energy & power</span></button>
          <button className={activePage === 'assets' ? 'nav-item active' : 'nav-item'} onClick={() => setActivePage('assets')}>▣ <span>Vehicles & chargers</span></button>
          <button className={activePage === 'alerts' ? 'nav-item active' : 'nav-item'} onClick={() => setActivePage('alerts')}>♧ <span>Alerts</span></button>
        </nav>
        <div className="sidebar-bottom"><span className={mqtt.connected ? 'status-dot online' : 'status-dot'} />{mqtt.connected ? 'MQTT connected' : 'MQTT waiting'}<small>Virtual hardware integration</small></div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><div className="eyebrow">ENERGY OPERATIONS / CENTRAL DELIVERY HUB</div><h1>{activePage === 'overview' ? 'Good morning, Fleet Manager' : activePage === 'schedule' ? 'Charging plan' : activePage === 'energy' ? 'Energy & power' : activePage === 'assets' ? 'Vehicles & chargers' : 'Alerts & recommendations'}</h1><p>Keep your vehicles ready while making better use of available electricity.</p></div>
          <div className="topbar-actions"><span className="live-pill"><i /> {hasLiveTelemetry ? 'LIVE MQTT · WOKWI SIMULATOR' : 'DEMO FLEET · SIMULATED'}</span><button className="avatar" title="Fleet manager">FM</button></div>
        </header>

        {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}

        {!scenario ? <div className="empty-state">Connecting to VoltOps…</div> : <>
          <section className="summary-grid">
            <Metric icon="▣" label="VEHICLES IN FLEET" value={totalCount} foot="Demo fleet" tone="blue" />
            <Metric icon="✓" label="READY AFTER PLAN" value={result ? `${readyCount}/${totalCount}` : '—'} foot="Based on target battery level" tone="green" />
            <Metric icon="ϟ" label="PEAK POWER" value={peak != null ? `${peak} kW` : '—'} foot={`Depot limit: ${scenario.site_limit_kw} kW`} tone="teal" />
            <Metric icon="▤" label="CHARGERS AVAILABLE" value={scenario.charger_count - scenario.failed_chargers} foot={`${scenario.failed_chargers} unavailable`} tone="amber" />
          </section>

          {activePage === 'overview' && <>
            <section className="hero-panel">
              <div><span className="eyebrow">YOUR NEXT ACTION</span><h2>Prepare vehicles for their next shift</h2><p>VoltOps checks battery needs, departure times and depot power limits before creating a charging plan.</p><button className="primary-button" disabled={busy} onClick={() => runOptimisation(scenario)}> {busy ? 'Preparing plan…' : 'Create my charging plan →'}</button></div>
              <div className="hero-visual"><div className="hero-ring"><span>V</span></div><div className="hero-caption">SMART FLEET<br/>CHARGING</div></div>
            </section>
            <div className="content-grid">
              <section className="panel">
                <div className="panel-heading"><div><span className="eyebrow">FLEET STATUS</span><h2>Vehicles that need attention</h2></div><button className="text-button" onClick={() => setActivePage('assets')}>View all vehicles →</button></div>
                <div className="vehicle-list">{scenario.vehicles.slice(0, 5).map(v => <VehicleRow key={v.id} vehicle={v} telemetry={telemetry} mqtt={mqtt} result={result} />)}</div>
              </section>
              <section className="panel energy-panel">
                <div className="panel-heading"><div><span className="eyebrow">DEPOT POWER</span><h2>Estimated schedule demand</h2></div><span className="soft-tag">Plan estimate</span></div>
                <div className="power-value">{peak != null ? peak : '—'} <small>kW</small></div>
                <div className="meter-track"><div className="meter-fill" style={{ width: `${peak == null ? 0 : Math.min(100, peak / scenario.site_limit_kw * 100)}%` }} /></div>
                <div className="meter-labels"><span>0 kW</span><span>{scenario.site_limit_kw} kW limit</span></div>
                <p className="helper">Run a charging plan to see the estimated highest simultaneous power draw.</p>
              </section>
            </div>
            <section className="panel telemetry-panel">
              <div className="panel-heading"><div><span className="eyebrow">VIRTUAL IOT DEVICE</span><h2>Charging station BAY-01</h2></div>{latestTelemetry ? <StatusBadge status={latestTelemetryMode} /> : <span className="connection">{mqtt.connected ? 'MQTT connected · awaiting message' : 'OFFLINE · awaiting telemetry'}</span>}</div>
              {latestTelemetry ? <TelemetryCard data={latestTelemetry} onCommand={sendCommand} mqtt={mqtt} /> : <div className="no-telemetry"><div><strong>No telemetry received yet</strong><p>Start Wokwi to receive virtual ESP32 readings, or add a clearly labelled HTTP demo reading. No live hardware values are generated by the dashboard.</p></div><button className="secondary-button" onClick={createSampleTelemetry}>Add simulated HTTP reading</button></div>}
            </section>
            <section className="panel demo-panel">
              <div className="panel-heading"><div><span className="eyebrow">TRY A WHAT-IF SCENARIO</span><h2>What happens when plans change?</h2></div></div>
              <div className="scenario-actions"><button className="secondary-button" disabled={busy} onClick={simulateChargerFailure}>⚡ Simulate a charger problem</button><button className="secondary-button" disabled={busy} onClick={simulateUrgentDeparture}>↗ Simulate an urgent departure</button><button className="text-button" onClick={loadDemo}>Reset demo</button></div>
            </section>
          </>}

          {activePage === 'schedule' &&           <section className="panel"><div className="panel-heading"><div><span className="eyebrow">SMART SCHEDULING</span><h2>Your charging schedule</h2></div><button className="primary-button" disabled={busy} onClick={() => runOptimisation(scenario)}>Create / refresh plan</button></div>{result?.schedule?.length ? <ScheduleTable schedule={result.schedule} /> : <div className="empty-state">No plan yet. Select “Create / refresh plan” to generate one.</div>}<div className="explanation"><b>Why this plan?</b><p>{explanation}</p><ExplanationMeta meta={explanationMeta} /></div></section>}

          {activePage === 'energy' && <section className="panel"><div className="panel-heading"><div><span className="eyebrow">POWER MANAGEMENT</span><h2>Depot electricity usage</h2></div></div><div className="summary-grid inner"><Metric label="EXPECTED PEAK" value={peak != null ? `${peak} kW` : '—'} foot="Optimised schedule" tone="teal"/><Metric label="SITE LIMIT" value={`${scenario.site_limit_kw} kW`} foot="Configured maximum" tone="amber"/><Metric label="POWER HEADROOM" value={peak != null ? `${Math.max(0, scenario.site_limit_kw - peak).toFixed(1)} kW` : '—'} foot="Remaining at peak" tone="green"/><Metric label="CHARGING STATIONS" value={scenario.charger_count - scenario.failed_chargers} foot="Available now" tone="blue"/></div><p className="helper">Peak demand is the highest combined charging power in any 15-minute slot. The prototype uses simulated values.</p>{result?.schedule?.length ? <ScheduleTable schedule={result.schedule} /> : <button className="primary-button" onClick={() => runOptimisation(scenario)}>Calculate power plan</button>}</section>}

          {activePage === 'assets' && <section className="panel"><div className="panel-heading"><div><span className="eyebrow">FLEET ASSETS</span><h2>Vehicles & charging stations</h2></div></div><div className="vehicle-list">{scenario.vehicles.map(v => <VehicleRow key={v.id} vehicle={v} telemetry={telemetry} mqtt={mqtt} result={result} />)}</div><h3 className="subheading">Virtual charger telemetry</h3>{telemetry.length ? telemetry.map(t => <TelemetryCard key={t.bay_id} data={t} onCommand={sendCommand} mqtt={mqtt} />) : <div className="no-telemetry"><p>Waiting for telemetry. Demo readings are marked simulated.</p><button className="secondary-button" onClick={createSampleTelemetry}>Add simulated HTTP reading</button></div>}</section>}

          {activePage === 'alerts' && <section className="panel"><div className="panel-heading"><div><span className="eyebrow">OPERATIONS SUPPORT</span><h2>Alerts & recommendations</h2></div></div>{scenario.failed_chargers > 0 ? <div className="alert-card warning"><b>Charging station unavailable</b><p>{scenario.failed_chargers} station(s) marked unavailable in this demo. Refresh the charging plan to reallocate vehicles.</p></div> : <div className="alert-card info"><b>No active demo faults</b><p>Try a charger failure scenario from the overview page to see how VoltOps responds.</p></div>}<div className="explanation"><b>VoltOps recommendation</b><p>{explanation}</p><ExplanationMeta meta={explanationMeta} /></div></section>}

          {result && <section className="panel result-panel"><div className="panel-heading"><div><span className="eyebrow">SCHEDULER RESULT</span><h2>{result.feasible ? 'Charging plan is ready for review' : 'Some departure targets need attention'}</h2></div><span className={result.feasible ? 'soft-tag good' : 'soft-tag warning'}>{result.status}</span></div><div className="readiness-list">{result.vehicle_readiness?.map(v => <span key={v.vehicle_id} className={v.ready ? 'readiness ready' : 'readiness not-ready'}>{v.ready ? '✓' : '!'} {v.vehicle_id}: {v.scheduled_kwh}/{v.required_kwh} kWh</span>)}</div><div className="explanation"><b>VoltOps explanation</b><p>{explanation}</p><ExplanationMeta meta={explanationMeta} /></div></section>}
        </>}
        <footer>VoltOps local prototype · Simulated telemetry only · Not connected to real EV charging equipment</footer>
      </main>
    </div>
  );
}

function Metric({ icon, label, value, foot, tone = 'blue' }) {
  return <div className={`metric metric-${tone}`}><div className="metric-top"><span>{label}</span><i>{icon || '•'}</i></div><strong>{value}</strong><small>{foot}</small></div>;
}
function VehicleRow({ vehicle, telemetry = [], mqtt, result }) {
  const reading = telemetryForVehicle(vehicle, telemetry);
  const bayId = vehicle.bay_id || BAY_BY_VEHICLE[vehicle.id] || reading?.bay_id || reading?.device_id;
  const mode = getTelemetryMode(reading, mqtt, bayId);
  const hasReportedBattery = reading?.battery_pct != null && Number.isFinite(Number(reading.battery_pct));
  const batteryPct = hasReportedBattery ? Number(reading.battery_pct) : vehicle.battery_pct;
  const gap = Math.max(0, vehicle.target_pct - batteryPct);
  const urgency = vehicle.departure_slot <= 16 && gap >= 20 ? 'Needs charging soon' : gap === 0 ? 'Target reached' : 'Charging can be planned';
  const scheduled = result?.schedule?.some(slot => slot.allocations.some(item => item.vehicle_id === vehicle.id));
  const hasChargingState = typeof reading?.charging_enabled === 'boolean';
  const chargingStatus = reading
    ? `${hasChargingState ? (reading.charging_enabled ? 'Charging' : 'Not charging') : 'Charging state unavailable'} · ${reading.bay_status || 'UNKNOWN'}`
    : bayId ? 'No current bay telemetry' : result ? (scheduled ? 'Scheduled in plan' : 'Not scheduled') : 'Plan not generated';
  const temperature = reading?.temperature_c != null && Number.isFinite(Number(reading.temperature_c)) ? `${Number(reading.temperature_c).toFixed(1)} °C` : '—';
  const power = reading?.power_kw != null && Number.isFinite(Number(reading.power_kw)) ? `${Number(reading.power_kw).toFixed(2)} kW` : '—';
  const batteryLabel = reading && mode === 'LIVE' ? 'LIVE' : reading && mode === 'DEMO' ? 'DEMO' : reading ? 'LAST KNOWN' : 'DEMO';
  const timestampLabel = reading
    ? `${mode === 'LIVE' ? 'Received' : 'Last received'} ${formatTimestamp(reading.received_at)}`
    : bayId ? 'No telemetry received' : 'Demo scenario · no device timestamp';
  return <div className="vehicle-row"><div className="vehicle-icon">EV</div><div className="vehicle-info"><b>{vehicle.id}</b><small>{urgency} · Leaves in {vehicle.departure_slot * 15} min</small></div><div className="vehicle-state"><b>{chargingStatus}</b><div className="vehicle-status-line"><StatusBadge status={mode} /><small>{reading ? `Bay ${reading.bay_id || reading.device_id || bayId}` : bayId ? `Expected bay ${bayId}` : 'Demo data'}</small></div><small>Temperature {temperature} · Power {power}</small><small>{timestampLabel}</small></div><div className="priority-info"><small>PRIORITY</small><b>{vehicle.priority}/5</b></div><div className="battery-wrap"><div className="battery-line"><i style={{ width: `${batteryPct}%` }} /></div><small>{batteryPct}% battery · {batteryLabel}</small></div><div className="target-info"><small>TARGET</small><b>{vehicle.target_pct}%</b></div></div>;
}
function TelemetryCard({ data, onCommand, mqtt }) {
  const mode = getTelemetryMode(data, mqtt, data.bay_id || data.device_id);
  const chargingStatus = typeof data.charging_enabled === 'boolean'
    ? `${data.charging_enabled ? 'Charging' : 'Not charging'} · ${String(data.bay_status || 'UNKNOWN').replaceAll('_', ' ')}`
    : 'State unavailable';
  return <div className="telemetry-card"><div className="telemetry-meta"><StatusBadge status={mode} /><span>Received {formatTimestamp(data.received_at)}</span></div><div className="telemetry-grid"><TelemetryValue label="BATTERY SOC" value={data.battery_pct != null ? `${Number(data.battery_pct).toFixed(0)}%` : '—'} /><TelemetryValue label="CHARGING POWER" value={data.power_kw != null ? `${Number(data.power_kw).toFixed(2)} kW` : '—'} /><TelemetryValue label="TEMPERATURE" value={data.temperature_c != null ? `${Number(data.temperature_c).toFixed(1)} °C` : '—'} /><TelemetryValue label="CHARGING STATUS" value={chargingStatus} /><div className="telemetry-note">{telemetrySourceLabel(data.source)} · {data.edge_reason || 'No device explanation supplied'} · Bay {data.bay_id || data.device_id}</div><div className="telemetry-actions"><button className="secondary-button" onClick={() => onCommand?.('START')}>Start virtual bay</button><button className="secondary-button" onClick={() => onCommand?.('STOP')}>Stop virtual bay</button><button className="secondary-button" onClick={() => onCommand?.('RESET')}>Reset bay</button></div></div></div>;
}
function telemetryForVehicle(vehicle, telemetry) {
  const bayId = vehicle.bay_id || BAY_BY_VEHICLE[vehicle.id];
  return telemetry.find(reading => {
    const readingVehicle = reading.vehicle_id;
    const readingBay = reading.bay_id || reading.device_id;
    const matchesVehicle = !readingVehicle || readingVehicle === vehicle.id;
    if (bayId) {
      return matchesVehicle && (reading.bay_id === bayId || reading.device_id === bayId);
    }
    return readingVehicle === vehicle.id && Boolean(readingBay);
  }) || null;
}
function isMqttTelemetry(reading, mqtt) {
  const bayId = reading?.bay_id || reading?.device_id;
  return Boolean(
    reading?.topic
    && bayId
    && mqtt?.topic_prefix
    && reading.topic === `${mqtt.topic_prefix}/${bayId}/telemetry`,
  );
}
function isFreshMqttReading(reading, mqtt) {
  if (!mqtt?.connected || !isMqttTelemetry(reading, mqtt)) return false;
  const received = Date.parse(reading.received_at);
  const age = Date.now() - received;
  return Number.isFinite(received) && age >= 0 && age <= LIVE_TELEMETRY_TTL_MS;
}
function getTelemetryMode(reading, mqtt, expectedBayId) {
  if (!reading) return expectedBayId ? 'OFFLINE' : 'DEMO';
  if (isMqttTelemetry(reading, mqtt)) return isFreshMqttReading(reading, mqtt) ? 'LIVE' : 'OFFLINE';
  if (reading.topic === 'http/manual' || /demo|simulat/i.test(String(reading.source || ''))) return 'DEMO';
  return expectedBayId ? 'OFFLINE' : 'DEMO';
}
function formatTimestamp(value) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp)
    ? new Date(timestamp).toLocaleString()
    : 'timestamp unavailable';
}
function StatusBadge({ status }) {
  return <span className={`telemetry-status ${String(status).toLowerCase()}`}>{status}</span>;
}
function ExplanationMeta({ meta }) {
  if (!meta) return null;
  const source = meta.source === 'ollama'
    ? `Ollama${meta.model ? ` · ${meta.model}` : ''}`
    : meta.source === 'fallback' ? 'Deterministic fallback' : 'Unknown';
  const telemetryText = meta.telemetry
    ? `LIVE MQTT · Bay ${meta.telemetry.bayId} · received ${formatTimestamp(meta.telemetry.receivedAt)}`
    : 'No fresh MQTT reading was attached';
  return <small className="ai-source-meta">AI source: {source} · Telemetry: {telemetryText}</small>;
}
function telemetrySourceLabel(source) {
  const value = String(source || 'unspecified source');
  return /simulat|wokwi|demo/i.test(value) ? `SIMULATED · ${value}` : `SOURCE · ${value}`;
}
function TelemetryValue({ label, value }) { return <div className="telemetry-value"><small>{label}</small><b>{value}</b></div>; }
function ScheduleTable({ schedule }) {
  return <div className="table-wrap"><table><thead><tr><th>TIME FROM NOW</th><th>VEHICLES</th><th>POWER ALLOCATION</th><th>TOTAL DEPOT LOAD</th></tr></thead><tbody>{schedule.map(s => <tr key={s.slot}><td>{s.time}</td><td>{s.allocations.map(a => a.vehicle_id).join(', ')}</td><td>{s.allocations.map(a => `${a.vehicle_id} ${a.power_kw} kW`).join(' · ')}</td><td><b>{s.total_power_kw} kW</b></td></tr>)}</tbody></table></div>;
}

createRoot(document.getElementById('root')).render(<App />);

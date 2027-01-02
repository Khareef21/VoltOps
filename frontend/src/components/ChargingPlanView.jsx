import React, { useEffect, useState } from 'react';
import {
  formatClockFromSlot,
  formatSoc,
  getPlainPriority,
} from '../utils/fleet.js';
import { ChargingTimeline } from './Charts.jsx';
import {
  AlertTriangleIcon,
  CalendarClockIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  InfoIcon,
} from './Icons.jsx';

const DEADLINE_OPTIONS = [
  { slots: 24, label: '6 hours (by 12:00 PM)' },
  { slots: 32, label: '8 hours (by 2:00 PM)' },
  { slots: 48, label: '12 hours (by 6:00 PM)' },
  { slots: 64, label: '16 hours (by 10:00 PM)' },
  { slots: 96, label: '24 hours (full day)' },
];

export function ChargingPlanView({
  scenario,
  result,
  explanation,
  explanationMeta,
  busy,
  onGeneratePlan,
  onOpenVehicle,
  planReviewed,
  onMarkReviewed,
}) {
  const [group, setGroup] = useState('all');
  const [horizonSlots, setHorizonSlots] = useState(scenario?.horizon_slots || 48);
  const [siteLimitKw, setSiteLimitKw] = useState(scenario?.site_limit_kw || 14);
  const [selectedIds, setSelectedIds] = useState(() =>
    (scenario?.vehicles || []).map((v) => v.id),
  );
  const [showTechDetails, setShowTechDetails] = useState(false);

  // Sync defaults when scenario resets (e.g. demo restored or simulation clicked)
  useEffect(() => {
    if (!scenario) return;
    setHorizonSlots(scenario.horizon_slots);
    setSiteLimitKw(scenario.site_limit_kw);
    setSelectedIds(scenario.vehicles.map((v) => v.id));
  }, [scenario?.charger_count, scenario?.failed_chargers, scenario?.site_limit_kw, scenario?.vehicles?.length]);

  const vehicles = scenario?.vehicles || [];

  const applyGroupPreset = (nextGroup) => {
    setGroup(nextGroup);
    if (nextGroup === 'all') {
      setSelectedIds(vehicles.map((v) => v.id));
    } else if (nextGroup === 'priority') {
      setSelectedIds(vehicles.filter((v) => Number(v.priority) >= 4).map((v) => v.id));
    } else if (nextGroup === 'low-battery') {
      setSelectedIds(vehicles.filter((v) => Number(v.battery_pct) < 60).map((v) => v.id));
    }
  };

  const toggleVehicle = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!scenario || selectedIds.length === 0) return;
    const included = vehicles.filter((v) => selectedIds.includes(v.id));
    onGeneratePlan({
      ...scenario,
      vehicles: included,
      horizon_slots: Number(horizonSlots),
      site_limit_kw: Number(siteLimitKw),
    });
  };

  const attentionVehicles = result?.vehicle_readiness
    ? result.vehicle_readiness.filter((r) => !r.ready).length
    : 0;

  return (
    <div className="page-stack">
      <header className="page-hero-row">
        <div>
          <h1 className="page-heading">Plan your fleet&rsquo;s charging</h1>
          <p className="page-lead">
            Choose which vehicles need charging and let VoltOps spread power safely across available time slots.
          </p>
        </div>
      </header>

      {/* Plan Configuration Form */}
      <form className="card plan-config-card" onSubmit={handleSubmit}>
        <div className="plan-controls-grid">
          <label className="form-field">
            <span>Vehicle group</span>
            <select value={group} onChange={(e) => applyGroupPreset(e.target.value)}>
              <option value="all">All fleet vehicles ({vehicles.length})</option>
              <option value="priority">High priority vehicles</option>
              <option value="low-battery">Low battery vehicles (under 60%)</option>
            </select>
          </label>

          <label className="form-field">
            <span>Required vehicle-ready deadline</span>
            <select
              value={horizonSlots}
              onChange={(e) => setHorizonSlots(Number(e.target.value))}
            >
              {DEADLINE_OPTIONS.map((opt) => (
                <option key={opt.slots} value={opt.slots}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span>Depot power limit (kW)</span>
            <input
              type="number"
              min="3.5"
              max="500"
              step="0.5"
              value={siteLimitKw}
              onChange={(e) => setSiteLimitKw(e.target.value)}
            />
          </label>
        </div>

        <div className="plan-vehicle-picker">
          <span className="picker-label">Vehicles to include ({selectedIds.length} selected)</span>
          <div className="picker-grid">
            {vehicles.map((v) => {
              const checked = selectedIds.includes(v.id);
              return (
                <label key={v.id} className={`picker-item${checked ? ' is-selected' : ''}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleVehicle(v.id)}
                  />
                  <div>
                    <strong>{v.id}</strong>
                    <span className="tabular-nums">
                      {v.battery_pct}% → {v.target_pct}% · {formatClockFromSlot(v.departure_slot)}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="plan-submit-row">
          <p className="plan-submit-note">
            VoltOps distributes charging to keep electricity usage below {siteLimitKw} kW across{' '}
            {Math.max(0, Number(scenario?.charger_count || 0) - Number(scenario?.failed_chargers || 0))}{' '}
            available station(s).
          </p>
          <button
            type="submit"
            className="btn-primary btn-lg"
            disabled={busy || selectedIds.length === 0}
          >
            <CalendarClockIcon size={18} />
            <span>{busy ? 'VoltOps is analysing your fleet…' : 'Generate Smart Charging Plan'}</span>
          </button>
        </div>
      </form>

      {/* Plan Results */}
      {busy ? (
        <section className="card loading-card" aria-live="polite">
          <div className="spinner-ring" aria-hidden="true" />
          <div>
            <h2>VoltOps is analysing your fleet…</h2>
            <p>Checking battery targets, departure times, available stations, and your depot power limit.</p>
          </div>
        </section>
      ) : result ? (
        <>
          {/* Summary Banner */}
          <section className={`card plan-summary-banner${result.feasible ? ' is-ready' : ' is-warning'}`}>
            <div className="plan-summary-head">
              <div className="plan-summary-title-row">
                {result.feasible ? (
                  <CheckCircleIcon size={24} className="tone-success" />
                ) : (
                  <AlertTriangleIcon size={24} className="tone-danger" />
                )}
                <div>
                  <h2>
                    {result.feasible
                      ? 'Your charging plan is ready'
                      : 'Some vehicles need more time or power'}
                  </h2>
                  <p>
                    {result.message ||
                      'Every included vehicle reaches its target battery level before departure.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className={planReviewed ? 'btn-secondary' : 'btn-primary'}
                onClick={onMarkReviewed}
              >
                {planReviewed ? 'Reviewed (Simulated)' : 'Approve Plan (Simulated)'}
              </button>
            </div>

            <div className="plan-summary-metrics">
              <div>
                <span>Highest Electricity Usage</span>
                <strong className="tabular-nums">{result.metrics.peak_kw} kW</strong>
              </div>
              <div>
                <span>Depot Power Limit</span>
                <strong className="tabular-nums">{result.metrics.site_limit_kw} kW</strong>
              </div>
              <div>
                <span>Meeting Their Target</span>
                <strong className="tabular-nums">
                  {result.metrics.ready_vehicles} / {result.metrics.total_vehicles}
                </strong>
              </div>
              <div>
                <span>Requiring Attention</span>
                <strong className="tabular-nums">{attentionVehicles}</strong>
              </div>
            </div>

            <p className="review-disclaimer">
              <InfoIcon size={15} />
              <span>
                {planReviewed
                  ? 'Manager review recorded for this session only. This prototype runs simulated scheduling and does not send commands to physical chargers.'
                  : 'Manager review step: approving a plan marks it reviewed in this prototype only. No real charger will start charging.'}
              </span>
            </p>
          </section>

          {/* Visual Charging Timeline */}
          <section className="card">
            <div className="card-head">
              <div>
                <h2 className="card-title">Charging timeline</h2>
                <p className="card-subtitle">
                  Each colored block shows a 15-minute charging window. Vertical marks show departure deadlines.
                </p>
              </div>
            </div>
            <ChargingTimeline
              result={result}
              vehicles={vehicles.filter((v) =>
                result.vehicle_readiness?.some((r) => r.vehicle_id === v.id),
              )}
              horizonSlots={horizonSlots}
              onSelectVehicle={(id) => onOpenVehicle(id)}
            />
          </section>

          {/* Schedule Breakdown Table */}
          <section className="card table-card">
            <div className="card-head table-card-head">
              <div>
                <h2 className="card-title">Vehicle schedule summary</h2>
                <p className="card-subtitle">
                  Allocated charging energy and target readiness for each vehicle.
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="saas-table">
                <thead>
                  <tr>
                    <th>Vehicle ID</th>
                    <th>Scheduled window</th>
                    <th className="align-right">Allocated power</th>
                    <th className="align-right">Required energy</th>
                    <th>Departure deadline</th>
                    <th>Target status</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.vehicle_readiness || []).map((item) => {
                    const slots = (result.schedule || []).filter((s) =>
                      s.allocations.some((a) => a.vehicle_id === item.vehicle_id),
                    );
                    const maxPower = slots.reduce((max, s) => {
                      const alloc = s.allocations.find((a) => a.vehicle_id === item.vehicle_id);
                      return Math.max(max, Number(alloc?.power_kw || 0));
                    }, 0);
                    const windowText =
                      slots.length > 0
                        ? `${formatClockFromSlot(slots[0].slot)} – ${formatClockFromSlot(slots[slots.length - 1].slot + 1)}`
                        : 'No slot needed';
                    return (
                      <tr
                        key={item.vehicle_id}
                        className="table-row-clickable"
                        onClick={() => onOpenVehicle(item.vehicle_id)}
                      >
                        <td><strong>{item.vehicle_id}</strong></td>
                        <td className="tabular-nums">{windowText}</td>
                        <td className="align-right tabular-nums">{maxPower > 0 ? `${maxPower} kW` : '—'}</td>
                        <td className="align-right tabular-nums">{item.required_kwh} kWh</td>
                        <td className="tabular-nums">{formatClockFromSlot(item.departure_slot)}</td>
                        <td>
                          <span className={`status-label-text ${item.ready ? 'tone-success' : 'tone-danger'}`}>
                            {item.ready ? 'Meets target' : 'Needs attention'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Explanation Section */}
          <section className="card explanation-card">
            <div className="card-head">
              <div>
                <h2 className="card-title">Why did VoltOps choose this schedule?</h2>
                <p className="card-subtitle">Plain-English summary generated from the backend result</p>
              </div>
              {explanationMeta?.source ? (
                <span className="meta-quiet">
                  {explanationMeta.source === 'ollama'
                    ? `Local AI (${explanationMeta.model || 'Ollama'})`
                    : 'Verified summary'}
                </span>
              ) : null}
            </div>

            <p className="explanation-body">{explanation}</p>

            {result.suggestions?.length ? (
              <ul className="suggestion-list">
                {result.suggestions.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            ) : null}

            <div className="decision-breakdown">
              <h3>How VoltOps Made This Decision</h3>
              <ul className="decision-points">
                <li>
                  <strong>Vehicle urgency:</strong> Earlier departures and higher priorities (such as{' '}
                  {vehicles
                    .slice()
                    .sort((a, b) => a.departure_slot - b.departure_slot)[0]?.id || 'priority vehicles'}
                  ) receive time slots first.
                </li>
                <li>
                  <strong>Available charging stations:</strong> Active charging in any single 15-minute window is capped at{' '}
                  {result.metrics.available_chargers} available station(s).
                </li>
                <li>
                  <strong>Depot power limit:</strong> VoltOps chooses the least-loaded time slots so combined power stays within{' '}
                  {result.metrics.site_limit_kw} kW.
                </li>
              </ul>

              <button
                type="button"
                className="accordion-toggle"
                onClick={() => setShowTechDetails((v) => !v)}
                aria-expanded={showTechDetails}
              >
                <span>{showTechDetails ? 'Hide' : 'Show'} technical notes &amp; planned agent roles</span>
                <ChevronDownIcon size={16} className={showTechDetails ? 'rotated' : ''} />
              </button>

              {showTechDetails ? (
                <div className="tech-notes-panel">
                  <p>
                    <strong>Current engine:</strong> Least-loaded-slot heuristic scheduler ({result.assumptions?.slot_minutes || 15}-minute steps,{' '}
                    {result.assumptions?.power_step_kw || 3.5} kW step size,{' '}
                    {Math.round((result.assumptions?.charging_efficiency || 0.92) * 100)}% charging efficiency).
                    No physical charger hardware is controlled.
                  </p>
                  <p>
                    <strong>AI explanation:</strong> Optional local Ollama model with strict numeric and safety-limit checks; falls back to the verified summary above when Ollama is unavailable.
                  </p>
                  <p>
                    <strong>Planned architecture:</strong> Multi-agent LangGraph orchestration is not yet implemented in this prototype. No agent execution logs are fabricated.
                  </p>
                </div>
              ) : null}
            </div>
          </section>
        </>
      ) : (
        <section className="card empty-state-card">
          <CalendarClockIcon size={28} className="empty-icon" />
          <h2>No charging plan generated yet</h2>
          <p>
            Select your vehicles above and click <strong>Generate Smart Charging Plan</strong> to build a schedule tailored to your depot&rsquo;s power limit.
          </p>
        </section>
      )}
    </div>
  );
}

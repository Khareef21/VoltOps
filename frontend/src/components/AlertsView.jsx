import React, { useState } from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  InfoIcon,
  RefreshIcon,
  ZapPlugIcon,
} from './Icons.jsx';

export function AlertsView({
  alerts = [],
  scenario,
  busy,
  onNavigate,
  onOpenVehicle,
  onSimulateChargerFailure,
  onSimulateUrgentDeparture,
  onSimulateReducedPower,
  onRestoreDemo,
}) {
  const [filter, setFilter] = useState('all');

  const filtered = filter === 'all' ? alerts : alerts.filter((a) => a.severity === filter);
  const criticalCount = alerts.filter((a) => a.severity === 'critical').length;
  const warningCount = alerts.filter((a) => a.severity === 'warning').length;

  return (
    <div className="page-stack">
      <header className="page-hero-row">
        <div>
          <h1 className="page-heading">Alerts &amp; Recommendations</h1>
          <p className="page-lead">
            Important fleet events, clear recommendations, and safe simulation controls for testing changes.
          </p>
        </div>
        <span className="meta-quiet tabular-nums">
          {criticalCount} critical · {warningCount} warning
        </span>
      </header>

      {/* Clearly Labelled Demo Controls */}
      <section className="card demo-controls-card" aria-label="Demo simulation controls">
        <div className="card-head">
          <div>
            <h2 className="card-title">Demo Controls</h2>
            <p className="card-subtitle">
              Test how VoltOps updates your charging plan after unexpected events. Uses simulated data only.
            </p>
          </div>
          <span className="demo-tag-text">DEMO CONTROLS</span>
        </div>

        <div className="demo-actions-grid">
          <button
            type="button"
            className="demo-action-btn"
            onClick={onSimulateChargerFailure}
            disabled={busy || !scenario || scenario.failed_chargers >= scenario.charger_count - 1}
          >
            <span className="demo-action-icon tone-danger"><ZapPlugIcon size={18} /></span>
            <div>
              <strong>Simulate Charger Failure</strong>
              <small>Mark one station unavailable and recalculate</small>
            </div>
          </button>

          <button
            type="button"
            className="demo-action-btn"
            onClick={onSimulateUrgentDeparture}
            disabled={busy || !scenario}
          >
            <span className="demo-action-icon tone-warning"><ClockIcon size={18} /></span>
            <div>
              <strong>Simulate Urgent Departure</strong>
              <small>Move EV-02 departure earlier with top priority</small>
            </div>
          </button>

          <button
            type="button"
            className="demo-action-btn"
            onClick={onSimulateReducedPower}
            disabled={busy || !scenario || Number(scenario.site_limit_kw) <= 3.5}
          >
            <span className="demo-action-icon tone-info"><AlertTriangleIcon size={18} /></span>
            <div>
              <strong>Simulate Reduced Depot Power</strong>
              <small>Lower power limit by 3.5 kW and replan</small>
            </div>
          </button>

          <button
            type="button"
            className="demo-action-btn"
            onClick={onRestoreDemo}
            disabled={busy}
          >
            <span className="demo-action-icon tone-teal"><RefreshIcon size={18} /></span>
            <div>
              <strong>Restore Demo Fleet</strong>
              <small>Reset stations, power limit, and departures</small>
            </div>
          </button>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="filter-tabs-row" role="group" aria-label="Filter alerts by severity">
        {[
          { id: 'all', label: `All (${alerts.length})` },
          { id: 'critical', label: `Critical (${criticalCount})` },
          { id: 'warning', label: `Warnings (${warningCount})` },
          { id: 'info', label: 'Info' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`seg-btn${filter === tab.id ? ' active' : ''}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Alert List */}
      {filtered.length === 0 ? (
        <section className="card empty-state-card">
          <CheckCircleIcon size={28} className="tone-success" />
          <h2>All clear</h2>
          <p>There are no active alerts matching this filter right now.</p>
        </section>
      ) : (
        <section className="alerts-stack" aria-label="Active alerts">
          {filtered.map((alert) => (
            <article key={alert.id} className={`card alert-item-card severity-${alert.severity}`}>
              <div className="alert-item-top">
                <div className="alert-item-title-row">
                  <span className={`alert-icon-box tone-${alert.severity === 'critical' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'info'}`}>
                    {alert.severity === 'critical' || alert.severity === 'warning' ? (
                      <AlertTriangleIcon size={18} />
                    ) : (
                      <InfoIcon size={18} />
                    )}
                  </span>
                  <div>
                    <div className="alert-meta-line">
                      <span className={`status-label-text tone-${alert.severity === 'critical' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'info'}`}>
                        {alert.severity === 'critical'
                          ? 'Critical'
                          : alert.severity === 'warning'
                            ? 'Warning'
                            : 'Information'}
                      </span>
                      {alert.affectedVehicles?.length ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Affected: {alert.affectedVehicles.join(', ')}</span>
                        </>
                      ) : null}
                    </div>
                    <h3>{alert.title}</h3>
                  </div>
                </div>
              </div>

              <p className="alert-explanation">{alert.explanation}</p>
              <p className="alert-next-step">
                <strong>Recommended action:</strong> {alert.recommendation}
              </p>

              <div className="alert-actions-row">
                {alert.action === 'plan' ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => onNavigate('plan')}
                  >
                    {alert.actionLabel || 'Review Updated Plan'}
                  </button>
                ) : null}
                {alert.action === 'vehicle' && alert.targetVehicleId ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => onOpenVehicle(alert.targetVehicleId)}
                  >
                    {alert.actionLabel || 'View Affected Vehicle'}
                  </button>
                ) : null}
                {alert.action === 'help' ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => onNavigate('help')}
                  >
                    {alert.actionLabel || 'Open Help'}
                  </button>
                ) : null}
                {alert.affectedVehicles?.length > 1 ? (
                  <button
                    type="button"
                    className="btn-text"
                    onClick={() => onNavigate('vehicles')}
                  >
                    View Affected Vehicles
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

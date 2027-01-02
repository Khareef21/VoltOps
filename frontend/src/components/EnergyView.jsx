import React from 'react';
import {
  computeEnergyInsights,
  computePowerBuckets,
} from '../utils/fleet.js';
import { PowerDemandChart, PowerDistributionChart } from './Charts.jsx';
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  InfoIcon,
} from './Icons.jsx';

export function EnergyView({
  scenario,
  snapshots,
  result,
  busy,
  onCreatePlan,
}) {
  const siteLimitKw = Number(scenario?.site_limit_kw || 14);
  const peakKw = result?.metrics?.peak_kw ?? null;
  const scheduledFirstKw = result?.schedule?.[0]?.total_power_kw ?? null;
  const remainingKw = peakKw !== null ? Math.max(0, siteLimitKw - peakKw) : siteLimitKw;

  const buckets = computePowerBuckets(result, scenario, 4);
  const insights = computeEnergyInsights(result, scenario, snapshots);
  const activeVehicles = (scenario?.vehicles || []).filter((v) =>
    result ? result.vehicle_readiness?.some((r) => r.vehicle_id === v.id) : true,
  );

  return (
    <div className="page-stack">
      <header className="page-hero-row">
        <div>
          <h1 className="page-heading">Understand your depot&rsquo;s energy usage</h1>
          <p className="page-lead">
            See how much power your building allows, when charging peaks, and how power is shared across vehicles.
          </p>
        </div>
        {!result ? (
          <button type="button" className="btn-primary btn-lg" onClick={onCreatePlan} disabled={busy}>
            <span>{busy ? 'VoltOps is analysing your fleet…' : 'Create Charging Plan'}</span>
            {!busy ? <ArrowRightIcon size={18} /> : null}
          </button>
        ) : null}
      </header>

      {/* Section A: Electricity Demand */}
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Electricity demand</h2>
            <p className="card-subtitle">
              {result
                ? 'Comparison of scheduled power against your depot power limit'
                : 'Generate a charging plan to calculate expected electricity demand'}
            </p>
          </div>
          <span className="meta-quiet">
            {result ? 'Calculated from active plan' : 'Waiting for charging plan'}
          </span>
        </div>

        <div className="energy-kpi-row">
          <div className="energy-stat">
            <span>Maximum permitted power</span>
            <strong className="tabular-nums">{siteLimitKw} kW</strong>
            <small>Depot building limit</small>
          </div>
          <div className="energy-stat">
            <span>Highest expected usage</span>
            <strong className="tabular-nums">{peakKw !== null ? `${peakKw} kW` : '—'}</strong>
            <small>
              {peakKw !== null
                ? peakKw <= siteLimitKw
                  ? 'Safely inside limit'
                  : 'Exceeds limit'
                : 'Run a plan first'}
            </small>
          </div>
          <div className="energy-stat">
            <span>Scheduled power (next block)</span>
            <strong className="tabular-nums">
              {scheduledFirstKw !== null ? `${scheduledFirstKw} kW` : '—'}
            </strong>
            <small>Starting power draw</small>
          </div>
          <div className="energy-stat">
            <span>Remaining capacity</span>
            <strong className="tabular-nums">{remainingKw.toFixed(1)} kW</strong>
            <small>Spare headroom at peak</small>
          </div>
        </div>

        <PowerDemandChart buckets={buckets} siteLimitKw={siteLimitKw} />
      </section>

      {/* Section B: Charging Distribution */}
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Charging distribution</h2>
            <p className="card-subtitle">
              How available charging power is shared across vehicles over the day
            </p>
          </div>
        </div>
        {result ? (
          <PowerDistributionChart
            buckets={buckets}
            vehicles={activeVehicles}
            siteLimitKw={siteLimitKw}
          />
        ) : (
          <div className="empty-state-inline">
            <ActivityIcon size={24} className="empty-icon" />
            <div>
              <h3>No distribution chart yet</h3>
              <p>Create a charging plan to see how each vehicle shares power across available time blocks.</p>
            </div>
            <button type="button" className="btn-secondary" onClick={onCreatePlan} disabled={busy}>
              Generate plan
            </button>
          </div>
        )}
      </section>

      {/* Section C: Energy Insights */}
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Energy insights</h2>
            <p className="card-subtitle">Plain-English notes based on your active fleet data</p>
          </div>
        </div>

        <div className="insights-grid">
          {insights.map((item) => (
            <div key={item.id} className={`insight-tile tone-surface-${item.tone}`}>
              <span className={`insight-icon tone-${item.tone}`} aria-hidden="true">
                {item.tone === 'success' ? (
                  <CheckCircleIcon size={19} />
                ) : item.tone === 'danger' || item.tone === 'warning' ? (
                  <AlertTriangleIcon size={19} />
                ) : (
                  <InfoIcon size={19} />
                )}
              </span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

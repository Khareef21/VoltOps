import React, { useState } from 'react';
import {
  HERO_MEDIA_SRC,
  formatClockFromSlot,
  formatSoc,
  getBatteryBandCounts,
  getPlainStatus,
  getReadinessSegments,
  getRequiredEnergyKwh,
} from '../utils/fleet.js';
import { BatteryBreakdownBars, FleetStatusDonut } from './Charts.jsx';
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  BatteryChargingIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  TruckIcon,
  ZapPlugIcon,
} from './Icons.jsx';

export function OverviewView({
  scenario,
  snapshots,
  result,
  busy,
  tariffRate,
  depotName = 'Central Delivery Hub',
  onCreatePlan,
  onNavigate,
  onOpenVehicle,
  alertCount,
}) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const totalVehicles = snapshots.length;
  const readyCount = snapshots.filter((s) => getPlainStatus(s).id === 'ready').length;
  const needingChargeCount = snapshots.filter(
    (s) => s.gapPct > 0 && getPlainStatus(s).id !== 'ready',
  ).length;
  const availableStations = scenario
    ? Math.max(0, Number(scenario.charger_count) - Number(scenario.failed_chargers || 0))
    : 0;
  const totalStations = Number(scenario?.charger_count || 0);

  const siteLimitKw = Number(scenario?.site_limit_kw || 0);
  const peakKw = result?.metrics?.peak_kw ?? null;
  const currentScheduledKw = result?.schedule?.[0]?.total_power_kw ?? null;
  const totalRequiredKwh = snapshots.reduce((sum, s) => sum + getRequiredEnergyKwh(s), 0);
  const scheduledKwh = result?.vehicle_readiness
    ? result.vehicle_readiness.reduce((sum, r) => sum + Number(r.scheduled_kwh || 0), 0)
    : null;
  const estimatedCost =
    tariffRate > 0 && (scheduledKwh ?? totalRequiredKwh) > 0
      ? `$${((scheduledKwh ?? totalRequiredKwh) * tariffRate).toFixed(2)}`
      : null;

  const statusSegments = getReadinessSegments(snapshots);
  const batteryBands = getBatteryBandCounts(snapshots);

  const attentionList = [...snapshots].sort((a, b) => {
    const rank = (s) => {
      const id = getPlainStatus(s).id;
      if (id === 'needs-attention') return 0;
      if (id === 'urgent') return 1;
      if (id === 'waiting') return 2;
      if (id === 'charging') return 3;
      return 4;
    };
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    return Number(a.vehicle.departure_slot) - Number(b.vehicle.departure_slot);
  });

  const stripPillars = [
    {
      id: 'fleet',
      value: String(totalVehicles).padStart(2, '0'),
      title: 'Total\nVehicles',
      desc: 'Active electric delivery units tracked in this depot.',
      target: 'vehicles',
      icon: TruckIcon,
    },
    {
      id: 'ready',
      value: String(readyCount).padStart(2, '0'),
      title: 'Ready for\nDeparture',
      desc: result
        ? `${result.metrics.ready_vehicles}/${totalVehicles} meet plan target before departure.`
        : 'Healthy battery level for scheduled routes.',
      target: 'vehicles',
      icon: CheckCircleIcon,
    },
    {
      id: 'charge',
      value: String(needingChargeCount).padStart(2, '0'),
      title: 'Require\nCharging',
      desc: `${totalRequiredKwh.toFixed(1)} kWh needed across queued vehicles.`,
      target: 'plan',
      icon: BatteryChargingIcon,
    },
    {
      id: 'stations',
      value: `${availableStations}/${totalStations}`,
      title: 'Stations\nOnline',
      desc:
        Number(scenario?.failed_chargers || 0) > 0
          ? `${scenario.failed_chargers} station(s) currently unavailable.`
          : 'All configured charging bays ready for allocation.',
      target: 'energy',
      icon: ZapPlugIcon,
    },
    {
      id: 'peak',
      value: peakKw !== null ? `${peakKw}` : '—',
      title: 'Peak Load\n(kW)',
      desc:
        peakKw !== null
          ? peakKw <= siteLimitKw
            ? `Inside ${siteLimitKw} kW building power limit.`
            : `Exceeds ${siteLimitKw} kW building power limit.`
          : 'Create a charging plan to calculate peak usage.',
      target: 'energy',
      icon: ActivityIcon,
    },
  ];

  const quickIndex = [
    { num: '01', label: 'Charging Plan', meta: 'Schedules & priorities', page: 'plan' },
    { num: '02', label: 'Vehicles', meta: `${totalVehicles} tracked vehicles`, page: 'vehicles' },
    { num: '03', label: 'Energy & Power', meta: `${siteLimitKw} kW depot limit`, page: 'energy' },
    {
      num: '04',
      label: 'Alerts & Recommendations',
      meta: `${alertCount} active ${alertCount === 1 ? 'item' : 'items'}`,
      page: 'alerts',
    },
  ];

  return (
    <div className="overview-editorial">
      {/* Upper Crisp White Editorial Hero */}
      <section className="kv-hero-white" aria-label="Fleet overview hero">
        <div className="kv-hero-inner">
          <div className="kv-hero-copy">
            <p className="kv-mono-meta tabular-nums">
              {depotName} · {totalVehicles} vehicles · {siteLimitKw} kW limit
            </p>
            <h1 className="kv-display-title">Good morning, Manager!</h1>
            <p className="kv-hero-lead">
              Here&rsquo;s what&rsquo;s happening with your fleet today. Monitor battery readiness,
              share available charging stations, and stay safely under your building&rsquo;s power limit.
            </p>
            <div className="kv-hero-actions">
              <button
                type="button"
                className="btn-primary btn-lg"
                onClick={onCreatePlan}
                disabled={busy || !scenario}
              >
                <span>{busy ? 'VoltOps is analysing your fleet…' : 'Create Charging Plan'}</span>
                {!busy ? <ArrowRightIcon size={18} /> : null}
              </button>
              <button
                type="button"
                className="btn-outline-pill"
                onClick={() => onNavigate('vehicles')}
              >
                Explore vehicles
              </button>
            </div>
          </div>

          <div className="kv-hero-media">
            {!heroImgFailed ? (
              <img
                src={HERO_MEDIA_SRC}
                alt="Commercial electric delivery van parked at a depot charging bay"
                className="kv-hero-photo"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
              />
            ) : (
              <div className="kv-hero-fallback" aria-hidden="true">
                <TruckIcon size={40} />
                <span>{depotName}</span>
              </div>
            )}
            <div className="kv-hero-scrim" aria-hidden="true" />
            <div className="kv-hero-overlay-stats tabular-nums">
              <div>
                <span>Scheduled peak</span>
                <strong>{peakKw !== null ? `${peakKw} kW` : '—'}</strong>
              </div>
              <div>
                <span>Stations ready</span>
                <strong>
                  {availableStations}/{totalStations}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Signature #111111 Dark Horizontal Band (adapted from freight-services-hero) */}
      <section className="kv-dark-band" aria-labelledby="depot-band-title">
        <div className="kv-dark-band-inner">
          <div className="kv-band-top">
            <div className="kv-band-lead">
              <h2 id="depot-band-title" className="kv-band-heading">
                <span>Everything your</span>
                <span>fleet needs.</span>
                <span className="kv-blue">Under one depot.</span>
              </h2>
              <p className="kv-band-copy">
                From urgent morning departures to overnight smart power distribution, VoltOps keeps
                every vehicle, station, and depot limit in one clear view.
              </p>
            </div>

            <div className="kv-band-cta-wrap">
              <button
                type="button"
                className="kv-pill-on-dark"
                onClick={() => onNavigate('plan')}
              >
                Open Charging Plan
              </button>
            </div>
          </div>

          <ul className="kv-band-strip" aria-label="Live fleet metrics">
            {stripPillars.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id} className="kv-band-col">
                  <button
                    type="button"
                    className="kv-band-col-btn"
                    onClick={() => onNavigate(item.target)}
                  >
                    <span className="kv-band-icon" aria-hidden="true">
                      <Icon size={28} />
                    </span>
                    <strong className="kv-band-value tabular-nums">{item.value}</strong>
                    <h3 className="kv-band-col-title">
                      {item.title.split('\n').map((line, i) => (
                        <React.Fragment key={line}>
                          {line}
                          {i === 0 ? <br /> : null}
                        </React.Fragment>
                      ))}
                    </h3>
                    <p className="kv-band-col-desc">{item.desc}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Main White Workspace Content */}
      <div className="kv-workspace-inner page-stack">
        {/* Depot Energy Summary Strip */}
        <section className="section-block" aria-label="Energy summary">
          <div className="section-head-line">
            <div>
              <h2 className="section-heading-cond">Depot energy summary</h2>
              <p className="card-subtitle">
                Simple overview of your building&rsquo;s power limit and expected usage
              </p>
            </div>
            <button type="button" className="link-action" onClick={() => onNavigate('energy')}>
              View energy usage <ChevronRightIcon size={15} />
            </button>
          </div>

          <div className="energy-strip-grid">
            <div className="energy-stat">
              <span>Depot Power Limit</span>
              <strong className="tabular-nums">{siteLimitKw} kW</strong>
              <small>Maximum allowed at once</small>
            </div>
            <div className="energy-stat">
              <span>Highest Electricity Usage</span>
              <strong className="tabular-nums">{peakKw !== null ? `${peakKw} kW` : '—'}</strong>
              <small>
                {peakKw !== null
                  ? peakKw <= siteLimitKw
                    ? 'Within depot limit'
                    : 'Exceeds depot limit'
                  : 'Create a plan to calculate'}
              </small>
            </div>
            <div className="energy-stat">
              <span>Current Scheduled Power</span>
              <strong className="tabular-nums">
                {currentScheduledKw !== null ? `${currentScheduledKw} kW` : '—'}
              </strong>
              <small>
                {currentScheduledKw !== null ? 'First scheduled time block' : 'No active schedule yet'}
              </small>
            </div>
            <div className="energy-stat">
              <span>Estimated Charging Cost</span>
              <strong className="tabular-nums">{estimatedCost || 'Not set'}</strong>
              <small>
                {estimatedCost ? `At $${tariffRate.toFixed(2)}/kWh` : 'Add a tariff rate in Settings'}
              </small>
            </div>
          </div>
        </section>

        {/* Fleet Status Donut, Battery Distribution & Numbered Quick Index */}
        <section className="overview-visual-grid">
          <div className="card">
            <div className="card-head">
              <div>
                <h2 className="card-title">Current fleet status</h2>
                <p className="card-subtitle">{totalVehicles} vehicles in depot</p>
              </div>
              <button type="button" className="link-action" onClick={() => onNavigate('vehicles')}>
                See all <ChevronRightIcon size={15} />
              </button>
            </div>
            <FleetStatusDonut segments={statusSegments} total={totalVehicles} />
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <h2 className="card-title">Battery levels</h2>
                <p className="card-subtitle">Charge status across your fleet</p>
              </div>
              <button type="button" className="link-action" onClick={() => onNavigate('plan')}>
                Plan <ChevronRightIcon size={15} />
              </button>
            </div>
            <BatteryBreakdownBars bands={batteryBands} total={totalVehicles} />
            <div className="card-footer-action">
              <button
                type="button"
                className="btn-primary btn-full"
                onClick={onCreatePlan}
                disabled={busy}
              >
                <span>{busy ? 'Analysing fleet…' : 'Open smart charging plan'}</span>
                <ArrowRightIcon size={16} />
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <h2 className="card-title">Quick navigation</h2>
                <p className="card-subtitle">Core fleet workflows</p>
              </div>
            </div>
            <ul className="kv-index-list">
              {quickIndex.map((item) => (
                <li key={item.page}>
                  <button
                    type="button"
                    className="kv-index-row"
                    onClick={() => onNavigate(item.page)}
                  >
                    <span className="kv-index-num tabular-nums">{item.num}</span>
                    <span className="kv-index-copy">
                      <strong>{item.label}</strong>
                      <small>{item.meta}</small>
                    </span>
                    <ArrowRightIcon size={16} className="kv-index-arrow" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Vehicles That Need Attention */}
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Vehicles That Need Attention</h2>
              <p className="card-subtitle">
                Most urgent vehicles are listed first. Click any vehicle for details.
              </p>
            </div>
            <button type="button" className="link-action" onClick={() => onNavigate('vehicles')}>
              View all vehicles <ChevronRightIcon size={15} />
            </button>
          </div>

          <div className="attention-list">
            {attentionList.map((snap) => {
              const st = getPlainStatus(snap);
              const pct = Math.max(0, Math.min(100, snap.batteryPct));
              const targetPct = Math.max(0, Math.min(100, snap.targetPct));
              return (
                <button
                  key={snap.vehicle.id}
                  type="button"
                  className="attention-row"
                  onClick={() => onOpenVehicle(snap.vehicle.id, attentionList)}
                >
                  <div className="attention-id">
                    <span className={`attention-icon tone-${st.tone}`} aria-hidden="true">
                      {st.tone === 'danger' ? (
                        <AlertTriangleIcon size={17} />
                      ) : st.tone === 'success' ? (
                        <CheckCircleIcon size={17} />
                      ) : (
                        <BatteryChargingIcon size={17} />
                      )}
                    </span>
                    <div>
                      <strong>{snap.vehicle.id}</strong>
                      <span className="attention-sub tabular-nums">
                        Departure: {formatClockFromSlot(snap.vehicle.departure_slot)}
                      </span>
                    </div>
                  </div>

                  <div className="attention-battery">
                    <div className="attention-battery-meta">
                      <span className="tabular-nums">
                        Battery: <strong>{formatSoc(snap.batteryPct)}</strong>
                      </span>
                      <span className="tabular-nums">Target: {formatSoc(snap.targetPct)}</span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill fill-${st.tone}`}
                        style={{ width: `${pct}%` }}
                      />
                      <span
                        className="progress-target"
                        style={{ left: `${targetPct}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div className="attention-status">
                    <span className={`status-label-text tone-${st.tone}`}>{st.label}</span>
                    <small>{st.detail}</small>
                  </div>

                  <ChevronRightIcon size={17} className="attention-chevron" />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  HERO_MEDIA_SRC,
  formatDepartureLabel,
  formatSoc,
  formatSocNumber,
  formatTemperatureC,
  formatPowerKw,
} from '../utils/fleet.js';
import { ArrowRightIcon } from './Icons.jsx';

export function VehicleHero({
  snapshot,
  snapshots,
  onSelectFeatured,
  onOpenDetails,
  onCreatePlan,
  busy,
}) {
  const [imageError, setImageError] = useState(false);

  if (!snapshot) return null;
  const socNum = formatSocNumber(snapshot.batteryPct);
  const clampedSoc = Math.max(0, Math.min(100, snapshot.batteryPct));
  const clampedTarget = Math.max(0, Math.min(100, snapshot.targetPct));
  const isLive = snapshot.mode === 'LIVE';
  const modeClass = snapshot.mode.toLowerCase();

  return (
    <section className="hero-cinema" aria-label={`Featured vehicle ${snapshot.vehicle.id}`}>
      <div className="hero-cinema-media" aria-hidden="true">
        {!imageError ? (
          <img
            src={HERO_MEDIA_SRC}
            alt=""
            className="hero-cinema-img"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
          />
        ) : null}
        <div className="hero-cinema-scrim" />
      </div>

      <div className="hero-cinema-inner">
        <div className="hero-cinema-top">
          <div className="hero-spotlight-meta">
            <span className={`signal-label signal-${modeClass}`}>
              {isLive ? <span className="signal-dot-live" aria-hidden="true" /> : null}
              {snapshot.mode}
            </span>
            <span className="hero-meta-sep" aria-hidden="true">·</span>
            <span>{snapshot.bayId ? `Bay ${snapshot.bayId}` : 'Unassigned bay'}</span>
            <span className="hero-meta-sep" aria-hidden="true">·</span>
            <span>{snapshot.availability}</span>
            <span className="hero-meta-sep" aria-hidden="true">·</span>
            <span>Illustrative depot backdrop</span>
          </div>

          <div className="hero-selector" role="tablist" aria-label="Featured vehicle spotlight">
            {snapshots.map((item) => {
              const active = item.vehicle.id === snapshot.vehicle.id;
              return (
                <button
                  key={item.vehicle.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`hero-selector-btn${active ? ' active' : ''}`}
                  onClick={() => onSelectFeatured(item.vehicle.id)}
                >
                  {item.vehicle.id}
                </button>
              );
            })}
          </div>
        </div>

        <div className="hero-cinema-stage">
          <div className="hero-identity-col">
            <p className="hero-kicker">Featured fleet asset</p>
            <h2 className="hero-vehicle-id">{snapshot.vehicle.id}</h2>
            <p className="hero-charging-status">{snapshot.chargingLabel}</p>

            <div className="hero-actions">
              <button
                type="button"
                className="btn-hero-primary"
                onClick={() => onOpenDetails(snapshot.vehicle.id)}
              >
                Explore vehicle details
                <ArrowRightIcon size={17} />
              </button>
              <button
                type="button"
                className="btn-hero-secondary"
                disabled={busy}
                onClick={onCreatePlan}
              >
                {busy ? 'Preparing plan…' : 'Create charging plan'}
              </button>
            </div>
          </div>

          <div className="hero-soc-col">
            <div className="hero-soc-caption">
              <span>State of charge</span>
              <span className="tabular-nums">Target {formatSoc(snapshot.targetPct)}</span>
            </div>
            <div className="hero-soc-figure tabular-nums" aria-label={`Battery state of charge ${socNum ?? 'unavailable'} percent`}>
              {socNum ?? '—'}
              <span className="hero-soc-unit">%</span>
            </div>
            <div
              className="soc-track soc-track-hero"
              role="progressbar"
              aria-valuenow={Math.round(clampedSoc)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${snapshot.vehicle.id} battery level`}
            >
              <div className="soc-fill" style={{ transform: `scaleX(${clampedSoc / 100})` }} />
              <div
                className="soc-target-mark"
                style={{ left: `${clampedTarget}%` }}
                title={`Target ${formatSoc(snapshot.targetPct)}`}
              />
            </div>

            <dl className="hero-specs">
              <div>
                <dt>Charging bay</dt>
                <dd className="tabular-nums">{snapshot.bayId || 'Not assigned'}</dd>
              </div>
              <div>
                <dt>Battery target</dt>
                <dd className="tabular-nums">{formatSoc(snapshot.targetPct)}</dd>
              </div>
              <div>
                <dt>Departure in</dt>
                <dd className="tabular-nums">{formatDepartureLabel(snapshot.vehicle.departure_slot)}</dd>
              </div>
              <div>
                <dt>{snapshot.reading ? 'Live power' : 'Priority'}</dt>
                <dd className="tabular-nums">
                  {snapshot.reading
                    ? formatPowerKw(snapshot.reading.power_kw)
                    : `${snapshot.vehicle.priority} / 5`}
                </dd>
              </div>
            </dl>
            {snapshot.reading?.temperature_c !== undefined && (
              <p className="hero-telemetry-footnote tabular-nums">
                Observed temperature {formatTemperatureC(snapshot.reading.temperature_c)} · {snapshot.dataOriginLabel} reading
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

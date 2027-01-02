import React from 'react';
import {
  formatDepartureLabel,
  formatPowerKw,
  formatSoc,
  formatTemperatureC,
} from '../utils/fleet.js';
import { ArrowRightIcon } from './Icons.jsx';

export function VehicleCard({ snapshot, onSelect, compact = false }) {
  const { vehicle, reading, bayId, mode, batteryPct, targetPct, availability, chargingLabel, dataOriginLabel } = snapshot;
  const clampedSoc = Math.max(0, Math.min(100, batteryPct));
  const clampedTarget = Math.max(0, Math.min(100, targetPct));
  const modeClass = mode.toLowerCase();

  return (
    <button
      type="button"
      className={`vehicle-card${compact ? ' compact' : ''}`}
      onClick={() => onSelect(vehicle.id)}
      aria-label={`Open details for ${vehicle.id}, ${formatSoc(batteryPct)} battery, ${mode}, ${availability}`}
    >
      <div className="vehicle-card-top">
        <div className="vehicle-card-meta">
          <span className={`signal-text signal-${modeClass}`}>
            {mode === 'LIVE' ? <span className="signal-dot-live" aria-hidden="true" /> : null}
            {mode}
          </span>
          <span aria-hidden="true">·</span>
          <span>{bayId ? `Bay ${bayId}` : 'Demo asset'}</span>
        </div>
        <span className="vehicle-card-priority tabular-nums">P{vehicle.priority}</span>
      </div>

      <div className="vehicle-card-head">
        <div>
          <h3 className="vehicle-card-id">{vehicle.id}</h3>
          <p className="vehicle-card-state">{chargingLabel}</p>
        </div>
        <div className="vehicle-card-soc tabular-nums">
          <strong>{formatSoc(batteryPct)}</strong>
          <span>Target {formatSoc(targetPct)}</span>
        </div>
      </div>

      <div
        className="soc-track"
        role="progressbar"
        aria-valuenow={Math.round(clampedSoc)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${vehicle.id} battery SOC`}
      >
        <div
          className={`soc-fill soc-fill-${modeClass}`}
          style={{ transform: `scaleX(${clampedSoc / 100})` }}
        />
        <div className="soc-target-mark" style={{ left: `${clampedTarget}%` }} />
      </div>

      <div className="vehicle-card-foot">
        <div className="vehicle-card-facts tabular-nums">
          <span>{availability}</span>
          <span aria-hidden="true">·</span>
          <span>Departs in {formatDepartureLabel(vehicle.departure_slot)}</span>
          {reading ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatPowerKw(reading.power_kw)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatTemperatureC(reading.temperature_c)}</span>
            </>
          ) : (
            <>
              <span aria-hidden="true">·</span>
              <span>{dataOriginLabel}</span>
            </>
          )}
        </div>
        <span className="vehicle-card-arrow" aria-hidden="true">
          <ArrowRightIcon size={16} />
        </span>
      </div>
    </button>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import {
  formatClockFromSlot,
  formatIndexPair,
  formatPowerKw,
  formatSoc,
  formatSocNumber,
  formatTemperatureC,
  formatTimestamp,
  getPlainPriority,
  getPlainStatus,
  getRequiredEnergyKwh,
  getTelemetryEntries,
  getVehicleFinish,
  telemetrySourceLabel,
} from '../utils/fleet.js';
import { ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon, CloseIcon } from './Icons.jsx';
import { VehicleStudioStage } from './VehicleStudioStage.jsx';

export function VehicleDetailOverlay({
  snapshot,
  detailList = [],
  index,
  total,
  direction,
  onClose,
  onPrev,
  onNext,
  onSelectVehicle,
  onCommand,
  onCreateSampleTelemetry,
  mqtt,
}) {
  const closeBtnRef = useRef(null);
  const touchStartRef = useRef(null);
  const [showTechnical, setShowTechnical] = useState(false);

  const hasPrev = index > 0;
  const hasNext = index < total - 1;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowLeft' && hasPrev) {
        event.preventDefault();
        onPrev();
      } else if (event.key === 'ArrowRight' && hasNext) {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, onPrev, onNext, hasPrev, hasNext]);

  if (!snapshot) return null;

  const {
    vehicle,
    reading,
    bayId,
    expectedBayId,
    mode,
    batteryPct,
    targetPct,
    gapPct,
    readiness,
    scheduledSlots,
    dataOriginLabel,
  } = snapshot;

  const plainStatus = getPlainStatus(snapshot);
  const socNum = formatSocNumber(batteryPct);
  const clampedSoc = Math.max(0, Math.min(100, batteryPct));
  const clampedTarget = Math.max(0, Math.min(100, targetPct));
  const requiredKwh = getRequiredEnergyKwh(snapshot);
  const telemetryEntries = getTelemetryEntries(reading);
  const finish = getVehicleFinish(vehicle.id, index);

  const handleTouchStart = (event) => {
    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event) => {
    if (!touchStartRef.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0 && hasNext) onNext();
    else if (dx > 0 && hasPrev) onPrev();
  };

  return (
    <div
      className="detail-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Vehicle details for ${vehicle.id}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <header className="detail-topbar">
        <div className="detail-topbar-left">
          <button
            ref={closeBtnRef}
            type="button"
            className="detail-back-btn"
            onClick={onClose}
          >
            <CloseIcon size={17} />
            <span>Close</span>
          </button>
          <span className="detail-topbar-divider" aria-hidden="true" />
          <span className="detail-position tabular-nums" aria-live="polite">
            {formatIndexPair(index, total)}
          </span>
        </div>

        <nav className="detail-nav" aria-label="Switch vehicle">
          <button
            type="button"
            className="detail-nav-btn"
            onClick={onPrev}
            disabled={!hasPrev}
            aria-label="Previous vehicle"
          >
            <ArrowLeftIcon size={16} />
            <span>Previous</span>
          </button>
          <button
            type="button"
            className="detail-nav-btn"
            onClick={onNext}
            disabled={!hasNext}
            aria-label="Next vehicle"
          >
            <span>Next</span>
            <ArrowRightIcon size={16} />
          </button>
        </nav>
      </header>

      <div className="detail-scroll">
        <div className="detail-stage-shell">
          {/* Persistent Studio Vehicle Showcase — stays mounted across Prev/Next
              so the car image automatically wipes to a harmonious paint color */}
          <VehicleStudioStage
            finish={finish}
            direction={direction}
            vehicleId={vehicle.id}
            mode={mode}
            dataOriginLabel={dataOriginLabel}
            bayId={bayId}
            detailList={detailList}
            onSelectVehicle={onSelectVehicle}
          />

          <div
            key={vehicle.id}
            className={`detail-stage detail-slide-${direction}`}
          >
            {/* Friendly Hero Summary */}
            <section className="detail-hero card">
              <div className="detail-hero-left">
                <div className="detail-meta-row">
                  <span className={`status-label-text tone-${plainStatus.tone}`}>
                    {plainStatus.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{getPlainPriority(vehicle.priority)} priority</span>
                  {bayId ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Linked bay {bayId}</span>
                    </>
                  ) : null}
                </div>
                <h1 className="detail-vehicle-id">{vehicle.id}</h1>
                <p className="detail-charging-headline">{plainStatus.detail}</p>
                <p className="detail-urgency-line">
                  Scheduled departure: <strong>{formatClockFromSlot(vehicle.departure_slot)}</strong>
                </p>
              </div>

              <div className="detail-hero-right">
                <div className="detail-soc-label">
                  <span>Battery level</span>
                  <span className="tabular-nums">Required {formatSoc(targetPct)}</span>
                </div>
                <div className="detail-soc-value tabular-nums">
                  {socNum ?? '—'}
                  <span className="detail-soc-percent">%</span>
                </div>
                <div
                  className="progress-track progress-track-lg"
                  role="progressbar"
                  aria-valuenow={Math.round(clampedSoc)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${vehicle.id} battery level`}
                >
                  <div
                    className={`progress-fill fill-${plainStatus.tone}`}
                    style={{ width: `${clampedSoc}%` }}
                  />
                  <span
                    className="progress-target"
                    style={{ left: `${clampedTarget}%` }}
                    title={`Target ${formatSoc(targetPct)}`}
                  />
                </div>
                <div className="detail-soc-foot tabular-nums">
                  <span>
                    {gapPct > 0
                      ? `${formatSoc(gapPct)} more needed (${requiredKwh.toFixed(1)} kWh)`
                      : 'Target battery level reached'}
                  </span>
                  <span>Battery size {vehicle.capacity_kwh} kWh</span>
                </div>
              </div>
            </section>

            {/* Simple Operational Summary */}
            <section className="detail-kpi-grid" aria-label="Vehicle summary">
              <div className="card detail-kpi-card">
                <span>Departure time</span>
                <strong className="tabular-nums">{formatClockFromSlot(vehicle.departure_slot)}</strong>
                <small>Target ready deadline</small>
              </div>
              <div className="card detail-kpi-card">
                <span>Charging priority</span>
                <strong>{getPlainPriority(vehicle.priority)}</strong>
                <small className="tabular-nums">Level {vehicle.priority} of 5</small>
              </div>
              <div className="card detail-kpi-card">
                <span>Energy needed</span>
                <strong className="tabular-nums">{requiredKwh.toFixed(1)} kWh</strong>
                <small>To reach {formatSoc(targetPct)}</small>
              </div>
              <div className="card detail-kpi-card">
                <span>Current charging power</span>
                <strong className="tabular-nums">
                  {reading ? formatPowerKw(reading.power_kw) : 'Not active'}
                </strong>
                <small>{reading ? `${dataOriginLabel} reading` : 'Simulated schedule only'}</small>
              </div>
            </section>

            {/* Scheduled Charging Slots */}
            <section className="card detail-section-card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Charging schedule</h2>
                  <p className="card-subtitle">When this vehicle is planned to charge</p>
                </div>
                {readiness ? (
                  <span className={`status-label-text ${readiness.ready ? 'tone-success' : 'tone-danger'}`}>
                    {readiness.ready ? 'Meets target on time' : 'Needs more time or power'}
                  </span>
                ) : null}
              </div>

              {scheduledSlots.length > 0 ? (
                <div className="table-scroll">
                  <table className="saas-table">
                    <thead>
                      <tr>
                        <th>Time window</th>
                        <th className="align-right">Allocated power</th>
                        <th className="align-right">Total depot usage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scheduledSlots.map((slot) => (
                        <tr key={slot.slot}>
                          <td className="tabular-nums">
                            {formatClockFromSlot(slot.slot)} – {formatClockFromSlot(slot.slot + 1)}
                          </td>
                          <td className="align-right tabular-nums"><strong>{slot.power_kw} kW</strong></td>
                          <td className="align-right tabular-nums">{slot.total_power_kw} kW</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="detail-muted-note">
                  No charging slots scheduled yet. Create a charging plan from Overview or Charging Plan.
                </p>
              )}
            </section>

            {/* Optional Expandable Technical Telemetry Section */}
            <section className="card detail-section-card">
              <button
                type="button"
                className="accordion-toggle accordion-head-btn"
                onClick={() => setShowTechnical((v) => !v)}
                aria-expanded={showTechnical}
              >
                <div>
                  <strong>Technical readings &amp; simulated bay controls</strong>
                  <span className="accordion-sub">
                    {reading
                      ? `${dataOriginLabel} reading available · Temperature ${formatTemperatureC(reading.temperature_c)}`
                      : 'Optional sensor & device details for engineers'}
                  </span>
                </div>
                <ChevronDownIcon size={18} className={showTechnical ? 'rotated' : ''} />
              </button>

              {showTechnical ? (
                <div className="detail-tech-body">
                  {reading ? (
                    <>
                      <p className="detail-source-note">
                        {telemetrySourceLabel(reading.source)} · Last received {formatTimestamp(reading.received_at)}
                      </p>
                      <dl className="tech-kv-grid">
                        {telemetryEntries.map((entry) => (
                          <div key={entry.key} className="tech-kv-item">
                            <dt>{entry.label}</dt>
                            <dd className="tabular-nums">{entry.value}</dd>
                          </div>
                        ))}
                      </dl>
                      {bayId ? (
                        <div className="detail-bay-actions">
                          <span>
                            {mqtt?.connected
                              ? 'Simulated charger controls (MQTT connected)'
                              : 'MQTT is offline — simulated controls require an active broker connection.'}
                          </span>
                          <div className="btn-row">
                            <button type="button" className="btn-secondary" onClick={() => onCommand?.('START', bayId)}>
                              Start bay
                            </button>
                            <button type="button" className="btn-secondary" onClick={() => onCommand?.('STOP', bayId)}>
                              Stop bay
                            </button>
                            <button type="button" className="btn-secondary" onClick={() => onCommand?.('RESET', bayId)}>
                              Reset bay
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="detail-empty-tech">
                      <p>
                        {expectedBayId
                          ? `No sensor reading received yet from ${expectedBayId}. You can add a simulated sample reading for testing.`
                          : `${vehicle.id} uses demo fleet scenario data without a linked hardware bay.`}
                      </p>
                      {expectedBayId ? (
                        <button type="button" className="btn-secondary" onClick={onCreateSampleTelemetry}>
                          Add simulated sample reading
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              ) : null}
            </section>

            <p className="detail-keyboard-hint">
              Use Left / Right arrow keys or swipe horizontally to switch vehicles · Press Escape to close
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

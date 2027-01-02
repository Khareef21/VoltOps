import React, { useState } from 'react';
import { getVehicleChartColor, formatClockFromSlot } from '../utils/fleet.js';

/**
 * Clean donut chart for Fleet Readiness Status (inspired by the reference fleet status card).
 */
export function FleetStatusDonut({ segments = [], total = 0 }) {
  const radius = 58;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(1, total || segments.reduce((sum, s) => sum + s.count, 0));

  let offset = 0;
  const slices = segments
    .filter((s) => s.count > 0)
    .map((segment) => {
      const pct = segment.count / safeTotal;
      const dash = pct * circumference;
      const currentOffset = offset;
      offset += dash;
      return {
        ...segment,
        pct: Math.round(pct * 100),
        dash,
        offset: currentOffset,
      };
    });

  return (
    <div className="donut-layout">
      <ul className="donut-legend">
        {segments.map((seg) => (
          <li key={seg.id} className="donut-legend-row">
            <span className="legend-swatch" style={{ backgroundColor: seg.color }} aria-hidden="true" />
            <strong className="tabular-nums">{seg.count}</strong>
            <span className="legend-label">{seg.label}</span>
          </li>
        ))}
      </ul>

      <div className="donut-graphic">
        <svg viewBox="0 0 160 160" width="148" height="148" role="img" aria-label="Fleet status chart">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="var(--chart-donut-track)"
            strokeWidth={strokeWidth}
          />
          {slices.map((slice) => (
            <circle
              key={slice.id}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${Math.max(0, slice.dash - 2)} ${circumference}`}
              strokeDashoffset={-slice.offset}
              transform="rotate(-90 80 80)"
            />
          ))}
        </svg>
        <div className="donut-center">
          <strong className="tabular-nums">{total}</strong>
          <span>vehicles</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Horizontal battery distribution bars inspired by the reference "Live Fleet SoC" card.
 */
export function BatteryBreakdownBars({ bands = [], total = 0 }) {
  const fleetTotal = total > 0 ? total : bands.reduce((sum, band) => sum + band.count, 0);
  return (
    <div className="battery-bands">
      {bands.map((band) => {
        const pct = fleetTotal > 0 ? Math.min(100, (band.count / fleetTotal) * 100) : 0;
        return (
          <div key={band.id} className="battery-band-row">
            <div className="battery-band-head">
              <span className="battery-band-label">
                <span
                  className="legend-swatch"
                  style={{ backgroundColor: band.color }}
                  aria-hidden="true"
                />
                {band.label}
              </span>
              <span className="battery-band-count tabular-nums">
                {band.count} {band.count === 1 ? 'vehicle' : 'vehicles'}
              </span>
            </div>
            <div className="battery-band-track">
              <div
                className="battery-band-fill"
                style={{
                  width: `${pct}%`,
                  backgroundColor: band.color,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Electricity Demand comparison bar chart with visibly marked depot limit line.
 */
export function PowerDemandChart({ buckets = [], siteLimitKw = 14 }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const maxVal = Math.max(siteLimitKw * 1.15, ...buckets.map((b) => b.peakKw), 1);
  const width = 680;
  const height = 240;
  const pad = { top: 24, right: 16, bottom: 38, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const yFor = (kw) => pad.top + plotH - (kw / maxVal) * plotH;
  const limitY = yFor(siteLimitKw);
  const barSlotW = plotW / Math.max(1, buckets.length);
  const barW = Math.min(44, Math.max(14, barSlotW * 0.62));

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t * 10) / 10);
  const activeBucket = hoverIdx !== null ? buckets[hoverIdx] : null;

  return (
    <div className="chart-shell">
      {activeBucket ? (
        <div className="chart-tooltip">
          <strong>{activeBucket.fullRange}</strong>
          <span className="tabular-nums">Highest usage: {activeBucket.peakKw} kW</span>
          <span className="tabular-nums">Average: {activeBucket.avgKw} kW</span>
        </div>
      ) : (
        <div className="chart-tooltip chart-tooltip-hint">
          <span>Hover a time block to inspect electricity usage</span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Depot electricity demand over time compared to power limit"
      >
        {/* Horizontal gridlines */}
        {ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke="var(--chart-grid)"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--chart-axis)"
                fontFamily="JetBrains Mono, monospace"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Vertical bars */}
        {buckets.map((bucket, idx) => {
          const cx = pad.left + idx * barSlotW + barSlotW / 2;
          const barH = Math.max(bucket.peakKw > 0 ? 4 : 0, (bucket.peakKw / maxVal) * plotH);
          const x = cx - barW / 2;
          const y = pad.top + plotH - barH;
          const isOver = bucket.peakKw > siteLimitKw;
          const isHovered = hoverIdx === idx;
          return (
            <g
              key={bucket.id}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x}
                y={pad.top}
                width={barW}
                height={plotH}
                rx="0"
                fill={isHovered ? 'var(--chart-donut-track)' : 'var(--chart-track)'}
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="0"
                fill={isOver ? '#DC2626' : isHovered ? 'var(--ink)' : 'var(--blue)'}
              />
              <text
                x={cx}
                y={height - 14}
                textAnchor="middle"
                fontSize="10.5"
                fill="var(--chart-axis)"
                fontFamily="JetBrains Mono, monospace"
              >
                {bucket.label}
              </text>
            </g>
          );
        })}

        {/* Depot power limit line */}
        <line
          x1={pad.left}
          y1={limitY}
          x2={width - pad.right}
          y2={limitY}
          stroke="#DC2626"
          strokeWidth="2"
          strokeDasharray="6 5"
        />
        <text
          x={width - pad.right}
          y={Math.max(14, limitY - 7)}
          textAnchor="end"
          fontSize="11"
          fontWeight="600"
          fill="var(--danger)"
        >
          Depot limit · {siteLimitKw} kW
        </text>
      </svg>
    </div>
  );
}

/**
 * Stacked bar chart showing how charging power is shared across vehicles over time.
 */
export function PowerDistributionChart({ buckets = [], vehicles = [], siteLimitKw = 14 }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const stackTotals = buckets.map((b) =>
    vehicles.reduce((sum, v) => sum + Number(b.vehicleKw[v.id] || 0), 0),
  );
  const maxVal = Math.max(siteLimitKw, ...stackTotals, 1);

  const width = 680;
  const height = 240;
  const pad = { top: 20, right: 16, bottom: 38, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const barSlotW = plotW / Math.max(1, buckets.length);
  const barW = Math.min(44, Math.max(14, barSlotW * 0.62));
  const yFor = (kw) => pad.top + plotH - (kw / maxVal) * plotH;
  const ticks = [0, 0.5, 1].map((t) => Math.round(maxVal * t * 10) / 10);
  const activeBucket = hoverIdx !== null ? buckets[hoverIdx] : null;

  return (
    <div className="chart-shell">
      <div className="chart-legend-inline">
        {vehicles.map((v, idx) => (
          <span key={v.id} className="chart-legend-chip">
            <i style={{ backgroundColor: getVehicleChartColor(v.id, idx) }} aria-hidden="true" />
            <span>{v.id}</span>
          </span>
        ))}
      </div>

      {activeBucket ? (
        <div className="chart-tooltip">
          <strong>{activeBucket.fullRange}</strong>
          {vehicles
            .filter((v) => activeBucket.vehicleKw[v.id] > 0)
            .map((v) => (
              <span key={v.id} className="tabular-nums">
                {v.id}: {activeBucket.vehicleKw[v.id]} kW
              </span>
            ))}
          {vehicles.every((v) => !activeBucket.vehicleKw[v.id]) ? (
            <span>No charging scheduled</span>
          ) : null}
        </div>
      ) : null}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Charging power distribution across vehicles over time"
      >
        {ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="var(--chart-grid)" strokeWidth="1" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--chart-axis)" fontFamily="JetBrains Mono, monospace">
                {tick}
              </text>
            </g>
          );
        })}

        {buckets.map((bucket, bIdx) => {
          const cx = pad.left + bIdx * barSlotW + barSlotW / 2;
          const x = cx - barW / 2;
          let currentTop = pad.top + plotH;

          return (
            <g
              key={bucket.id}
              onMouseEnter={() => setHoverIdx(bIdx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x}
                y={pad.top}
                width={barW}
                height={plotH}
                rx="0"
                fill={hoverIdx === bIdx ? 'var(--chart-donut-track)' : 'var(--chart-track)'}
              />
              {vehicles.map((v, vIdx) => {
                const kw = Number(bucket.vehicleKw[v.id] || 0);
                if (kw <= 0) return null;
                const segH = (kw / maxVal) * plotH;
                const segY = currentTop - segH;
                currentTop = segY;
                return (
                  <rect
                    key={v.id}
                    x={x}
                    y={segY}
                    width={barW}
                    height={Math.max(2, segH)}
                    rx="0"
                    fill={getVehicleChartColor(v.id, vIdx)}
                  />
                );
              })}
              <text x={cx} y={height - 14} textAnchor="middle" fontSize="10.5" fill="var(--chart-axis)" fontFamily="JetBrains Mono, monospace">
                {bucket.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Horizontal vehicle-by-time-slot charging schedule timeline.
 * Shows only real scheduled allocations — never invents physical charger IDs.
 */
export function ChargingTimeline({ result, vehicles = [], horizonSlots = 48, onSelectVehicle }) {
  const safeHorizon = Math.max(1, Number(horizonSlots || 48));
  const slotLookup = new Map();
  for (const slotObj of result?.schedule || []) {
    const map = new Map();
    for (const alloc of slotObj.allocations || []) {
      map.set(alloc.vehicle_id, Number(alloc.power_kw || 0));
    }
    slotLookup.set(Number(slotObj.slot), map);
  }

  const labelStep = safeHorizon <= 24 ? 4 : 8;
  const ticks = [];
  for (let s = 0; s <= safeHorizon; s += labelStep) {
    ticks.push(s);
  }

  return (
    <div className="timeline-wrap">
      <div className="timeline-axis-row">
        <div className="timeline-vehicle-col">Vehicle</div>
        <div className="timeline-track-axis">
          {ticks.map((t) => (
            <span
              key={t}
              className="timeline-axis-label tabular-nums"
              style={{ left: `${(t / safeHorizon) * 100}%` }}
            >
              {formatClockFromSlot(t).replace(':00 ', ' ')}
            </span>
          ))}
        </div>
        <div className="timeline-dep-col">Departure</div>
      </div>

      {vehicles.map((vehicle, vIdx) => {
        const readiness = result?.vehicle_readiness?.find((r) => r.vehicle_id === vehicle.id);
        const color = getVehicleChartColor(vehicle.id, vIdx);
        const departurePct = Math.min(100, (Number(vehicle.departure_slot) / safeHorizon) * 100);

        return (
          <div key={vehicle.id} className="timeline-row">
            <button
              type="button"
              className="timeline-vehicle-btn"
              onClick={() => onSelectVehicle?.(vehicle.id)}
            >
              <strong>{vehicle.id}</strong>
              <span className="tabular-nums">
                {vehicle.battery_pct}% → {vehicle.target_pct}%
              </span>
            </button>

            <div className="timeline-track">
              {Array.from({ length: safeHorizon }).map((_, s) => {
                const kw = slotLookup.get(s)?.get(vehicle.id) || 0;
                const opacity = kw >= 7 ? 1 : kw > 0 ? 0.65 : 0;
                return kw > 0 ? (
                  <div
                    key={s}
                    className="timeline-block"
                    style={{
                      left: `${(s / safeHorizon) * 100}%`,
                      width: `${Math.max(1.2, 100 / safeHorizon)}%`,
                      backgroundColor: color,
                      opacity,
                    }}
                    title={`${vehicle.id} · ${formatClockFromSlot(s)} – ${formatClockFromSlot(s + 1)} · ${kw} kW`}
                  />
                ) : null;
              })}
              <div
                className="timeline-departure-line"
                style={{ left: `${departurePct}%` }}
                title={`Departure deadline: ${formatClockFromSlot(vehicle.departure_slot)}`}
              />
            </div>

            <div className="timeline-dep-col">
              <span className="tabular-nums">{formatClockFromSlot(vehicle.departure_slot)}</span>
              {readiness ? (
                <small className={readiness.ready ? 'status-text-success' : 'status-text-danger'}>
                  {readiness.ready ? 'On target' : 'Needs attention'}
                </small>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

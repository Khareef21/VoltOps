import React, { useEffect, useRef, useState } from 'react';
import { VEHICLE_FINISHES } from '../utils/fleet.js';

const UNIQUE_SOURCES = [...new Set(VEHICLE_FINISHES.map((item) => item.src))];

/**
 * Persistent studio showcase for the vehicle detail overlay.
 * Stays mounted across Next / Previous navigation so the car paint finish
 * smoothly reveals with a circular wipe (inspired by the studio configurator)
 * while the stage tint and ambient floor glow shift in sync.
 */
export function VehicleStudioStage({
  finish,
  direction = 'enter',
  vehicleId,
  mode,
  dataOriginLabel,
  bayId,
  detailList = [],
  onSelectVehicle,
}) {
  const [layers, setLayers] = useState(() => ({
    current: finish,
    previous: null,
    wipeKey: 0,
  }));
  const timerRef = useRef(null);

  // Preload all unique car side renders once for instant Next/Previous wipes.
  useEffect(() => {
    UNIQUE_SOURCES.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, []);

  useEffect(() => {
    setLayers((state) => {
      if (state.current.id === finish.id) return state;
      return {
        previous: state.current,
        current: finish,
        wipeKey: state.wipeKey + 1,
      };
    });

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setLayers((state) => (state.previous ? { ...state, previous: null } : state));
    }, 760);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [finish]);

  const modeClass = String(mode || 'demo').toLowerCase();
  const isWiping = Boolean(layers.previous);

  return (
    <div
      className="studio-stage"
      style={{
        '--studio-bg': layers.current.stage,
        '--studio-glow': layers.current.glow,
        '--studio-dot': layers.current.dot,
      }}
    >
      <div className="studio-ambient-glow" aria-hidden="true" />
      <div className="studio-floor-line" aria-hidden="true" />

      {/* Top unobtrusive status strip inside the studio frame */}
      <div className="studio-meta-bar">
        <div className="studio-meta-left">
          <span className={`signal-label signal-${modeClass}`}>
            {mode === 'LIVE' ? <span className="signal-dot-live" aria-hidden="true" /> : null}
            {mode}
          </span>
          <span className="studio-meta-sep" aria-hidden="true">·</span>
          <span>{dataOriginLabel} data</span>
          <span className="studio-meta-sep" aria-hidden="true">·</span>
          <span>{bayId ? `Bay ${bayId}` : 'No bay assigned'}</span>
        </div>
        <div className="studio-meta-right">
          <span className="studio-finish-chip">
            <i
              className="studio-finish-dot"
              style={{ backgroundColor: layers.current.dot }}
              aria-hidden="true"
            />
            <span className="tabular-nums">{layers.current.code}</span>
            <span>{layers.current.name}</span>
          </span>
        </div>
      </div>

      {/* Layered circular color-wipe car canvas */}
      <div className={`studio-car-viewport studio-nudge-${direction}`}>
        {layers.previous ? (
          <div
            className="studio-car-layer is-base"
            style={{ backgroundColor: layers.previous.stage }}
            aria-hidden="true"
          >
            <img
              src={layers.previous.src}
              alt=""
              className="studio-car-img"
              style={{ filter: layers.previous.filter }}
              draggable="false"
            />
          </div>
        ) : null}

        <div
          key={layers.wipeKey}
          className={`studio-car-layer ${isWiping ? 'is-wiping' : 'is-settled'}`}
          style={{ backgroundColor: layers.current.stage }}
        >
          <img
            src={layers.current.src}
            alt={`${vehicleId} illustrative side profile in ${layers.current.name}`}
            className="studio-car-img"
            style={{ filter: layers.current.filter }}
            draggable="false"
          />
        </div>
      </div>

      {/* Understated studio finish ticker + honest silhouette label */}
      <div className="studio-bottom-bar">
        <div className="studio-ticker" role="group" aria-label="Vehicle finish indicator">
          {VEHICLE_FINISHES.map((item, idx) => {
            const targetSnap = detailList[idx];
            const isActive = item.id === layers.current.id;
            const canJump = Boolean(targetSnap && onSelectVehicle);
            return (
              <button
                key={item.id}
                type="button"
                className={`studio-ticker-item${isActive ? ' active' : ''}`}
                disabled={!canJump}
                onClick={() => canJump && onSelectVehicle(targetSnap.vehicle.id, idx)}
                aria-current={isActive ? 'true' : undefined}
                title={canJump ? `${targetSnap.vehicle.id} · ${item.name}` : item.name}
              >
                <i
                  className="studio-ticker-dot"
                  style={{ backgroundColor: item.dot }}
                  aria-hidden="true"
                />
                <span className="studio-ticker-name">{item.name}</span>
              </button>
            );
          })}
        </div>
        <span className="studio-caption">Illustrative EV silhouette</span>
      </div>
    </div>
  );
}

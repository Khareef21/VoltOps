import React, { useMemo, useState } from 'react';
import {
  formatClockFromSlot,
  formatSoc,
  getPlainPriority,
  getPlainStatus,
  getRequiredEnergyKwh,
} from '../utils/fleet.js';
import {
  ChevronRightIcon,
  GridIcon,
  ListIcon,
  SearchIcon,
} from './Icons.jsx';

export function VehiclesView({ snapshots, onOpenVehicle, initialSearch = '' }) {
  const [query, setQuery] = useState(initialSearch);
  const [batteryFilter, setBatteryFilter] = useState('all');
  const [readinessFilter, setReadinessFilter] = useState('all');
  const [sortBy, setSortBy] = useState('departure');
  const [viewMode, setViewMode] = useState('cards');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = snapshots.filter((snap) => {
      const status = getPlainStatus(snap);
      if (batteryFilter === 'low' && snap.batteryPct >= 40) return false;
      if (batteryFilter === 'medium' && (snap.batteryPct < 40 || snap.batteryPct >= 70)) return false;
      if (batteryFilter === 'high' && snap.batteryPct < 70) return false;

      if (readinessFilter === 'ready' && status.id !== 'ready') return false;
      if (readinessFilter === 'needs-charging' && status.id === 'ready') return false;
      if (readinessFilter === 'urgent' && status.id !== 'urgent' && status.id !== 'needs-attention') {
        return false;
      }

      if (!q) return true;
      return [
        snap.vehicle.id,
        status.label,
        getPlainPriority(snap.vehicle.priority),
        snap.bayId || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    return list.sort((a, b) => {
      if (sortBy === 'battery') return a.batteryPct - b.batteryPct;
      if (sortBy === 'priority') return Number(b.vehicle.priority) - Number(a.vehicle.priority);
      if (sortBy === 'id') return a.vehicle.id.localeCompare(b.vehicle.id);
      return Number(a.vehicle.departure_slot) - Number(b.vehicle.departure_slot);
    });
  }, [snapshots, query, batteryFilter, readinessFilter, sortBy]);

  const resetFilters = () => {
    setQuery('');
    setBatteryFilter('all');
    setReadinessFilter('all');
    setSortBy('departure');
  };

  return (
    <div className="page-stack">
      <header className="page-hero-row">
        <div>
          <h1 className="page-heading">Vehicles</h1>
          <p className="page-lead">
            Monitor battery levels, required targets, and upcoming departures across your fleet.
          </p>
        </div>
        <div className="view-toggle" role="group" aria-label="Layout view">
          <button
            type="button"
            className={`view-toggle-btn${viewMode === 'cards' ? ' active' : ''}`}
            onClick={() => setViewMode('cards')}
            aria-label="Card view"
          >
            <GridIcon size={16} />
            <span>Cards</span>
          </button>
          <button
            type="button"
            className={`view-toggle-btn${viewMode === 'table' ? ' active' : ''}`}
            onClick={() => setViewMode('table')}
            aria-label="Table view"
          >
            <ListIcon size={16} />
            <span>Table</span>
          </button>
        </div>
      </header>

      {/* Filter & Search Toolbar */}
      <section className="card toolbar-card" aria-label="Search and filter vehicles">
        <div className="toolbar-row">
          <label className="search-field">
            <SearchIcon size={17} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search vehicle ID, priority, or status"
              aria-label="Search vehicles"
            />
          </label>

          <div className="select-group">
            <label className="filter-select">
              <span>Battery</span>
              <select value={batteryFilter} onChange={(e) => setBatteryFilter(e.target.value)}>
                <option value="all">All levels</option>
                <option value="low">Low (under 40%)</option>
                <option value="medium">Medium (40–69%)</option>
                <option value="high">High (70%+)</option>
              </select>
            </label>

            <label className="filter-select">
              <span>Readiness</span>
              <select value={readinessFilter} onChange={(e) => setReadinessFilter(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="ready">Ready</option>
                <option value="needs-charging">Needs charging</option>
                <option value="urgent">Urgent / Attention</option>
              </select>
            </label>

            <label className="filter-select">
              <span>Sort by</span>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="departure">Departure time</option>
                <option value="battery">Lowest battery</option>
                <option value="priority">Highest priority</option>
                <option value="id">Vehicle ID</option>
              </select>
            </label>
          </div>
        </div>
        <div className="toolbar-foot">
          <span className="tabular-nums">
            Showing {filtered.length} of {snapshots.length} vehicles
          </span>
          {(query || batteryFilter !== 'all' || readinessFilter !== 'all') ? (
            <button type="button" className="link-action" onClick={resetFilters}>
              Reset filters
            </button>
          ) : null}
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="card empty-state-card">
          <h2>No vehicles match your filters</h2>
          <p>Try clearing your search or choosing a broader battery or readiness filter.</p>
          <button type="button" className="btn-secondary" onClick={resetFilters}>
            Reset filters
          </button>
        </section>
      ) : viewMode === 'cards' ? (
        <section className="vehicles-card-grid" aria-label="Vehicle cards">
          {filtered.map((snap) => {
            const st = getPlainStatus(snap);
            const energyNeeded = getRequiredEnergyKwh(snap);
            const pct = Math.max(0, Math.min(100, snap.batteryPct));
            const targetPct = Math.max(0, Math.min(100, snap.targetPct));
            return (
              <button
                key={snap.vehicle.id}
                type="button"
                className="card fleet-vehicle-card"
                onClick={() => onOpenVehicle(snap.vehicle.id, filtered)}
              >
                <div className="fleet-vc-top">
                  <div>
                    <h2 className="fleet-vc-id">{snap.vehicle.id}</h2>
                    <span className="fleet-vc-sub">
                      {getPlainPriority(snap.vehicle.priority)} priority
                    </span>
                  </div>
                  <span className={`status-label-text tone-${st.tone}`}>{st.label}</span>
                </div>

                <div className="fleet-vc-battery">
                  <div className="fleet-vc-battery-head">
                    <strong className="tabular-nums">{formatSoc(snap.batteryPct)}</strong>
                    <span className="tabular-nums">Target {formatSoc(snap.targetPct)}</span>
                  </div>
                  <div className="progress-track">
                    <div className={`progress-fill fill-${st.tone}`} style={{ width: `${pct}%` }} />
                    <span className="progress-target" style={{ left: `${targetPct}%` }} aria-hidden="true" />
                  </div>
                </div>

                <dl className="fleet-vc-specs">
                  <div>
                    <dt>Departure</dt>
                    <dd className="tabular-nums">{formatClockFromSlot(snap.vehicle.departure_slot)}</dd>
                  </div>
                  <div>
                    <dt>Energy needed</dt>
                    <dd className="tabular-nums">{energyNeeded.toFixed(1)} kWh</dd>
                  </div>
                </dl>

                <div className="fleet-vc-foot">
                  <span>View vehicle details</span>
                  <ChevronRightIcon size={16} />
                </div>
              </button>
            );
          })}
        </section>
      ) : (
        <section className="card table-card">
          <div className="table-scroll">
            <table className="saas-table">
              <thead>
                <tr>
                  <th>Vehicle ID</th>
                  <th>Battery</th>
                  <th>Target</th>
                  <th>Departure</th>
                  <th>Priority</th>
                  <th className="align-right">Energy needed</th>
                  <th>Status</th>
                  <th aria-label="Open details" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((snap) => {
                  const st = getPlainStatus(snap);
                  const energyNeeded = getRequiredEnergyKwh(snap);
                  return (
                    <tr
                      key={snap.vehicle.id}
                      className="table-row-clickable"
                      onClick={() => onOpenVehicle(snap.vehicle.id, filtered)}
                    >
                      <td><strong>{snap.vehicle.id}</strong></td>
                      <td className="tabular-nums">
                        <div className="inline-battery-cell">
                          <span>{formatSoc(snap.batteryPct)}</span>
                          <div className="progress-track compact">
                            <div
                              className={`progress-fill fill-${st.tone}`}
                              style={{ width: `${Math.max(0, Math.min(100, snap.batteryPct))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="tabular-nums">{formatSoc(snap.targetPct)}</td>
                      <td className="tabular-nums">{formatClockFromSlot(snap.vehicle.departure_slot)}</td>
                      <td>{getPlainPriority(snap.vehicle.priority)}</td>
                      <td className="align-right tabular-nums">{energyNeeded.toFixed(1)} kWh</td>
                      <td>
                        <span className={`status-label-text tone-${st.tone}`}>{st.label}</span>
                      </td>
                      <td className="align-right">
                        <ChevronRightIcon size={16} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

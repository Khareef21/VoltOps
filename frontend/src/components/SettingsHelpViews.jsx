import React, { useState } from 'react';
import { API_BASE, fetchHealth } from '../services/api.js';
import { CheckCircleIcon, CloseIcon, InfoIcon, RefreshIcon, UserIcon } from './Icons.jsx';

export function SettingsView({
  depotName,
  onDepotNameChange,
  tariffRate,
  onTariffRateChange,
  aiModel,
  onAiModelChange,
  onRestoreDemo,
}) {
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(false);

  const checkServer = async () => {
    setChecking(true);
    try {
      const data = await fetchHealth();
      setHealth({ ok: true, message: `Connected (${data.service || 'voltops-api'})` });
    } catch (err) {
      setHealth({ ok: false, message: err.message });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="page-stack">
      <header className="page-hero-row">
        <div>
          <h1 className="page-heading">Settings</h1>
          <p className="page-lead">
            Configure your depot display name, optional electricity rate, and backend connection check.
          </p>
        </div>
      </header>

      <div className="settings-grid">
        <section className="card">
          <h2 className="card-title">Depot preferences</h2>
          <p className="card-subtitle">Shown across your fleet overview and charging plans.</p>

          <div className="settings-fields">
            <label className="form-field">
              <span>Depot name</span>
              <input
                type="text"
                value={depotName}
                onChange={(e) => onDepotNameChange(e.target.value)}
                placeholder="Central Delivery Hub"
              />
            </label>

            <label className="form-field">
              <span>Electricity tariff rate ($ per kWh, optional)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={tariffRate || ''}
                onChange={(e) => onTariffRateChange(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Leave blank if tariff data is unavailable"
              />
              <small className="field-hint">
                When blank, Overview displays &ldquo;Not set&rdquo; instead of estimating costs.
              </small>
            </label>

            <label className="form-field">
              <span>Local AI explanation model</span>
              <input
                type="text"
                value={aiModel}
                onChange={(e) => onAiModelChange(e.target.value)}
                placeholder="qwen3:4b"
              />
              <small className="field-hint">
                Sent to <code>/api/agents/explain</code> when requesting local Ollama explanations.
              </small>
            </label>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Backend connection</h2>
          <p className="card-subtitle">
            API base: {API_BASE || 'Same-origin (/api)'}
          </p>

          <div className="connection-box">
            <p>
              Test communication with the VoltOps backend service. When running locally with a separate FastAPI server, set <code>VITE_API_BASE=http://127.0.0.1:8000</code> in your environment.
            </p>
            <div className="connection-actions">
              <button type="button" className="btn-secondary" onClick={checkServer} disabled={checking}>
                <RefreshIcon size={15} />
                <span>{checking ? 'Checking…' : 'Check Backend Health'}</span>
              </button>
              <button type="button" className="btn-text" onClick={onRestoreDemo}>
                Reset demo fleet data
              </button>
            </div>
            {health ? (
              <p className={`health-result ${health.ok ? 'tone-success' : 'tone-danger'}`}>
                {health.ok ? <CheckCircleIcon size={16} /> : <InfoIcon size={16} />}
                <span>{health.message}</span>
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

export function HelpView() {
  const faq = [
    {
      q: 'Which vehicles are ready and which need charging?',
      a: 'Open Overview or Vehicles to see plain-English readiness labels (Ready, Charging, Waiting, Urgent, Needs attention) alongside horizontal battery bars.',
    },
    {
      q: 'When should each vehicle charge?',
      a: 'Go to Charging Plan and click Generate Smart Charging Plan. VoltOps displays a visual timeline assigning 15-minute charging slots before each departure deadline.',
    },
    {
      q: 'Is the depot approaching its power limit?',
      a: 'Open Energy & Power to compare your highest expected electricity usage against the dashed red depot power limit line.',
    },
    {
      q: 'What does VoltOps recommend and why?',
      a: 'After building a charging plan, scroll to "Why did VoltOps choose this schedule?" for the explanation returned by the backend service.',
    },
  ];

  const glossary = [
    { plain: 'Battery level', tech: 'State of Charge (SoC)' },
    { plain: 'Highest electricity usage', tech: 'Peak demand (kW)' },
    { plain: 'Smart power distribution', tech: 'Dynamic load balancing' },
    { plain: 'Update charging plan', tech: 'Re-optimisation' },
    { plain: 'VoltOps is analysing your fleet', tech: 'Scheduler & explanation call' },
  ];

  return (
    <div className="page-stack">
      <header className="page-hero-row">
        <div>
          <h1 className="page-heading">Help &amp; Guide</h1>
          <p className="page-lead">
            Plain-language guide to managing your EV fleet with VoltOps.
          </p>
        </div>
      </header>

      <section className="card">
        <h2 className="card-title">How VoltOps answers your daily questions</h2>
        <div className="help-grid">
          {faq.map((item) => (
            <div key={item.q} className="help-item">
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">Simple language glossary</h2>
        <p className="card-subtitle">How technical energy terms appear inside VoltOps</p>
        <div className="table-scroll">
          <table className="saas-table">
            <thead>
              <tr>
                <th>VoltOps label</th>
                <th>Traditional technical term</th>
              </tr>
            </thead>
            <tbody>
              {glossary.map((row) => (
                <tr key={row.plain}>
                  <td><strong>{row.plain}</strong></td>
                  <td>{row.tech}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">Prototype limitations</h2>
        <p className="explanation-body">
          This prototype uses simulated fleet charging data and a heuristic charging scheduler. It does not control real physical chargers, does not provide live GPS vehicle tracking, and does not yet run multi-agent LangGraph orchestration.
        </p>
      </section>
    </div>
  );
}

export function ProfileModal({ depotName, vehicleCount, onClose, onOpenSettings }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Fleet Manager profile">
      <div className="card profile-modal">
        <div className="profile-modal-head">
          <div className="profile-identity">
            <span className="profile-avatar-lg"><UserIcon size={24} /></span>
            <div>
              <h2>Fleet Manager</h2>
              <p>{depotName}</p>
            </div>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close profile">
            <CloseIcon size={18} />
          </button>
        </div>

        <dl className="profile-facts">
          <div>
            <dt>Role</dt>
            <dd>Depot Operations Manager</dd>
          </div>
          <div>
            <dt>Managed fleet</dt>
            <dd className="tabular-nums">{vehicleCount} vehicles</dd>
          </div>
          <div>
            <dt>Execution mode</dt>
            <dd>Simulated prototype</dd>
          </div>
        </dl>

        <div className="profile-modal-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
          >
            Open Settings
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

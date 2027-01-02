import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  explainSchedule,
  fetchDemoFleet,
  fetchLatestTelemetry,
  fetchMqttStatus,
  optimizeChargingPlan,
  sendChargerCommand,
  simulateSampleTelemetry,
} from './services/api.js';
import {
  buildManagerAlerts,
  getVehicleSnapshot,
} from './utils/fleet.js';
import { AlertsView } from './components/AlertsView.jsx';
import { ChargingPlanView } from './components/ChargingPlanView.jsx';
import { EnergyView } from './components/EnergyView.jsx';
import { CloseIcon } from './components/Icons.jsx';
import { OverviewView } from './components/OverviewView.jsx';
import { HelpView, ProfileModal, SettingsView } from './components/SettingsHelpViews.jsx';
import { TopBar } from './components/TopBar.jsx';
import { VehicleDetailOverlay } from './components/VehicleDetailOverlay.jsx';
import { VehiclesView } from './components/VehiclesView.jsx';
import { LandingPage } from './components/LandingPage.jsx';
import './style.css';

function readStoredString(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function readStoredNumber(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === '') return fallback;
    const num = Number(raw);
    return Number.isFinite(num) && num >= 0 ? num : fallback;
  } catch {
    return fallback;
  }
}

function App() {
  const [scenario, setScenario] = useState(null);
  const [result, setResult] = useState(null);
  const [telemetry, setTelemetry] = useState([]);
  const [mqtt, setMqtt] = useState({ connected: false, error: null });
  const [explanation, setExplanation] = useState('');
  const [explanationMeta, setExplanationMeta] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(true);
  const [notice, setNotice] = useState(null);
  const [view, setView] = useState('landing');
  const [activePage, setActivePage] = useState('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [planReviewed, setPlanReviewed] = useState(false);
  const [depotName, setDepotName] = useState(() =>
    readStoredString('voltops.depotName', 'Central Delivery Hub'),
  );
  const [tariffRate, setTariffRate] = useState(() =>
    readStoredNumber('voltops.tariffRate', 0),
  );
  const [aiModel, setAiModel] = useState(() =>
    readStoredString('voltops.aiModel', 'qwen3:4b'),
  );
  const [detailState, setDetailState] = useState(null);

  const aiModelRef = useRef(aiModel);
  aiModelRef.current = aiModel;

  const showNotice = useCallback((message, tone = 'info') => {
    setNotice({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => {
      setNotice((prev) => (prev?.id === notice.id ? null : prev));
    }, 5200);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    try {
      localStorage.setItem('voltops.depotName', depotName);
    } catch {
      // ignore storage quota errors
    }
  }, [depotName]);

  useEffect(() => {
    try {
      localStorage.setItem('voltops.tariffRate', String(tariffRate || ''));
    } catch {
      // ignore storage quota errors
    }
  }, [tariffRate]);

  useEffect(() => {
    try {
      localStorage.setItem('voltops.aiModel', aiModel);
    } catch {
      // ignore storage quota errors
    }
  }, [aiModel]);

  const refreshLiveTelemetry = useCallback(async () => {
    const [telemetryRes, mqttRes] = await Promise.allSettled([
      fetchLatestTelemetry(),
      fetchMqttStatus(),
    ]);
    if (telemetryRes.status === 'fulfilled') {
      const items = Array.isArray(telemetryRes.value)
        ? telemetryRes.value
        : telemetryRes.value?.items || telemetryRes.value?.readings || [];
      setTelemetry(items);
    }
    if (mqttRes.status === 'fulfilled' && mqttRes.value) {
      setMqtt(mqttRes.value);
    }
  }, []);

  const runPlanOptimization = useCallback(
    async (
      nextScenario,
      {
        eventLabel = 'Routine charging plan update',
        navigateToPlan = false,
        keepScenario = false,
        notify = true,
      } = {},
    ) => {
      if (!nextScenario) return;
      setBusy(true);
      try {
        const plan = await optimizeChargingPlan(nextScenario);
        if (!keepScenario) {
          setScenario(nextScenario);
        }
        setResult(plan);
        setPlanReviewed(false);
        if (navigateToPlan) {
          setActivePage('plan');
        }

        try {
          const exp = await explainSchedule({
            event: eventLabel,
            result: plan,
            model: aiModelRef.current || undefined,
          });
          setExplanation(exp?.explanation || exp?.summary || plan.message || '');
          setExplanationMeta({
            source: exp?.source || (exp?.used_ollama ? 'ollama' : 'fallback'),
            model: exp?.model || aiModelRef.current,
          });
        } catch {
          setExplanation(
            plan.message ||
              'Charging plan created using available station limits and vehicle departure deadlines.',
          );
          setExplanationMeta({ source: 'fallback', model: null });
        }

        if (notify) {
          showNotice(
            plan.feasible
              ? 'Your charging plan is ready.'
              : 'Plan updated — some vehicles need more time or power.',
            plan.feasible ? 'success' : 'warning',
          );
        }
      } catch (err) {
        showNotice(err.message || 'Could not generate charging plan.', 'danger');
      } finally {
        setBusy(false);
      }
    },
    [showNotice],
  );

  const loadInitialFleet = useCallback(
    async ({ announce = false } = {}) => {
      setLoadingDemo(true);
      try {
        const demo = await fetchDemoFleet();
        setScenario(demo);
        setResult(null);
        setExplanation('');
        setExplanationMeta(null);
        setPlanReviewed(false);
        await refreshLiveTelemetry();
        await runPlanOptimization(demo, {
          eventLabel: 'Initial demo fleet schedule',
          keepScenario: true,
          notify: announce,
        });
      } catch (err) {
        showNotice(err.message || 'Unable to load fleet data.', 'danger');
      } finally {
        setLoadingDemo(false);
      }
    },
    [refreshLiveTelemetry, runPlanOptimization, showNotice],
  );

  useEffect(() => {
    loadInitialFleet();
  }, [loadInitialFleet]);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshLiveTelemetry();
    }, 5000);
    return () => clearInterval(interval);
  }, [refreshLiveTelemetry]);

  const snapshots = useMemo(() => {
    const list = scenario?.vehicles || [];
    return list.map((vehicle) => getVehicleSnapshot(vehicle, telemetry, mqtt, result));
  }, [scenario, telemetry, mqtt, result]);

  const alerts = useMemo(
    () => buildManagerAlerts(snapshots, scenario, mqtt, result),
    [snapshots, scenario, mqtt, result],
  );

  const criticalAlertCount = useMemo(
    () => alerts.filter((a) => a.severity === 'critical' || a.severity === 'warning').length,
    [alerts],
  );

  const handleNavigate = useCallback((page) => {
    setActivePage(page);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenVehicle = useCallback(
    (vehicleId, scopeSnapshots) => {
      const ids = (scopeSnapshots && scopeSnapshots.length ? scopeSnapshots : snapshots).map(
        (s) => s.vehicle.id,
      );
      if (!ids.includes(vehicleId)) {
        ids.unshift(vehicleId);
      }
      setDetailState({
        vehicleId,
        direction: 'enter',
        scopeIds: ids,
      });
    },
    [snapshots],
  );

  const detailList = useMemo(() => {
    if (!detailState) return [];
    const byId = new Map(snapshots.map((s) => [s.vehicle.id, s]));
    const list = detailState.scopeIds.map((id) => byId.get(id)).filter(Boolean);
    return list.length ? list : snapshots;
  }, [detailState, snapshots]);

  const detailIndex = useMemo(() => {
    if (!detailState || !detailList.length) return -1;
    const found = detailList.findIndex((s) => s.vehicle.id === detailState.vehicleId);
    return found >= 0 ? found : 0;
  }, [detailState, detailList]);

  const activeDetailSnapshot = detailIndex >= 0 ? detailList[detailIndex] : null;

  const handlePrevVehicle = useCallback(() => {
    setDetailState((prev) => {
      if (!prev || detailIndex <= 0) return prev;
      const nextSnap = detailList[detailIndex - 1];
      if (!nextSnap) return prev;
      return { ...prev, vehicleId: nextSnap.vehicle.id, direction: 'prev' };
    });
  }, [detailIndex, detailList]);

  const handleNextVehicle = useCallback(() => {
    setDetailState((prev) => {
      if (!prev || detailIndex < 0 || detailIndex >= detailList.length - 1) return prev;
      const nextSnap = detailList[detailIndex + 1];
      if (!nextSnap) return prev;
      return { ...prev, vehicleId: nextSnap.vehicle.id, direction: 'next' };
    });
  }, [detailIndex, detailList]);

  const handleSelectDetailVehicle = useCallback(
    (vehicleId, targetIndex) => {
      setDetailState((prev) => {
        if (!prev || prev.vehicleId === vehicleId) return prev;
        const direction =
          typeof targetIndex === 'number' && detailIndex >= 0
            ? targetIndex > detailIndex
              ? 'next'
              : 'prev'
            : 'next';
        return { ...prev, vehicleId, direction };
      });
    },
    [detailIndex],
  );

  const handleCreatePlanFromOverview = useCallback(() => {
    if (!scenario) return;
    runPlanOptimization(scenario, {
      eventLabel: 'Manager requested smart charging plan',
      navigateToPlan: true,
    });
  }, [scenario, runPlanOptimization]);

  const handleGenerateCustomPlan = useCallback(
    (customScenario) => {
      runPlanOptimization(customScenario, {
        eventLabel: 'Custom vehicle group and deadline plan',
        keepScenario: true,
      });
    },
    [runPlanOptimization],
  );

  const handleSimulateChargerFailure = useCallback(() => {
    if (!scenario) return;
    const maxFailed = Math.max(0, Number(scenario.charger_count) - 1);
    const nextFailed = Math.min(maxFailed, Number(scenario.failed_chargers || 0) + 1);
    const nextScenario = { ...scenario, failed_chargers: nextFailed };
    runPlanOptimization(nextScenario, {
      eventLabel: `Charging station unavailable (${nextFailed} offline)`,
    });
  }, [scenario, runPlanOptimization]);

  const handleSimulateUrgentDeparture = useCallback(() => {
    if (!scenario) return;
    const nextVehicles = scenario.vehicles.map((v) =>
      v.id === 'EV-02' ? { ...v, departure_slot: 12, priority: 5 } : v,
    );
    const nextScenario = { ...scenario, vehicles: nextVehicles };
    runPlanOptimization(nextScenario, {
      eventLabel: 'EV-02 urgent departure moved to 9:00 AM with highest priority',
    });
  }, [scenario, runPlanOptimization]);

  const handleSimulateReducedPower = useCallback(() => {
    if (!scenario) return;
    const nextLimit = Math.max(3.5, Math.round((Number(scenario.site_limit_kw) - 3.5) * 10) / 10);
    const nextScenario = { ...scenario, site_limit_kw: nextLimit };
    runPlanOptimization(nextScenario, {
      eventLabel: `Depot power limit reduced to ${nextLimit} kW`,
    });
  }, [scenario, runPlanOptimization]);

  const handleRestoreDemo = useCallback(async () => {
    setDetailState(null);
    await loadInitialFleet({ announce: true });
  }, [loadInitialFleet]);

  const handleChargerCommand = useCallback(
    async (command, bayId) => {
      try {
        await sendChargerCommand(bayId, command);
        showNotice(`Sent simulated ${command} command to ${bayId}.`, 'info');
        await refreshLiveTelemetry();
      } catch (err) {
        showNotice(err.message || `Command ${command} could not be sent.`, 'warning');
      }
    },
    [refreshLiveTelemetry, showNotice],
  );

  const handleCreateSampleTelemetry = useCallback(async () => {
    try {
      await simulateSampleTelemetry();
      showNotice('Added a simulated sample sensor reading.', 'success');
      await refreshLiveTelemetry();
    } catch (err) {
      showNotice(err.message || 'Could not create sample reading.', 'danger');
    }
  }, [refreshLiveTelemetry, showNotice]);

  if (view === 'landing') {
    return (
      <LandingPage
        onOpenDashboard={() => {
          setView('dashboard');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
      />
    );
  }

  return (
    <div className="kv-shell">
      <TopBar
        activePage={activePage}
        onSelectPage={handleNavigate}
        alertCount={criticalAlertCount}
        busy={busy}
        onCreatePlan={handleCreatePlanFromOverview}
        mobileOpen={mobileNavOpen}
        onOpenMobile={() => setMobileNavOpen(true)}
        onCloseMobile={() => setMobileNavOpen(false)}
        onOpenProfile={() => setProfileOpen(true)}
        onReturnLanding={() => {
          setView('landing');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        depotName={depotName}
      />

      {notice ? (
        <div className="kv-notice-wrap">
          <div className={`notice-toast tone-${notice.tone}`} role="status" aria-live="polite">
            <span>{notice.message}</span>
            <button
              type="button"
              className="notice-dismiss"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
            >
              <CloseIcon size={15} />
            </button>
          </div>
        </div>
      ) : null}

      <main className="kv-main">
        {loadingDemo && !scenario ? (
          <div className="kv-workspace-inner">
            <section className="card loading-card" aria-live="polite">
              <div className="spinner-ring" aria-hidden="true" />
              <div>
                <h2>Loading your fleet…</h2>
                <p>Fetching vehicles, stations, and depot power settings from the server.</p>
              </div>
            </section>
          </div>
        ) : activePage === 'overview' ? (
          <OverviewView
            scenario={scenario}
            snapshots={snapshots}
            result={result}
            busy={busy}
            tariffRate={tariffRate}
            depotName={depotName}
            onCreatePlan={handleCreatePlanFromOverview}
            onNavigate={handleNavigate}
            onOpenVehicle={handleOpenVehicle}
            alertCount={criticalAlertCount}
          />
        ) : (
          <div className="kv-workspace-inner">
            {activePage === 'vehicles' ? (
              <VehiclesView snapshots={snapshots} onOpenVehicle={handleOpenVehicle} />
            ) : activePage === 'plan' ? (
              <ChargingPlanView
                scenario={scenario}
                result={result}
                explanation={explanation}
                explanationMeta={explanationMeta}
                busy={busy}
                onGeneratePlan={handleGenerateCustomPlan}
                onOpenVehicle={handleOpenVehicle}
                planReviewed={planReviewed}
                onMarkReviewed={() => {
                  setPlanReviewed(true);
                  showNotice('Manager review noted for this prototype session.', 'success');
                }}
              />
            ) : activePage === 'energy' ? (
              <EnergyView
                scenario={scenario}
                snapshots={snapshots}
                result={result}
                busy={busy}
                onCreatePlan={handleCreatePlanFromOverview}
              />
            ) : activePage === 'alerts' ? (
              <AlertsView
                alerts={alerts}
                scenario={scenario}
                busy={busy}
                onNavigate={handleNavigate}
                onOpenVehicle={handleOpenVehicle}
                onSimulateChargerFailure={handleSimulateChargerFailure}
                onSimulateUrgentDeparture={handleSimulateUrgentDeparture}
                onSimulateReducedPower={handleSimulateReducedPower}
                onRestoreDemo={handleRestoreDemo}
              />
            ) : activePage === 'settings' ? (
              <SettingsView
                depotName={depotName}
                onDepotNameChange={setDepotName}
                tariffRate={tariffRate}
                onTariffRateChange={setTariffRate}
                aiModel={aiModel}
                onAiModelChange={setAiModel}
                onRestoreDemo={handleRestoreDemo}
              />
            ) : (
              <HelpView />
            )}
          </div>
        )}
      </main>

      {/* Quiet Editorial Dark Footer Bar (1-click access to Settings, Help, Profile) */}
      <footer className="kv-footer">
        <div className="kv-footer-inner">
          <button
            type="button"
            className="kv-footer-logo"
            onClick={() => handleNavigate('overview')}
          >
            VoltOps
          </button>

          <div className="kv-footer-links">
            <button type="button" onClick={() => handleNavigate('settings')}>
              Settings
            </button>
            <button type="button" onClick={() => handleNavigate('help')}>
              Help &amp; Guide
            </button>
            <button type="button" onClick={() => setProfileOpen(true)}>
              Fleet Manager
            </button>
          </div>

          <span className="kv-footer-meta tabular-nums">
            {depotName} · {snapshots.length} vehicles
          </span>
        </div>
      </footer>

      {profileOpen ? (
        <ProfileModal
          depotName={depotName}
          vehicleCount={snapshots.length}
          onClose={() => setProfileOpen(false)}
          onOpenSettings={() => handleNavigate('settings')}
        />
      ) : null}

      {activeDetailSnapshot ? (
        <VehicleDetailOverlay
          snapshot={activeDetailSnapshot}
          detailList={detailList}
          index={detailIndex}
          total={detailList.length}
          direction={detailState.direction}
          onClose={() => setDetailState(null)}
          onPrev={handlePrevVehicle}
          onNext={handleNextVehicle}
          onSelectVehicle={handleSelectDetailVehicle}
          onCommand={handleChargerCommand}
          onCreateSampleTelemetry={handleCreateSampleTelemetry}
          mqtt={mqtt}
        />
      ) : null}
    </div>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

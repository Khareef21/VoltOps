import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LANDING_FEATURES, LANDING_VEHICLES, STATUS_META } from '../data/landingVehicles.js';
import { createVoltOpsScene, STATION_Z } from '../scene/VoltOpsScene.js';
import './LandingPage.css';

// Seeded PRNG for the marbled ink-spread theme transition (matches board-ride-portfolio / ThemeToggle)
function makeRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function buildInkKeyframes(cx, cy, maxR, steps, points, seed) {
  const rand = makeRandom(seed);
  const waves = [
    { k: 3, amp: 0.11, phase: rand() * Math.PI * 2 },
    { k: 5, amp: 0.07, phase: rand() * Math.PI * 2 },
    { k: 9, amp: 0.045, phase: rand() * Math.PI * 2 },
    { k: 17, amp: 0.03, phase: rand() * Math.PI * 2 },
    { k: 31, amp: 0.018, phase: rand() * Math.PI * 2 },
  ];
  const edge = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    let n = 0;
    for (let w = 0; w < waves.length; w++) {
      n += waves[w].amp * Math.sin(waves[w].k * a + waves[w].phase);
    }
    if (rand() < 0.08) n += 0.18;
    edge.push({ a, n });
  }
  const frames = [];
  for (let s = 0; s <= steps; s++) {
    const p = easeInOutCubic(s / steps);
    const grow = maxR * 1.3 * p;
    const ragged = 0.35 + 0.65 * p;
    const parts = [];
    for (let j = 0; j < edge.length; j++) {
      const r = grow * (1 + edge[j].n * ragged);
      const x = cx + Math.cos(edge[j].a) * r;
      const y = cy + Math.sin(edge[j].a) * r;
      parts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
    }
    frames.push({ clipPath: `polygon(${parts.join(', ')})` });
  }
  return frames;
}

function getCurrentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function applyDocumentTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // ignore storage quota errors
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#161614' : '#e8e7e2');
  }
}

function useStaticLanding() {
  const [isStatic, setIsStatic] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 820px) and (orientation: portrait)').matches;
  });

  useEffect(() => {
    const mq = window.matchMedia(
      '(prefers-reduced-motion: reduce), (max-width: 820px) and (orientation: portrait)',
    );
    const onChange = () => setIsStatic(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isStatic;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function range01(v, a, b) {
  return clamp01((v - a) / (b - a));
}

function ThemeButton({ onToggle, theme }) {
  return (
    <button
      type="button"
      className="vo-theme-btn"
      onClick={onToggle}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      <svg className="vo-icon-moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      <svg className="vo-icon-sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
      <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  );
}

function DemoModal({ open, onClose }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [fleetSize, setFleetSize] = useState('10–50 vehicles');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const firstInputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setError('');
    setSubmitted(false);
    const t = setTimeout(() => firstInputRef.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid work email address.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  return (
    <div
      className="vo-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vo-demo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="vo-modal">
        <div className="vo-modal-head">
          <h2 id="vo-demo-title">Request a demo</h2>
          <button
            type="button"
            className="vo-modal-close"
            onClick={onClose}
            aria-label="Close request demo dialog"
          >
            Close
          </button>
        </div>

        {submitted ? (
          <div className="vo-form-ok">
            <p>
              Thanks, {name}. We logged a demo request for {fleetSize} and will follow up at{' '}
              {email}.
            </p>
            <button type="button" className="vo-btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="vo-field">
              <label htmlFor="vo-name">Full name</label>
              <input
                ref={firstInputRef}
                id="vo-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Lee"
              />
            </div>
            <div className="vo-field">
              <label htmlFor="vo-email">Work email</label>
              <input
                id="vo-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@company.com"
              />
            </div>
            <div className="vo-field">
              <label htmlFor="vo-size">Fleet size</label>
              <select
                id="vo-size"
                value={fleetSize}
                onChange={(e) => setFleetSize(e.target.value)}
              >
                <option value="Under 10 vehicles">Under 10 vehicles</option>
                <option value="10–50 vehicles">10–50 vehicles</option>
                <option value="50–200 vehicles">50–200 vehicles</option>
                <option value="200+ vehicles">200+ vehicles</option>
              </select>
            </div>
            {error ? <p className="vo-form-error" role="alert">{error}</p> : null}
            <button type="submit" className="vo-btn-primary" style={{ width: '100%' }}>
              Send request
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function StaticVehicleCard({ vehicle }) {
  const meta = STATUS_META[vehicle.statusKey] || STATUS_META.planned;
  const [filled, setFilled] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setFilled(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setFilled(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <article
      ref={cardRef}
      className="vo-static-card"
      aria-label={`${vehicle.id} ${vehicle.status}, battery ${vehicle.batteryPct} percent`}
    >
      <div className="vo-panel-idx">
        <span>
          <b>({vehicle.indexLabel})</b> {vehicle.id} /{' '}
          <span className="vo-panel-status" style={{ color: meta.color }}>
            {vehicle.status}
          </span>
        </span>
      </div>
      <div className="vo-panel-head">
        <h3 className="vo-panel-id">{vehicle.id}</h3>
        <span className="vo-panel-pct" style={{ color: meta.color }}>
          {vehicle.batteryPct}%
        </span>
      </div>
      <div className="vo-battery-track" role="progressbar" aria-valuenow={vehicle.batteryPct} aria-valuemin={0} aria-valuemax={100} aria-label={`${vehicle.id} battery level`}>
        <div
          className="vo-battery-fill"
          style={{
            width: filled ? `${vehicle.batteryPct}%` : '0%',
            backgroundColor: meta.color,
          }}
        />
        <span
          className="vo-battery-target"
          style={{ left: `${vehicle.targetPct}%` }}
          title={`Target ${vehicle.targetPct}%`}
        />
      </div>
      <div className="vo-panel-scale">
        <span>Departs {vehicle.departs}</span>
        <span>Target {vehicle.targetPct}%</span>
      </div>
      <p className="vo-panel-context">{vehicle.context}</p>
    </article>
  );
}

export function LandingPage({ onOpenDashboard }) {
  const isStatic = useStaticLanding();
  const [webglFailed, setWebglFailed] = useState(false);
  const [theme, setTheme] = useState(() => getCurrentTheme());
  const [demoOpen, setDemoOpen] = useState(false);

  const glMountRef = useRef(null);
  const scrollSpaceRef = useRef(null);
  const sceneApiRef = useRef(null);

  // Direct DOM refs for 60fps scroll choreography (zero React re-renders per frame)
  const heroRef = useRef(null);
  const chargeHudRef = useRef(null);
  const chargePctRef = useRef(null);
  const chargeStateRef = useRef(null);
  const chargeFillRef = useRef(null);
  const panelRefs = useRef([]);
  const panelFillRefs = useRef([]);
  const featuresWipeRef = useRef(null);
  const featuresInnerRef = useRef(null);
  const closingRef = useRef(null);
  const closingInnerRef = useRef(null);
  const barDarkRef = useRef(null);
  const barLightRef = useRef(null);
  const footCenterLightRef = useRef(null);
  const footCenterDarkRef = useRef(null);
  const sbRef = useRef(null);
  const sbThumbRef = useRef(null);

  const handleToggleTheme = useCallback((e) => {
    const btn = e.currentTarget;
    const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canAnimate = typeof document.startViewTransition === 'function';

    const commit = () => {
      applyDocumentTheme(next);
      setTheme(next);
      sceneApiRef.current?.setDark(next === 'dark');
    };

    if (reduce || !canAnimate || !btn) {
      commit();
      return;
    }

    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.hypot(
      Math.max(cx, window.innerWidth - cx),
      Math.max(cy, window.innerHeight - cy),
    );

    const transition = document.startViewTransition(() => {
      commit();
    });

    transition.ready
      .then(() => {
        const frames = buildInkKeyframes(cx, cy, maxR, 28, 68, (Date.now() & 0xffff) + 1);
        document.documentElement.animate(frames, {
          duration: 1050,
          easing: 'linear',
          pseudoElement: '::view-transition-new(root)',
        });
      })
      .catch(() => {
        // Transition interrupted by rapid click
      });
  }, []);

  const scrollToFraction = useCallback((fraction) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({
      top: clamp01(fraction) * max,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, []);

  // Ensure document always starts at dark theme when visiting landing page with no saved choice
  useEffect(() => {
    setTheme(getCurrentTheme());
  }, []);

  // Mount Three.js scene when interactive 3D mode is active
  useEffect(() => {
    if (isStatic || webglFailed) return undefined;
    const mount = glMountRef.current;
    if (!mount) return undefined;

    let api = null;
    try {
      api = createVoltOpsScene({
        container: mount,
        initialDark: getCurrentTheme() === 'dark',
        onContextLost: () => setWebglFailed(true),
        onFrame: ({ progress: p, batteryPct, greenBlend, chargerMode, panelProjections }) => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;

          // 1. HERO fade out cleanly as charging begins
          const heroEl = heroRef.current;
          if (heroEl) {
            const heroFade = 1 - range01(p, 0.045, 0.115);
            heroEl.style.opacity = heroFade.toFixed(3);
            heroEl.style.transform = `translate3d(0, ${(-range01(p, 0.045, 0.12) * 36).toFixed(1)}px, 0)`;
            heroEl.style.visibility = heroFade > 0.01 ? 'visible' : 'hidden';
          }

          // 2 & 3. CHARGING + UNPLUG readout
          const cHud = chargeHudRef.current;
          if (cHud) {
            const cIn = range01(p, 0.065, 0.11);
            const cOut = 1 - range01(p, 0.285, 0.34);
            const cVis = cIn * cOut;
            cHud.style.opacity = cVis.toFixed(3);
            cHud.style.transform = `translate3d(0, ${((1 - cIn) * 18).toFixed(1)}px, 0)`;
            cHud.style.visibility = cVis > 0.01 ? 'visible' : 'hidden';

            if (chargePctRef.current) {
              chargePctRef.current.textContent = `${Math.round(batteryPct)}%`;
            }
            if (chargeFillRef.current) {
              chargeFillRef.current.style.width = `${batteryPct.toFixed(1)}%`;
              chargeFillRef.current.style.backgroundColor =
                greenBlend > 0.45 ? '#22c55e' : '#f59e0b';
            }
            if (chargeStateRef.current) {
              if (chargerMode === 'unplugged') {
                chargeStateRef.current.textContent = 'Unplugged · Port open';
                chargeStateRef.current.style.color = '#f59e0b';
              } else if (chargerMode === 'green') {
                chargeStateRef.current.textContent = 'Charge complete';
                chargeStateRef.current.style.color = '#22c55e';
              } else {
                chargeStateRef.current.textContent = 'Bay 01 · Charging';
                chargeStateRef.current.style.color = '#f59e0b';
              }
            }
          }

          // 4. VEHICLE PANELS following projected 3D bay anchors
          for (let i = 0; i < LANDING_VEHICLES.length; i++) {
            const el = panelRefs.current[i];
            const fillEl = panelFillRefs.current[i];
            const proj = panelProjections[i];
            if (!el || !proj) continue;

            if (!proj.visible) {
              el.style.visibility = 'hidden';
              el.style.opacity = '0';
              continue;
            }

            const panelW = el.offsetWidth || 290;
            const panelH = el.offsetHeight || 170;
            const sideOffset = i % 2 === 0 ? -panelW * 0.58 : -panelW * 0.42;
            const tx = Math.max(20, Math.min(vw - panelW - 20, proj.x + sideOffset));
            const ty = Math.max(78, Math.min(vh - panelH - 72, proj.y - panelH * 0.52));

            el.style.visibility = 'visible';
            el.style.opacity = Math.min(1, proj.focus * 1.45).toFixed(3);
            el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${(0.94 + proj.focus * 0.06).toFixed(3)})`;

            if (fillEl) {
              fillEl.style.width = proj.entered ? `${LANDING_VEHICLES[i].batteryPct}%` : '0%';
            }
          }

          // 5. FEATURES diagonal wipe (exact board-ride-portfolio.html sl = 0.27 geometry!)
          const wipeEl = featuresWipeRef.current;
          const wipeInner = featuresInnerRef.current;
          const barDark = barDarkRef.current;
          const barLight = barLightRef.current;
          const sl = 0.27;

          const fIn = easeInOutCubic(range01(p, 0.77, 0.835));
          const fOut = easeInOutCubic(range01(p, 0.88, 0.935));

          if (wipeEl && wipeInner) {
            if (fIn <= 0.002 || fOut >= 0.998) {
              wipeEl.style.visibility = 'hidden';
              if (barDark) barDark.style.visibility = 'hidden';
              if (barLight) barLight.style.clipPath = 'none';
            } else {
              wipeEl.style.visibility = 'visible';
              let poly;
              if (fOut <= 0.001) {
                // Sweeps in from bottom-right diagonal edge to cover full viewport
                const edge = 128 - fIn * 156; // 128% -> -28%
                const topX = edge + sl * 100;
                poly = `polygon(${topX.toFixed(2)}% 0%, 140% 0%, 140% 100%, ${edge.toFixed(2)}% 100%)`;
              } else {
                // Sweeps out toward left diagonal edge exposing closing dark scene
                const edge = -28 + fOut * 156;
                const topX = edge + sl * 100;
                poly = `polygon(-40% 0%, ${topX.toFixed(2)}% 0%, ${edge.toFixed(2)}% 100%, -40% 100%)`;
              }
              wipeEl.style.clipPath = poly;
              wipeInner.style.transform = `translate3d(0, ${((1 - fIn) * 40 - fOut * 36).toFixed(1)}px, 0)`;

              if (barDark && barLight) {
                barDark.style.visibility = 'visible';
                barDark.style.clipPath = poly;
              }
            }
          }

          // 6. CLOSING section reveal as van stops
          const cEl = closingRef.current;
          const cInner = closingInnerRef.current;
          if (cEl && cInner) {
            const closeT = range01(p, 0.91, 0.975);
            cEl.style.visibility = closeT > 0.01 ? 'visible' : 'hidden';
            cEl.classList.toggle('is-interactive', closeT > 0.4);
            cInner.style.opacity = closeT.toFixed(3);
            cInner.style.transform = `translate3d(0, ${((1 - closeT) * 28).toFixed(1)}px, 0)`;
          }

          // Status center footer label tracks scroll story phase
          const phaseText =
            p < 0.06
              ? 'Plugged · Ready to charge'
              : p < 0.2
                ? `Charging · ${Math.round(batteryPct)}%`
                : p < 0.29
                  ? 'Cable released · Port open'
                  : p < 0.78
                    ? 'Passing fleet bays'
                    : p < 0.92
                      ? 'Plan · Charge · Depart'
                      : 'Stopped · Fleet ready';
          if (footCenterLightRef.current) footCenterLightRef.current.textContent = phaseText;
          if (footCenterDarkRef.current) footCenterDarkRef.current.textContent = phaseText;

          // Slim custom scrollbar thumb
          const thumb = sbThumbRef.current;
          if (thumb) {
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
            const thumbH = Math.max(40, (vh * vh) / (maxScroll + vh));
            thumb.style.height = `${thumbH.toFixed(1)}px`;
            thumb.style.transform = `translate3d(0, ${(p * (vh - thumbH)).toFixed(1)}px, 0)`;
          }
        },
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    sceneApiRef.current = api;

    const handleScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      api.setTargetProgress(window.scrollY / max);
    };

    const handleResize = () => {
      api.resize();
      handleScroll();
    };

    // Keep 3D scene synchronized if theme changes externally
    const observer = new MutationObserver(() => {
      const t = getCurrentTheme();
      setTheme(t);
      api.setDark(t === 'dark');
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      observer.disconnect();
      api.dispose();
      sceneApiRef.current = null;
    };
  }, [isStatic, webglFailed]);

  // Custom slim scrollbar dragging
  useEffect(() => {
    if (isStatic || webglFailed) return undefined;
    const track = sbRef.current;
    if (!track) return undefined;

    let dragging = false;
    const moveTo = (clientY) => {
      const vh = window.innerHeight;
      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      const frac = clamp01(clientY / Math.max(1, vh));
      window.scrollTo({ top: frac * max, behavior: 'auto' });
    };

    const onDown = (e) => {
      dragging = true;
      track.classList.add('is-dragging');
      track.setPointerCapture?.(e.pointerId);
      moveTo(e.clientY);
    };
    const onMove = (e) => {
      if (dragging) moveTo(e.clientY);
    };
    const onUp = () => {
      dragging = false;
      track.classList.remove('is-dragging');
    };

    track.addEventListener('pointerdown', onDown);
    track.addEventListener('pointermove', onMove);
    track.addEventListener('pointerup', onUp);
    track.addEventListener('pointercancel', onUp);
    return () => {
      track.removeEventListener('pointerdown', onDown);
      track.removeEventListener('pointermove', onMove);
      track.removeEventListener('pointerup', onUp);
      track.removeEventListener('pointercancel', onUp);
    };
  }, [isStatic, webglFailed]);

  const showStatic = isStatic || webglFailed;

  if (showStatic) {
    return (
      <div className="vo-landing vo-static">
        <a className="vo-skip" href="#vo-static-vehicles">
          Skip to vehicles
        </a>
        <header className="vo-static-header">
          <button
            type="button"
            className="vo-brand"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            VoltOps
          </button>
          <nav className="vo-nav" aria-label="Primary navigation">
            <ThemeButton theme={theme} onToggle={handleToggleTheme} />
            <button
              type="button"
              className="vo-nav-link vo-nav-accent"
              onClick={onOpenDashboard}
            >
              Open dashboard
            </button>
          </nav>
        </header>

        <main className="vo-static-main">
          <section className="vo-static-hero" aria-label="VoltOps hero">
            <h1>VoltOps</h1>
            <p>Your fleet, charged on time.</p>
          </section>

          <section className="vo-static-steps" aria-label="Charging cycle">
            <div className="vo-static-step">
              <strong>01 / Charging</strong>
              <span>Battery percentage climbs from 35% to 100% as the station status shifts amber to green.</span>
            </div>
            <div className="vo-static-step">
              <strong>02 / Unplug</strong>
              <span>Cable releases cleanly, the charger light returns to amber, and the charge port lid opens.</span>
            </div>
            <div className="vo-static-step">
              <strong>03 / Depart</strong>
              <span>Every scheduled vehicle moves down the bay line ready for departure.</span>
            </div>
          </section>

          <section id="vo-static-vehicles" aria-label="Vehicle charging status">
            <h2 className="vo-static-section-title">Fleet bays</h2>
            <div className="vo-static-vehicles">
              {LANDING_VEHICLES.map((v) => (
                <StaticVehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          </section>

          <section className="vo-static-features" aria-label="Platform workflow">
            <p className="vo-features-kicker">How VoltOps runs</p>
            <div className="vo-features-grid">
              {LANDING_FEATURES.map((feat) => (
                <div key={feat.num} className="vo-feature-item">
                  <span className="vo-feature-num">({feat.num})</span>
                  <h3 className="vo-feature-title">{feat.title}</h3>
                  <p className="vo-feature-desc">{feat.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="vo-static-closing" aria-label="Get started">
            <h2>Every vehicle, ready on time.</h2>
            <div className="vo-closing-actions">
              <button type="button" className="vo-btn-primary" onClick={onOpenDashboard}>
                Open dashboard
              </button>
              <button type="button" className="vo-btn-ghost" onClick={() => setDemoOpen(true)}>
                Request a demo
              </button>
            </div>
          </section>
        </main>

        <footer className="vo-static-footer">
          <span>VoltOps · EV Fleet Charging</span>
          <span>Plan · Charge · Depart</span>
        </footer>

        <DemoModal open={demoOpen} onClose={() => setDemoOpen(false)} />
      </div>
    );
  }

  const renderChromeContent = (isDarkBar) => (
    <>
      <header>
        <button
          type="button"
          className="vo-brand"
          onClick={() => scrollToFraction(0)}
          tabIndex={isDarkBar ? -1 : 0}
        >
          VoltOps
        </button>

        <nav className="vo-nav" aria-label={isDarkBar ? undefined : 'Landing sections'}>
          <button
            type="button"
            className="vo-nav-link"
            onClick={() => scrollToFraction(0.14)}
            tabIndex={isDarkBar ? -1 : 0}
          >
            Charge
          </button>
          <button
            type="button"
            className="vo-nav-link"
            onClick={() => scrollToFraction(0.42)}
            tabIndex={isDarkBar ? -1 : 0}
          >
            Vehicles
          </button>
          <button
            type="button"
            className="vo-nav-link"
            onClick={() => scrollToFraction(0.84)}
            tabIndex={isDarkBar ? -1 : 0}
          >
            Workflow
          </button>
          <ThemeButton theme={theme} onToggle={handleToggleTheme} />
          <button
            type="button"
            className="vo-nav-link vo-nav-accent"
            onClick={onOpenDashboard}
            tabIndex={isDarkBar ? -1 : 0}
          >
            Open dashboard
          </button>
        </nav>
      </header>

      <footer>
        <span>EV Fleet Charging</span>
        <span
          className="vo-foot-center"
          ref={isDarkBar ? footCenterDarkRef : footCenterLightRef}
        >
          Plugged · Ready to charge
        </span>
        <span>Scroll to inspect</span>
      </footer>
    </>
  );

  return (
    <div className="vo-landing">
      <a
        className="vo-skip"
        href="#vo-closing-section"
        onClick={(e) => {
          e.preventDefault();
          scrollToFraction(0.98);
        }}
      >
        Skip to closing
      </a>

      {/* Scroll distance spacer driving the 3D choreography */}
      <div className="vo-scroll-space" ref={scrollSpaceRef} aria-hidden="true" />

      {/* Dedicated WebGL canvas mount — zero React overlay nodes inside */}
      <div className="vo-gl-mount" ref={glMountRef} />

      {/* Hero + Charging + Vehicle Panels layer */}
      <main>
        <section className="vo-layer" aria-label="VoltOps hero">
          <div className="vo-hero" ref={heroRef}>
            <h1 className="vo-wordmark">VoltOps</h1>
            <p className="vo-hero-sub">Your fleet, charged on time.</p>
            <span className="vo-hero-cue">Scroll to charge</span>
          </div>

          <div className="vo-charge-hud" ref={chargeHudRef} aria-live="polite">
            <span className="vo-charge-kicker">Station 01</span>
            <strong className="vo-charge-value" ref={chargePctRef}>
              35%
            </strong>
            <div className="vo-charge-bar" aria-hidden="true">
              <div className="vo-charge-bar-fill" ref={chargeFillRef} />
            </div>
            <span className="vo-charge-state" ref={chargeStateRef}>
              Bay 01 · Charging
            </span>
          </div>
        </section>

        {/* Six projected vehicle detail panels */}
        <section className="vo-layer" aria-label="Vehicle charging panels">
          {LANDING_VEHICLES.map((vehicle, idx) => {
            const meta = STATUS_META[vehicle.statusKey] || STATUS_META.planned;
            return (
              <article
                key={vehicle.id}
                ref={(el) => {
                  panelRefs.current[idx] = el;
                }}
                className="vo-panel"
                data-station-z={STATION_Z[idx]}
                aria-label={`${vehicle.id} ${vehicle.status}, ${vehicle.batteryPct}% charged, target ${vehicle.targetPct}%, departs ${vehicle.departs}`}
              >
                <div className="vo-panel-idx">
                  <span>
                    <b>({vehicle.indexLabel})</b> {vehicle.id} /{' '}
                    <span className="vo-panel-status" style={{ color: meta.color }}>
                      {vehicle.status}
                    </span>
                  </span>
                </div>
                <div className="vo-panel-head">
                  <h2 className="vo-panel-id">{vehicle.id}</h2>
                  <span className="vo-panel-pct" style={{ color: meta.color }}>
                    {vehicle.batteryPct}%
                  </span>
                </div>
                <div
                  className="vo-battery-track"
                  role="progressbar"
                  aria-valuenow={vehicle.batteryPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${vehicle.id} battery level`}
                >
                  <div
                    className="vo-battery-fill"
                    ref={(el) => {
                      panelFillRefs.current[idx] = el;
                    }}
                    style={{ backgroundColor: meta.color }}
                  />
                  <span
                    className="vo-battery-target"
                    style={{ left: `${vehicle.targetPct}%` }}
                  />
                </div>
                <div className="vo-panel-scale">
                  <span>Departs {vehicle.departs}</span>
                  <span>Target {vehicle.targetPct}%</span>
                </div>
                <p className="vo-panel-context">{vehicle.context}</p>
              </article>
            );
          })}
        </section>

        {/* Pinned Features section with diagonal clip wipe */}
        <section
          className="vo-features-wipe"
          ref={featuresWipeRef}
          aria-label="How VoltOps works"
        >
          <div className="vo-features-inner" ref={featuresInnerRef}>
            <p className="vo-features-kicker">Workflow</p>
            <h2 className="vo-features-heading">Built for depots that run on schedule.</h2>
            <div className="vo-features-grid">
              {LANDING_FEATURES.map((feat) => (
                <div key={feat.num} className="vo-feature-item">
                  <span className="vo-feature-num">({feat.num})</span>
                  <h3 className="vo-feature-title">{feat.title}</h3>
                  <p className="vo-feature-desc">{feat.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing section */}
        <section
          id="vo-closing-section"
          className="vo-closing"
          ref={closingRef}
          aria-label="Closing call to action"
        >
          <div className="vo-closing-inner" ref={closingInnerRef}>
            <h2 className="vo-closing-title">Every vehicle, ready on time.</h2>
            <div className="vo-closing-actions">
              <button type="button" className="vo-btn-primary" onClick={onOpenDashboard}>
                Open dashboard
              </button>
              <button type="button" className="vo-btn-ghost" onClick={() => setDemoOpen(true)}>
                Request a demo
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Dual-clipped Header & Footer chrome (matches board-ride-portfolio.html) */}
      <div className="vo-bar vo-bar-light" ref={barLightRef}>
        {renderChromeContent(false)}
      </div>
      <div className="vo-bar vo-bar-dark" ref={barDarkRef} aria-hidden="true">
        {renderChromeContent(true)}
      </div>

      {/* Slim right-edge custom scrollbar */}
      <div className="vo-sb" ref={sbRef} aria-hidden="true">
        <i ref={sbThumbRef} />
      </div>

      <DemoModal open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
}

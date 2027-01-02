import { useEffect, useMemo, useRef, useState } from "react";
import "./VehicleScrollShowcase.css";

const STATUS = {
  urgent:  { label: "Urgent",           color: "#ef4444", rank: 0 },
  short:   { label: "Short of target",  color: "#f59e0b", rank: 1 },
  planned: { label: "Charging planned", color: "#3b82f6", rank: 2 },
  ready:   { label: "Ready",            color: "#22c55e", rank: 3 },
};

// Demo data that matches the overview screenshot.
// Replace with your live vehicle list (see the mapping example in the notes).
export const DEMO_VEHICLES = [
  { id: "EV-01", departureMin: 720,  batteryPct: 35, targetPct: 70, status: "urgent",  note: "Urgent charging required before departure." },
  { id: "EV-03", departureMin: 840,  batteryPct: 60, targetPct: 75, status: "planned", note: "Scheduled in your charging plan." },
  { id: "EV-05", departureMin: 900,  batteryPct: 45, targetPct: 80, status: "planned", note: "Scheduled in your charging plan." },
  { id: "EV-02", departureMin: 960,  batteryPct: 55, targetPct: 80, status: "planned", note: "Scheduled in your charging plan." },
  { id: "EV-04", departureMin: 1080, batteryPct: 75, targetPct: 90, status: "short",   note: "Below its target. Add a charging slot before departure." },
];

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

// Minutes from midnight -> "2:00 PM"
function fmtTime(min) {
  const h24 = Math.floor(min / 60) % 24;
  const m = String(min % 60).padStart(2, "0");
  const h = h24 % 12 || 12;
  return `${h}:${m} ${h24 < 12 ? "AM" : "PM"}`;
}

// Uses the status from the backend when present. Otherwise it derives one from the numbers.
function resolveStatus(v) {
  if (v.status && STATUS[v.status]) return v.status;
  return v.batteryPct >= v.targetPct ? "ready" : "planned";
}

function sortMostUrgent(list) {
  return [...list].sort(
    (a, b) =>
      STATUS[resolveStatus(a)].rank - STATUS[resolveStatus(b)].rank ||
      a.departureMin - b.departureMin
  );
}

// True on phones and for users who ask for less motion. Those users get a plain list.
function useStaticLayout() {
  const [isStatic, setIsStatic] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 860px)");
    const update = () => setIsStatic(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isStatic;
}

export default function VehicleScrollShowcase({ vehicles = DEMO_VEHICLES }) {
  const list = useMemo(() => sortMostUrgent(vehicles), [vehicles]);
  const count = list.length;
  const trackRef = useRef(null);
  const isStatic = useStaticLayout();
  const [progress, setProgress] = useState(0);

  // Scroll position -> progress from 0 to 1 across the whole tall track.
  useEffect(() => {
    if (isStatic) return undefined;
    let frame = null;

    const measure = () => {
      frame = null;
      const el = trackRef.current;
      if (!el) return;
      const scrollable = el.offsetHeight - window.innerHeight;
      const scrolled = -el.getBoundingClientRect().top;
      setProgress(scrollable > 0 ? clamp(scrolled / scrollable) : 0);
    };
    const onScroll = () => {
      if (frame === null) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [isStatic]);

  if (!count) return null;

  const raw = progress * count;
  const active = Math.min(count - 1, Math.floor(raw));
  const local = clamp(raw - active); // 0 to 1 inside the current vehicle's scroll step

  // Clicking a vehicle scrolls to the middle of its step.
  function jumpTo(i) {
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((i + 0.5) / count) * scrollable, behavior: "smooth" });
  }

  if (isStatic) {
    return (
      <section className="vss-static">
        <SectionHeader />
        <div className="vss-static-grid">
          {list.map((v) => (
            <VehicleCard key={v.id} v={v} local={1} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section ref={trackRef} className="vss-track" style={{ height: `${count * 100}vh` }}>
      <div className="vss-stage">
        <div className="vss-left">
          <SectionHeader />
          <div className="vss-list">
            {list.map((v, i) => {
              const st = STATUS[resolveStatus(v)];
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`vss-item ${i === active ? "is-active" : ""}`}
                  onClick={() => jumpTo(i)}
                >
                  <span>
                    <span className="vss-dot" style={{ background: st.color }} />
                    {v.id}
                  </span>
                  <small>{fmtTime(v.departureMin)}</small>
                </button>
              );
            })}
          </div>
          <div className="vss-rail" aria-hidden="true">
            <span style={{ width: `${progress * 100}%` }} />
          </div>
        </div>

        <div className="vss-right">
          {/* key=id makes the card slide in each time the active vehicle changes */}
          <VehicleCard key={list[active].id} v={list[active]} local={local} />
        </div>
      </div>
    </section>
  );
}

function SectionHeader() {
  return (
    <div>
      <h2 className="vss-title">Vehicles that need attention</h2>
      <p className="vss-sub">Most urgent first. Scroll to review each vehicle.</p>
    </div>
  );
}

function VehicleCard({ v, local }) {
  const st = STATUS[resolveStatus(v)];
  const reveal = clamp(local / 0.6); // the battery fills during the first 60% of each step
  const shown = v.batteryPct * easeOutCubic(reveal);
  const gap = Math.max(0, v.targetPct - v.batteryPct);

  return (
    <article className="vss-card" style={{ "--c": st.color }}>
      <header className="vss-card-head">
        <div>
          <span className="vss-pill">{st.label}</span>
          <h3>{v.id}</h3>
          <p className="vss-muted">Departs {fmtTime(v.departureMin)}</p>
        </div>
        <div className="vss-big">
          {Math.round(shown)}
          <span>%</span>
        </div>
      </header>

      <div className="vss-bar">
        <div className="vss-fill" style={{ width: `${shown}%` }} />
        <div
          className="vss-target"
          style={{ left: `${v.targetPct}%`, opacity: reveal > 0.9 ? 1 : 0 }}
          title={`Target ${v.targetPct}%`}
        />
      </div>
      <div className="vss-scale">
        <span>Battery now</span>
        <span>Target {v.targetPct}%</span>
      </div>

      <p className="vss-note">{v.note}</p>

      <dl className="vss-stats">
        <div>
          <dt>Battery</dt>
          <dd>{v.batteryPct}%</dd>
        </div>
        <div>
          <dt>To target</dt>
          <dd>{gap > 0 ? `+${gap} pts` : "Reached"}</dd>
        </div>
        <div>
          <dt>Leaves at</dt>
          <dd>{fmtTime(v.departureMin)}</dd>
        </div>
      </dl>
    </article>
  );
}

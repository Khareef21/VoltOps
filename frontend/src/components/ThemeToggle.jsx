import React, { useEffect, useRef } from 'react';

function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

// Small seeded random generator, so every toggle gets its own marbled edge.
function makeRandom(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Builds keyframes for a polygon that grows outward from the button.
// The edge is a sum of sine waves plus random "tongues", which gives the marbled look.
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
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * Math.PI * 2;
    let n = 0;
    for (let w = 0; w < waves.length; w += 1) {
      n += waves[w].amp * Math.sin(waves[w].k * a + waves[w].phase);
    }
    if (rand() < 0.08) n += 0.18; // occasional ink tongue
    edge.push({ a, n });
  }

  const frames = [];
  for (let s = 0; s <= steps; s += 1) {
    const p = easeInOutCubic(s / steps);
    const grow = maxR * 1.3 * p; // overshoot so the corners are fully covered
    const ragged = 0.35 + 0.65 * p; // the edge gets more ragged as it spreads
    const parts = [];
    for (let j = 0; j < edge.length; j += 1) {
      const r = grow * (1 + edge[j].n * ragged);
      const x = cx + Math.cos(edge[j].a) * r;
      const y = cy + Math.sin(edge[j].a) * r;
      parts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
    }
    frames.push({ clipPath: `polygon(${parts.join(', ')})` });
  }
  return frames;
}

export function ThemeToggle() {
  const btnRef = useRef(null);

  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    if (btnRef.current) {
      btnRef.current.setAttribute(
        'aria-label',
        theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      );
    }
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Ignore storage quota or privacy restrictions.
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0b1020' : '#ffffff');
    }
  };

  useEffect(() => {
    applyTheme(currentTheme()); // sets the correct aria-label on load
  }, []);

  const toggleTheme = () => {
    const root = document.documentElement;
    const btn = btnRef.current;
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canAnimate = typeof document.startViewTransition === 'function';

    // Fallback: no View Transitions support, or the user prefers reduced motion.
    if (reduceMotion || !canAnimate || !btn) {
      applyTheme(next);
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
      applyTheme(next);
    });

    transition.ready
      .then(() => {
        const frames = buildInkKeyframes(cx, cy, maxR, 30, 72, (Date.now() & 0xffff) + 1);
        root.animate(frames, {
          duration: 1100,
          easing: 'linear',
          pseudoElement: '::view-transition-new(root)',
        });
      })
      .catch(() => {
        // The transition was skipped (for example, the button was clicked again). Nothing to do.
      });
  };

  return (
    <button
      ref={btnRef}
      id="theme-toggle"
      className="toggle"
      type="button"
      onClick={toggleTheme}
    >
      <svg className="icon icon-moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      <svg className="icon icon-sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
      <span className="toggle-label">Theme</span>
    </button>
  );
}

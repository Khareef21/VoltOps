import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export function FloatingPillNav({ items, activeId, onChange }) {
  const navRef = useRef(null);
  const btnRefs = useRef({});
  const [pill, setPill] = useState({ left: 0, width: 0, ready: false });
  const hasMeasuredRef = useRef(false);

  const measure = useCallback(() => {
    const navEl = navRef.current;
    const activeBtn = btnRefs.current[activeId];
    if (!navEl) return;
    if (!activeBtn) {
      setPill((current) => ({ ...current, width: 0, ready: hasMeasuredRef.current }));
      return;
    }

    const navRect = navEl.getBoundingClientRect();
    const activeRect = activeBtn.getBoundingClientRect();
    setPill({
      left: activeRect.left - navRect.left,
      width: activeRect.width,
      ready: hasMeasuredRef.current,
    });
    hasMeasuredRef.current = true;
  }, [activeId]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return undefined;

    const handleResize = () => measure();
    window.addEventListener('resize', handleResize);

    let observer;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => measure());
      observer.observe(navEl);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => measure()).catch(() => {});
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [measure]);

  return (
    <nav ref={navRef} className="topbar-nav" aria-label="Primary navigation">
      <span
        className={`nav-floating-pill${pill.ready ? ' is-ready' : ''}`}
        style={{
          transform: `translate3d(${pill.left}px, 0, 0)`,
          width: `${pill.width}px`,
          opacity: pill.width > 0 ? 1 : 0,
        }}
        aria-hidden="true"
      />
      {items.map((item) => {
        const isActive = activeId === item.id;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el;
            }}
            type="button"
            className={`topbar-nav-link${isActive ? ' active' : ''}`}
            onClick={() => onChange(item.id)}
            aria-current={isActive ? 'page' : undefined}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

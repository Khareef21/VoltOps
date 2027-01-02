import React from 'react';
import { ArrowRightIcon, CloseIcon, MenuIcon } from './Icons.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

const PRIMARY_NAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'plan', label: 'Charging Plan' },
  { id: 'energy', label: 'Energy' },
  { id: 'alerts', label: 'Alerts' },
];

export function TopBar({
  activePage,
  onSelectPage,
  alertCount = 0,
  busy = false,
  onCreatePlan,
  mobileOpen = false,
  onOpenMobile,
  onCloseMobile,
  onOpenProfile,
  depotName = 'Central Delivery Hub',
}) {
  const handleSelect = (id) => {
    onSelectPage(id);
    onCloseMobile?.();
  };

  return (
    <>
      <header className="kv-topbar">
        <button
          type="button"
          className="kv-logo"
          onClick={() => handleSelect('overview')}
        >
          VoltOps
        </button>

        <nav className="kv-nav-links" aria-label="Primary navigation">
          {PRIMARY_NAV.map((item) => {
            const isActive = activePage === item.id;
            const label =
              item.id === 'alerts' && alertCount > 0
                ? `${item.label} (${alertCount})`
                : item.label;
            return (
              <button
                key={item.id}
                type="button"
                className={`kv-nav-link${isActive ? ' active' : ''}`}
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <div className="kv-topbar-actions">
          <ThemeToggle />
          <button
            type="button"
            className="kv-cta-pill"
            onClick={onCreatePlan}
            disabled={busy}
          >
            {busy ? 'Analysing…' : 'Create Plan'}
          </button>

          <button
            type="button"
            className="kv-menu-trigger"
            onClick={onOpenMobile}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
          >
            <MenuIcon size={18} />
            <span>Menu</span>
          </button>
        </div>
      </header>

      {/* Full-height editorial #111111 mobile navigation drawer */}
      {mobileOpen ? (
        <div
          className="kv-drawer-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`kv-mobile-drawer${mobileOpen ? ' is-open' : ''}`}
        aria-label="Mobile navigation"
      >
        <div className="kv-drawer-head">
          <span className="kv-drawer-logo">VoltOps</span>
          <button
            type="button"
            className="kv-drawer-close"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <nav className="kv-drawer-nav">
          {PRIMARY_NAV.map((item, idx) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`kv-drawer-link${isActive ? ' active' : ''}`}
                onClick={() => handleSelect(item.id)}
              >
                <span className="kv-drawer-num tabular-nums">0{idx + 1}</span>
                <span className="kv-drawer-text">
                  {item.label}
                  {item.id === 'alerts' && alertCount > 0 ? ` (${alertCount})` : ''}
                </span>
                <ArrowRightIcon size={16} />
              </button>
            );
          })}
        </nav>

        <div className="kv-drawer-foot">
          <div className="kv-drawer-secondary">
            <button type="button" onClick={() => handleSelect('settings')}>
              Settings
            </button>
            <button type="button" onClick={() => handleSelect('help')}>
              Help &amp; Guide
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMobile?.();
                onOpenProfile?.();
              }}
            >
              Fleet Manager
            </button>
          </div>
          <p className="kv-drawer-depot">{depotName}</p>
        </div>
      </aside>
    </>
  );
}

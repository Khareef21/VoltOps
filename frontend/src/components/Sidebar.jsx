import React from 'react';
import {
  ActivityIcon,
  BellIcon,
  BoltIcon,
  CalendarClockIcon,
  CloseIcon,
  HelpCircleIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  TruckIcon,
  UserIcon,
} from './Icons.jsx';

const PRIMARY_NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboardIcon },
  { id: 'vehicles', label: 'Vehicles', icon: TruckIcon },
  { id: 'plan', label: 'Charging Plan', icon: CalendarClockIcon },
  { id: 'energy', label: 'Energy & Power', icon: ActivityIcon },
  { id: 'alerts', label: 'Alerts & Recommendations', icon: BellIcon },
];

const SECONDARY_NAV = [
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
  { id: 'help', label: 'Help', icon: HelpCircleIcon },
];

export function Sidebar({
  activePage,
  onSelectPage,
  alertCount = 0,
  mobileOpen = false,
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
      {mobileOpen ? (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`app-sidebar${mobileOpen ? ' is-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand-row">
          <button
            type="button"
            className="sidebar-brand"
            onClick={() => handleSelect('overview')}
          >
            <span className="sidebar-brand-mark" aria-hidden="true">
              <BoltIcon size={18} />
            </span>
            <span className="sidebar-brand-text">
              <strong>VoltOps</strong>
              <small>Fleet Energy</small>
            </span>
          </button>

          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Workspace pages">
          <ul className="sidebar-nav-list">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`sidebar-nav-btn${isActive ? ' active' : ''}`}
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon size={19} className="sidebar-nav-icon" />
                    <span className="sidebar-nav-label">{item.label}</span>
                    {item.id === 'alerts' && alertCount > 0 ? (
                      <span className="sidebar-nav-count tabular-nums">{alertCount}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <ul className="sidebar-nav-list">
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`sidebar-nav-btn${isActive ? ' active' : ''}`}
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon size={18} className="sidebar-nav-icon" />
                    <span className="sidebar-nav-label">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            className="sidebar-profile"
            onClick={() => {
              onOpenProfile?.();
              onCloseMobile?.();
            }}
          >
            <span className="sidebar-avatar" aria-hidden="true">
              <UserIcon size={16} />
            </span>
            <span className="sidebar-profile-copy">
              <strong>Fleet Manager</strong>
              <small>{depotName}</small>
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}

import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpenCheck,
  Bookmark,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import brandLogo from '../assets/brand-logo.svg';
import { SIDEBAR_NAVIGATION, findActiveAncestors } from '../mock/navigationData';
import { payrollService } from '../services/payrollService';
import { accountingMappingService } from '../services/accountingMappingService';
import { useApp } from '../hooks/useApp';
import { useAuth } from '../hooks/useAuth';
import { Tooltip } from '../components';
import './Sidebar.css';

const ICON_MAP = {
  LayoutDashboard,
  Bookmark,
  Receipt,
  Users,
  BookOpenCheck,
  ShieldCheck,
};

export function Sidebar() {
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileDrawerOpen,
    setMobileDrawerOpen,
  } = useApp();
  const { hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [expandedIds, setExpandedIds] = useState(() => {
    const active = findActiveAncestors(SIDEBAR_NAVIGATION, location.pathname) || ['billing'];
    return new Set(active);
  });
  const [trackedPath, setTrackedPath] = useState(location.pathname);
  const [salaryEnabled, setSalaryEnabled] = useState(() =>
    payrollService.getConfigSync().salaryModuleEnabled
  );
  const [advAccEnabled, setAdvAccEnabled] = useState(() =>
    accountingMappingService.getConfigSync().advancedReportsEnabled
  );

  useEffect(() => {
    const syncFlag = () => setSalaryEnabled(payrollService.getConfigSync().salaryModuleEnabled);
    const syncAccFlag = () =>
      setAdvAccEnabled(accountingMappingService.getConfigSync().advancedReportsEnabled);
    window.addEventListener('pay-config-changed', syncFlag);
    window.addEventListener('acc-config-changed', syncAccFlag);
    return () => {
      window.removeEventListener('pay-config-changed', syncFlag);
      window.removeEventListener('acc-config-changed', syncAccFlag);
    };
  }, []);

  // Automatically expand active ancestor groups whenever route changes
  if (trackedPath !== location.pathname) {
    setTrackedPath(location.pathname);
    const ancestors = findActiveAncestors(SIDEBAR_NAVIGATION, location.pathname);
    if (ancestors && ancestors.length > 0) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        ancestors.forEach((id) => next.add(id));
        return next;
      });
    }
  }

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileDrawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileDrawerOpen, setMobileDrawerOpen]);

  const toggleGroup = (id) => {
    if (sidebarCollapsed) {
      setSidebarCollapsed(false);
      setExpandedIds((prev) => new Set(prev).add(id));
      return;
    }
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleLeafClick = () => {
    setMobileDrawerOpen(false);
  };

  const isBranchActive = (item) => {
    if (item.path && location.pathname === item.path) return true;
    if (item.children) return item.children.some((c) => isBranchActive(c));
    return false;
  };

  return (
    <>
      {mobileDrawerOpen && (
        <div
          className="layout-sidebar__backdrop"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={[
          'layout-sidebar',
          sidebarCollapsed ? 'layout-sidebar--collapsed' : '',
          mobileDrawerOpen ? 'layout-sidebar--mobile-open' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label="Primary Sidebar Navigation"
      >
        <div className="layout-sidebar__brand">
          <div className="layout-sidebar__brand-left">
            <img src={brandLogo} alt="Print Media" className="layout-sidebar__logo" />
            {!sidebarCollapsed && (
              <div className="layout-sidebar__brand-text">
                <span className="layout-sidebar__brand-name">Print Media</span>
                <span className="layout-sidebar__brand-tag">Billing &amp; ERP</span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="layout-sidebar__mobile-close"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close navigation drawer"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="layout-sidebar__nav">
          <ul className="layout-sidebar__list">
            {SIDEBAR_NAVIGATION.filter(
              (item) => !item.requiresPermission || hasPermission(item.requiresPermission)
            ).map((item) => {
              const Icon = ICON_MAP[item.icon] || LayoutDashboard;
              const visibleChildren = (item.children || []).filter(
                (sub) =>
                  (!sub.requiresSalaryFlag || salaryEnabled) &&
                  (!sub.requiresAdvancedAccFlag || advAccEnabled) &&
                  (!sub.requiresPermission || hasPermission(sub.requiresPermission))
              );
              const hasChildren = Boolean(item.children?.length);
              if (hasChildren && visibleChildren.length === 0) return null;
              const isExpanded = expandedIds.has(item.id);
              const active = isBranchActive(item);

              if (!hasChildren) {
                return (
                  <li key={item.id} className="layout-sidebar__item">
                    <Tooltip
                      content={item.label}
                      placement="right"
                      disabled={!sidebarCollapsed}
                    >
                      <NavLink
                        to={item.path}
                        onClick={handleLeafClick}
                        className={({ isActive }) =>
                          `layout-sidebar__link ${
                            isActive ? 'layout-sidebar__link--active' : ''
                          }`
                        }
                      >
                        <Icon size={18} className="layout-sidebar__icon" />
                        {!sidebarCollapsed && (
                          <span className="layout-sidebar__label">{item.label}</span>
                        )}
                      </NavLink>
                    </Tooltip>
                  </li>
                );
              }

              return (
                <li key={item.id} className="layout-sidebar__item">
                  <Tooltip
                    content={item.label}
                    placement="right"
                    disabled={!sidebarCollapsed}
                  >
                    <button
                      type="button"
                      className={`layout-sidebar__group-btn ${
                        active ? 'layout-sidebar__group-btn--active' : ''
                      }`}
                      onClick={() => toggleGroup(item.id)}
                      aria-expanded={isExpanded && !sidebarCollapsed}
                    >
                      <span className="layout-sidebar__group-left">
                        <Icon size={18} className="layout-sidebar__icon" />
                        {!sidebarCollapsed && (
                          <span className="layout-sidebar__label">{item.label}</span>
                        )}
                      </span>
                      {!sidebarCollapsed && (
                        <span className="layout-sidebar__chevron">
                          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </span>
                      )}
                    </button>
                  </Tooltip>

                  {!sidebarCollapsed && isExpanded && (
                    <ul className="layout-sidebar__sublist">
                      {visibleChildren.map((sub) => {
                        const subHasChildren = Boolean(sub.children?.length);
                        const subExpanded = expandedIds.has(sub.id);
                        const subActive = isBranchActive(sub);

                        if (!subHasChildren) {
                          return (
                            <li key={sub.id}>
                              <NavLink
                                to={sub.path}
                                onClick={handleLeafClick}
                                className={({ isActive }) =>
                                  `layout-sidebar__sublink ${
                                    isActive ? 'layout-sidebar__sublink--active' : ''
                                  }`
                                }
                              >
                                {sub.label}
                              </NavLink>
                            </li>
                          );
                        }

                        return (
                          <li key={sub.id}>
                            <div
                              className={`layout-sidebar__subgroup-row ${
                                subActive ? 'layout-sidebar__subgroup-row--active' : ''
                              }`}
                            >
                              <button
                                type="button"
                                className="layout-sidebar__subgroup-link"
                                aria-expanded={!sub.path ? subExpanded : undefined}
                                onClick={() => {
                                  if (sub.path) {
                                    navigate(sub.path);
                                    setExpandedIds((prev) => new Set(prev).add(sub.id));
                                    handleLeafClick();
                                  } else {
                                    toggleGroup(sub.id);
                                  }
                                }}
                              >
                                {sub.label}
                              </button>
                              <button
                                type="button"
                                className="layout-sidebar__subgroup-toggle"
                                onClick={() => toggleGroup(sub.id)}
                                aria-label={`Toggle ${sub.label}`}
                                aria-expanded={subExpanded}
                              >
                                {subExpanded ? (
                                  <ChevronDown size={14} />
                                ) : (
                                  <ChevronRight size={14} />
                                )}
                              </button>
                            </div>

                            {subExpanded && (
                              <ul className="layout-sidebar__nested-list">
                                {sub.children
                                  .filter(
                                    (leaf) =>
                                      (!leaf.requiresSalaryFlag || salaryEnabled) &&
                                      (!leaf.requiresAdvancedAccFlag || advAccEnabled) &&
                                      (!leaf.requiresPermission ||
                                        hasPermission(leaf.requiresPermission))
                                  )
                                  .map((leaf) => (
                                  <li key={leaf.id}>
                                    <NavLink
                                      to={leaf.path}
                                      onClick={handleLeafClick}
                                      className={({ isActive }) =>
                                        `layout-sidebar__leaf-link ${
                                          isActive ? 'layout-sidebar__leaf-link--active' : ''
                                        }`
                                      }
                                    >
                                      {leaf.label}
                                    </NavLink>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
}

export default Sidebar;

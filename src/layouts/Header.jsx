import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  CalendarRange,
  CheckCheck,
  ChevronDown,
  KeyRound,
  LogOut,
  MapPin,
  Menu,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { MOCK_FINANCIAL_YEARS } from '../mock/companies';
import { ALL_REGISTERED_SCREENS, findScreenByPath } from '../mock/navigationData';
import { authService } from '../services/authService';
import { payrollService } from '../services/payrollService';
import { accountingMappingService } from '../services/accountingMappingService';
import { canPerformAction } from '../services/permissionService';
import { getBranchOperationalKey } from '../models/branchModel';
import { useAuth } from '../hooks/useAuth';
import { useCompany } from '../hooks/useCompany';
import { useApp } from '../hooks/useApp';
import { useToast } from '../hooks/useToast';
import {
  Button,
  ConfirmDialog,
  InputField,
  Modal,
  SearchableDropdown,
  StatusBadge,
} from '../components';
import './Header.css';

export function Header() {
  const { user, logout } = useAuth();
  const {
    selectedCompany,
    selectedFY,
    activeBranch,
    activeBranchName,
    activeCompanyBranches,
    branchesLoading,
    setActiveBranch,
    switchFinancialYear,
    clearCompanySelection,
  } = useCompany();
  const {
    sidebarCollapsed,
    toggleSidebar,
    setMobileDrawerOpen,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const { addToast } = useToast();

  const navigate = useNavigate();
  const location = useLocation();
  const currentScreen = findScreenByPath(location.pathname);

  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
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

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [fyModalOpen, setFyModalOpen] = useState(false);
  const [suggestionsModalOpen, setSuggestionsModalOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const [pwdForm, setPwdForm] = useState({ current: '', next: '', confirm: '' });
  const [pwdError, setPwdError] = useState('');
  const [fyModalValue, setFyModalValue] = useState(selectedFY?.id || '');
  const [suggestionText, setSuggestionText] = useState('');

  const profileRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const searchResults = useMemo(() => {
    const visibleScreens = ALL_REGISTERED_SCREENS.filter(
      (s) =>
        (!s.requiresSalaryFlag || salaryEnabled) &&
        (!s.requiresAdvancedAccFlag || advAccEnabled) &&
        (!s.requiresPermission || canPerformAction(user, s.requiresPermission))
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visibleScreens.slice(0, 12);
    return visibleScreens.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.module.toLowerCase().includes(q) ||
        s.path.toLowerCase().includes(q)
    );
  }, [searchQuery, salaryEnabled, advAccEnabled, user]);

  const fyOptions = useMemo(
    () =>
      MOCK_FINANCIAL_YEARS.map((fy) => ({
        value: fy.id,
        label: `${fy.yearRange} (${fy.label})`,
        meta: fy.shortLabel,
      })),
    []
  );

  const handleBranchChange = (e) => {
    const branchKey = e.target.value;
    if (!branchKey) return;
    const match = activeCompanyBranches.find(
      (b) => getBranchOperationalKey(b) === branchKey || b.id === branchKey
    );
    setActiveBranch(branchKey);
    addToast({
      type: 'info',
      title: 'Branch Switched',
      message: `Active branch updated to ${match?.name || branchKey}.`,
    });
  };

  const handleFYChange = async (e) => {
    const nextFyId = e.target.value;
    const res = await switchFinancialYear(nextFyId);
    if (res?.fy) {
      addToast({
        type: 'success',
        title: 'Financial Year Updated',
        message: `${res.fy.shortLabel} (${res.fy.label})`,
      });
    }
  };

  const handleFYModalSave = async (e) => {
    e.preventDefault();
    if (!fyModalValue) return;
    const res = await switchFinancialYear(fyModalValue);
    setFyModalOpen(false);
    if (res?.fy) {
      addToast({
        type: 'success',
        title: 'Financial Year Switched',
        message: res.fy.label,
      });
    }
  };

  const handleSwitchCompany = () => {
    setProfileOpen(false);
    clearCompanySelection();
    navigate('/company-selection');
  };

  const handleLogout = async () => {
    await logout();
    setLogoutConfirmOpen(false);
    addToast({
      type: 'info',
      title: 'Signed Out',
      message: 'Session cleared successfully.',
    });
    navigate('/login');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!pwdForm.current || !pwdForm.next || pwdForm.next !== pwdForm.confirm) {
      setPwdError('Enter current password and ensure new passwords match.');
      return;
    }
    setPwdError('');
    await authService.changePassword({
      currentPassword: pwdForm.current,
      newPassword: pwdForm.next,
    });
    setPasswordModalOpen(false);
    setPwdForm({ current: '', next: '', confirm: '' });
    addToast({
      type: 'success',
      title: 'Password Demo Updated',
      message: 'Password update simulated (will integrate with ASP.NET Identity).',
    });
  };

  const handleSuggestionSubmit = (e) => {
    e.preventDefault();
    setSuggestionsModalOpen(false);
    setSuggestionText('');
    addToast({
      type: 'success',
      title: 'Suggestion Recorded',
      message: 'Thank you for your feedback.',
    });
  };

  return (
    <header className="layout-header">
      <div className="layout-header__left">
        <button
          type="button"
          className="layout-header__toggle layout-header__toggle--desktop"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>

        <button
          type="button"
          className="layout-header__toggle layout-header__toggle--mobile"
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu size={19} />
        </button>

        <div className="layout-header__context">
          <div className="layout-header__company">
            {selectedCompany?.logoDataUrl ? (
              <img
                src={selectedCompany.logoDataUrl}
                alt={selectedCompany.shortName || selectedCompany.name}
                className="layout-header__company-logo"
              />
            ) : (
              <Building2 size={14} className="layout-header__company-icon" />
            )}
            <span className="layout-header__company-name">
              {selectedCompany?.name || 'No Company Selected'}
            </span>
          </div>
          <div className="layout-header__page-title">
            {currentScreen?.label || 'Dashboard'}
          </div>
        </div>
      </div>

      <div className="layout-header__right">
        <label
          className={`layout-header__select-pill${
            !branchesLoading && activeCompanyBranches.length === 0
              ? ' layout-header__select-pill--warning'
              : ''
          }`}
          title={
            activeCompanyBranches.length === 0
              ? 'No Active Branches — Configure in Administration -> Branch Master'
              : 'Active Branch'
          }
        >
          <MapPin size={14} className="layout-header__pill-icon" />
          <select
            value={activeBranch || ''}
            onChange={handleBranchChange}
            disabled={branchesLoading || activeCompanyBranches.length === 0}
            aria-label="Select Branch"
          >
            {branchesLoading ? (
              <option value="">Loading branches...</option>
            ) : activeCompanyBranches.length === 0 ? (
              <option value="">No Active Branch</option>
            ) : (
              activeCompanyBranches.map((b) => {
                const key = getBranchOperationalKey(b);
                return (
                  <option key={b.id} value={key}>
                    {b.name} ({b.code})
                  </option>
                );
              })
            )}
          </select>
        </label>

        <label className="layout-header__select-pill" title="Financial Year">
          <CalendarRange size={14} className="layout-header__pill-icon" />
          <select
            value={selectedFY?.id || MOCK_FINANCIAL_YEARS[2].id}
            onChange={handleFYChange}
            aria-label="Select Financial Year"
          >
            {MOCK_FINANCIAL_YEARS.map((fy) => (
              <option key={fy.id} value={fy.id}>
                {fy.shortLabel} ({fy.yearRange})
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="layout-header__search-btn"
          onClick={() => setSearchOpen(true)}
          aria-label="Global screen search"
          title="Search screens (Ctrl+K)"
        >
          <Search size={16} />
          <span className="layout-header__search-text">Search screens...</span>
          <kbd className="layout-header__kbd">Ctrl K</kbd>
        </button>

        <div className="layout-header__dropdown-wrap" ref={notifRef}>
          <button
            type="button"
            className="layout-header__icon-btn"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="layout-header__badge">{unreadCount}</span>
            )}
          </button>

          {notifOpen && (
            <div className="layout-header__popover layout-header__popover--notif">
              <div className="layout-header__popover-head">
                <strong>Notifications</strong>
                <button
                  type="button"
                  className="layout-header__mark-read"
                  onClick={markAllNotificationsRead}
                >
                  <CheckCheck size={13} />
                  <span>Mark all read</span>
                </button>
              </div>
              <ul className="layout-header__notif-list">
                {notifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={`layout-header__notif-item ${
                        !n.read ? 'layout-header__notif-item--unread' : ''
                      }`}
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                        if (n.path) navigate(n.path);
                      }}
                    >
                      <div className="layout-header__notif-top">
                        <strong>{n.title}</strong>
                        <StatusBadge status={n.type} />
                      </div>
                      <p>{n.message}</p>
                      <span className="layout-header__notif-time">{n.time}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="layout-header__dropdown-wrap" ref={profileRef}>
          <button
            type="button"
            className="layout-header__profile-btn"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-expanded={profileOpen}
            aria-haspopup="menu"
          >
            <span className="layout-header__avatar">
              {user?.avatarInitials || 'SK'}
            </span>
            <span className="layout-header__user-meta">
              <span className="layout-header__user-name">
                {user?.fullName || user?.username || 'Administrator'}
              </span>
              <span className="layout-header__user-role">
                {user?.role || 'Billing Administrator'}
              </span>
            </span>
            <ChevronDown size={15} className="layout-header__profile-chevron" />
          </button>

          {profileOpen && (
            <div className="layout-header__popover layout-header__popover--menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className="layout-header__menu-item"
                onClick={() => {
                  setProfileOpen(false);
                  setProfileModalOpen(true);
                }}
              >
                <UserIcon size={15} />
                <span>My Profile</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="layout-header__menu-item"
                onClick={() => {
                  setProfileOpen(false);
                  setPasswordModalOpen(true);
                }}
              >
                <KeyRound size={15} />
                <span>Change Password</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="layout-header__menu-item"
                onClick={handleSwitchCompany}
              >
                <RefreshCw size={15} />
                <span>Switch Company</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="layout-header__menu-item"
                onClick={() => {
                  setProfileOpen(false);
                  setFyModalValue(selectedFY?.id || '');
                  setFyModalOpen(true);
                }}
              >
                <CalendarRange size={15} />
                <span>Switch Financial Year</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="layout-header__menu-item"
                onClick={() => {
                  setProfileOpen(false);
                  setSuggestionsModalOpen(true);
                }}
              >
                <MessageSquarePlus size={15} />
                <span>Suggestions</span>
              </button>
              <div className="layout-header__menu-divider" />
              <button
                type="button"
                role="menuitem"
                className="layout-header__menu-item layout-header__menu-item--danger"
                onClick={() => {
                  setProfileOpen(false);
                  setLogoutConfirmOpen(true);
                }}
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Global Screen Search Modal */}
      <Modal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global Screen Search"
        subtitle="Jump directly to any registered module or screen"
        size="md"
      >
        <div className="layout-header__search-modal">
          <InputField
            icon={Search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search e.g. Print Media Order Form, Cash Receipts, GST Register..."
            autoFocus
          />
          <ul className="layout-header__search-results">
            {searchResults.length === 0 ? (
              <li className="layout-header__search-empty">
                No screens matched &ldquo;{searchQuery}&rdquo;.
              </li>
            ) : (
              searchResults.map((item) => (
                <li key={item.path}>
                  <button
                    type="button"
                    className="layout-header__search-item"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                      navigate(item.path);
                    }}
                  >
                    <div>
                      <strong>{item.label}</strong>
                      <span className="layout-header__search-path">{item.path}</span>
                    </div>
                    <StatusBadge status={item.module} tone="info" />
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      </Modal>

      {/* My Profile Modal */}
      <Modal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title="My Profile"
        subtitle="Active operator details and workspace context"
        size="sm"
        footer={
          <Button variant="primary" onClick={() => setProfileModalOpen(false)}>
            Close
          </Button>
        }
      >
        <dl className="layout-header__profile-details">
          <div>
            <dt>Full Name</dt>
            <dd>{user?.fullName || 'Swetha Kamatham'}</dd>
          </div>
          <div>
            <dt>Username</dt>
            <dd>{user?.username || 'admin'}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{user?.role || 'Billing Administrator'}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user?.email || 'admin@kalyaniads.demo'}</dd>
          </div>
          <div>
            <dt>Active Company</dt>
            <dd>{selectedCompany?.name}</dd>
          </div>
          <div>
            <dt>Financial Year</dt>
            <dd>{selectedFY?.label}</dd>
          </div>
          <div>
            <dt>Branch</dt>
            <dd>{activeBranchName || activeBranch || 'Not Configured'}</dd>
          </div>
        </dl>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Change Password"
        subtitle="Demonstration workflow (no real backend password is changed)"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPasswordModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="header-pwd-form">
              Update Password
            </Button>
          </>
        }
      >
        <form id="header-pwd-form" className="layout-header__modal-form" onSubmit={handlePasswordSubmit}>
          <InputField
            label="Current Password"
            type="password"
            value={pwdForm.current}
            onChange={(e) => setPwdForm((p) => ({ ...p, current: e.target.value }))}
            required
          />
          <InputField
            label="New Password"
            type="password"
            value={pwdForm.next}
            onChange={(e) => setPwdForm((p) => ({ ...p, next: e.target.value }))}
            required
          />
          <InputField
            label="Confirm New Password"
            type="password"
            value={pwdForm.confirm}
            onChange={(e) => setPwdForm((p) => ({ ...p, confirm: e.target.value }))}
            required
          />
          {pwdError && <p className="layout-header__modal-error">{pwdError}</p>}
        </form>
      </Modal>

      {/* Switch Financial Year Modal */}
      <Modal
        isOpen={fyModalOpen}
        onClose={() => setFyModalOpen(false)}
        title="Switch Financial Year"
        subtitle="Select an Indian Financial Year (01 April – 31 March)"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setFyModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="header-fy-form">
              Apply Financial Year
            </Button>
          </>
        }
      >
        <form id="header-fy-form" className="layout-header__modal-form" onSubmit={handleFYModalSave}>
          <SearchableDropdown
            label="Financial Year"
            options={fyOptions}
            value={fyModalValue}
            onChange={setFyModalValue}
            clearable={false}
            required
          />
        </form>
      </Modal>

      {/* Suggestions Modal */}
      <Modal
        isOpen={suggestionsModalOpen}
        onClose={() => setSuggestionsModalOpen(false)}
        title="Suggestions"
        subtitle="Share workflow enhancement ideas with the administrator"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setSuggestionsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="header-suggestion-form">
              Submit Suggestion
            </Button>
          </>
        }
      >
        <form
          id="header-suggestion-form"
          className="layout-header__modal-form"
          onSubmit={handleSuggestionSubmit}
        >
          <InputField
            label="Feedback / Suggestion"
            multiline
            rows={4}
            value={suggestionText}
            onChange={(e) => setSuggestionText(e.target.value)}
            placeholder="Describe your suggestion..."
            required
          />
        </form>
      </Modal>

      {/* Logout Confirmation */}
      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        title="Confirm Logout"
        message="Are you sure you want to end your session and return to the Login screen?"
        confirmLabel="Logout"
        tone="danger"
      />
    </header>
  );
}

export default Header;

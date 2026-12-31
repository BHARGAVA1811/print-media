import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  LogOut,
  MapPin,
  Plus,
  Search,
} from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import {
  Button,
  CompanyActionMenu,
  CompanyDeleteModal,
  CompanyStatusModal,
  EmptyState,
  InputField,
  SearchableDropdown,
  StatusBadge,
} from '../../components';
import { companyService } from '../../services/companyService';
import {
  formatFinancialYearDropdownOption,
  getFinancialYearStatus,
  resolveDefaultFinancialYear,
} from '../../models/financialYearModel';
import { useAuth } from '../../hooks/useAuth';
import { useCompany } from '../../hooks/useCompany';
import { useToast } from '../../hooks/useToast';
import './CompanySelection.css';

function isCompanyInactive(company) {
  return company?.status === 'Inactive' || company?.isActive === false;
}

export function CompanySelection() {
  const { user, logout, permissions, hasPermission } = useAuth();
  const { selectedCompany, selectedFY, selectCompanyAndFY, clearCompanySelection } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const canCreateCompany = hasPermission('createCompany') || Boolean(permissions?.manageCompanies);
  const canManageAnyCompany = Boolean(
    permissions.editCompany ||
      permissions.activateCompany ||
      permissions.deactivateCompany ||
      permissions.deleteCompany ||
      permissions.manageBranches
  );
  const handledStateRef = useRef(false);
  const loadAbortRef = useRef(null);

  const [companies, setCompanies] = useState([]);
  const [financialYears, setFinancialYears] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [fyLoading, setFyLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [fyError, setFyError] = useState('');

  const [companyQuery, setCompanyQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('active'); // 'all' | 'active' | 'inactive'
  const [openMenuCompanyId, setOpenMenuCompanyId] = useState('');

  const [companyId, setCompanyId] = useState(selectedCompany?.id || '');
  const [fyId, setFyId] = useState(selectedFY?.id || '');
  const [validationError, setValidationError] = useState('');
  const [contextNotice, setContextNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const [statusModal, setStatusModal] = useState({ open: false, company: null, action: 'deactivate' });
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [deleteModal, setDeleteModal] = useState({
    open: false,
    company: null,
    dependencyReport: null,
    loadingDependencies: false,
    deleting: false,
  });

  const loadCompaniesAndFY = useCallback(async ({ preselectCompanyId = '', preselectFyId = '' } = {}) => {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort();
    }
    const controller = new AbortController();
    loadAbortRef.current = controller;

    setLoadingList(true);
    setFyLoading(true);
    setListError('');
    setFyError('');
    try {
      const [compResult, fyResult] = await Promise.allSettled([
        companyService.getCompanies({}, { signal: controller.signal }),
        companyService.getFinancialYears({ signal: controller.signal }),
      ]);
      if (controller.signal.aborted) return;

      let safeCompanies = [];
      let safeFys = [];

      if (compResult.status === 'fulfilled') {
        safeCompanies = Array.isArray(compResult.value) ? compResult.value : [];
        setCompanies(safeCompanies);
      } else {
        const compErr = compResult.reason;
        if (!compErr?.isCanceled && compErr?.name !== 'AbortError' && compErr?.code !== 'ERR_CANCELED') {
          setListError(compErr?.message || 'Unable to load companies.');
        }
      }

      if (fyResult.status === 'fulfilled') {
        safeFys = Array.isArray(fyResult.value) ? fyResult.value : [];
        setFinancialYears(safeFys);
      } else {
        const fyErr = fyResult.reason;
        if (!fyErr?.isCanceled && fyErr?.name !== 'AbortError' && fyErr?.code !== 'ERR_CANCELED') {
          setFinancialYears([]);
          setFyError(fyErr?.message || 'Unable to load financial years.');
        }
      }

      const defaultFy = resolveDefaultFinancialYear(safeFys);

      if (preselectCompanyId || preselectFyId) {
        const matchedComp = safeCompanies.find(
          (c) => c.id === preselectCompanyId && !isCompanyInactive(c)
        );
        const matchedFy = safeFys.find((f) => f.id === preselectFyId);
        if (matchedComp) {
          setCompanyId(matchedComp.id);
          setContextNotice('');
        }
        if (matchedFy) {
          setFyId(matchedFy.id);
        } else if (defaultFy?.id) {
          setFyId((prev) => (safeFys.some((f) => f.id === prev) ? prev : defaultFy.id));
        }
      } else {
        setCompanyId((prevId) => {
          if (!prevId) return '';
          const match = safeCompanies.find((c) => c.id === prevId);
          if (!match) {
            setContextNotice(
              'The previously selected company is no longer available. Please select an active company.'
            );
            return '';
          }
          if (isCompanyInactive(match)) {
            setContextNotice(
              `"${match.name}" is currently Inactive and cannot be selected for business operations.`
            );
            return '';
          }
          return prevId;
        });

        setFyId((prevFyId) => {
          if (prevFyId && safeFys.some((f) => f.id === prevFyId)) {
            return prevFyId;
          }
          return defaultFy?.id || '';
        });
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoadingList(false);
        setFyLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (location.state?.accessDenied && !handledStateRef.current) {
      handledStateRef.current = true;
      addToast({
        type: 'error',
        title: 'Access Denied',
        message: location.state.accessDenied,
      });
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate, addToast]);

  useEffect(() => {
    const preselectCompanyId = location.state?.preselectCompanyId || '';
    const preselectFyId = location.state?.preselectFyId || '';
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      loadCompaniesAndFY({ preselectCompanyId, preselectFyId });
      if (preselectCompanyId || preselectFyId) {
        navigate(location.pathname, { replace: true, state: null });
      }
    });
    return () => {
      active = false;
      loadAbortRef.current?.abort();
    };
  }, [location.pathname, location.state, navigate, loadCompaniesAndFY]);

  useEffect(() => {
    const onCompaniesChanged = () => {
      loadCompaniesAndFY();
    };
    window.addEventListener('app-companies-changed', onCompaniesChanged);
    return () => window.removeEventListener('app-companies-changed', onCompaniesChanged);
  }, [loadCompaniesAndFY]);

  const counts = useMemo(() => {
    const all = companies.length;
    const active = companies.filter((c) => !isCompanyInactive(c)).length;
    const inactive = all - active;
    return { all, active, inactive };
  }, [companies]);

  const filteredCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase();
    return companies.filter((c) => {
      const inactive = isCompanyInactive(c);
      if (statusFilter === 'active' && inactive) return false;
      if (statusFilter === 'inactive' && !inactive) return false;
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.shortName || '').toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q) ||
        (c.cityName || '').toLowerCase().includes(q) ||
        (c.stateName || '').toLowerCase().includes(q)
      );
    });
  }, [companies, companyQuery, statusFilter]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === companyId && !isCompanyInactive(c)) || null,
    [companies, companyId]
  );

  const activeFY = useMemo(
    () => financialYears.find((f) => f.id === fyId) || null,
    [financialYears, fyId]
  );

  const fyOptions = useMemo(
    () =>
      financialYears
        .map((fy) => formatFinancialYearDropdownOption(fy))
        .filter(Boolean),
    [financialYears]
  );

  const handleContinue = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!companyId || !fyId) {
      setValidationError(
        'Please select both a Company and a Financial Year before continuing.'
      );
      return;
    }
    const target = companies.find((c) => c.id === companyId);
    if (!target || isCompanyInactive(target)) {
      setValidationError('Inactive or unavailable companies cannot be selected for business operations.');
      return;
    }

    setValidationError('');
    setLoading(true);
    try {
      const { company, fy } = await selectCompanyAndFY(companyId, fyId);
      addToast({
        type: 'success',
        title: 'Workspace Context Selected',
        message: `${company.shortName} · ${fy.label}`,
      });
      navigate('/dashboard');
    } catch (err) {
      setValidationError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    const result = await logout();
    addToast({
      type: result?.serverRevoked === false ? 'warning' : 'info',
      title: 'Signed Out',
      message:
        result?.serverRevoked === false
          ? result.warning || 'Signed out locally. Server-side session revocation could not be confirmed.'
          : 'Returned to login screen.',
    });
    navigate('/login', { replace: true });
  };

  const handleViewCompany = (company) => {
    navigate(`/company-selection/company/${encodeURIComponent(company.id)}`);
  };

  const handleEditCompany = (company) => {
    navigate(`/company-selection/company/${encodeURIComponent(company.id)}/edit`, {
      state: { returnTo: '/company-selection' },
    });
  };

  const handleManageBranches = (company) => {
    navigate(`/company-selection/company/${encodeURIComponent(company.id)}/branches`, {
      state: { returnTo: '/company-selection' },
    });
  };

  const handleOpenStatusModal = (company, action) => {
    setStatusModal({ open: true, company, action });
  };

  const handleConfirmStatusChange = async ({ confirmLeaveActiveWorkspace = false } = {}) => {
    const { company, action } = statusModal;
    if (!company || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const wasActiveWorkspace = selectedCompany?.id === company.id;
      const updated =
        action === 'activate'
          ? await companyService.activateCompany(company.id)
          : await companyService.deactivateCompany(company.id, {
              confirmLeaveActiveWorkspace,
            });

      if (action === 'deactivate') {
        if (wasActiveWorkspace && confirmLeaveActiveWorkspace) {
          clearCompanySelection();
        }
        if (companyId === company.id) {
          setCompanyId('');
        }
      }

      setStatusModal({ open: false, company: null, action: 'deactivate' });
      await loadCompaniesAndFY();
      addToast({
        type: 'success',
        title: action === 'activate' ? 'Company Activated' : 'Company Deactivated',
        message:
          action === 'activate'
            ? `${updated.name} is now Active and selectable for operations.`
            : `${updated.name} has been deactivated. View it under "Inactive Companies" or "All Companies".`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Status Update Failed',
        message: err.message || 'Unable to update company status.',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleOpenDeleteModal = async (company) => {
    setDeleteModal({
      open: true,
      company,
      dependencyReport: null,
      loadingDependencies: true,
      deleting: false,
    });
    try {
      const report = await companyService.getCompanyDependencies(company.id);
      setDeleteModal((prev) => ({
        ...prev,
        dependencyReport: report,
        loadingDependencies: false,
      }));
    } catch (err) {
      setDeleteModal((prev) => ({
        ...prev,
        dependencyReport: null,
        loadingDependencies: false,
      }));
      addToast({
        type: 'error',
        title: 'Dependency Check Failed',
        message: err.message || 'Unable to verify company dependencies.',
      });
    }
  };

  const handleConfirmDelete = async (confirmationCode) => {
    const company = deleteModal.company;
    if (!company || deleteModal.deleting) return;
    setDeleteModal((prev) => ({ ...prev, deleting: true }));
    try {
      await companyService.deleteCompany(company.id, { confirmationCode });
      if (companyId === company.id) {
        setCompanyId('');
      }
      if (selectedCompany?.id === company.id) {
        clearCompanySelection();
      }
      setDeleteModal({
        open: false,
        company: null,
        dependencyReport: null,
        loadingDependencies: false,
        deleting: false,
      });
      await loadCompaniesAndFY();
      addToast({
        type: 'success',
        title: 'Company Deleted',
        message: `${company.name} (${company.code}) has been permanently deleted.`,
      });
    } catch (err) {
      setDeleteModal((prev) => ({ ...prev, deleting: false }));
      addToast({
        type: 'error',
        title: 'Deletion Blocked',
        message: err.message || 'Unable to delete company.',
      });
    }
  };

  const renderEmptyState = () => {
    if (companies.length === 0) {
      return (
        <EmptyState
          icon={Building2}
          title="No companies available"
          description={
            canCreateCompany
              ? 'Get started by creating your first operating company.'
              : 'No authorized companies are currently assigned to your account. Contact an administrator.'
          }
          actionLabel={canCreateCompany ? 'Add Company' : ''}
          onAction={canCreateCompany ? () => navigate('/company-selection/add') : undefined}
        />
      );
    }
    if (counts.active === 0 && statusFilter === 'active' && !companyQuery.trim()) {
      return (
        <EmptyState
          icon={Building2}
          title="All companies are currently inactive"
          description="No active companies are available for business operations."
          actionLabel={canManageAnyCompany ? 'View Inactive Companies' : ''}
          onAction={canManageAnyCompany ? () => setStatusFilter('inactive') : undefined}
        />
      );
    }
    return (
      <EmptyState
        icon={Search}
        title="No matching companies found"
        description={
          companyQuery.trim()
            ? `No ${statusFilter === 'all' ? '' : `${statusFilter} `}companies matched "${companyQuery}".`
            : `There are no ${statusFilter} companies right now.`
        }
        actionLabel={companyQuery.trim() || statusFilter !== 'all' ? 'Show All Companies' : ''}
        onAction={
          companyQuery.trim() || statusFilter !== 'all'
            ? () => {
                setCompanyQuery('');
                setStatusFilter('all');
              }
            : undefined
        }
      />
    );
  };

  return (
    <div className="screen-company-sel">
      <header className="screen-company-sel__topbar">
        <div className="screen-company-sel__brand">
          <img src={brandLogo} alt="Print Media Logo" className="screen-company-sel__logo" />
          <div>
            <span className="screen-company-sel__brand-title">
              Billing Software for Print Media
            </span>
            <span className="screen-company-sel__brand-sub">
              Company &amp; Financial Year Context
            </span>
          </div>
        </div>
        <Button variant="outline" size="sm" icon={LogOut} onClick={handleLogout}>
          Logout
        </Button>
      </header>

      <main className="screen-company-sel__container">
        <div className="screen-company-sel__welcome">
          <div>
            <h1 className="screen-company-sel__title">
              Welcome, {user?.fullName || user?.username || 'User'}
            </h1>
            <p className="screen-company-sel__subtitle">
              Choose the operating company and Indian financial year (1 April – 31 March)
              to initialize your billing and accounting workspace.
            </p>
          </div>
          <span className="screen-company-sel__doc-badge">Ref: Legacy p.1</span>
        </div>

        {contextNotice && (
          <div className="screen-company-sel__notice" role="status">
            {contextNotice}
          </div>
        )}

        <form className="screen-company-sel__grid" onSubmit={handleContinue}>
          <section className="pm-card screen-company-sel__list-card">
            <div className="pm-card-header screen-company-sel__list-header">
              <div>
                <h2 className="pm-card-title">1. Select Company</h2>
                <p className="pm-card-subtitle">
                  Search by company name, code, or city location
                </p>
              </div>
              <div className="screen-company-sel__header-actions">
                <span className="screen-company-sel__count">
                  {filteredCompanies.length} Shown
                </span>
                {canCreateCompany && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={Plus}
                    onClick={() => navigate('/company-selection/add')}
                  >
                    Add Company
                  </Button>
                )}
              </div>
            </div>

            <div className="pm-card-body screen-company-sel__list-body">
              <div className="screen-company-sel__controls">
                <InputField
                  icon={Search}
                  value={companyQuery}
                  onChange={(e) => setCompanyQuery(e.target.value)}
                  placeholder="Search company name, code, or location..."
                  aria-label="Search companies"
                />

                <div
                  className="screen-company-sel__status-filter"
                  role="tablist"
                  aria-label="Filter companies by status"
                >
                  {[
                    { key: 'all', label: 'All Companies', count: counts.all },
                    { key: 'active', label: 'Active Companies', count: counts.active },
                    { key: 'inactive', label: 'Inactive Companies', count: counts.inactive },
                  ].map((tab) => {
                    const isActiveTab = statusFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={isActiveTab}
                        className={`screen-company-sel__filter-btn${
                          isActiveTab ? ' screen-company-sel__filter-btn--active' : ''
                        }`}
                        onClick={() => setStatusFilter(tab.key)}
                      >
                        <span>{tab.label}</span>
                        <span className="screen-company-sel__filter-count">{tab.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="screen-company-sel__companies" role="radiogroup" aria-label="Companies">
                {loadingList ? (
                  <p className="screen-company-sel__empty">Loading companies...</p>
                ) : listError ? (
                  <div className="screen-company-sel__error" role="alert">
                    <span>{listError}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => loadCompaniesAndFY()}
                      style={{ marginLeft: '12px' }}
                    >
                      Retry
                    </Button>
                  </div>
                ) : filteredCompanies.length === 0 ? (
                  renderEmptyState()
                ) : (
                  filteredCompanies.map((company) => {
                    const isInactive = isCompanyInactive(company);
                    const isSelected = !isInactive && company.id === companyId;
                    return (
                      <div
                        key={company.id}
                        className={`screen-company-sel__company-card ${
                          isSelected ? 'screen-company-sel__company-card--selected' : ''
                        } ${isInactive ? 'screen-company-sel__company-card--inactive' : ''}`}
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          aria-disabled={isInactive}
                          disabled={isInactive}
                          className="screen-company-sel__company-select-btn"
                          onClick={() => {
                            if (isInactive) return;
                            setCompanyId(company.id);
                            setValidationError('');
                            setContextNotice('');
                          }}
                        >
                          <div className="screen-company-sel__initials">
                            {company.logoDataUrl ? (
                              <img
                                src={company.logoDataUrl}
                                alt={company.shortName || company.name}
                                className="screen-company-sel__company-logo"
                              />
                            ) : (
                              company.initials
                            )}
                          </div>
                          <div className="screen-company-sel__company-meta">
                            <div className="screen-company-sel__company-row">
                              <span className="screen-company-sel__company-name">
                                {company.name}
                              </span>
                              <div className="screen-company-sel__company-badges">
                                <StatusBadge
                                  status={isInactive ? 'Inactive' : 'Active'}
                                  tone={isInactive ? 'neutral' : 'success'}
                                />
                                <span className="screen-company-sel__company-code">
                                  {company.code}
                                </span>
                              </div>
                            </div>
                            <div className="screen-company-sel__company-sub">
                              <span>
                                <MapPin size={12} /> {company.location || 'Location not specified'}
                              </span>
                              <span>
                                {company.gstin ? `GSTIN: ${company.gstin}` : 'GST: Unregistered'}
                              </span>
                            </div>
                          </div>
                          {isSelected && (
                            <CheckCircle2 size={18} className="screen-company-sel__check" />
                          )}
                        </button>

                        <div className="screen-company-sel__card-menu">
                          <CompanyActionMenu
                            company={company}
                            permissions={permissions}
                            isOpen={openMenuCompanyId === company.id}
                            onOpenChange={(nextOpen) =>
                              setOpenMenuCompanyId(nextOpen ? company.id : '')
                            }
                            onView={handleViewCompany}
                            onEdit={handleEditCompany}
                            onManageBranches={handleManageBranches}
                            onToggleStatus={handleOpenStatusModal}
                            onDelete={handleOpenDeleteModal}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          <aside className="screen-company-sel__side-col">
            <div className="pm-card">
              <div className="pm-card-header">
                <div>
                  <h2 className="pm-card-title">2. Financial Year</h2>
                  <p className="pm-card-subtitle">
                    {activeFY?.label || 'Select an available financial year'}
                  </p>
                </div>
              </div>
              <div className="pm-card-body">
                {fyError ? (
                  <div className="screen-company-sel__error" role="alert" style={{ marginBottom: '12px' }}>
                    <span>{fyError}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => loadCompaniesAndFY()}
                      style={{ marginLeft: '12px' }}
                    >
                      Retry
                    </Button>
                  </div>
                ) : null}
                <SearchableDropdown
                  label="Financial Year"
                  options={fyOptions}
                  value={fyId}
                  onChange={(val) => {
                    setFyId(val);
                    setValidationError('');
                  }}
                  placeholder={
                    fyLoading
                      ? 'Loading financial years...'
                      : fyOptions.length === 0
                        ? 'No Financial Years Available'
                        : 'Select financial year...'
                  }
                  emptyMessage="No Financial Years Available"
                  disabled={fyLoading || fyOptions.length === 0}
                  clearable={false}
                  required
                />
                {activeFY && (activeFY.isClosed || activeFY.isActive === false) ? (
                  <p style={{ marginTop: '8px', fontSize: '0.8rem', color: 'var(--color-warning, #b45309)' }}>
                    This financial year is {getFinancialYearStatus(activeFY)}. Historical records can be reviewed; new transactions may be restricted by the server.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="pm-card">
              <div className="pm-card-header">
                <h2 className="pm-card-title">Selected Context Summary</h2>
              </div>
              <div className="pm-card-body screen-company-sel__summary">
                <div className="screen-company-sel__summary-row">
                  <Building2 size={16} className="screen-company-sel__summary-icon" />
                  <div>
                    <span className="screen-company-sel__summary-label">Company</span>
                    <strong className="screen-company-sel__summary-value">
                      {activeCompany ? activeCompany.name : 'Not selected yet'}
                    </strong>
                    {activeCompany && (
                      <span className="screen-company-sel__summary-meta">
                        {activeCompany.code} · {activeCompany.location || 'Location not specified'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="screen-company-sel__summary-row">
                  <CalendarRange size={16} className="screen-company-sel__summary-icon" />
                  <div>
                    <span className="screen-company-sel__summary-label">
                      Financial Year
                    </span>
                    <strong className="screen-company-sel__summary-value">
                      {activeFY ? activeFY.label : 'Not selected yet'}
                    </strong>
                    {activeFY && (
                      <span className="screen-company-sel__summary-meta">
                        {activeFY.shortLabel} ({activeFY.yearRange})
                      </span>
                    )}
                  </div>
                </div>

                {validationError && (
                  <div className="screen-company-sel__error" role="alert">
                    {validationError}
                  </div>
                )}

                <div className="screen-company-sel__actions">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    icon={ArrowRight}
                    iconPosition="right"
                    loading={loading}
                    fullWidth
                  >
                    Continue to Dashboard
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    icon={ArrowLeft}
                    onClick={handleLogout}
                    fullWidth
                  >
                    Back to Login
                  </Button>
                </div>
              </div>
            </div>
          </aside>
        </form>
      </main>

      <CompanyStatusModal
        isOpen={statusModal.open}
        company={statusModal.company}
        action={statusModal.action}
        isCurrentlySelected={Boolean(
          statusModal.company && selectedCompany?.id === statusModal.company.id
        )}
        loading={updatingStatus}
        onClose={() => !updatingStatus && setStatusModal({ open: false, company: null, action: 'deactivate' })}
        onConfirm={handleConfirmStatusChange}
      />

      <CompanyDeleteModal
        isOpen={deleteModal.open}
        company={deleteModal.company}
        dependencyReport={deleteModal.dependencyReport}
        loadingDependencies={deleteModal.loadingDependencies}
        deleting={deleteModal.deleting}
        canDeactivate={permissions.deactivateCompany}
        onClose={() =>
          !deleteModal.deleting &&
          setDeleteModal({
            open: false,
            company: null,
            dependencyReport: null,
            loadingDependencies: false,
            deleting: false,
          })
        }
        onConfirmDelete={handleConfirmDelete}
        onRetryDependencies={handleOpenDeleteModal}
        onDeactivateInstead={(comp) => {
          setDeleteModal({
            open: false,
            company: null,
            dependencyReport: null,
            loadingDependencies: false,
            deleting: false,
          });
          setStatusModal({ open: true, company: comp, action: 'deactivate' });
        }}
      />
    </div>
  );
}

export default CompanySelection;

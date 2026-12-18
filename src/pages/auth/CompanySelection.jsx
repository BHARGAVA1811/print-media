import { useEffect, useMemo, useRef, useState } from 'react';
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
import { Button, InputField, SearchableDropdown, StatusBadge } from '../../components';
import { companyService } from '../../services/companyService';
import { canPerformAction } from '../../services/permissionService';
import { useAuth } from '../../hooks/useAuth';
import { useCompany } from '../../hooks/useCompany';
import { useToast } from '../../hooks/useToast';
import './CompanySelection.css';

export function CompanySelection() {
  const { user, logout } = useAuth();
  const { selectedCompany, selectedFY, selectCompanyAndFY } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const canCreateCompany = canPerformAction(user, 'manageCompanies');
  const handledStateRef = useRef(false);

  const [companies, setCompanies] = useState([]);
  const [financialYears, setFinancialYears] = useState([]);
  const [companyQuery, setCompanyQuery] = useState('');
  const [companyId, setCompanyId] = useState(selectedCompany?.id || '');
  const [fyId, setFyId] = useState(selectedFY?.id || '');
  const [validationError, setValidationError] = useState('');
  const [loading, setLoading] = useState(false);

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
    let mounted = true;
    const preselectCompanyId = location.state?.preselectCompanyId || '';
    const preselectFyId = location.state?.preselectFyId || '';

    Promise.all([
      companyService.getCompanies(),
      companyService.getFinancialYears(),
    ]).then(([compList, fyList]) => {
      if (!mounted) return;
      setCompanies(compList);
      setFinancialYears(fyList);

      if (preselectCompanyId || preselectFyId) {
        const matchedComp = compList.find(
          (c) => c.id === preselectCompanyId && c.status !== 'Inactive' && c.isActive !== false
        );
        const matchedFy = fyList.find((f) => f.id === preselectFyId);
        if (matchedComp) setCompanyId(matchedComp.id);
        if (matchedFy) setFyId(matchedFy.id);
        navigate(location.pathname, { replace: true, state: null });
      }
    });
    return () => {
      mounted = false;
    };
  }, [location.pathname, location.state, navigate]);

  const filteredCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.shortName || '').toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q)
    );
  }, [companies, companyQuery]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === companyId) || null,
    [companies, companyId]
  );

  const activeFY = useMemo(
    () => financialYears.find((f) => f.id === fyId) || null,
    [financialYears, fyId]
  );

  const fyOptions = useMemo(
    () =>
      financialYears.map((fy) => ({
        value: fy.id,
        label: `${fy.yearRange} (${fy.label})`,
        meta: fy.shortLabel,
      })),
    [financialYears]
  );

  const handleContinue = async (e) => {
    e.preventDefault();
    if (!companyId || !fyId) {
      setValidationError(
        'Please select both a Company and a Financial Year before continuing.'
      );
      return;
    }
    if (activeCompany && (activeCompany.status === 'Inactive' || activeCompany.isActive === false)) {
      setValidationError('Inactive companies cannot be selected for business operations.');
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
    await logout();
    addToast({
      type: 'info',
      title: 'Signed Out',
      message: 'Returned to login screen.',
    });
    navigate('/login');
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
              Welcome, {user?.fullName || user?.username || 'Administrator'}
            </h1>
            <p className="screen-company-sel__subtitle">
              Choose the operating company and Indian financial year (1 April – 31 March)
              to initialize your billing and accounting workspace.
            </p>
          </div>
          <span className="screen-company-sel__doc-badge">Ref: Legacy p.1</span>
        </div>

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
                  {filteredCompanies.length} Available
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
              <InputField
                icon={Search}
                value={companyQuery}
                onChange={(e) => setCompanyQuery(e.target.value)}
                placeholder="Search company name, code, or location..."
                aria-label="Search companies"
              />

              <div className="screen-company-sel__companies" role="radiogroup" aria-label="Companies">
                {filteredCompanies.length === 0 ? (
                  <p className="screen-company-sel__empty">
                    No matching companies found for &ldquo;{companyQuery}&rdquo;.
                  </p>
                ) : (
                  filteredCompanies.map((company) => {
                    const isInactive = company.status === 'Inactive' || company.isActive === false;
                    const isSelected = !isInactive && company.id === companyId;
                    return (
                      <button
                        key={company.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-disabled={isInactive}
                        disabled={isInactive}
                        className={`screen-company-sel__company-item ${
                          isSelected ? 'screen-company-sel__company-item--selected' : ''
                        } ${isInactive ? 'screen-company-sel__company-item--inactive' : ''}`}
                        onClick={() => {
                          if (isInactive) return;
                          setCompanyId(company.id);
                          setValidationError('');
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
                              {isInactive && <StatusBadge status="Inactive" tone="neutral" />}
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
                  <p className="pm-card-subtitle">Indian Fiscal Year (01 Apr – 31 Mar)</p>
                </div>
              </div>
              <div className="pm-card-body">
                <SearchableDropdown
                  label="Financial Year"
                  options={fyOptions}
                  value={fyId}
                  onChange={(val) => {
                    setFyId(val);
                    setValidationError('');
                  }}
                  placeholder="Select financial year..."
                  clearable={false}
                  required
                />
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
                        {activeCompany.code} · {activeCompany.location}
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
    </div>
  );
}

export default CompanySelection;

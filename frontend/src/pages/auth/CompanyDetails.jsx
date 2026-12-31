import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building,
  CheckCircle2,
  GitBranch,
  LogOut,
  MapPin,
  Pencil,
  PowerOff,
  RotateCw,
  Star,
  Trash2,
} from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import {
  Button,
  CompanyDeleteModal,
  CompanyStatusModal,
  EmptyState,
  FormSection,
  StatusBadge,
} from '../../components';
import { companyService } from '../../services/companyService';
import { getFinancialYearStatus } from '../../models/financialYearModel';
import { branchService } from '../../services/branchService';
import { useAuth } from '../../hooks/useAuth';
import { useCompany } from '../../hooks/useCompany';
import { useToast } from '../../hooks/useToast';
import './CompanyDetails.css';

const PLACEHOLDER = 'Not specified';

function displayValue(val) {
  const clean = String(val ?? '').trim();
  return clean || PLACEHOLDER;
}

function formatDateTime(iso) {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ReadField({ label, value, mono = false, fullSpan = false }) {
  const clean = String(value ?? '').trim();
  return (
    <div className={`screen-company-details__field${fullSpan ? ' screen-company-details__field--full' : ''}`}>
      <dt>{label}</dt>
      <dd className={`${mono ? 'screen-company-details__mono' : ''} ${!clean ? 'screen-company-details__muted' : ''}`}>
        {clean || PLACEHOLDER}
      </dd>
    </div>
  );
}

export function CompanyDetails() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const { logout, hasPermission } = useAuth();
  const { selectedCompany, clearCompanySelection } = useCompany();
  const { addToast } = useToast();

  const canEdit = hasPermission('editCompany');
  const canManageBranches = hasPermission('manageBranches');
  const canActivate = hasPermission('activateCompany');
  const canDeactivate = hasPermission('deactivateCompany');
  const canDelete = hasPermission('deleteCompany');

  const [company, setCompany] = useState(null);
  const [branches, setBranches] = useState([]);
  const [financialYears, setFinancialYears] = useState([]);
  const [dependencyReport, setDependencyReport] = useState(null);
  const [depsError, setDepsError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [statusModalAction, setStatusModalAction] = useState(''); // '' | 'activate' | 'deactivate'
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [deleteModal, setDeleteModal] = useState({
    open: false,
    dependencyReport: null,
    loadingDependencies: false,
    deleting: false,
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const run = async () => {
      if (!companyId) {
        if (active) {
          setError('Invalid company identifier.');
          setCompany(null);
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      setError('');
      setDepsError('');
      try {
        const [comp, fyList, compBranches, depsRes] = await Promise.all([
          companyService.getCompanyById(companyId, { signal: controller.signal }),
          companyService.getFinancialYears({ signal: controller.signal }),
          branchService.getBranches(companyId).catch(() => []),
          companyService
            .getCompanyDependencies(companyId, { signal: controller.signal })
            .catch((err) => {
              if (err?.isCanceled || err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
                throw err;
              }
              return { __depsError: err };
            }),
        ]);
        if (!active) return;
        if (!comp) {
          setCompany(null);
          setBranches([]);
          setDependencyReport(null);
          setError(`Company "${companyId}" was not found or may have been removed.`);
        } else {
          setCompany(comp);
          setFinancialYears(Array.isArray(fyList) ? fyList : []);
          setBranches(Array.isArray(compBranches) ? compBranches : []);
          if (depsRes && depsRes.__depsError) {
            setDependencyReport(null);
            setDepsError(
              depsRes.__depsError?.message ||
                'Unable to verify company dependencies. Permanent deletion is disabled until verified.'
            );
          } else {
            setDependencyReport(depsRes || null);
          }
          setError('');
        }
      } catch (err) {
        if (!active || err?.isCanceled || err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        setCompany(null);
        setError(err.message || 'Unable to load company details.');
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => {
      active = false;
      controller.abort();
    };
  }, [companyId, reloadTick]);

  useEffect(() => {
    const onCompaniesChanged = (e) => {
      const evtId = e?.detail?.companyId;
      if (!evtId || evtId === companyId) {
        setReloadTick((t) => t + 1);
      }
    };
    window.addEventListener('app-companies-changed', onCompaniesChanged);
    return () => window.removeEventListener('app-companies-changed', onCompaniesChanged);
  }, [companyId]);

  const branchSummary = useMemo(() => {
    const total = branches.length;
    const active = branches.filter((b) => b.status === 'Active').length;
    const inactive = branches.filter((b) => b.status === 'Inactive').length;
    const headOffice =
      branches.find((b) => b.isHeadOffice || b.branchType === 'Head Office') || null;
    const defaultBranch = branches.find((b) => b.isDefault) || null;
    return { total, active, inactive, headOffice, defaultBranch };
  }, [branches]);

  const defaultFyLabel = useMemo(() => {
    const fyId = company?.defaultFinancialYearId;
    if (!fyId) return '';
    const match = financialYears.find((fy) => fy.id === fyId);
    if (!match) return fyId;
    const status = getFinancialYearStatus(match);
    const suffix = status === 'Current' || status === 'Closed' || status === 'Inactive' ? ` · ${status}` : '';
    return `${match.yearRange} (${match.label})${suffix}`;
  }, [company, financialYears]);

  const defaultBranchLabel = useMemo(() => {
    if (branchSummary.defaultBranch) {
      return `${branchSummary.defaultBranch.name} (${branchSummary.defaultBranch.code})`;
    }
    if (company?.defaultBranch) {
      const upper = String(company.defaultBranch).trim().toUpperCase();
      const matched = branches.find(
        (b) =>
          String(b.id || '').toUpperCase() === upper ||
          String(b.code || '').toUpperCase() === upper ||
          String(b.name || '').toUpperCase() === upper
      );
      return matched ? `${matched.name} (${matched.code})` : company.defaultBranch;
    }
    return '';
  }, [branchSummary.defaultBranch, branches, company]);

  const isInactive = company?.status === 'Inactive' || company?.isActive === false;
  const isCurrentlySelected = Boolean(company && selectedCompany?.id === company.id);

  const handleConfirmStatusChange = async ({ confirmLeaveActiveWorkspace = false } = {}) => {
    if (!company || !statusModalAction || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const updated =
        statusModalAction === 'activate'
          ? await companyService.activateCompany(company.id)
          : await companyService.deactivateCompany(company.id, {
              confirmLeaveActiveWorkspace,
            });
      if (statusModalAction === 'deactivate' && isCurrentlySelected && confirmLeaveActiveWorkspace) {
        clearCompanySelection();
      }
      setCompany(updated);
      setStatusModalAction('');
      addToast({
        type: 'success',
        title: statusModalAction === 'activate' ? 'Company Activated' : 'Company Deactivated',
        message:
          statusModalAction === 'activate'
            ? `${updated.name} is now Active and available for selection.`
            : `${updated.name} is now Inactive. All historical records and branches are preserved.`,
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

  const handleOpenDeleteModal = async () => {
    if (!company || !canDelete) return;
    setDeleteModal({
      open: true,
      dependencyReport: null,
      loadingDependencies: true,
      deleting: false,
    });
    try {
      const report = await companyService.getCompanyDependencies(company.id);
      setDependencyReport(report);
      setDepsError('');
      setDeleteModal((prev) => ({
        ...prev,
        dependencyReport: report,
        loadingDependencies: false,
      }));
    } catch (err) {
      setDependencyReport(null);
      setDepsError(err.message || 'Unable to verify company dependencies.');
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
    if (!company || !canDelete || deleteModal.deleting) return;
    setDeleteModal((prev) => ({ ...prev, deleting: true }));
    try {
      await companyService.deleteCompany(company.id, { confirmationCode });
      if (selectedCompany?.id === company.id) {
        clearCompanySelection();
      }
      addToast({
        type: 'success',
        title: 'Company Deleted',
        message: `${company.name} (${company.code}) has been permanently deleted.`,
      });
      navigate('/company-selection', { replace: true });
    } catch (err) {
      setDeleteModal((prev) => ({ ...prev, deleting: false }));
      addToast({
        type: 'error',
        title: 'Deletion Blocked',
        message: err.message || 'Unable to delete company.',
      });
    }
  };

  const handleLogout = async () => {
    await logout();
    addToast({ type: 'info', title: 'Signed Out', message: 'Returned to login screen.' });
    navigate('/login');
  };

  const websiteHref = useMemo(() => {
    const raw = String(company?.website || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    return `https://${raw}`;
  }, [company?.website]);

  return (
    <div className="screen-company-details">
      <header className="screen-company-details__topbar">
        <div className="screen-company-details__brand">
          <img src={brandLogo} alt="Print Media Logo" className="screen-company-details__logo" />
          <div>
            <span className="screen-company-details__brand-title">
              Billing Software for Print Media
            </span>
            <span className="screen-company-details__brand-sub">
              Company Profile &amp; Configuration (Read-Only)
            </span>
          </div>
        </div>
        <div className="screen-company-details__topbar-actions">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/company-selection')}
          >
            Back to Company Selection
          </Button>
          <Button type="button" variant="ghost" size="sm" icon={LogOut} onClick={handleLogout}>
            Logout
          </Button>
        </div>
      </header>

      <main className="screen-company-details__container">
        {loading ? (
          <div className="pm-card screen-company-details__state-card">
            <p>Loading company details...</p>
          </div>
        ) : error || !company ? (
          <div className="pm-card screen-company-details__state-card">
            <EmptyState
              icon={AlertTriangle}
              title="Company Not Available"
              description={error || 'The requested company could not be found.'}
              actionLabel="Back to Company Selection"
              onAction={() => navigate('/company-selection')}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={RotateCw}
              onClick={() => setReloadTick((t) => t + 1)}
              style={{ marginTop: '12px' }}
            >
              Retry
            </Button>
          </div>
        ) : (
          <>
            <section className="pm-card screen-company-details__hero">
              <div className="screen-company-details__hero-left">
                <div className="screen-company-details__avatar">
                  {company.logoDataUrl ? (
                    <img
                      src={company.logoDataUrl}
                      alt={company.shortName || company.name}
                      className="screen-company-details__avatar-img"
                    />
                  ) : (
                    <span>{company.initials || 'CO'}</span>
                  )}
                </div>
                <div className="screen-company-details__hero-meta">
                  <div className="screen-company-details__crumb">
                    <button
                      type="button"
                      className="screen-company-details__crumb-link"
                      onClick={() => navigate('/company-selection')}
                    >
                      Company Selection
                    </button>
                    <span>/</span>
                    <span>Company Details</span>
                  </div>
                  <div className="screen-company-details__title-row">
                    <h1>{company.name}</h1>
                    <StatusBadge
                      status={isInactive ? 'Inactive' : 'Active'}
                      tone={isInactive ? 'neutral' : 'success'}
                    />
                    {isCurrentlySelected && (
                      <span className="screen-company-details__active-pill">Active Workspace</span>
                    )}
                  </div>
                  <div className="screen-company-details__hero-sub">
                    <span className="screen-company-details__code-pill">{company.code}</span>
                    <span>{company.companyType || PLACEHOLDER}</span>
                    <span>
                      <MapPin size={13} /> {displayValue(company.location)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="screen-company-details__hero-actions">
                {canEdit && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={Pencil}
                    onClick={() =>
                      navigate(`/company-selection/company/${encodeURIComponent(company.id)}/edit`, {
                        state: { returnTo: `/company-selection/company/${encodeURIComponent(company.id)}` },
                      })
                    }
                  >
                    Edit Company
                  </Button>
                )}
                {canManageBranches && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={GitBranch}
                    onClick={() =>
                      navigate(`/company-selection/company/${encodeURIComponent(company.id)}/branches`, {
                        state: { returnTo: `/company-selection/company/${encodeURIComponent(company.id)}` },
                      })
                    }
                  >
                    Manage Branches
                  </Button>
                )}
                {isInactive && canActivate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={CheckCircle2}
                    className="screen-company-details__btn-activate"
                    onClick={() => setStatusModalAction('activate')}
                  >
                    Activate Company
                  </Button>
                )}
                {!isInactive && canDeactivate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={PowerOff}
                    className="screen-company-details__btn-deactivate"
                    onClick={() => setStatusModalAction('deactivate')}
                  >
                    Deactivate Company
                  </Button>
                )}
                {canDelete && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    onClick={handleOpenDeleteModal}
                  >
                    Delete Company
                  </Button>
                )}
              </div>
            </section>

            <div className="screen-company-details__sections">
              {/* Section A: Company Overview */}
              <FormSection
                title="Company Overview"
                subtitle="Identity, code, entity type, display initials, and status"
                badge="Section A"
              >
                <dl className="screen-company-details__grid">
                  <ReadField label="Company Name" value={company.name} />
                  <ReadField label="Company Short Name" value={company.shortName} />
                  <ReadField label="Company Code" value={company.code} mono />
                  <ReadField label="Company Type" value={company.companyType} />
                  <ReadField label="Company Initials" value={company.initials} mono />
                  <div className="screen-company-details__field">
                    <dt>Company Status</dt>
                    <dd>
                      <StatusBadge
                        status={isInactive ? 'Inactive' : 'Active'}
                        tone={isInactive ? 'neutral' : 'success'}
                      />
                    </dd>
                  </div>
                </dl>
              </FormSection>

              {/* Section B: Contact Information */}
              <FormSection
                title="Contact Information"
                subtitle="Authorized signatory contact details, phone numbers, email, and website"
                badge="Section B"
              >
                <dl className="screen-company-details__grid">
                  <ReadField label="Contact Person" value={company.contactPerson} />
                  <ReadField label="Mobile Number" value={company.mobile || company.phone} />
                  <ReadField label="Alternate Mobile Number" value={company.alternateMobile} />
                  <ReadField label="Email Address" value={company.email} />
                  <div className="screen-company-details__field">
                    <dt>Website</dt>
                    <dd className={!websiteHref ? 'screen-company-details__muted' : ''}>
                      {websiteHref ? (
                        <a
                          href={websiteHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="screen-company-details__link"
                        >
                          {company.website}
                        </a>
                      ) : (
                        PLACEHOLDER
                      )}
                    </dd>
                  </div>
                </dl>
              </FormSection>

              {/* Section C: Registered Address */}
              <FormSection
                title="Registered Address"
                subtitle="Official registered office location and postal details"
                badge="Section C"
              >
                <dl className="screen-company-details__grid">
                  <ReadField label="Address Line 1" value={company.addressLine1} />
                  <ReadField label="Address Line 2" value={company.addressLine2} />
                  <ReadField label="Country" value={company.countryName} />
                  <ReadField label="State" value={company.stateName} />
                  <ReadField label="District" value={company.districtName} />
                  <ReadField label="City" value={company.cityName} />
                  <ReadField label="PIN Code" value={company.pinCode} mono />
                  <ReadField label="Display Location" value={company.location} />
                </dl>
              </FormSection>

              {/* Section D: Tax and Registration Information */}
              <FormSection
                title="Tax and Registration Information"
                subtitle="GST compliance status, GSTIN, PAN, CIN/LLPIN, and GST state code"
                badge="Section D"
              >
                <dl className="screen-company-details__grid">
                  <ReadField
                    label="GST Registration Status"
                    value={company.gstRegistrationStatus || (company.isGstRegistered ? 'Registered' : 'Unregistered')}
                  />
                  <ReadField label="GSTIN" value={company.gstin} mono />
                  <ReadField label="PAN Number" value={company.pan} mono />
                  <ReadField label="CIN / LLPIN" value={company.cin} mono />
                  <ReadField label="State Code" value={company.stateCode} mono />
                </dl>
              </FormSection>

              {/* Section E: Company Configuration */}
              <FormSection
                title="Company Configuration"
                subtitle="Default workspace context, head office, status, and internal remarks"
                badge="Section E"
              >
                <dl className="screen-company-details__grid">
                  <ReadField label="Default Financial Year" value={defaultFyLabel} />
                  <ReadField label="Default Branch" value={defaultBranchLabel} />
                  <ReadField
                    label="Head Office"
                    value={
                      branchSummary.headOffice
                        ? `${branchSummary.headOffice.name} (${branchSummary.headOffice.code})`
                        : ''
                    }
                  />
                  <ReadField
                    label="Company Status"
                    value={isInactive ? 'Inactive' : 'Active'}
                  />
                  <ReadField label="Remarks" value={company.remarks} fullSpan />
                </dl>
              </FormSection>

              {/* Section F: Branch Information */}
              <FormSection
                title="Branch Information"
                subtitle="Branches strictly linked to this company ID"
                badge="Section F"
                actions={
                  canManageBranches ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={GitBranch}
                      onClick={() =>
                        navigate(`/company-selection/company/${encodeURIComponent(company.id)}/branches`, {
                          state: { returnTo: `/company-selection/company/${encodeURIComponent(company.id)}` },
                        })
                      }
                    >
                      Manage Branches
                    </Button>
                  ) : null
                }
              >
                <div className="screen-company-details__branch-stats">
                  <div className="screen-company-details__stat">
                    <Building size={18} />
                    <div>
                      <span>Total Branches</span>
                      <strong>{branchSummary.total}</strong>
                    </div>
                  </div>
                  <div className="screen-company-details__stat screen-company-details__stat--ok">
                    <CheckCircle2 size={18} />
                    <div>
                      <span>Active Branches</span>
                      <strong>{branchSummary.active}</strong>
                    </div>
                  </div>
                  <div className="screen-company-details__stat screen-company-details__stat--muted">
                    <PowerOff size={18} />
                    <div>
                      <span>Inactive Branches</span>
                      <strong>{branchSummary.inactive}</strong>
                    </div>
                  </div>
                  <div className="screen-company-details__stat screen-company-details__stat--ho">
                    <Star size={18} />
                    <div>
                      <span>Head Office</span>
                      <strong>{branchSummary.headOffice?.name || 'Not designated'}</strong>
                    </div>
                  </div>
                </div>

                {branches.length === 0 ? (
                  <p className="screen-company-details__empty-branches">
                    No branches are currently configured for this company.
                  </p>
                ) : (
                  <div className="screen-company-details__table-wrap">
                    <table className="screen-company-details__table">
                      <thead>
                        <tr>
                          <th>Branch Code</th>
                          <th>Branch Name</th>
                          <th>Type</th>
                          <th>Location</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {branches.map((br) => (
                          <tr key={br.id}>
                            <td className="screen-company-details__mono">{br.code}</td>
                            <td>
                              <span className="screen-company-details__branch-name">
                                {br.name}
                                {(br.isHeadOffice || br.branchType === 'Head Office') && (
                                  <span className="screen-company-details__tag screen-company-details__tag--ho">
                                    HO
                                  </span>
                                )}
                                {br.isDefault && (
                                  <span className="screen-company-details__tag screen-company-details__tag--def">
                                    Default
                                  </span>
                                )}
                              </span>
                            </td>
                            <td>{displayValue(br.branchType)}</td>
                            <td>
                              {displayValue(
                                br.location || [br.city, br.state].filter(Boolean).join(', ')
                              )}
                            </td>
                            <td>
                              <StatusBadge
                                status={br.status || (br.isActive === false ? 'Inactive' : 'Active')}
                                tone={br.status === 'Inactive' ? 'neutral' : 'success'}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </FormSection>

              {/* Section G: Dependencies & Deletion Eligibility */}
              <FormSection
                title="Dependencies & Deletion Eligibility"
                subtitle="Live backend verification of records linked to this company"
                badge="Dependencies"
              >
                {depsError ? (
                  <div className="screen-company-details__muted" role="alert">
                    {depsError}
                  </div>
                ) : !dependencyReport ? (
                  <p className="screen-company-details__muted">
                    Dependency verification data is not available.
                  </p>
                ) : (
                  <dl className="screen-company-details__grid">
                    <ReadField
                      label="Deletion Eligible"
                      value={dependencyReport.canDelete ? 'Yes — No blocking records' : 'No — Blocked'}
                    />
                    <ReadField
                      label="Total Blocking Records"
                      value={String(dependencyReport.totalBlockingRecords ?? 0)}
                      mono
                    />
                    <ReadField
                      label="Recommended Action"
                      value={
                        dependencyReport.recommendedAction === 'delete'
                          ? 'Safe to Delete'
                          : 'Deactivate to Preserve Records'
                      }
                    />
                    <ReadField
                      label="Dependency Summary"
                      value={
                        dependencyReport.dependencies?.length > 0
                          ? dependencyReport.dependencies
                              .map((d) => `${d.label} (${d.count})`)
                              .join(', ')
                          : dependencyReport.reason || 'No blocking records found'
                      }
                      fullSpan
                    />
                  </dl>
                )}
              </FormSection>

              {/* Section H: Record Information */}
              <FormSection
                title="Record Information"
                subtitle="Audit metadata available on this company record"
                badge="Section G"
              >
                <dl className="screen-company-details__grid">
                  <div className="screen-company-details__field">
                    <dt>Company ID (Immutable)</dt>
                    <dd className="screen-company-details__mono">{company.id}</dd>
                  </div>
                  <div className="screen-company-details__field">
                    <dt>Created Date</dt>
                    <dd className={!company.createdAt ? 'screen-company-details__muted' : ''}>
                      {formatDateTime(company.createdAt)}
                    </dd>
                  </div>
                  <div className="screen-company-details__field">
                    <dt>Created By</dt>
                    <dd className={!company.createdBy ? 'screen-company-details__muted' : ''}>
                      {company.createdBy || 'Not available'}
                    </dd>
                  </div>
                  <div className="screen-company-details__field">
                    <dt>Last Updated Date</dt>
                    <dd className={!company.updatedAt ? 'screen-company-details__muted' : ''}>
                      {formatDateTime(company.updatedAt)}
                    </dd>
                  </div>
                  <div className="screen-company-details__field">
                    <dt>Last Updated By</dt>
                    <dd className={!company.updatedBy ? 'screen-company-details__muted' : ''}>
                      {company.updatedBy || 'Not available'}
                    </dd>
                  </div>
                </dl>
              </FormSection>
            </div>

            <div className="pm-card screen-company-details__footer-bar">
              <Button
                type="button"
                variant="outline"
                icon={ArrowLeft}
                onClick={() => navigate('/company-selection')}
              >
                Back to Company Selection
              </Button>
              <div className="screen-company-details__footer-right">
                {canManageBranches && (
                  <Button
                    type="button"
                    variant="outline"
                    icon={GitBranch}
                    onClick={() =>
                      navigate(`/company-selection/company/${encodeURIComponent(company.id)}/branches`, {
                        state: { returnTo: `/company-selection/company/${encodeURIComponent(company.id)}` },
                      })
                    }
                  >
                    Manage Branches
                  </Button>
                )}
                {canEdit && (
                  <Button
                    type="button"
                    variant="primary"
                    icon={Pencil}
                    onClick={() =>
                      navigate(`/company-selection/company/${encodeURIComponent(company.id)}/edit`, {
                        state: { returnTo: `/company-selection/company/${encodeURIComponent(company.id)}` },
                      })
                    }
                  >
                    Edit Company
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </main>

      <CompanyStatusModal
        isOpen={Boolean(statusModalAction)}
        company={company}
        action={statusModalAction || 'deactivate'}
        isCurrentlySelected={isCurrentlySelected}
        loading={updatingStatus}
        onClose={() => !updatingStatus && setStatusModalAction('')}
        onConfirm={handleConfirmStatusChange}
      />

      <CompanyDeleteModal
        isOpen={deleteModal.open}
        company={company}
        dependencyReport={deleteModal.dependencyReport}
        loadingDependencies={deleteModal.loadingDependencies}
        deleting={deleteModal.deleting}
        canDeactivate={canDeactivate}
        onClose={() =>
          !deleteModal.deleting &&
          setDeleteModal({
            open: false,
            dependencyReport: null,
            loadingDependencies: false,
            deleting: false,
          })
        }
        onConfirmDelete={handleConfirmDelete}
        onRetryDependencies={handleOpenDeleteModal}
        onDeactivateInstead={() => {
          setDeleteModal({
            open: false,
            dependencyReport: null,
            loadingDependencies: false,
            deleting: false,
          });
          setStatusModalAction('deactivate');
        }}
      />
    </div>
  );
}

export default CompanyDetails;

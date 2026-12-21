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
  Star,
} from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import {
  Button,
  CompanyStatusModal,
  EmptyState,
  FormSection,
  StatusBadge,
} from '../../components';
import { companyService } from '../../services/companyService';
import { branchService } from '../../services/branchService';
import { canPerformAction } from '../../services/permissionService';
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
  const { user, logout } = useAuth();
  const { selectedCompany, clearCompanySelection } = useCompany();
  const { addToast } = useToast();

  const canEdit = canPerformAction(user, 'editCompany');
  const canManageBranches = canPerformAction(user, 'manageBranches');
  const canActivate = canPerformAction(user, 'activateCompany');
  const canDeactivate = canPerformAction(user, 'deactivateCompany');

  const [company, setCompany] = useState(null);
  const [branches, setBranches] = useState([]);
  const [financialYears, setFinancialYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusModalAction, setStatusModalAction] = useState(''); // '' | 'activate' | 'deactivate'
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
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
      try {
        const [comp, fyList, compBranches] = await Promise.all([
          companyService.getCompanyById(companyId),
          companyService.getFinancialYears(),
          branchService.getBranches(companyId),
        ]);
        if (!active) return;
        if (!comp) {
          setCompany(null);
          setBranches([]);
          setError(`Company "${companyId}" was not found or may have been removed.`);
        } else {
          setCompany(comp);
          setFinancialYears(Array.isArray(fyList) ? fyList : []);
          setBranches(Array.isArray(compBranches) ? compBranches : []);
          setError('');
        }
      } catch (err) {
        if (!active) return;
        setCompany(null);
        setError(err.message || 'Unable to load company details.');
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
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
    return match ? `${match.yearRange} (${match.label})` : fyId;
  }, [company, financialYears]);

  const defaultBranchLabel = useMemo(() => {
    if (branchSummary.defaultBranch) {
      return `${branchSummary.defaultBranch.name} (${branchSummary.defaultBranch.code})`;
    }
    if (company?.defaultBranch) {
      return branchService.resolveBranchLabel(company.defaultBranch, company.id);
    }
    return '';
  }, [branchSummary.defaultBranch, company]);

  const isInactive = company?.status === 'Inactive' || company?.isActive === false;
  const isCurrentlySelected = Boolean(company && selectedCompany?.id === company.id);

  const handleConfirmStatusChange = async ({ confirmLeaveActiveWorkspace = false } = {}) => {
    if (!company || !statusModalAction) return;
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

              {/* Section G: Record Information */}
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
    </div>
  );
}

export default CompanyDetails;

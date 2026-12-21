import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, LogOut } from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import { Button, EmptyState, StatusBadge } from '../../components';
import { BranchesList } from '../administration/branches/BranchesList';
import { BranchForm } from '../administration/branches/BranchForm';
import { companyService } from '../../services/companyService';
import { useAuth } from '../../hooks/useAuth';
import { useCompany } from '../../hooks/useCompany';
import { useToast } from '../../hooks/useToast';
import './CompanyBranchesShell.css';

export function CompanyBranchesShell({ view = 'list', formMode = 'create' }) {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const encodedId = encodeURIComponent(companyId || '');
  const basePath = `/company-selection/company/${encodedId}/branches`;
  const companyDetailsPath = `/company-selection/company/${encodedId}`;
  const backTarget = location.state?.returnTo || '/company-selection';
  const backLabel = backTarget.startsWith('/company-selection/company/')
    ? 'Back to Company Details'
    : 'Back to Company Selection';

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (!companyId) {
        setError('Invalid company identifier.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      companyService
        .getCompanyById(companyId)
        .then((res) => {
          if (!active) return;
          if (!res) {
            setCompany(null);
            setError(`Company "${companyId}" was not found or may have been deleted.`);
          } else {
            setCompany(res);
          }
        })
        .catch((err) => {
          if (!active) return;
          setCompany(null);
          setError(err.message || 'Unable to load target company for branch management.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  const handleLogout = async () => {
    await logout();
    addToast({ type: 'info', title: 'Signed Out', message: 'Returned to login screen.' });
    navigate('/login');
  };

  const isActiveWorkspace = Boolean(company && selectedCompany?.id === company.id);
  const isInactive = company?.status === 'Inactive' || company?.isActive === false;

  return (
    <div className="screen-company-branches">
      <header className="screen-company-branches__topbar">
        <div className="screen-company-branches__brand">
          <img src={brandLogo} alt="Print Media Logo" className="screen-company-branches__logo" />
          <div>
            <span className="screen-company-branches__brand-title">
              Billing Software for Print Media
            </span>
            <span className="screen-company-branches__brand-sub">
              Company-Scoped Branch Management
            </span>
          </div>
        </div>
        <div className="screen-company-branches__topbar-actions">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate(backTarget)}
          >
            {backLabel}
          </Button>
          <Button type="button" variant="ghost" size="sm" icon={LogOut} onClick={handleLogout}>
            Logout
          </Button>
        </div>
      </header>

      <main className="screen-company-branches__container">
        {loading ? (
          <div className="pm-card screen-company-branches__state">
            <p>Loading company branch workspace...</p>
          </div>
        ) : error || !company ? (
          <div className="pm-card screen-company-branches__state">
            <EmptyState
              icon={AlertTriangle}
              title="Company Not Available"
              description={error || 'Unable to open branch management for this company.'}
              actionLabel="Back to Company Selection"
              onAction={() => navigate('/company-selection')}
            />
          </div>
        ) : (
          <>
            <div className="screen-company-branches__context-bar">
              <div className="screen-company-branches__crumb">
                <button type="button" onClick={() => navigate('/company-selection')}>
                  Company Selection
                </button>
                <span>/</span>
                <button type="button" onClick={() => navigate(companyDetailsPath)}>
                  {company.shortName || company.name}
                </button>
                <span>/</span>
                <span>Branches</span>
              </div>
              <div className="screen-company-branches__badges">
                <StatusBadge
                  status={isInactive ? 'Inactive' : 'Active'}
                  tone={isInactive ? 'neutral' : 'success'}
                />
                {!isActiveWorkspace && (
                  <span className="screen-company-branches__notice-pill">
                    Active workspace unchanged
                  </span>
                )}
              </div>
            </div>

            {view === 'list' ? (
              <BranchesList scopedCompany={company} basePath={basePath} />
            ) : (
              <BranchForm mode={formMode} scopedCompany={company} basePath={basePath} />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default CompanyBranchesShell;

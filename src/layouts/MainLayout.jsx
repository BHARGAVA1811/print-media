import { Suspense, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Plus } from 'lucide-react';
import Sidebar from './Sidebar';
import Header from './Header';
import Breadcrumb from './Breadcrumb';
import Footer from './Footer';
import ErrorBoundary from '../components/ErrorBoundary';
import PageLoader from '../components/PageLoader';
import { useCompany } from '../hooks/useCompany';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { canPerformAction } from '../services/permissionService';
import './MainLayout.css';

export function MainLayout() {
  const { selectedCompany, hasActiveBranch, branchesLoading } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const canManageBranches = canPerformAction(user, 'manageBranches');
  const isOnBranchSetupRoute = location.pathname.startsWith('/admin/branches');
  const showNoBranchBanner =
    Boolean(selectedCompany?.id) && !branchesLoading && !hasActiveBranch && !isOnBranchSetupRoute;

  useEffect(() => {
    if (location.state?.accessDenied) {
      addToast({
        type: 'error',
        title: 'Access Denied',
        message: location.state.accessDenied,
      });
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, addToast, navigate]);

  return (
    <div className="layout-main">
      <Sidebar />
      <div className="layout-main__shell">
        <Header />
        <div className="layout-main__breadcrumb-bar">
          <Breadcrumb />
        </div>
        {showNoBranchBanner && (
          <div className="layout-main__branch-setup-banner" role="alert">
            <div className="layout-main__branch-setup-info">
              <AlertTriangle size={18} className="layout-main__branch-setup-icon" />
              <div>
                <strong>Initial Branch Setup Required for {selectedCompany?.shortName || selectedCompany?.name}</strong>
                <span>
                  This company currently has no active branches. Configure its Head Office or an active branch before creating Orders, Release Orders, Bills, or Vouchers.
                </span>
              </div>
            </div>
            {canManageBranches && (
              <div className="layout-main__branch-setup-actions">
                <Link to="/admin/branches/new" className="layout-main__branch-setup-btn">
                  <Plus size={15} />
                  <span>Add Branch</span>
                </Link>
              </div>
            )}
          </div>
        )}
        <main className="layout-main__content">
          <ErrorBoundary>
            <Suspense fallback={<PageLoader label="Loading screen..." />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
        <Footer />
      </div>
    </div>
  );
}

export default MainLayout;

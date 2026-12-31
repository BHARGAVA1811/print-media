import { useNavigate } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard, ShieldX } from 'lucide-react';
import { Button } from '../../components';
import './AccessDenied.css';

export function AccessDenied({
  title = 'Access Denied',
  message = 'You do not have permission to view this page. Contact your administrator if you believe this is an error.',
  fallbackPath = '/dashboard',
  fallbackLabel = 'Go to Dashboard',
}) {
  const navigate = useNavigate();

  return (
    <div className="pm-access-denied" role="alert">
      <div className="pm-card pm-access-denied__card">
        <div className="pm-access-denied__icon">
          <ShieldX size={32} />
        </div>
        <h1 className="pm-access-denied__title">{title}</h1>
        <p className="pm-access-denied__message">{message}</p>
        <div className="pm-access-denied__actions">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(-1)}>
            Go Back
          </Button>
          <Button variant="primary" icon={LayoutDashboard} onClick={() => navigate(fallbackPath)}>
            {fallbackLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default AccessDenied;

import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { Button } from '../../components';
import './NotFoundPage.css';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="screen-not-found">
      <div className="screen-not-found__card">
        <div className="screen-not-found__icon">
          <Compass size={30} />
        </div>
        <span className="screen-not-found__code">404 · Route Not Found</span>
        <h1 className="screen-not-found__title">This ERP Screen Does Not Exist</h1>
        <p className="screen-not-found__desc">
          The requested address could not be matched to an active module route. Verify the URL or
          return to your workspace dashboard.
        </p>
        <div className="screen-not-found__actions">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(-1)}>
            Go Back
          </Button>
          <Button variant="primary" icon={Home} onClick={() => navigate('/dashboard')}>
            Go to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}

export default NotFoundPage;

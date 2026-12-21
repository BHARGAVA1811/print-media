import { Component } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import './ErrorBoundary.css';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage:
        error?.message && !String(error.message).includes('stack')
          ? String(error.message)
          : 'An unexpected interface error occurred while loading this screen.',
    };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV && typeof console !== 'undefined' && console.error) {
      console.error('[ErrorBoundary]', error);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  handleReturnHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof window !== 'undefined') {
      window.location.assign('/dashboard');
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="ui-error-boundary" role="alert">
          <div className="ui-error-boundary__card">
            <div className="ui-error-boundary__icon">
              <AlertTriangle size={28} />
            </div>
            <h2 className="ui-error-boundary__title">Screen Could Not Be Rendered</h2>
            <p className="ui-error-boundary__message">
              {this.state.errorMessage || 'A recoverable rendering error occurred.'}
            </p>
            <p className="ui-error-boundary__hint">
              Your saved financial records and LocalStorage data remain untouched. Retry the view or
              return to the Executive Dashboard.
            </p>
            <div className="ui-error-boundary__actions">
              <button
                type="button"
                className="ui-error-boundary__btn ui-error-boundary__btn--primary"
                onClick={this.handleRetry}
              >
                <RotateCcw size={15} />
                <span>Retry Screen</span>
              </button>
              <button
                type="button"
                className="ui-error-boundary__btn ui-error-boundary__btn--outline"
                onClick={this.handleReturnHome}
              >
                <Home size={15} />
                <span>Return to Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

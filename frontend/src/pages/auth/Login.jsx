import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info, Lock, LogIn, Newspaper, ShieldCheck, User } from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import mediaIllustration from '../../assets/media-illustration.svg';
import { Button, Checkbox, InputField, Modal } from '../../components';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { isMockApiMode } from '../../api/apiConfig';
import './Login.css';

const IS_MOCK_MODE = isMockApiMode();

const CURRENT_YEAR = new Date().getFullYear();

export function Login() {
  const { login, rememberedUsername } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState(rememberedUsername || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedUsername));
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotUsername, setForgotUsername] = useState('');

  const validate = () => {
    const errors = {};
    if (!username.trim()) {
      errors.username = 'Username is required.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!validate()) return;

    setLoading(true);
    try {
      await login({
        username: username.trim(),
        password,
        rememberUsername: rememberMe,
      });
      addToast({
        type: 'success',
        title: 'Sign In Successful',
        message: 'Choose your Company and Financial Year to open the workspace.',
      });
      navigate('/company-selection');
    } catch (err) {
      const msg = err.message || 'Invalid credentials.';
      setAuthError(msg);
      addToast({
        type: 'error',
        title: 'Authentication Failed',
        message: msg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = () => {
    if (!IS_MOCK_MODE) return;
    setUsername('admin');
    setPassword('Admin@123');
    setFieldErrors({});
    setAuthError('');
  };

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    setForgotModalOpen(false);
    setForgotUsername('');
    addToast({
      type: 'info',
      title: IS_MOCK_MODE ? 'Demonstration Notice' : 'Password Reset Request',
      message: IS_MOCK_MODE
        ? 'No real email or OTP was sent. Use demo credentials: admin / Admin@123.'
        : 'Contact your system administrator or identity portal to reset your password.',
    });
  };

  return (
    <div className="screen-login">
      <aside className="screen-login__brand-panel">
        <div className="screen-login__brand-top">
          <div className="screen-login__logo-row">
            <img src={brandLogo} alt="Print Media Logo" className="screen-login__logo" />
            <span className="screen-login__badge">
              <Newspaper size={13} />
              <span>Media Agency ERP</span>
            </span>
          </div>

          <h1 className="screen-login__brand-title">Billing Software for Print Media</h1>
          <p className="screen-login__brand-desc">
            Centralized enterprise platform for managing Print &amp; Electronic
            advertisements, Release Orders, Client &amp; Publisher billing, Recovery
            statements, Payroll leave workflows, and GST-compliant Financial Accounts.
          </p>
        </div>

        <div className="screen-login__illustration-wrap">
          <img
            src={mediaIllustration}
            alt="Print Media Order and Invoice Workflow Illustration"
            className="screen-login__illustration"
          />
        </div>

        <div className="screen-login__brand-features">
          <div className="screen-login__feature">
            <ShieldCheck size={16} />
            <span>Multi-Company &amp; Indian Financial Year Context</span>
          </div>
          <div className="screen-login__feature">
            <ShieldCheck size={16} />
            <span>Branch-Wise Release Orders, GST Billing &amp; Vouchers</span>
          </div>
        </div>
      </aside>

      <main className="screen-login__form-panel">
        <div className="screen-login__card">
          <div className="screen-login__header">
            <h2 className="screen-login__heading">Welcome Back</h2>
            <p className="screen-login__subheading">
              Sign in with your agency account to access your workspace.
            </p>
          </div>

          {IS_MOCK_MODE && (
            <div className="screen-login__demo-box">
              <div className="screen-login__demo-header">
                <span className="screen-login__demo-title">
                  <Info size={14} />
                  Demonstration Credentials
                </span>
                <button
                  type="button"
                  className="screen-login__demo-fill"
                  onClick={handleFillDemo}
                >
                  Autofill
                </button>
              </div>
              <div className="screen-login__demo-creds">
                <span>
                  Username: <code>admin</code>
                </span>
                <span>
                  Password: <code>Admin@123</code>
                </span>
              </div>
            </div>
          )}

          <form className="screen-login__form" onSubmit={handleSubmit} noValidate>
            <InputField
              label="Username"
              name="username"
              icon={User}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) {
                  setFieldErrors((prev) => ({ ...prev, username: '' }));
                }
              }}
              placeholder="Enter username"
              autoComplete="username"
              error={fieldErrors.username}
              required
            />

            <InputField
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              icon={Lock}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: '' }));
                }
              }}
              placeholder="Enter password"
              autoComplete="current-password"
              error={fieldErrors.password}
              rightAction={
                <button
                  type="button"
                  className="screen-login__eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
              required
            />

            <div className="screen-login__options">
              <Checkbox
                label="Remember username"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <button
                type="button"
                className="screen-login__forgot-btn"
                onClick={() => setForgotModalOpen(true)}
              >
                Forgot Password?
              </button>
            </div>

            {authError && (
              <div className="screen-login__error" role="alert">
                {authError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              icon={LogIn}
              loading={loading}
              fullWidth
            >
              {loading ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          <footer className="screen-login__footer">
            <span>&copy; {CURRENT_YEAR} Billing Software for Print Media</span>
            <span>
              {IS_MOCK_MODE ? 'Frontend Demonstration Build · Mock Auth Only' : 'Enterprise ERP · Connected API Mode'}
            </span>
          </footer>
        </div>
      </main>

      <Modal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        title="Forgot Password (Demonstration)"
        subtitle="Password recovery preview — no real email or OTP is dispatched"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setForgotModalOpen(false)}>
              Close
            </Button>
            <Button type="submit" form="forgot-demo-form">
              Acknowledge Demo
            </Button>
          </>
        }
      >
        <form
          id="forgot-demo-form"
          className="screen-login__modal-form"
          onSubmit={handleForgotSubmit}
        >
          <p className="screen-login__modal-note">
            {IS_MOCK_MODE ? (
              <>
                In production, this workflow will connect to your ASP.NET Core Identity endpoint.
                Because this is a frontend-only demonstration, no email or OTP will be sent. You may
                sign in using <strong>admin</strong> / <strong>Admin@123</strong>.
              </>
            ) : (
              'Contact your ERP administrator or ASP.NET Core Identity service to recover access to your account.'
            )}
          </p>
          <InputField
            label="Registered Username"
            icon={User}
            value={forgotUsername}
            onChange={(e) => setForgotUsername(e.target.value)}
            placeholder="e.g., admin"
          />
        </form>
      </Modal>
    </div>
  );
}

export default Login;

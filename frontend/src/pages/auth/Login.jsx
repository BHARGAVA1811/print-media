import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Lock, LogIn, Newspaper, ShieldCheck, User } from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import mediaIllustration from '../../assets/media-illustration.svg';
import { Button, Checkbox, InputField, Modal } from '../../components';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import './Login.css';

const CURRENT_YEAR = new Date().getFullYear();

export function Login() {
  const { login, forgotPassword, rememberedUsername, authError: sessionBootstrapError } = useAuth();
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
  const [forgotError, setForgotError] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  const validate = () => {
    const errors = {};
    const cleanUser = username.trim();
    if (!cleanUser) {
      errors.username = 'Username is required.';
    } else if (cleanUser.length < 2) {
      errors.username = 'Username must be at least 2 characters.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setAuthError('');
    if (!validate()) return;

    setLoading(true);
    try {
      const res = await login({
        username: username.trim(),
        password,
        rememberUsername: rememberMe,
      });
      setPassword('');
      if (res?.mustChangePassword || res?.user?.mustChangePassword) {
        addToast({
          type: 'warning',
          title: 'Password Change Required',
          message: 'Please set a new password before accessing your workspace.',
        });
        navigate('/force-password-change', { replace: true });
        return;
      }
      addToast({
        type: 'success',
        title: 'Sign In Successful',
        message: 'Choose your Company and Financial Year to open the workspace.',
      });
      navigate('/company-selection', { replace: true });
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...err.fieldErrors }));
      }
      const msg = err?.message || 'Invalid username or password.';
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

  const closeForgotModal = () => {
    if (forgotLoading) return;
    setForgotModalOpen(false);
    setForgotUsername('');
    setForgotError('');
    setForgotMessage('');
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (forgotLoading) return;

    const clean = forgotUsername.trim();
    if (!clean || clean.length < 2) {
      setForgotError('Please enter your registered username or email (minimum 2 characters).');
      return;
    }

    setForgotError('');
    setForgotMessage('');
    setForgotLoading(true);
    try {
      const res = await forgotPassword({ usernameOrEmail: clean });
      setForgotMessage(
        res?.message ||
          'If an active account matches the provided username or email, password reset instructions have been issued.'
      );
    } catch (err) {
      setForgotError(err?.message || 'Unable to submit password reset request.');
    } finally {
      setForgotLoading(false);
    }
  };

  const displayedError = authError || sessionBootstrapError;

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
                if (authError) setAuthError('');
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
                if (authError) setAuthError('');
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
                onClick={() => {
                  setForgotUsername(username.trim());
                  setForgotModalOpen(true);
                }}
              >
                Forgot Password?
              </button>
            </div>

            {displayedError && (
              <div className="screen-login__error" role="alert">
                {displayedError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              icon={LogIn}
              loading={loading}
              disabled={loading}
              fullWidth
            >
              {loading ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          <footer className="screen-login__footer">
            <span>&copy; {CURRENT_YEAR} Billing Software for Print Media</span>
            <span>Enterprise ERP · Secure API Authentication</span>
          </footer>
        </div>
      </main>

      <Modal
        isOpen={forgotModalOpen}
        onClose={closeForgotModal}
        title="Forgot Password"
        subtitle="Request password recovery instructions for your account"
        size="sm"
        footer={
          forgotMessage ? (
            <>
              <Button variant="outline" onClick={closeForgotModal}>
                Close
              </Button>
              <Button
                icon={KeyRound}
                onClick={() => {
                  const target = forgotUsername.trim();
                  closeForgotModal();
                  navigate(`/reset-password?username=${encodeURIComponent(target)}`);
                }}
              >
                Enter Reset Token
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={closeForgotModal} disabled={forgotLoading}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="forgot-password-form"
                loading={forgotLoading}
                disabled={forgotLoading}
              >
                {forgotLoading ? 'Sending...' : 'Request Reset'}
              </Button>
            </>
          )
        }
      >
        <form
          id="forgot-password-form"
          className="screen-login__modal-form"
          onSubmit={handleForgotSubmit}
          noValidate
        >
          {forgotMessage ? (
            <div className="screen-login__modal-note" role="status">
              {forgotMessage}
            </div>
          ) : (
            <>
              <p className="screen-login__modal-note">
                Enter your registered username or email address. If an active account matches,
                password reset instructions will be issued.
              </p>
              <InputField
                label="Username or Email"
                name="usernameOrEmail"
                icon={User}
                value={forgotUsername}
                onChange={(e) => {
                  setForgotUsername(e.target.value);
                  if (forgotError) setForgotError('');
                }}
                placeholder="Enter username or email"
                autoComplete="username"
                error={forgotError}
                required
              />
            </>
          )}
        </form>
      </Modal>
    </div>
  );
}

export default Login;

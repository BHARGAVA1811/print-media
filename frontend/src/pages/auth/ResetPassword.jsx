import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import { Button, InputField } from '../../components';
import { validatePasswordPolicy } from '../../models/userModel';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import './ForcePasswordChange.css';

export function ResetPassword() {
  const { resetPassword } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [usernameOrEmail, setUsernameOrEmail] = useState(
    () => searchParams.get('username') || searchParams.get('email') || ''
  );
  const [token, setToken] = useState(() => searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const policy = useMemo(
    () => validatePasswordPolicy(newPassword, { username: usernameOrEmail.trim() }),
    [newPassword, usernameOrEmail]
  );

  const clearFields = () => {
    setToken('');
    setNewPassword('');
    setConfirmPassword('');
    setFieldErrors({});
    setSubmitError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const errs = {};
    if (!usernameOrEmail.trim()) {
      errs.usernameOrEmail = 'Username or email is required.';
    }
    if (!token.trim()) {
      errs.token = 'Reset token is required.';
    }
    if (!newPassword) {
      errs.newPassword = 'New password is required.';
    } else if (!policy.valid) {
      errs.newPassword = policy.error;
    }
    if (!confirmPassword) {
      errs.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      errs.confirmPassword = 'New password and confirmation do not match.';
    }

    setFieldErrors(errs);
    setSubmitError('');
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const res = await resetPassword({
        usernameOrEmail: usernameOrEmail.trim(),
        token: token.trim(),
        newPassword,
      });
      clearFields();
      addToast({
        type: 'success',
        title: 'Password Reset Successful',
        message:
          res?.message ||
          'Your password has been reset. You can now sign in with your new password.',
      });
      navigate('/login', { replace: true });
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...err.fieldErrors }));
      }
      setSubmitError(
        err?.message || 'The password reset token is invalid or has expired. Please request a new one.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pm-force-pwd">
      <div className="pm-force-pwd__card">
        <div className="pm-force-pwd__brand">
          <img src={brandLogo} alt="Print Media" />
          <span>Billing Software for Print Media</span>
        </div>

        <div className="pm-force-pwd__banner">
          <ShieldCheck size={18} />
          <div>
            <h1>Reset Password</h1>
            <p>
              Enter your username or email, the one-time reset token you received, and your new
              password.
            </p>
          </div>
        </div>

        <form className="pm-force-pwd__form" onSubmit={handleSubmit} noValidate>
          <InputField
            label="Username or Email"
            name="usernameOrEmail"
            icon={User}
            value={usernameOrEmail}
            onChange={(e) => {
              setUsernameOrEmail(e.target.value);
              if (fieldErrors.usernameOrEmail) {
                setFieldErrors((p) => ({ ...p, usernameOrEmail: '' }));
              }
            }}
            placeholder="Enter your username or email"
            autoComplete="username"
            error={fieldErrors.usernameOrEmail}
            required
          />

          <InputField
            label="Reset Token"
            name="token"
            icon={KeyRound}
            value={token}
            onChange={(e) => {
              setToken(e.target.value);
              if (fieldErrors.token) setFieldErrors((p) => ({ ...p, token: '' }));
            }}
            placeholder="Paste your one-time reset token"
            autoComplete="one-time-code"
            error={fieldErrors.token}
            required
          />

          <InputField
            label="New Password"
            name="newPassword"
            type={showPwd ? 'text' : 'password'}
            icon={Lock}
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (fieldErrors.newPassword) setFieldErrors((p) => ({ ...p, newPassword: '' }));
            }}
            placeholder="Choose a strong new password"
            autoComplete="new-password"
            error={fieldErrors.newPassword}
            required
            rightAction={
              <button
                type="button"
                className="pm-force-pwd__eye"
                onClick={() => setShowPwd((p) => !p)}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
              >
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />

          <ul className="pm-force-pwd__checks">
            {policy.checks.map((c) => (
              <li
                key={c.id}
                className={`pm-force-pwd__check ${c.passed ? 'pm-force-pwd__check--pass' : ''}`}
              >
                {c.passed ? <Check size={12} /> : <X size={12} />}
                <span>{c.label}</span>
              </li>
            ))}
          </ul>

          <InputField
            label="Confirm New Password"
            name="confirmPassword"
            type={showPwd ? 'text' : 'password'}
            icon={Lock}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
              }
            }}
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            error={fieldErrors.confirmPassword}
            required
          />

          {submitError && (
            <div className="pm-force-pwd__error" role="alert">
              {submitError}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            icon={KeyRound}
            loading={loading}
            disabled={loading}
            fullWidth
          >
            {loading ? 'Resetting Password...' : 'Reset Password'}
          </Button>

          <Link to="/forgot-password">
            <Button type="button" variant="outline" size="md" fullWidth>
              Request a New Token
            </Button>
          </Link>

          <Link to="/login">
            <Button type="button" variant="ghost" size="md" icon={ArrowLeft} fullWidth>
              Back to Login
            </Button>
          </Link>
        </form>
      </div>
    </div>
  );
}

export default ResetPassword;

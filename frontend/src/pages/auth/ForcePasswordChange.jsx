import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, KeyRound, Lock, LogOut, ShieldAlert, X } from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import { Button, InputField } from '../../components';
import { validatePasswordPolicy } from '../../models/userModel';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import './ForcePasswordChange.css';

export function ForcePasswordChange() {
  const { user, completeFirstLoginPasswordChange, logout } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const policy = useMemo(
    () => validatePasswordPolicy(newPassword, { username: user?.username || '' }),
    [newPassword, user?.username]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!policy.valid) {
      setError(policy.error);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await completeFirstLoginPasswordChange({ newPassword, confirmPassword });
      addToast({
        type: 'success',
        title: 'Password Set Successfully',
        message: 'You may now select your Company and Financial Year.',
      });
      navigate('/company-selection', { replace: true });
    } catch (err) {
      setError(err?.message || 'Unable to set new password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="pm-force-pwd">
      <div className="pm-force-pwd__card">
        <div className="pm-force-pwd__brand">
          <img src={brandLogo} alt="Print Media" />
          <span>Billing Software for Print Media</span>
        </div>

        <div className="pm-force-pwd__banner">
          <ShieldAlert size={18} />
          <div>
            <h1>Set Your New Password</h1>
            <p>
              Welcome, <strong>{user?.fullName || user?.username}</strong>. Your account requires a
              password change before accessing your workspace.
            </p>
          </div>
        </div>

        <form className="pm-force-pwd__form" onSubmit={handleSubmit} noValidate>
          <InputField
            label="New Password"
            type={showPwd ? 'text' : 'password'}
            icon={KeyRound}
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (error) setError('');
            }}
            placeholder="Choose a strong new password"
            autoComplete="new-password"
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
            type={showPwd ? 'text' : 'password'}
            icon={Lock}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (error) setError('');
            }}
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            required
          />

          {error && (
            <div className="pm-force-pwd__error" role="alert">
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            icon={KeyRound}
            loading={submitting}
            disabled={submitting}
            fullWidth
          >
            {submitting ? 'Updating Password...' : 'Save Password & Continue'}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="md"
            icon={LogOut}
            onClick={handleLogout}
            fullWidth
          >
            Sign Out
          </Button>
        </form>
      </div>
    </div>
  );
}

export default ForcePasswordChange;

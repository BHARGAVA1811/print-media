import { useMemo, useState } from 'react';
import { Copy, Eye, EyeOff, KeyRound, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button, Checkbox, InputField, Modal } from '../index';
import { validatePasswordPolicy } from '../../models/userModel';
import { generateTemporaryPassword } from '../../utils/demoCrypto';
import { userService } from '../../services/userService';
import { useToast } from '../../hooks/useToast';
import { UserAvatar } from './UserAvatar';
import './ResetPasswordModal.css';

export function ResetPasswordModal({ isOpen, user, onClose, onResetComplete }) {
  const { addToast } = useToast();

  const [tempPassword, setTempPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(true);
  const [requireChange, setRequireChange] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const policy = useMemo(
    () => validatePasswordPolicy(tempPassword, { username: user?.username || '' }),
    [tempPassword, user?.username]
  );

  const clearState = () => {
    setTempPassword('');
    setConfirmPassword('');
    setShowPwd(true);
    setRequireChange(true);
    setConfirmed(false);
    setError('');
  };

  const handleClose = () => {
    if (submitting) return;
    clearState();
    onClose?.();
  };

  const handleGenerate = () => {
    const generated = generateTemporaryPassword(12);
    setTempPassword(generated);
    setConfirmPassword(generated);
    setShowPwd(true);
    setError('');
  };

  const handleCopy = async () => {
    if (!tempPassword) return;
    try {
      await navigator.clipboard.writeText(tempPassword);
      addToast({
        type: 'info',
        title: 'Copied Temporarily',
        message: 'Share this temporary password securely out-of-band. It will not be saved in logs.',
      });
    } catch {
      addToast({
        type: 'warning',
        title: 'Copy Unavailable',
        message: 'Select and copy the temporary password manually before submitting.',
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || submitting) return;
    if (!policy.valid) {
      setError(policy.error);
      return;
    }
    if (tempPassword !== confirmPassword) {
      setError('Temporary password and confirmation do not match.');
      return;
    }
    if (!confirmed) {
      setError('Confirm that you want to reset this user account password and revoke active sessions.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const result = await userService.resetUserPassword(user.id, {
        temporaryPassword: tempPassword,
        requireChangeOnFirstLogin: requireChange,
      });
      clearState();
      addToast({
        type: 'success',
        title: 'Password Reset Completed',
        message: `Password reset for ${user.username}. Existing demo sessions have been revoked.`,
      });
      onResetComplete?.(result);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Unable to reset user password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Reset User Password"
      subtitle="Administrator-initiated password reset (no email/SMS sent in demo mode)"
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="pm-admin-reset-pwd-form"
            icon={KeyRound}
            loading={submitting}
            disabled={submitting}
          >
            {submitting ? 'Resetting...' : 'Reset Password'}
          </Button>
        </>
      }
    >
      <form id="pm-admin-reset-pwd-form" className="pm-reset-modal" onSubmit={handleSubmit} noValidate>
        {user && (
          <div className="pm-reset-modal__target">
            <UserAvatar
              src={user.profilePhoto}
              initials={user.avatarInitials}
              name={user.fullName}
              size="md"
            />
            <div className="pm-reset-modal__target-meta">
              <strong>{user.fullName}</strong>
              <span>
                @{user.username} · {user.role} · {user.id}
              </span>
            </div>
          </div>
        )}

        <div className="pm-reset-modal__warn">
          <ShieldAlert size={15} />
          <span>
            Existing passwords cannot be viewed. Resetting invalidates active sessions for this user
            and requires setting a new password on next sign-in.
          </span>
        </div>

        <div className="pm-reset-modal__gen-row">
          <Button type="button" variant="outline" size="sm" icon={RefreshCw} onClick={handleGenerate}>
            Generate Strong Password
          </Button>
          {tempPassword && (
            <Button type="button" variant="ghost" size="sm" icon={Copy} onClick={handleCopy}>
              Copy
            </Button>
          )}
        </div>

        <InputField
          label="Temporary Password"
          name="temporaryPassword"
          type={showPwd ? 'text' : 'password'}
          value={tempPassword}
          onChange={(e) => {
            setTempPassword(e.target.value);
            if (error) setError('');
          }}
          placeholder="Enter or generate temporary password"
          autoComplete="new-password"
          required
          rightAction={
            <button
              type="button"
              className="pm-reset-modal__eye"
              onClick={() => setShowPwd((p) => !p)}
              aria-label={showPwd ? 'Hide temporary password' : 'Show temporary password'}
            >
              {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
        />

        <InputField
          label="Confirm Temporary Password"
          name="confirmTemporaryPassword"
          type={showPwd ? 'text' : 'password'}
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (error) setError('');
          }}
          placeholder="Re-enter temporary password"
          autoComplete="new-password"
          required
        />

        <Checkbox
          label="Require password change on next login"
          checked={requireChange}
          onChange={(e) => setRequireChange(e.target.checked)}
        />

        <Checkbox
          label="I confirm resetting this user's password and revoking their active sessions"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />

        {error && (
          <div className="pm-reset-modal__error" role="alert">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}

export default ResetPasswordModal;

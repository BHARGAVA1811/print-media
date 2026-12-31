import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { Button, InputField, Modal } from '../index';
import { validatePasswordPolicy } from '../../models/userModel';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import './ChangePasswordModal.css';

export function ChangePasswordModal({ isOpen, onClose, onSuccess }) {
  const { user, changePassword } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [visible, setVisible] = useState({ current: false, next: false, confirm: false });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const policy = useMemo(
    () => validatePasswordPolicy(form.newPassword, { username: user?.username || '' }),
    [form.newPassword, user?.username]
  );

  const resetForm = () => {
    setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setVisible({ current: false, next: false, confirm: false });
    setFieldErrors({});
    setSubmitError('');
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose?.();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const errs = {};
    if (!form.currentPassword) errs.currentPassword = 'Current password is required.';
    if (!form.newPassword) {
      errs.newPassword = 'New password is required.';
    } else if (!policy.valid) {
      errs.newPassword = policy.error;
    } else if (form.currentPassword === form.newPassword) {
      errs.newPassword = 'New password must be different from your current password.';
    }
    if (!form.confirmPassword) {
      errs.confirmPassword = 'Please confirm your new password.';
    } else if (form.newPassword !== form.confirmPassword) {
      errs.confirmPassword = 'New password and confirmation do not match.';
    }

    setFieldErrors(errs);
    setSubmitError('');
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const res = await changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword,
      });
      resetForm();
      addToast({
        type: 'success',
        title: 'Password Updated',
        message:
          res?.message ||
          'Your password has been updated. Use your new password next time you sign in.',
      });
      onSuccess?.(res);
      onClose?.();
      if (res?.requiresReauth) {
        navigate('/login', { replace: true });
      }
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...err.fieldErrors }));
      }
      setSubmitError(err?.message || 'Unable to update password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleVis = (key) => setVisible((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Change Password"
      subtitle="Update your account password securely"
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="pm-change-pwd-form"
            icon={KeyRound}
            loading={submitting}
            disabled={submitting}
          >
            {submitting ? 'Updating...' : 'Update Password'}
          </Button>
        </>
      }
    >
      <form id="pm-change-pwd-form" className="pm-pwd-modal" onSubmit={handleSubmit} noValidate>
        <div className="pm-pwd-modal__notice">
          <ShieldCheck size={15} />
          <span>
            For your security, all active sessions will be signed out after changing your password.
          </span>
        </div>

        <InputField
          label="Current Password"
          name="currentPassword"
          type={visible.current ? 'text' : 'password'}
          icon={Lock}
          value={form.currentPassword}
          onChange={(e) => {
            setForm((p) => ({ ...p, currentPassword: e.target.value }));
            if (fieldErrors.currentPassword) setFieldErrors((p) => ({ ...p, currentPassword: '' }));
            if (submitError) setSubmitError('');
          }}
          placeholder="Enter current password"
          autoComplete="current-password"
          error={fieldErrors.currentPassword}
          required
          rightAction={
            <button
              type="button"
              className="pm-pwd-modal__eye"
              onClick={() => toggleVis('current')}
              aria-label={visible.current ? 'Hide current password' : 'Show current password'}
            >
              {visible.current ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
        />

        <InputField
          label="New Password"
          name="newPassword"
          type={visible.next ? 'text' : 'password'}
          icon={KeyRound}
          value={form.newPassword}
          onChange={(e) => {
            setForm((p) => ({ ...p, newPassword: e.target.value }));
            if (fieldErrors.newPassword) setFieldErrors((p) => ({ ...p, newPassword: '' }));
          }}
          placeholder="Enter strong new password"
          autoComplete="new-password"
          error={fieldErrors.newPassword}
          required
          rightAction={
            <button
              type="button"
              className="pm-pwd-modal__eye"
              onClick={() => toggleVis('next')}
              aria-label={visible.next ? 'Hide new password' : 'Show new password'}
            >
              {visible.next ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
        />

        <div className="pm-pwd-modal__policy" aria-live="polite">
          <div className="pm-pwd-modal__strength-bar">
            {[1, 2, 3, 4, 5].map((idx) => (
              <span
                key={idx}
                className={`pm-pwd-modal__strength-seg ${
                  form.newPassword && idx <= policy.score
                    ? policy.score >= 5
                      ? 'pm-pwd-modal__strength-seg--strong'
                      : policy.score >= 3
                        ? 'pm-pwd-modal__strength-seg--medium'
                        : 'pm-pwd-modal__strength-seg--weak'
                    : ''
                }`}
              />
            ))}
          </div>
          <ul className="pm-pwd-modal__checks">
            {policy.checks.map((c) => (
              <li
                key={c.id}
                className={`pm-pwd-modal__check ${c.passed ? 'pm-pwd-modal__check--pass' : ''}`}
              >
                {c.passed ? <Check size={12} /> : <X size={12} />}
                <span>{c.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <InputField
          label="Confirm New Password"
          name="confirmPassword"
          type={visible.confirm ? 'text' : 'password'}
          icon={Lock}
          value={form.confirmPassword}
          onChange={(e) => {
            setForm((p) => ({ ...p, confirmPassword: e.target.value }));
            if (fieldErrors.confirmPassword) setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
          }}
          placeholder="Re-enter new password"
          autoComplete="new-password"
          error={fieldErrors.confirmPassword}
          required
          rightAction={
            <button
              type="button"
              className="pm-pwd-modal__eye"
              onClick={() => toggleVis('confirm')}
              aria-label={visible.confirm ? 'Hide confirm password' : 'Show confirm password'}
            >
              {visible.confirm ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
        />

        {submitError && (
          <div className="pm-pwd-modal__error" role="alert">
            {submitError}
          </div>
        )}
      </form>
    </Modal>
  );
}

export default ChangePasswordModal;

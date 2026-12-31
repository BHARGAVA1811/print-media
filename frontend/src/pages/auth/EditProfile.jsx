import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Lock, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  ConfirmDialog,
  FormSection,
  InputField,
} from '../../components';
import { UserAvatar } from '../../components/users/UserAvatar';
import { validateBrandingImageFile } from '../../utils/documents/documentValidationUtils';
import { isMockApiMode } from '../../api/apiConfig';
import { authService } from '../../services/authService';
import { userService } from '../../services/userService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import './EditProfile.css';

export function EditProfile() {
  const { user, saveMyProfile } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    profilePhoto: user?.profilePhoto || '',
    fullName: user?.fullName || '',
    displayName: user?.displayName || '',
    email: user?.email || '',
    mobile: user?.mobile || '',
    alternateMobile: user?.alternateMobile || '',
  });
  const [initial, setInitial] = useState(form);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [discardOpen, setDiscardOpen] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const profilePromise = isMockApiMode()
      ? userService.getUserById(user.id)
      : authService.getCurrentUser();
    profilePromise
      .then((fresh) => {
        if (!active || !fresh) return;
        const next = {
          profilePhoto: fresh.profilePhoto || '',
          fullName: fresh.fullName || '',
          displayName: fresh.displayName || fresh.fullName || '',
          email: fresh.email || '',
          mobile: fresh.mobile || '',
          alternateMobile: fresh.alternateMobile || '',
        };
        setForm(next);
        setInitial(next);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(initial),
    [form, initial]
  );

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateBrandingImageFile(file, { maxBytes: 512 * 1024, label: 'Profile Photo' });
    if (!check.valid) {
      addToast({ type: 'error', title: 'Invalid Image', message: check.error });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((p) => ({ ...p, profilePhoto: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const handleCancel = () => {
    if (isDirty) setDiscardOpen(true);
    else navigate('/profile');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await saveMyProfile({
        profilePhoto: form.profilePhoto,
        fullName: form.fullName,
        displayName: form.displayName,
        email: form.email,
        mobile: form.mobile,
        alternateMobile: form.alternateMobile,
      });
      setInitial(form);
      addToast({
        type: 'success',
        title: 'Profile Updated',
        message: 'Your personal details have been saved persistently.',
      });
      navigate('/profile');
    } catch (err) {
      setError(err?.message || 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pm-edit-profile-page">
      <Breadcrumbs
        items={[
          { label: 'My Profile', to: '/profile' },
          { label: 'Edit Profile' },
        ]}
      />

      <header className="pm-edit-profile-page__header">
        <div>
          <h1>Edit My Profile</h1>
          <p>Update your personal contact information and profile photo.</p>
        </div>
        <Button variant="outline" size="sm" icon={ArrowLeft} onClick={handleCancel}>
          Back to Profile
        </Button>
      </header>

      <form className="pm-edit-profile-form" onSubmit={handleSave} noValidate>
        <FormSection title="Personal Details" subtitle="Changes persist across refreshes, logout, and login">
          <div className="pm-edit-profile-form__photo">
            <UserAvatar
              src={form.profilePhoto}
              name={form.fullName || user?.username}
              size="xl"
            />
            <div className="pm-edit-profile-form__photo-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="pm-edit-profile-form__hidden-file"
                onChange={handlePhotoChange}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={ImagePlus}
                onClick={() => fileInputRef.current?.click()}
              >
                {form.profilePhoto ? 'Replace Photo' : 'Upload Photo'}
              </Button>
              {form.profilePhoto && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setForm((p) => ({ ...p, profilePhoto: '' }))}
                >
                  Remove Photo
                </Button>
              )}
              <span className="pm-edit-profile-form__hint">PNG, JPEG, or WebP · Max 512 KB</span>
            </div>
          </div>

          <div className="pm-edit-profile-form__grid">
            <InputField
              label="Full Name"
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              required
            />
            <InputField
              label="Display Name"
              value={form.displayName}
              onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
            />
            <InputField
              label="Email Address"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
            <InputField
              label="Mobile Number"
              value={form.mobile}
              onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))}
              placeholder="10-digit Indian mobile"
            />
            <InputField
              label="Alternate Mobile Number"
              value={form.alternateMobile}
              onChange={(e) => setForm((p) => ({ ...p, alternateMobile: e.target.value }))}
            />
          </div>
        </FormSection>

        <FormSection
          title="Administrator-Controlled Account Fields"
          subtitle="These fields cannot be edited from personal profile settings"
        >
          <div className="pm-edit-profile-form__locked-notice">
            <Lock size={14} />
            <span>
              Contact your Super Admin or authorized administrator to update your role, permissions,
              username, status, employee link, or company/branch access.
            </span>
          </div>
          <div className="pm-edit-profile-form__locked-grid">
            <div>
              <span>User ID</span>
              <strong>{user?.id || '—'}</strong>
            </div>
            <div>
              <span>Username</span>
              <strong>@{user?.username || '—'}</strong>
            </div>
            <div>
              <span>Assigned Role</span>
              <strong>{user?.role || '—'}</strong>
            </div>
            <div>
              <span>Account Status</span>
              <strong>{user?.status || 'Active'}</strong>
            </div>
            <div>
              <span>Department</span>
              <strong>{user?.department || 'Not specified'}</strong>
            </div>
            <div>
              <span>Designation</span>
              <strong>{user?.designation || 'Not specified'}</strong>
            </div>
          </div>
        </FormSection>

        {error && (
          <div className="pm-edit-profile-form__error" role="alert">
            {error}
          </div>
        )}

        <div className="pm-edit-profile-form__actions">
          <Button type="button" variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="ghost"
            icon={RotateCcw}
            onClick={() => {
              setForm(initial);
              setError('');
            }}
            disabled={!isDirty}
          >
            Reset
          </Button>
          <Button type="submit" variant="primary" icon={Save} loading={saving} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        isOpen={discardOpen}
        onClose={() => setDiscardOpen(false)}
        onConfirm={() => navigate('/profile')}
        title="Discard Unsaved Changes?"
        message="You have unsaved changes to your profile. Are you sure you want to leave without saving?"
        confirmLabel="Discard"
        tone="danger"
      />
    </div>
  );
}

export default EditProfile;

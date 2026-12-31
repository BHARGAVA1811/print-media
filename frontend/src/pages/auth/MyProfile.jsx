import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Edit3,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { Breadcrumbs, Button, StatusBadge } from '../../components';
import { UserAvatar } from '../../components/users/UserAvatar';
import { ChangePasswordModal } from '../../components/users/ChangePasswordModal';
import { isMockApiMode } from '../../api/apiConfig';
import { authService } from '../../services/authService';
import { userService } from '../../services/userService';
import { employeeService } from '../../services/employeeService';
import { useAuth } from '../../hooks/useAuth';
import { useCompany } from '../../hooks/useCompany';
import './MyProfile.css';

function fmtDate(iso) {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not available';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MyProfile() {
  const { user, authorizedCompanies, authorizedBranches } = useAuth();
  const { selectedCompany, selectedFY, activeBranchName, activeBranch } = useCompany();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(user);
  const [linkedEmployee, setLinkedEmployee] = useState(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);

  useEffect(() => {
    setProfile(user);
    if (!user?.id) return;
    let active = true;
    const profilePromise = isMockApiMode()
      ? userService.getUserById(user.id)
      : authService.getCurrentUser();
    profilePromise
      .then((fresh) => {
        if (active && fresh) setProfile(fresh);
      })
      .catch(() => {
        // Fallback to current verified session snapshot
      });
    if (user.employeeId) {
      employeeService
        .getEmployeeById(user.employeeId)
        .then((emp) => {
          if (active) setLinkedEmployee(emp || null);
        })
        .catch(() => {});
    } else {
      setLinkedEmployee(null);
    }
    return () => {
      active = false;
    };
  }, [user]);

  const effective = profile || user;

  return (
    <div className="pm-profile-page">
      <Breadcrumbs items={[{ label: 'Account' }, { label: 'My Profile' }]} />

      <header className="pm-card pm-profile-hero">
        <div className="pm-profile-hero__left">
          <UserAvatar
            src={effective?.profilePhoto}
            initials={effective?.avatarInitials}
            name={effective?.fullName || effective?.username}
            size="xl"
          />
          <div>
            <div className="pm-profile-hero__name-row">
              <h1>{effective?.fullName || effective?.username}</h1>
              <StatusBadge
                status={effective?.status || 'Active'}
                tone={effective?.status === 'Inactive' ? 'neutral' : 'success'}
              />
            </div>
            <p className="pm-profile-hero__meta">
              @{effective?.username} · {effective?.role}
              {effective?.designation ? ` · ${effective.designation}` : ''}
            </p>
          </div>
        </div>
        <div className="pm-profile-hero__actions">
          <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate(-1)}>
            Back
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={KeyRound}
            onClick={() => setPwdModalOpen(true)}
          >
            Change Password
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Edit3}
            onClick={() => navigate('/profile/edit')}
          >
            Edit Profile
          </Button>
        </div>
      </header>

      <div className="pm-profile-grid">
        <section className="pm-card pm-profile-section">
          <h2>
            <UserIcon size={16} /> Personal Information
          </h2>
          <dl className="pm-profile-dl">
            <div>
              <dt>Full Name</dt>
              <dd>{effective?.fullName || '—'}</dd>
            </div>
            <div>
              <dt>Display Name</dt>
              <dd>{effective?.displayName || effective?.fullName || '—'}</dd>
            </div>
            <div>
              <dt>Username</dt>
              <dd className="pm-profile-mono">@{effective?.username || '—'}</dd>
            </div>
            <div>
              <dt>
                <Mail size={12} /> Email
              </dt>
              <dd>{effective?.email || 'Not provided'}</dd>
            </div>
            <div>
              <dt>
                <Phone size={12} /> Mobile
              </dt>
              <dd>{effective?.mobile || 'Not provided'}</dd>
            </div>
            <div>
              <dt>Alternate Mobile</dt>
              <dd>{effective?.alternateMobile || 'Not provided'}</dd>
            </div>
          </dl>
        </section>

        <section className="pm-card pm-profile-section">
          <h2>
            <ShieldCheck size={16} /> Professional Information
          </h2>
          <dl className="pm-profile-dl">
            <div>
              <dt>Assigned Role</dt>
              <dd>{effective?.role || '—'}</dd>
            </div>
            <div>
              <dt>Designation</dt>
              <dd>{effective?.designation || 'Not specified'}</dd>
            </div>
            <div>
              <dt>Department</dt>
              <dd>{effective?.department || 'Not specified'}</dd>
            </div>
            <div>
              <dt>Linked Employee</dt>
              <dd>
                {linkedEmployee
                  ? `${linkedEmployee.name} (${linkedEmployee.code || linkedEmployee.id})`
                  : effective?.employeeId || 'Not linked'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="pm-card pm-profile-section">
          <h2>
            <Building2 size={16} /> Workspace Information
          </h2>
          <dl className="pm-profile-dl">
            <div>
              <dt>Current Company</dt>
              <dd>{selectedCompany?.name || 'Not selected'}</dd>
            </div>
            <div>
              <dt>Current Branch</dt>
              <dd>{activeBranchName || activeBranch || 'Not selected'}</dd>
            </div>
            <div>
              <dt>Financial Year</dt>
              <dd>{selectedFY ? `${selectedFY.shortLabel} (${selectedFY.yearRange})` : 'Not selected'}</dd>
            </div>
          </dl>
          <div className="pm-profile-chips-block">
            <span className="pm-profile-chips-label">Authorized Companies ({authorizedCompanies.length})</span>
            <div className="pm-profile-chips">
              {authorizedCompanies.map((c) => (
                <span key={c.id} className="pm-profile-chip">
                  {c.shortName || c.name} ({c.code})
                </span>
              ))}
            </div>
          </div>
          <div className="pm-profile-chips-block">
            <span className="pm-profile-chips-label">
              Authorized Branches in Current Company ({authorizedBranches.length})
            </span>
            <div className="pm-profile-chips">
              {authorizedBranches.map((b) => (
                <span key={b.id} className="pm-profile-chip">
                  <MapPin size={11} /> {b.name} ({b.code})
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="pm-card pm-profile-section">
          <h2>
            <Calendar size={16} /> Account Information
          </h2>
          <dl className="pm-profile-dl">
            <div>
              <dt>User ID</dt>
              <dd className="pm-profile-mono">{effective?.id || '—'}</dd>
            </div>
            <div>
              <dt>Account Status</dt>
              <dd>{effective?.status || 'Active'}</dd>
            </div>
            <div>
              <dt>Account Created</dt>
              <dd>{fmtDate(effective?.createdAt)}</dd>
            </div>
            <div>
              <dt>Last Login</dt>
              <dd>{fmtDate(effective?.lastLoginAt || effective?.lastLogin)}</dd>
            </div>
            <div>
              <dt>Last Profile Update</dt>
              <dd>{fmtDate(effective?.updatedAt)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <ChangePasswordModal isOpen={pwdModalOpen} onClose={() => setPwdModalOpen(false)} />
    </div>
  );
}

export default MyProfile;

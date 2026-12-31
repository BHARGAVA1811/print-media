import { AlertTriangle, CheckCircle2, PowerOff, ShieldAlert, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import InputField from './InputField';
import './CompanyManagementModals.css';

export function CompanyStatusModal({
  isOpen = false,
  company = null,
  action = 'deactivate', // 'activate' | 'deactivate'
  isCurrentlySelected = false,
  loading = false,
  onClose,
  onConfirm,
}) {
  const isActivate = action === 'activate';

  return (
    <Modal
      isOpen={isOpen && Boolean(company)}
      onClose={() => !loading && onClose?.()}
      title={isActivate ? 'Activate Company' : 'Deactivate Company'}
      subtitle={company ? `${company.name} (${company.code})` : ''}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={isActivate ? 'primary' : 'danger'}
            icon={isActivate ? CheckCircle2 : PowerOff}
            loading={loading}
            className={
              isActivate
                ? 'company-mgmt-modal__btn-activate'
                : 'company-mgmt-modal__btn-deactivate'
            }
            onClick={() =>
              onConfirm?.({
                confirmLeaveActiveWorkspace: !isActivate && isCurrentlySelected,
              })
            }
          >
            {isActivate
              ? 'Activate Company'
              : isCurrentlySelected
                ? 'Leave Workspace & Deactivate'
                : 'Deactivate Company'}
          </Button>
        </>
      }
    >
      {company && (
        <div className="company-mgmt-modal">
          <div
            className={`company-mgmt-modal__banner company-mgmt-modal__banner--${
              isActivate ? 'success' : 'warning'
            }`}
          >
            {isActivate ? <CheckCircle2 size={20} /> : <PowerOff size={20} />}
            <div>
              <strong>
                {isActivate
                  ? 'Restore company for active operations'
                  : 'Company will become unavailable for new operations'}
              </strong>
              <p>
                {isActivate
                  ? 'Activating this company will allow authorized users to select it again for billing, orders, vouchers, and reports. Previously inactive branches will remain inactive.'
                  : 'All existing branches, customers, suppliers, invoices, orders, accounting vouchers, employee records, payroll data, and document settings will be preserved for authorized historical access.'}
              </p>
            </div>
          </div>

          {!isActivate && isCurrentlySelected && (
            <div className="company-mgmt-modal__alert" role="alert">
              <AlertTriangle size={18} />
              <div>
                <strong>Active Operating Workspace</strong>
                <p>
                  This company is currently selected as your active workspace. Confirming will
                  safely clear your current company, branch, and financial year selection before
                  deactivating it.
                </p>
              </div>
            </div>
          )}

          <dl className="company-mgmt-modal__summary">
            <div>
              <dt>Company Name</dt>
              <dd>{company.name}</dd>
            </div>
            <div>
              <dt>Company Code</dt>
              <dd className="company-mgmt-modal__mono">{company.code}</dd>
            </div>
            <div>
              <dt>Current Status</dt>
              <dd>{company.status || (company.isActive === false ? 'Inactive' : 'Active')}</dd>
            </div>
          </dl>
        </div>
      )}
    </Modal>
  );
}

export function CompanyDeleteModal({
  isOpen = false,
  company = null,
  dependencyReport = null,
  loadingDependencies = false,
  deleting = false,
  canDeactivate = false,
  onClose,
  onConfirmDelete,
  onDeactivateInstead,
  onRetryDependencies,
}) {
  const [confirmCode, setConfirmCode] = useState('');
  const [trackedSessionKey, setTrackedSessionKey] = useState('');
  const sessionKey = isOpen ? `${company?.id || ''}:open` : 'closed';
  if (trackedSessionKey !== sessionKey) {
    setTrackedSessionKey(sessionKey);
    if (isOpen && confirmCode !== '') {
      setConfirmCode('');
    }
  }

  const expectedCode = String(company?.code || '').trim().toUpperCase();
  const enteredCode = String(confirmCode || '').trim().toUpperCase();
  const codeMatches = Boolean(expectedCode && enteredCode === expectedCode);
  const canDelete = Boolean(dependencyReport?.canDelete);
  const isInactive = company?.status === 'Inactive' || company?.isActive === false;

  return (
    <Modal
      isOpen={isOpen && Boolean(company)}
      onClose={() => !deleting && onClose?.()}
      title="Delete Company"
      subtitle={company ? `${company.name} (${company.code})` : ''}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          {!loadingDependencies && dependencyReport && !canDelete && canDeactivate && !isInactive && (
            <Button
              variant="primary"
              icon={PowerOff}
              className="company-mgmt-modal__btn-deactivate"
              onClick={() => onDeactivateInstead?.(company)}
              disabled={deleting}
            >
              Deactivate Company
            </Button>
          )}
          {!loadingDependencies && canDelete && (
            <Button
              variant="danger"
              icon={Trash2}
              onClick={() => onConfirmDelete?.(confirmCode.trim())}
              disabled={!codeMatches || deleting}
              loading={deleting}
            >
              Delete Company
            </Button>
          )}
        </>
      }
    >
      {company && (
        <div className="company-mgmt-modal">
          {loadingDependencies ? (
            <div className="company-mgmt-modal__loading">
              Checking company dependencies across branches, billing, accounts, payroll, and
              documents...
            </div>
          ) : !dependencyReport ? (
            <div className="company-mgmt-modal__alert" role="alert">
              <AlertTriangle size={18} />
              <div>
                <strong>Unable to verify dependencies</strong>
                <p>
                  Permanent deletion is disabled until dependency checks complete safely. Please
                  retry or deactivate the company instead.
                </p>
                {onRetryDependencies && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onRetryDependencies(company)}
                    style={{ marginTop: '8px' }}
                  >
                    Retry Dependency Check
                  </Button>
                )}
              </div>
            </div>
          ) : !canDelete ? (
            <>
              <div className="company-mgmt-modal__banner company-mgmt-modal__banner--danger">
                <ShieldAlert size={20} />
                <div>
                  <strong>Permanent deletion is blocked</strong>
                  <p>{dependencyReport.reason}</p>
                </div>
              </div>

              {dependencyReport.dependencies?.length > 0 && (
                <div className="company-mgmt-modal__deps">
                  <h3 className="company-mgmt-modal__deps-title">
                    Associated Records Found ({dependencyReport.totalBlockingRecords})
                  </h3>
                  <ul className="company-mgmt-modal__deps-list">
                    {dependencyReport.dependencies.map((dep) => (
                      <li key={dep.key}>
                        <span>
                          <strong>{dep.label}</strong>
                          <small>{dep.category}</small>
                        </span>
                        <span className="company-mgmt-modal__dep-count">{dep.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {dependencyReport.hasAmbiguousOwnership &&
                dependencyReport.ambiguousCollections?.length > 0 && (
                  <div className="company-mgmt-modal__alert" role="alert">
                    <AlertTriangle size={18} />
                    <div>
                      <strong>Ambiguous Ownership Detected</strong>
                      <p>
                        Unlinked records without verifiable company ownership exist in:{' '}
                        {dependencyReport.ambiguousCollections
                          .map((c) => (typeof c === 'string' ? c : c?.label || c?.key || String(c)))
                          .join(', ')}
                        .
                      </p>
                    </div>
                  </div>
                )}

              <p className="company-mgmt-modal__recommendation">
                Recommended action: <strong>Deactivate</strong> this company to block new
                transactions while safely preserving all branches, financial records, and audit
                history.
              </p>
            </>
          ) : (
            <>
              <div className="company-mgmt-modal__banner company-mgmt-modal__banner--danger">
                <AlertTriangle size={20} />
                <div>
                  <strong>Permanent Deletion Warning</strong>
                  <p>
                    No blocking business records, branches, or transactions were found for this
                    company. Deleting it permanently removes the company record and cannot be
                    undone.
                  </p>
                </div>
              </div>

              <dl className="company-mgmt-modal__summary">
                <div>
                  <dt>Company Name</dt>
                  <dd>{company.name}</dd>
                </div>
                <div>
                  <dt>Company Code</dt>
                  <dd className="company-mgmt-modal__mono">{company.code}</dd>
                </div>
              </dl>

              {dependencyReport.autoCleanupItems?.length > 0 && (
                <p className="company-mgmt-modal__hint">
                  Note: Untouched default document settings automatically initialized with this
                  company will also be removed.
                </p>
              )}

              <InputField
                label={`Type "${company.code}" to confirm permanent deletion`}
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                placeholder={company.code}
                helperText="Enter the exact company code (case-insensitive) to enable Delete Company."
                autoFocus
                disabled={deleting}
              />
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

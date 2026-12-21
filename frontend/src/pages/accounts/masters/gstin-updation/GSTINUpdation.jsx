import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Info, RotateCcw, Search } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormSection,
  InputField,
  MasterPageHeader,
  SearchableDropdown,
  StatusBadge,
} from '../../../../components';
import { ACCOUNT_CATEGORIES } from '../../../../services/accountService';
import { gstinUpdateService } from '../../../../services/gstinUpdateService';
import { getAccountingTodayISO } from '../../../../utils/accountingDateUtils';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { isValidGSTIN } from '../../../../utils/validators';
import './GSTINUpdation.css';

export function GSTINUpdation() {
  const { selectedCompany, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');

  const [gstin, setGstin] = useState('');
  const [hsnSac, setHsnSac] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => getAccountingTodayISO());
  const [remarks, setRemarks] = useState('');
  const [demoPreview, setDemoPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    gstinUpdateService
      .getEligibleAccounts({
        companyId,
        branchId: branchFilter,
        accountCategory: categoryFilter,
      })
      .then((list) => {
        if (active) setAccounts(list);
      });
    return () => {
      active = false;
    };
  }, [companyId, branchFilter, categoryFilter, reloadTick]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || null,
    [accounts, selectedAccountId]
  );

  const handleSelectAccount = (accountId) => {
    setSelectedAccountId(accountId);
    const acc = accounts.find((a) => a.id === accountId);
    setGstin(acc?.gstin || '');
    setHsnSac(acc?.hsnSac || '');
    setDemoPreview(null);
    setErrors({});
  };

  const handleDemoLookup = async () => {
    try {
      const result = await gstinUpdateService.getDemoGstDetails(gstin);
      setDemoPreview(result);
      setErrors((prev) => ({ ...prev, gstin: '' }));
    } catch (err) {
      setDemoPreview(null);
      setErrors((prev) => ({ ...prev, gstin: err.message }));
    }
  };

  const handleValidateAndConfirm = (e) => {
    e.preventDefault();
    const next = {};
    if (!selectedAccountId) next.account = 'Please select an account first.';
    const clean = gstin.trim().toUpperCase();
    if (!clean) {
      next.gstin = 'GSTIN is required.';
    } else if (!isValidGSTIN(clean)) {
      next.gstin = 'Invalid GSTIN format. Expected 15 characters (e.g., 37AABCS1122D1Z1).';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setConfirmOpen(true);
  };

  const handleApplyUpdate = async () => {
    setSaving(true);
    try {
      await gstinUpdateService.updateGSTIN({
        accountId: selectedAccountId,
        gstin,
        hsnSac,
        effectiveDate,
        remarks,
      });
      addToast({
        type: 'success',
        title: 'GSTIN Updated',
        message: `Updated GSTIN & HSN/SAC for ${selectedAccount?.name}. Audit history logged.`,
      });
      setRemarks('');
      setConfirmOpen(false);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Update Failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (selectedAccount) {
      setGstin(selectedAccount.gstin || '');
      setHsnSac(selectedAccount.hsnSac || '');
    } else {
      setGstin('');
      setHsnSac('');
    }
    setDemoPreview(null);
    setErrors({});
  };

  return (
    <div className="screen-gstin">
      <MasterPageHeader
        title="GSTIN Updation Utility"
        description="Quickly locate a ledger account by branch or category and update its GSTIN and HSN/SAC details."
        docRef="Doc p.30"
        extraActions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/accounts/masters/gstin-history')}
            >
              Update History
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/accounts/masters/accounts')}
            >
              Back to Accounts
            </Button>
          </div>
        }
      />

      <FormSection
        title="1. Select Target Account"
        subtitle="Filter by Branch and Account Category, then pick the account record to update."
      >
        <div className="screen-gstin__filters">
          <label className="screen-gstin__field">
            <span className="screen-gstin__label">Branch Filter</span>
            <select
              className="screen-gstin__select"
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setSelectedAccountId('');
              }}
            >
              <option value="ALL">All Branches</option>
              {companyBranches.map((b) => (
                <option key={b.id} value={getBranchOperationalKey(b)}>
                  {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="screen-gstin__field">
            <span className="screen-gstin__label">Account Category</span>
            <select
              className="screen-gstin__select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setSelectedAccountId('');
              }}
            >
              <option value="">All Categories</option>
              {ACCOUNT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <div className="screen-gstin__acc-select">
            <SearchableDropdown
              label="Account Name"
              options={accounts.map((a) => ({
                value: a.id,
                label: a.name,
                meta: `${a.code} · ${a.gstin || 'No GSTIN'}`,
              }))}
              value={selectedAccountId}
              onChange={handleSelectAccount}
              placeholder="Search and select an account..."
              error={errors.account}
              required
            />
          </div>
        </div>
      </FormSection>

      <form onSubmit={handleValidateAndConfirm} noValidate>
        <FormSection
          title="2. Existing Tax Profile & GSTIN Updation"
          subtitle="Updates write directly to the underlying Account Master record."
          badge={selectedAccount ? selectedAccount.code : 'Select Account'}
        >
          {selectedAccount ? (
            <>
              <div className="screen-gstin__snapshot">
                <div>
                  <span>Account Name</span>
                  <strong>{selectedAccount.name}</strong>
                </div>
                <div>
                  <span>Group / Category</span>
                  <strong>
                    {selectedAccount.accountGroupName} ({selectedAccount.accountCategory})
                  </strong>
                </div>
                <div>
                  <span>Existing GSTIN</span>
                  <strong className="screen-gstin__mono">
                    {selectedAccount.gstin || 'Unregistered / Blank'}
                  </strong>
                </div>
                <div>
                  <span>Status</span>
                  <StatusBadge status={selectedAccount.status} />
                </div>
              </div>

              <div className="screen-gstin__edit-grid">
                <div className="screen-gstin__gstin-row">
                  <InputField
                    label="New GSTIN"
                    value={gstin}
                    onChange={(e) => {
                      setGstin(e.target.value.toUpperCase());
                      setDemoPreview(null);
                      if (errors.gstin) setErrors((p) => ({ ...p, gstin: '' }));
                    }}
                    placeholder="15-character GSTIN (e.g., 37AABCS1122D1Z1)"
                    error={errors.gstin}
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    icon={Search}
                    onClick={handleDemoLookup}
                    className="screen-gstin__demo-btn"
                  >
                    Get GST (Demo)
                  </Button>
                </div>

                <InputField
                  label="HSN / SAC Code"
                  value={hsnSac}
                  onChange={(e) => setHsnSac(e.target.value)}
                  placeholder="e.g., 998361"
                />

                <DatePicker
                  label="Effective Date"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                />

                <InputField
                  label="Audit Remarks"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Reason / GST certificate verification note..."
                />
              </div>

              {demoPreview ? (
                <div className="screen-gstin__demo-card">
                  <div className="screen-gstin__demo-title">
                    <Info size={16} />
                    <span>Demonstration GST Parse Preview (Local Format Check Only)</span>
                  </div>
                  <div className="screen-gstin__demo-grid">
                    <span>
                      GSTIN: <strong>{demoPreview.gstin}</strong>
                    </span>
                    <span>
                      State Code: <strong>{demoPreview.stateCode}</strong>
                    </span>
                    <span>
                      Embedded PAN: <strong>{demoPreview.pan}</strong>
                    </span>
                  </div>
                  <p className="screen-gstin__demo-note">{demoPreview.note}</p>
                </div>
              ) : null}

              <div className="screen-gstin__actions">
                <Button
                  type="button"
                  variant="ghost"
                  icon={RotateCcw}
                  onClick={handleReset}
                >
                  Reset
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  icon={ExternalLink}
                  onClick={() => navigate(`/accounts/masters/accounts/${selectedAccount.id}`)}
                >
                  Open Account Details
                </Button>
                <Button type="submit" variant="primary" icon={CheckCircle2} loading={saving}>
                  Update GSTIN
                </Button>
              </div>
            </>
          ) : (
            <div className="screen-gstin__empty">
              Select an account above to view its existing tax profile and update its GSTIN / HSN-SAC.
            </div>
          )}
        </FormSection>
      </form>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleApplyUpdate}
        title="Confirm GSTIN Update"
        message={`Update GSTIN for "${selectedAccount?.name}" from "${
          selectedAccount?.gstin || 'Blank'
        }" to "${gstin.trim().toUpperCase()}"?`}
        confirmLabel="Update GSTIN"
        tone="primary"
      />
    </div>
  );
}

export default GSTINUpdation;

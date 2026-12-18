import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  DataTable,
  DatePicker,
  InputField,
  SearchableDropdown,
} from '../../../../components';
import { ACCOUNT_CATEGORIES } from '../../../../services/accountService';
import { gstinUpdateService } from '../../../../services/gstinUpdateService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { formatDateDDMMYYYY } from '../../../../utils/dateUtils';
import { useCompany } from '../../../../hooks/useCompany';
import './GSTINUpdateHistory.css';

export function GSTINUpdateHistory() {
  const navigate = useNavigate();
  const { selectedCompany, companyBranches } = useCompany();
  const companyId = selectedCompany?.id || '';

  const [branchId, setBranchId] = useState('ALL');
  const [entityType, setEntityType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    gstinUpdateService
      .getGSTINUpdateHistory({ companyId, branchId, entityType, fromDate, toDate, search })
      .then((res) => {
        if (active) setRows(res);
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, entityType, fromDate, toDate, search]);

  const columns = [
    { key: 'entityName', header: 'Account / Entity Name', render: (_, r) => <strong>{r.entityName}</strong> },
    { key: 'entityType', header: 'Category' },
    { key: 'previousGstin', header: 'Previous GSTIN' },
    { key: 'updatedGstin', header: 'Updated GSTIN', render: (_, r) => <strong>{r.updatedGstin}</strong> },
    { key: 'hsnSac', header: 'HSN/SAC' },
    { key: 'effectiveDate', header: 'Effective Date', render: (_, r) => formatDateDDMMYYYY(r.effectiveDate) },
    { key: 'updatedBy', header: 'Updated By' },
    { key: 'remarks', header: 'Remarks' },
  ];

  return (
    <div className="screen-acc-gstin-hist">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'Masters', to: '/accounts/masters' },
          { label: 'GSTIN Updation', to: '/accounts/masters/gstin-updation' },
          { label: 'Update History' },
        ]}
      />

      <div className="screen-acc-gstin-hist__head">
        <div>
          <h1>GSTIN Update Audit History</h1>
        </div>
        <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/accounts/masters/gstin-updation')}>
          Back to GSTIN Updation
        </Button>
      </div>

      <div className="screen-acc-gstin-hist__filters">
        <SearchableDropdown
          label="Branch"
          clearable={false}
          options={[
            { value: 'ALL', label: 'All Branches' },
            ...companyBranches.map((b) => ({
              value: getBranchOperationalKey(b),
              label:
                b.status === 'Inactive' ? `${b.name} (${b.code}) [Inactive]` : `${b.name} (${b.code})`,
            })),
          ]}
          value={branchId}
          onChange={(v) => setBranchId(v || 'ALL')}
        />
        <SearchableDropdown
          label="Category"
          clearable={false}
          options={[{ value: '', label: 'All Categories' }, ...ACCOUNT_CATEGORIES.map((c) => ({ value: c, label: c }))]}
          value={entityType}
          onChange={(v) => setEntityType(v || '')}
        />
        <DatePicker label="From Effective Date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        <DatePicker label="To Effective Date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        <InputField
          label="Search Entity / GSTIN"
          icon={Search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Name or 15-char GSTIN..."
        />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        rowKey="id"
        emptyMessage="No GSTIN update history entries recorded yet."
      />
    </div>
  );
}

export default GSTINUpdateHistory;

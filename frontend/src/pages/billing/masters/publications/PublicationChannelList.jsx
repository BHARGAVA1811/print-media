import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ConfirmDialog,
  MasterDataTable,
  MasterFilters,
  MasterPageHeader,
  SearchableDropdown,
  StatusBadge,
} from '../../../../components';
import { billingMasterGatewayService } from '../../../../services/billingMasterGatewayService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { exportRowsToCsv } from '../../../../utils/exportCsv';
import './PublicationChannelList.css';

export function PublicationChannelList() {
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const [records, setRecords] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [mediaFilter, setMediaFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterGatewayService.publications.getAll({ companyId }),
      billingMasterGatewayService.getSupplierAccounts({ companyId, includeInactive: true }),
    ])
      .then(([pubs, sups]) => {
        if (!active) return;
        setRecords(pubs);
        setSuppliers(sups);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Publications / Channels.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId, reloadTick]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (mediaFilter && r.mediaType !== mediaFilter) return false;
      if (supplierFilter && r.supplierId !== supplierFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.supplierName.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, mediaFilter, supplierFilter, statusFilter]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'Publication / Channel Name', sortable: true },
    { key: 'supplierName', header: 'Publisher / Media Company', sortable: true },
    { key: 'mediaType', header: 'Media Type', sortable: true },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  const handleToggleStatus = async (row) => {
    const updated = await billingMasterGatewayService.publications.toggleStatus(row.id);
    if (updated) {
      addToast({
        type: 'info',
        title: `Record ${updated.status}`,
        message: `${updated.name} is now ${updated.status}.`,
      });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await billingMasterGatewayService.publications.remove(deleteTarget.id);
      addToast({
        type: 'success',
        title: 'Deleted',
        message: `${deleteTarget.name} was removed.`,
      });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Cannot Delete Record',
        message: err.message,
      });
      setDeleteTarget(null);
    }
  };

  const handleExport = () => {
    exportRowsToCsv('publications-channels.csv', columns, filtered);
    addToast({ type: 'success', title: 'CSV Exported', message: `${filtered.length} record(s) exported.` });
  };

  return (
    <div className="screen-pub-list">
      <MasterPageHeader
        title="Publication / Channel Master"
        description="Manage Print Media Publications and Electronic Media Channels linked to supplier accounts."
        docRef="Doc p.16–17"
        addLabel="Add Publication / Channel"
        onAddNew={() => navigate('/billing/masters/publications/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={handleExport}
        exportDisabled={filtered.length === 0}
        loading={loading}
      />

      <MasterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search code, name, or publisher..."
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        onReset={() => {
          setSearchQuery('');
          setMediaFilter('');
          setSupplierFilter('');
          setStatusFilter('all');
        }}
      >
        <label className="ui-master-filters__select-wrap">
          <span className="ui-master-filters__label">Media Type</span>
          <select
            className="ui-master-filters__select"
            value={mediaFilter}
            onChange={(e) => setMediaFilter(e.target.value)}
          >
            <option value="">All Media Types</option>
            <option value="Print Media">Print Media</option>
            <option value="Electronic Media">Electronic Media</option>
          </select>
        </label>

        <div className="screen-pub-list__sup-filter">
          <SearchableDropdown
            label="Publisher / Media Company"
            options={suppliers.map((s) => ({ value: s.id, label: s.name, meta: s.accountCategory }))}
            value={supplierFilter}
            onChange={setSupplierFilter}
            placeholder="All Publishers / Channels..."
          />
        </div>
      </MasterFilters>

      <MasterDataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onView={(row) => navigate(`/billing/masters/publications/${row.id}`)}
        onEdit={(row) => navigate(`/billing/masters/publications/${row.id}/edit`)}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Publication / Channel"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Deletion is blocked if positions, editions, or release orders reference it.`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default PublicationChannelList;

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
import './EditionsList.css';

export function EditionsList() {
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const [records, setRecords] = useState([]);
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [mediaFilter, setMediaFilter] = useState('');
  const [pubFilter, setPubFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterGatewayService.editions.getAll({ companyId }),
      billingMasterGatewayService.publications.getAll({ companyId }),
    ])
      .then(([editionList, pubList]) => {
        if (!active) return;
        setRecords(editionList);
        setPublications(pubList);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Editions / Programmes.');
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
      if (pubFilter && r.publicationId !== pubFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.publicationName.toLowerCase().includes(q) ||
        r.supplierName.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, mediaFilter, pubFilter, statusFilter]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'Edition / Programme Name', sortable: true },
    { key: 'supplierName', header: 'Publisher / Media Company', sortable: true },
    { key: 'publicationName', header: 'Publication / Channel', sortable: true },
    { key: 'mediaType', header: 'Media Type', sortable: true },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  const handleToggleStatus = async (row) => {
    const updated = await billingMasterGatewayService.editions.toggleStatus(row.id);
    if (updated) {
      addToast({ type: 'info', title: `Record ${updated.status}`, message: updated.name });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await billingMasterGatewayService.editions.remove(deleteTarget.id);
      addToast({ type: 'success', title: 'Deleted', message: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="screen-edt-list">
      <MasterPageHeader
        title="Editions / Programmes Master"
        description="Manage regional newspaper Editions (Print Media) and broadcast Programmes (Electronic Media)."
        docRef="Doc p.17"
        addLabel="Add Edition / Programme"
        onAddNew={() => navigate('/billing/masters/editions/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() => exportRowsToCsv('editions-programmes.csv', columns, filtered)}
        exportDisabled={filtered.length === 0}
        loading={loading}
      />

      <MasterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search code, edition/programme, or publication..."
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        onReset={() => {
          setSearchQuery('');
          setMediaFilter('');
          setPubFilter('');
          setStatusFilter('all');
        }}
      >
        <label className="ui-master-filters__select-wrap">
          <span className="ui-master-filters__label">Media Type</span>
          <select
            className="ui-master-filters__select"
            value={mediaFilter}
            onChange={(e) => {
              setMediaFilter(e.target.value);
              setPubFilter('');
            }}
          >
            <option value="">All Media Types</option>
            <option value="Print Media">Print Media</option>
            <option value="Electronic Media">Electronic Media</option>
          </select>
        </label>

        <div className="screen-edt-list__pub-filter">
          <SearchableDropdown
            label="Publication / Channel"
            options={publications
              .filter((p) => !mediaFilter || p.mediaType === mediaFilter)
              .map((p) => ({ value: p.id, label: p.name, meta: p.code }))}
            value={pubFilter}
            onChange={setPubFilter}
            placeholder="All Publications / Channels..."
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
        onView={(row) => navigate(`/billing/masters/editions/${row.id}`)}
        onEdit={(row) => navigate(`/billing/masters/editions/${row.id}/edit`)}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Edition / Programme"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default EditionsList;

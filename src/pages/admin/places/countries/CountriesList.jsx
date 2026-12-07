import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ConfirmDialog,
  MasterDataTable,
  MasterFilters,
  MasterPageHeader,
  StatusBadge,
} from '../../../../components';
import { locationService } from '../../../../services/locationService';
import { useToast } from '../../../../hooks/useToast';
import { exportRowsToCsv } from '../../../../utils/exportCsv';
import './CountriesList.css';

export function CountriesList() {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    locationService
      .getCountries()
      .then((list) => {
        if (!active) return;
        setRecords(list);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Countries.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q);
    });
  }, [records, searchQuery, statusFilter]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'Country Name', sortable: true },
    { key: 'stateCount', header: 'States', sortable: true },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  const handleToggleStatus = async (row) => {
    const updated = await locationService.toggleStatus('countries', row.id);
    if (updated) {
      addToast({ type: 'info', title: `Country ${updated.status}`, message: updated.name });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await locationService.deleteCountry(deleteTarget.id);
      addToast({ type: 'success', title: 'Deleted', message: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="screen-ctr-list">
      <MasterPageHeader
        title="Countries Master"
        description="Manage top-level country records linked across states and party addresses."
        docRef="Doc p.31"
        addLabel="Add Country"
        onAddNew={() => navigate('/admin/places/countries/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() => exportRowsToCsv('countries.csv', columns, filtered)}
        exportDisabled={filtered.length === 0}
        loading={loading}
      />

      <MasterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search country code or name..."
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        onReset={() => {
          setSearchQuery('');
          setStatusFilter('all');
        }}
      />

      <MasterDataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onView={(row) => navigate(`/admin/places/countries/${row.id}`)}
        onEdit={(row) => navigate(`/admin/places/countries/${row.id}/edit`)}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Country"
        message={`Delete "${deleteTarget?.name}"? Deletion is blocked if states or accounts reference it.`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default CountriesList;

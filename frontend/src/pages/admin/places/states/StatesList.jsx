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
import { locationService } from '../../../../services/locationService';
import { useToast } from '../../../../hooks/useToast';
import { exportRowsToCsv } from '../../../../utils/exportCsv';
import './StatesList.css';

export function StatesList() {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [records, setRecords] = useState([]);
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([locationService.getStates(), locationService.getCountries()])
      .then(([stList, ctrList]) => {
        if (!active) return;
        setRecords(stList);
        setCountries(ctrList);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load States.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (countryFilter && r.countryId !== countryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.countryName.toLowerCase().includes(q) ||
        (r.gstStateCode || '').toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, countryFilter, statusFilter]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'State Name', sortable: true },
    { key: 'countryName', header: 'Country', sortable: true },
    {
      key: 'gstStateCode',
      header: 'GST State Code',
      sortable: true,
      render: (v) => v || '—',
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  const handleToggleStatus = async (row) => {
    const updated = await locationService.toggleStatus('states', row.id);
    if (updated) {
      addToast({ type: 'info', title: `State ${updated.status}`, message: updated.name });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await locationService.deleteState(deleteTarget.id);
      addToast({ type: 'success', title: 'Deleted', message: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="screen-st-list">
      <MasterPageHeader
        title="States Master"
        description="Manage states/provinces linked to countries, including optional GST State Codes."
        docRef="Doc p.33–34"
        addLabel="Add State"
        onAddNew={() => navigate('/admin/places/states/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() => exportRowsToCsv('states.csv', columns, filtered)}
        exportDisabled={filtered.length === 0}
        loading={loading}
      />

      <MasterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search state code, name, or GST code..."
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        onReset={() => {
          setSearchQuery('');
          setCountryFilter('');
          setStatusFilter('all');
        }}
      >
        <div className="screen-st-list__filter">
          <SearchableDropdown
            label="Country"
            options={countries.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={countryFilter}
            onChange={setCountryFilter}
            placeholder="All Countries..."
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
        onView={(row) => navigate(`/admin/places/states/${row.id}`)}
        onEdit={(row) => navigate(`/admin/places/states/${row.id}/edit`)}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete State"
        message={`Delete "${deleteTarget?.name}"? Deletion is blocked if districts or accounts reference it.`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default StatesList;

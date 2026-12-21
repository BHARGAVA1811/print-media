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
import './AreasList.css';

export function AreasList() {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [records, setRecords] = useState([]);
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([locationService.getAreas(), locationService.getCities()])
      .then(([areList, ctyList]) => {
        if (!active) return;
        setRecords(areList);
        setCities(ctyList);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Areas.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (cityFilter && r.cityId !== cityFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.pinCode || '').toLowerCase().includes(q) ||
        r.cityName.toLowerCase().includes(q) ||
        r.districtName.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, cityFilter, statusFilter]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'Area / Locality Name', sortable: true },
    {
      key: 'pinCode',
      header: 'PIN Code',
      sortable: true,
      render: (v) => v || '—',
    },
    { key: 'cityName', header: 'City', sortable: true },
    { key: 'districtName', header: 'District', sortable: true },
    { key: 'stateName', header: 'State', sortable: true },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  const handleToggleStatus = async (row) => {
    const updated = await locationService.toggleStatus('areas', row.id);
    if (updated) {
      addToast({ type: 'info', title: `Area ${updated.status}`, message: updated.name });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await locationService.deleteArea(deleteTarget.id);
      addToast({ type: 'success', title: 'Deleted', message: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="screen-are-list">
      <MasterPageHeader
        title="Areas / Localities Master"
        description="Manage sub-city localities and PIN codes (proposed modern UI replacing legacy p.33 HTTP 404 screen)."
        docRef="Doc p.33 (Proposed)"
        addLabel="Add Area"
        onAddNew={() => navigate('/admin/places/areas/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() => exportRowsToCsv('areas.csv', columns, filtered)}
        exportDisabled={filtered.length === 0}
        loading={loading}
      />

      <MasterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search area, PIN code, city, or district..."
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        onReset={() => {
          setSearchQuery('');
          setCityFilter('');
          setStatusFilter('all');
        }}
      >
        <div className="screen-are-list__filter">
          <SearchableDropdown
            label="City"
            options={cities.map((c) => ({
              value: c.id,
              label: c.name,
              meta: `${c.districtName} · ${c.pinCode || c.code}`,
            }))}
            value={cityFilter}
            onChange={setCityFilter}
            placeholder="All Cities..."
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
        onView={(row) => navigate(`/admin/places/areas/${row.id}`)}
        onEdit={(row) => navigate(`/admin/places/areas/${row.id}/edit`)}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Area"
        message={`Delete "${deleteTarget?.name}"? Deletion is blocked if accounts reference it.`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default AreasList;

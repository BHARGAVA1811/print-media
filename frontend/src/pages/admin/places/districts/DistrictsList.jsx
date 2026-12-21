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
import './DistrictsList.css';

export function DistrictsList() {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [records, setRecords] = useState([]);
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      locationService.getDistricts(),
      locationService.getCountries(),
      locationService.getStates(),
    ])
      .then(([dstList, ctrList, stList]) => {
        if (!active) return;
        setRecords(dstList);
        setCountries(ctrList);
        setStates(stList);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Districts.');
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
      if (stateFilter && r.stateId !== stateFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.stateName.toLowerCase().includes(q) ||
        r.countryName.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, countryFilter, stateFilter, statusFilter]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'District Name', sortable: true },
    { key: 'stateName', header: 'State', sortable: true },
    { key: 'countryName', header: 'Country', sortable: true },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  const handleToggleStatus = async (row) => {
    const updated = await locationService.toggleStatus('districts', row.id);
    if (updated) {
      addToast({ type: 'info', title: `District ${updated.status}`, message: updated.name });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await locationService.deleteDistrict(deleteTarget.id);
      addToast({ type: 'success', title: 'Deleted', message: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="screen-dst-list">
      <MasterPageHeader
        title="Districts Master"
        description="Manage districts organized under countries and states."
        docRef="Doc p.32"
        addLabel="Add District"
        onAddNew={() => navigate('/admin/places/districts/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() => exportRowsToCsv('districts.csv', columns, filtered)}
        exportDisabled={filtered.length === 0}
        loading={loading}
      />

      <MasterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search district, state, or country..."
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        onReset={() => {
          setSearchQuery('');
          setCountryFilter('');
          setStateFilter('');
          setStatusFilter('all');
        }}
      >
        <div className="screen-dst-list__filter">
          <SearchableDropdown
            label="Country"
            options={countries.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={countryFilter}
            onChange={(val) => {
              setCountryFilter(val);
              setStateFilter('');
            }}
            placeholder="All Countries..."
          />
        </div>
        <div className="screen-dst-list__filter">
          <SearchableDropdown
            label="State"
            options={states
              .filter((s) => !countryFilter || s.countryId === countryFilter)
              .map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={stateFilter}
            onChange={setStateFilter}
            placeholder="All States..."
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
        onView={(row) => navigate(`/admin/places/districts/${row.id}`)}
        onEdit={(row) => navigate(`/admin/places/districts/${row.id}/edit`)}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete District"
        message={`Delete "${deleteTarget?.name}"? Deletion is blocked if cities or accounts reference it.`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default DistrictsList;

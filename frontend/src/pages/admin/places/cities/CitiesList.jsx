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
import './CitiesList.css';

export function CitiesList() {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [records, setRecords] = useState([]);
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      locationService.getCities(),
      locationService.getCountries(),
      locationService.getStates(),
      locationService.getDistricts(),
    ])
      .then(([ctyList, ctrList, stList, dstList]) => {
        if (!active) return;
        setRecords(ctyList);
        setCountries(ctrList);
        setStates(stList);
        setDistricts(dstList);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Cities.');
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
      if (districtFilter && r.districtId !== districtFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.pinCode || '').toLowerCase().includes(q) ||
        r.districtName.toLowerCase().includes(q) ||
        r.stateName.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, countryFilter, stateFilter, districtFilter, statusFilter]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'City Name', sortable: true },
    {
      key: 'pinCode',
      header: 'PIN Code',
      sortable: true,
      render: (v) => v || '—',
    },
    { key: 'districtName', header: 'District', sortable: true },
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
    const updated = await locationService.toggleStatus('cities', row.id);
    if (updated) {
      addToast({ type: 'info', title: `City ${updated.status}`, message: updated.name });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await locationService.deleteCity(deleteTarget.id);
      addToast({ type: 'success', title: 'Deleted', message: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="screen-cty-list">
      <MasterPageHeader
        title="Cities Master"
        description="Manage cities and default postal PIN codes mapped to Country → State → District."
        docRef="Doc p.34–35"
        addLabel="Add City"
        onAddNew={() => navigate('/admin/places/cities/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() => exportRowsToCsv('cities.csv', columns, filtered)}
        exportDisabled={filtered.length === 0}
        loading={loading}
      />

      <MasterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search city, PIN, district, or state..."
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        onReset={() => {
          setSearchQuery('');
          setCountryFilter('');
          setStateFilter('');
          setDistrictFilter('');
          setStatusFilter('all');
        }}
      >
        <div className="screen-cty-list__filter">
          <SearchableDropdown
            label="Country"
            options={countries.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={countryFilter}
            onChange={(val) => {
              setCountryFilter(val);
              setStateFilter('');
              setDistrictFilter('');
            }}
            placeholder="All Countries..."
          />
        </div>
        <div className="screen-cty-list__filter">
          <SearchableDropdown
            label="State"
            options={states
              .filter((s) => !countryFilter || s.countryId === countryFilter)
              .map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={stateFilter}
            onChange={(val) => {
              setStateFilter(val);
              setDistrictFilter('');
            }}
            placeholder="All States..."
          />
        </div>
        <div className="screen-cty-list__filter">
          <SearchableDropdown
            label="District"
            options={districts
              .filter((d) => (!countryFilter || d.countryId === countryFilter) && (!stateFilter || d.stateId === stateFilter))
              .map((d) => ({ value: d.id, label: d.name, meta: d.code }))}
            value={districtFilter}
            onChange={setDistrictFilter}
            placeholder="All Districts..."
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
        onView={(row) => navigate(`/admin/places/cities/${row.id}`)}
        onEdit={(row) => navigate(`/admin/places/cities/${row.id}/edit`)}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete City"
        message={`Delete "${deleteTarget?.name}"? Deletion is blocked if areas or accounts reference it.`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default CitiesList;

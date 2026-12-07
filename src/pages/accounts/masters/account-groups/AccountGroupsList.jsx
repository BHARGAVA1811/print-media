import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Edit2, Eye, FolderTree, List } from 'lucide-react';
import {
  ConfirmDialog,
  MasterDataTable,
  MasterFilters,
  MasterPageHeader,
  StatusBadge,
} from '../../../../components';
import { accountGroupService } from '../../../../services/accountGroupService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { exportRowsToCsv } from '../../../../utils/exportCsv';
import './AccountGroupsList.css';

function GroupTreeNode({ node, level = 0, onView, onEdit }) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div className="screen-agrp-tree__branch">
      <div
        className="screen-agrp-tree__row"
        style={{ paddingLeft: `${level * 24 + 12}px` }}
      >
        <button
          type="button"
          className="screen-agrp-tree__toggle"
          onClick={() => hasChildren && setExpanded((e) => !e)}
          aria-label={expanded ? 'Collapse group' : 'Expand group'}
          disabled={!hasChildren}
        >
          {hasChildren ? (
            expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />
          ) : (
            <span className="screen-agrp-tree__leaf-dot" />
          )}
        </button>

        <div className="screen-agrp-tree__main">
          <span className="screen-agrp-tree__code">{node.code}</span>
          <span className="screen-agrp-tree__name">{node.name}</span>
          <span className="screen-agrp-tree__cat">{node.category}</span>
          <span className="screen-agrp-tree__count">
            {node.accountCount} account{node.accountCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="screen-agrp-tree__actions">
          <StatusBadge status={node.status} />
          <button
            type="button"
            className="screen-agrp-tree__icon-btn"
            title="View"
            onClick={() => onView(node)}
          >
            <Eye size={14} />
          </button>
          <button
            type="button"
            className="screen-agrp-tree__icon-btn"
            title="Edit"
            onClick={() => onEdit(node)}
          >
            <Edit2 size={14} />
          </button>
        </div>
      </div>

      {hasChildren && expanded ? (
        <div className="screen-agrp-tree__children">
          {node.children.map((child) => (
            <GroupTreeNode
              key={child.id}
              node={child}
              level={level + 1}
              onView={onView}
              onEdit={onEdit}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AccountGroupsList() {
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const [records, setRecords] = useState([]);
  const [treeData, setTreeData] = useState([]);
  const [viewMode, setViewMode] = useState('table');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      accountGroupService.getAll({ companyId }),
      accountGroupService.getTree(companyId),
    ])
      .then(([list, tree]) => {
        if (!active) return;
        setRecords(list);
        setTreeData(tree);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Account Groups.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId, reloadTick]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (categoryFilter && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.parentName.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, categoryFilter, statusFilter]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'Group Name', sortable: true },
    { key: 'parentName', header: 'Parent Group', sortable: true },
    { key: 'category', header: 'Category', sortable: true },
    { key: 'accountOrder', header: 'Order', sortable: true },
    { key: 'accountCount', header: 'Accounts', sortable: true },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  const handleToggleStatus = async (row) => {
    const updated = await accountGroupService.toggleStatus(row.id);
    if (updated) {
      addToast({ type: 'info', title: `Group ${updated.status}`, message: updated.name });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await accountGroupService.remove(deleteTarget.id);
      addToast({ type: 'success', title: 'Deleted', message: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="screen-agrp-list">
      <MasterPageHeader
        title="Account Groups Master"
        description="Configure hierarchical chart-of-accounts groups with parent validation and account ordering."
        docRef="Doc p.29"
        addLabel="Add Account Group"
        onAddNew={() => navigate('/accounts/masters/account-groups/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() => exportRowsToCsv('account-groups.csv', columns, filtered)}
        exportDisabled={filtered.length === 0}
        loading={loading}
        extraActions={
          <div className="screen-agrp-list__view-toggle" role="group" aria-label="View mode">
            <button
              type="button"
              className={`screen-agrp-list__view-btn ${viewMode === 'table' ? 'is-active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              <List size={15} />
              <span>Table</span>
            </button>
            <button
              type="button"
              className={`screen-agrp-list__view-btn ${viewMode === 'tree' ? 'is-active' : ''}`}
              onClick={() => setViewMode('tree')}
            >
              <FolderTree size={15} />
              <span>Tree View</span>
            </button>
          </div>
        }
      />

      {viewMode === 'table' ? (
        <>
          <MasterFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search group code, name, or parent..."
            statusFilter={statusFilter}
            onStatusChange={setStatusFilter}
            onReset={() => {
              setSearchQuery('');
              setCategoryFilter('');
              setStatusFilter('all');
            }}
          >
            <label className="ui-master-filters__select-wrap">
              <span className="ui-master-filters__label">Category</span>
              <select
                className="ui-master-filters__select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                <option value="Assets">Assets</option>
                <option value="Liabilities">Liabilities</option>
                <option value="Income">Income</option>
                <option value="Expenses">Expenses</option>
              </select>
            </label>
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
            onView={(row) => navigate(`/accounts/masters/account-groups/${row.id}`)}
            onEdit={(row) => navigate(`/accounts/masters/account-groups/${row.id}/edit`)}
            onToggleStatus={handleToggleStatus}
            onDelete={setDeleteTarget}
          />
        </>
      ) : (
        <div className="screen-agrp-tree">
          <div className="screen-agrp-tree__header">
            <span>Hierarchical Group Structure ({selectedCompany?.shortName || selectedCompany?.id})</span>
            <span className="screen-agrp-tree__hint">
              Ordered by Account Order within each parent
            </span>
          </div>
          {treeData.length === 0 ? (
            <div className="screen-agrp-tree__empty">No account groups available for this company.</div>
          ) : (
            treeData.map((node) => (
              <GroupTreeNode
                key={node.id}
                node={node}
                onView={(row) => navigate(`/accounts/masters/account-groups/${row.id}`)}
                onEdit={(row) => navigate(`/accounts/masters/account-groups/${row.id}/edit`)}
              />
            ))
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Account Group"
        message={`Delete "${deleteTarget?.name}"? Deletion is blocked if sub-groups or accounts exist under it.`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default AccountGroupsList;

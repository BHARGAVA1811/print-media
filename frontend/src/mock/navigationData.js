/**
 * Centralized Navigation Hierarchy for Sidebar, Breadcrumbs & Global Screen Search.
 * Every route aligns with AppRouter.jsx and docs/requirements-matrix.md.
 */

export const SIDEBAR_NAVIGATION = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'LayoutDashboard',
    path: '/dashboard',
    module: 'Dashboard',
  },
  {
    id: 'favorites',
    label: 'Favorites',
    icon: 'Bookmark',
    path: '/favorites',
    module: 'Favorites',
  },
  {
    id: 'billing',
    label: 'Billing',
    icon: 'Receipt',
    module: 'Billing',
    requiresPermission: 'viewBilling',
    children: [
      {
        id: 'billing-order-forms',
        label: 'Order Forms',
        children: [
          { id: 'order-form-print', label: 'Print Media Order Form', path: '/billing/order-forms/print' },
          { id: 'order-form-electronic', label: 'Electronic Media Order Form', path: '/billing/order-forms/electronic' },
        ],
      },
      {
        id: 'billing-release-orders',
        label: 'Release Orders',
        children: [
          { id: 'ro-print', label: 'RO – Print Media', path: '/billing/release-orders/print' },
          { id: 'ro-electronic', label: 'RO – Electronic Media', path: '/billing/release-orders/electronic' },
          { id: 'diary-print', label: 'Diary – Print Media', path: '/billing/release-orders/diary-print' },
          { id: 'diary-electronic', label: 'Diary – Electronic Media', path: '/billing/release-orders/diary-electronic' },
          { id: 'print-ro-diary', label: 'Print RO Diary', path: '/billing/release-orders/print-ro-diary' },
          { id: 'electronic-ro-diary', label: 'Electronic RO Diary', path: '/billing/release-orders/electronic-ro-diary' },
          { id: 'electronic-ro-register', label: 'Electronic RO Register', path: '/billing/release-orders/electronic-register' },
        ],
      },
      {
        id: 'billing-client-bills',
        label: 'Client Bills',
        children: [
          { id: 'client-bill-print', label: 'Client Bill – Print Media', path: '/billing/client-bills/print' },
          { id: 'client-bill-electronic', label: 'Client Bill – Electronic Media', path: '/billing/client-bills/electronic' },
          { id: 'print-bills-clients', label: 'Print Bills for Clients', path: '/billing/client-bills/print-bills-for-client' },
          { id: 'print-client-pending', label: 'Print Client Bills Pending', path: '/billing/client-bills/print-pending' },
          { id: 'electronic-client-pending', label: 'Electronic Client Bill Pending', path: '/billing/client-bills/electronic-pending' },
        ],
      },
      {
        id: 'billing-publisher-bills',
        label: 'Publisher Bills',
        children: [
          { id: 'publisher-bill', label: 'Publisher Bill', path: '/billing/publisher-bills/print' },
          { id: 'channel-bill', label: 'Channel Bill', path: '/billing/publisher-bills/channel' },
          { id: 'print-pub-pending', label: 'Print Publisher Bills Pending', path: '/billing/publisher-bills/print-pending' },
          { id: 'elec-chan-pending', label: 'Electronic Channel Bill Pending', path: '/billing/publisher-bills/channel-pending' },
          { id: 'print-pub-register', label: 'Print Publisher Bills Register', path: '/billing/publisher-bills/print-register' },
          { id: 'elec-chan-register', label: 'Electronic Channel Bill Register', path: '/billing/publisher-bills/channel-register' },
        ],
      },
      {
        id: 'billing-recovery',
        label: 'Recovery',
        children: [
          { id: 'recovery-dashboard', label: 'Recovery Dashboard', path: '/billing/recovery/dashboard' },
          { id: 'outstanding-statement', label: 'Outstanding Statement (Ranges)', path: '/billing/recovery/outstanding-statement' },
          { id: 'client-outstanding', label: 'Client Outstanding', path: '/billing/recovery/clients' },
          { id: 'invoice-ageing-report', label: 'Invoice Ageing Report', path: '/billing/recovery/ageing-report' },
          { id: 'collection-followups', label: 'Collection Follow-ups', path: '/billing/recovery/follow-ups' },
          { id: 'collection-history', label: 'Collection History', path: '/billing/recovery/collection-history' },
        ],
      },
      {
        id: 'billing-masters',
        label: 'Billing Masters',
        children: [
          { id: 'master-pub-channel', label: 'Publication / Channel', path: '/billing/masters/publications' },
          { id: 'master-positions', label: 'Positions', path: '/billing/masters/positions' },
          { id: 'master-editions', label: 'Editions', path: '/billing/masters/editions' },
          { id: 'master-languages', label: 'Languages', path: '/billing/masters/languages' },
        ],
      },
    ],
  },
  {
    id: 'payroll',
    label: 'Payroll',
    icon: 'Users',
    module: 'Payroll',
    requiresPermission: 'viewPayroll',
    children: [
      { id: 'payroll-dashboard', label: 'Payroll Dashboard', path: '/payroll' },
      { id: 'payroll-employees', label: 'Employees', path: '/payroll/employees' },
      {
        id: 'payroll-attendance',
        label: 'Attendance',
        children: [
          { id: 'att-daily', label: 'Daily Attendance', path: '/payroll/attendance/daily' },
          { id: 'att-monthly', label: 'Monthly Matrix', path: '/payroll/attendance/monthly' },
          { id: 'att-report', label: 'Attendance Report', path: '/payroll/attendance/report' },
        ],
      },
      {
        id: 'payroll-leave',
        label: 'Leave Management',
        path: '/payroll/leave',
        children: [
          { id: 'leave-list', label: 'Leave Applications', path: '/payroll/leave/applications' },
          { id: 'leave-app', label: 'Leave Application', path: '/payroll/leave/apply' },
          { id: 'leave-approval', label: 'Leave Approval', path: '/payroll/leave/approvals' },
          { id: 'leave-balances', label: 'Leave Balances', path: '/payroll/leave/balances' },
          { id: 'leave-policies', label: 'Leave Policies', path: '/payroll/leave/policies' },
          { id: 'opt-holiday-app', label: 'Optional Holiday Application', path: '/payroll/optional-holidays/apply' },
          { id: 'opt-holiday-approval', label: 'Optional Holiday Approval', path: '/payroll/optional-holidays/approvals' },
        ],
      },
      { id: 'payroll-holidays', label: 'Holiday Calendar', path: '/payroll/holidays' },
      {
        id: 'payroll-salary',
        label: 'Salary & Payslips (Demo)',
        requiresSalaryFlag: true,
        path: '/payroll/salary/process',
        children: [
          { id: 'sal-structures', label: 'Salary Structures', path: '/payroll/salary/structures', requiresSalaryFlag: true },
          { id: 'sal-assign', label: 'Salary Assignments', path: '/payroll/salary/assignments', requiresSalaryFlag: true },
          { id: 'sal-process', label: 'Salary Processing', path: '/payroll/salary/process', requiresSalaryFlag: true },
          { id: 'sal-payslips', label: 'Employee Payslips', path: '/payroll/payslips', requiresSalaryFlag: true },
        ],
      },
      { id: 'payroll-reports', label: 'Payroll Reports', path: '/payroll/reports' },
    ],
  },
  {
    id: 'accounts',
    label: 'Accounts',
    icon: 'BookOpenCheck',
    module: 'Accounts',
    path: '/accounts',
    requiresPermission: 'viewAccounts',
    children: [
      {
        id: 'accounts-dashboard',
        label: 'Accounts Dashboard',
        path: '/accounts',
      },
      {
        id: 'accounts-vouchers',
        label: 'Vouchers',
        children: [
          { id: 'all-vouchers', label: 'All Vouchers', path: '/accounts/vouchers/all' },
          { id: 'cash-receipts', label: 'Cash Receipts', path: '/accounts/vouchers/cash-receipts' },
          { id: 'bank-deposits', label: 'Bank Deposits Entry', path: '/accounts/vouchers/bank-deposits' },
          { id: 'cash-payments', label: 'Cash Payments', path: '/accounts/vouchers/cash-payments' },
          { id: 'bank-payments', label: 'Bank Payments', path: '/accounts/vouchers/bank-payments' },
        ],
      },
      {
        id: 'accounts-reports',
        label: 'Financial Reports',
        children: [
          { id: 'bank-book', label: 'Bank Book', path: '/accounts/reports/bank-book' },
          { id: 'cash-book', label: 'Cash Book', path: '/accounts/reports/cash-book' },
          { id: 'day-book', label: 'Day Book', path: '/accounts/reports/day-book' },
          { id: 'trial-balance', label: 'Trial Balance', path: '/accounts/reports/trial-balance' },
          {
            id: 'profit-and-loss',
            label: 'Profit & Loss',
            path: '/accounts/reports/profit-and-loss',
            requiresAdvancedAccFlag: true,
          },
          {
            id: 'balance-sheet',
            label: 'Balance Sheet',
            path: '/accounts/reports/balance-sheet',
            requiresAdvancedAccFlag: true,
          },
          {
            id: 'bank-reconciliation',
            label: 'Bank Reconciliation',
            path: '/accounts/reports/bank-reconciliation',
            requiresAdvancedAccFlag: true,
          },
        ],
      },
      {
        id: 'accounts-ledgers',
        label: 'Ledgers',
        children: [
          { id: 'accounts-ledger', label: 'Accounts Ledger', path: '/accounts/ledgers/accounts-ledger' },
          { id: 'accounts-ledger-group', label: 'Accounts Ledger – Group', path: '/accounts/ledgers/group-ledger' },
        ],
      },
      {
        id: 'accounts-registers',
        label: 'Registers',
        children: [
          { id: 'gst-register-print', label: 'GST Register – Print Media', path: '/accounts/registers/gst-print-media' },
          { id: 'gst-register-elec', label: 'GST Register – Electronic Media', path: '/accounts/registers/gst-electronic-media' },
        ],
      },
      {
        id: 'accounts-masters',
        label: 'Account Masters',
        path: '/accounts/masters',
        children: [
          { id: 'account-groups', label: 'Account Groups', path: '/accounts/masters/account-groups' },
          { id: 'accounts-master', label: 'Accounts', path: '/accounts/masters/accounts' },
          { id: 'gstin-updation', label: 'GSTIN Updation', path: '/accounts/masters/gstin-updation' },
          { id: 'gstin-history', label: 'GSTIN Update History', path: '/accounts/masters/gstin-history' },
        ],
      },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    icon: 'ShieldCheck',
    module: 'Administration',
    requiresPermission: 'viewAdministration',
    children: [
      {
        id: 'admin-places',
        label: 'Places',
        requiresPermission: 'managePlaces',
        children: [
          { id: 'places-countries', label: 'Countries', path: '/admin/places/countries', requiresPermission: 'managePlaces' },
          { id: 'places-states', label: 'States', path: '/admin/places/states', requiresPermission: 'managePlaces' },
          { id: 'places-districts', label: 'Districts', path: '/admin/places/districts', requiresPermission: 'managePlaces' },
          { id: 'places-cities', label: 'Cities', path: '/admin/places/cities', requiresPermission: 'managePlaces' },
          { id: 'places-areas', label: 'Areas', path: '/admin/places/areas', requiresPermission: 'managePlaces' },
        ],
      },
      {
        id: 'admin-branches',
        label: 'Branch Master',
        path: '/admin/branches',
        requiresPermission: 'manageBranches',
      },
      {
        id: 'admin-user-management',
        label: 'User Management',
        requiresPermission: 'viewUsers',
        children: [
          { id: 'users-list', label: 'Users List', path: '/admin/users', requiresPermission: 'viewUsers' },
          { id: 'users-roles', label: 'Roles and Permissions', path: '/admin/roles', requiresPermission: 'manageRoles' },
        ],
      },
      {
        id: 'admin-doc-settings',
        label: 'Document Settings',
        path: '/settings/documents',
        requiresPermission: 'manageSettings',
      },
    ],
  },
];

function flattenNav(
  items,
  trail = [],
  moduleName = '',
  inheritedSalaryFlag = false,
  inheritedAdvAccFlag = false,
  inheritedPermission = ''
) {
  const results = [];
  for (const item of items) {
    const mod = item.module || moduleName;
    const reqSalary = inheritedSalaryFlag || Boolean(item.requiresSalaryFlag);
    const reqAdvAcc = inheritedAdvAccFlag || Boolean(item.requiresAdvancedAccFlag);
    const reqPermission = item.requiresPermission || inheritedPermission || '';
    const nextTrail = [...trail, { label: item.label, to: item.path || null }];
    if (item.path) {
      results.push({
        id: item.id,
        label: item.label,
        path: item.path,
        module: mod,
        requiresSalaryFlag: reqSalary,
        requiresAdvancedAccFlag: reqAdvAcc,
        requiresPermission: reqPermission,
        breadcrumbs: nextTrail,
      });
    }
    if (item.children) {
      results.push(
        ...flattenNav(item.children, nextTrail, mod, reqSalary, reqAdvAcc, reqPermission)
      );
    }
  }
  return results;
}

export const ALL_REGISTERED_SCREENS = flattenNav(SIDEBAR_NAVIGATION);

export function findScreenByPath(pathname) {
  const exact = ALL_REGISTERED_SCREENS.find((item) => item.path === pathname);
  if (exact) return exact;

  const prefixMatch = [...ALL_REGISTERED_SCREENS]
    .sort((a, b) => b.path.length - a.path.length)
    .find((item) => item.path !== '/' && pathname.startsWith(`${item.path}/`));

  if (!prefixMatch) return null;

  const actionLabel =
    pathname.endsWith('/new') || pathname.endsWith('/create')
      ? 'Create'
      : pathname.endsWith('/edit')
        ? 'Edit'
        : 'Details';

  return {
    ...prefixMatch,
    label: `${prefixMatch.label} — ${actionLabel}`,
    breadcrumbs: [...prefixMatch.breadcrumbs, { label: actionLabel, to: null }],
  };
}

export function findActiveAncestors(items, pathname, parents = []) {
  const exact = findExactAncestors(items, pathname, parents);
  if (exact) return exact;

  const prefixMatch = [...ALL_REGISTERED_SCREENS]
    .sort((a, b) => b.path.length - a.path.length)
    .find((item) => item.path !== '/' && pathname.startsWith(`${item.path}/`));

  return prefixMatch ? findExactAncestors(items, prefixMatch.path, parents) : null;
}

function findExactAncestors(items, pathname, parents = []) {
  for (const item of items) {
    if (item.path === pathname) {
      return parents;
    }
    if (item.children) {
      const found = findExactAncestors(item.children, pathname, [...parents, item.id]);
      if (found) return found;
    }
  }
  return null;
}

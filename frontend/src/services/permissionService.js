/**
 * Centralized Permission Evaluation Helper (Phase 13).
 * Consolidates existing module, document & workflow action permissions cleanly.
 * Note: Frontend route guards & hidden controls are UI UX convenience only;
 * production enforcement MUST be validated independently by ASP.NET Core Web API.
 */

export const MODULE_ACTIONS = [
  'view',
  'create',
  'edit',
  'delete',
  'cancel',
  'approve',
  'finalize',
  'post',
  'reverse',
  'print',
  'download',
  'export',
  'manageSettings',
  'manageCompanies',
  'viewCompany',
  'createCompany',
  'editCompany',
  'activateCompany',
  'deactivateCompany',
  'deleteCompany',
  'manageBranches',
];

export function getRolePermissionSet(user = null) {
  if (!user) {
    return Object.freeze({
      role: 'Anonymous',
      view: false,
      create: false,
      edit: false,
      delete: false,
      cancel: false,
      approve: false,
      finalize: false,
      post: false,
      reverse: false,
      print: false,
      download: false,
      export: false,
      manageSettings: false,
      manageCompanies: false,
      viewCompany: false,
      createCompany: false,
      editCompany: false,
      activateCompany: false,
      deactivateCompany: false,
      deleteCompany: false,
      manageBranches: false,
      viewInternalCommercials: false,
      viewPayroll: false,
      manageBranding: false,
      manageSignatures: false,
    });
  }

  // If future backend provides explicit granular permission array, derive cleanly from it
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    const permsSet = new Set(user.permissions.map((p) => String(p).toLowerCase()));
    const has = (k) => permsSet.has(k.toLowerCase()) || permsSet.has('*');
    const hasManageCompanies =
      has('manageCompanies') || has('createCompany') || has('manageSettings');
    return {
      role: user.role || 'User',
      view: true,
      create: has('create'),
      edit: has('edit'),
      delete: has('delete'),
      cancel: has('cancel'),
      approve: has('approve'),
      finalize: has('finalize'),
      post: has('post'),
      reverse: has('reverse'),
      print: has('print'),
      download: has('download'),
      export: has('export'),
      manageSettings: has('manageSettings'),
      manageCompanies: hasManageCompanies,
      viewCompany: has('viewCompany') || hasManageCompanies || has('view'),
      createCompany: has('createCompany') || has('manageCompanies'),
      editCompany: has('editCompany') || has('manageCompanies'),
      activateCompany: has('activateCompany') || has('manageCompanies'),
      deactivateCompany: has('deactivateCompany') || has('manageCompanies'),
      deleteCompany: has('deleteCompany') || has('manageCompanies'),
      manageBranches: has('manageBranches') || has('manageSettings'),
      viewInternalCommercials: has('viewInternalCommercials'),
      viewPayroll: has('viewPayroll'),
      manageBranding: has('manageBranding'),
      manageSignatures: has('manageSignatures'),
    };
  }

  const role = String(user.role || '').toLowerCase();
  const isAdmin = role.includes('admin') || role.includes('manager');
  const isAccountsOrBilling = role.includes('billing') || role.includes('accounts') || isAdmin;
  const isReadOnly = role === 'guest' || role === 'readonly' || role === 'viewer';

  return {
    role: user.role || 'Viewer',
    view: true,
    create: !isReadOnly,
    edit: !isReadOnly,
    delete: isAdmin,
    cancel: isAccountsOrBilling,
    approve: isAdmin,
    finalize: isAccountsOrBilling,
    post: isAccountsOrBilling,
    reverse: isAdmin || isAccountsOrBilling,
    print: !isReadOnly,
    download: !isReadOnly,
    export: !isReadOnly,
    manageSettings: isAdmin,
    manageCompanies: isAdmin,
    viewCompany: true,
    createCompany: isAdmin,
    editCompany: isAdmin,
    activateCompany: isAdmin,
    deactivateCompany: isAdmin,
    deleteCompany: isAdmin,
    manageBranches: isAdmin,
    viewInternalCommercials: isAccountsOrBilling,
    viewPayroll: isAdmin,
    manageBranding: isAdmin,
    manageSignatures: isAdmin,
  };
}

export function canPerformAction(user, action) {
  const perms = getRolePermissionSet(user);
  return Boolean(perms[action]);
}

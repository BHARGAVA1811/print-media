export const BRANCH_TYPES = ['Head Office', 'Regional Office', 'Branch Office'];

export const BRANCH_GST_STATUSES = [
  'Same as Company',
  'Separate Registration',
  'Unregistered',
];

export function getBranchOperationalKey(branch) {
  if (!branch) return '';
  return branch.legacyBranchKey || branch.id || '';
}

export function createEmptyBranch(company = null) {
  const hasCompanyGst = Boolean(company?.gstin && company?.isGstRegistered !== false);
  return {
    id: '',
    companyId: company?.id || '',
    companyName: company?.name || '',
    code: '',
    name: '',
    shortName: '',
    branchType: 'Branch Office',
    isHeadOffice: false,
    isDefault: false,
    managerName: '',
    contactPerson: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    landline: '',
    addressLine1: '',
    addressLine2: '',
    countryId: company?.countryId || 'CTR-IN',
    country: company?.countryName || 'India',
    stateId: '',
    state: '',
    stateCode: '',
    districtId: '',
    district: '',
    cityId: '',
    city: '',
    pinCode: '',
    location: '',
    gstRegistrationStatus: hasCompanyGst ? 'Same as Company' : 'Unregistered',
    gstin: hasCompanyGst ? company.gstin : '',
    pan: company?.pan || (company?.gstin ? String(company.gstin).slice(2, 12) : ''),
    openingDate: '',
    status: 'Active',
    remarks: '',
    legacyBranchKey: '',
  };
}

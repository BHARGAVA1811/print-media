// Legacy global predefined branch list retained strictly for backward-compatible
// code prefix lookups and controlled migration of existing records.
// Runtime branch lists are company-scoped and persisted dynamically in storage.
export const MOCK_BRANCHES = [
  { code: 'BHM', name: 'BHIMAVARAM' },
  { code: 'ELR', name: 'ELURU' },
  { code: 'GNT', name: 'GUNTUR' },
  { code: 'HYD', name: 'HYDERABAD' },
  { code: 'KKD', name: 'KAKINADA' },
  { code: 'KHM', name: 'KHAMMAM' },
  { code: 'NLR', name: 'NELLORE' },
  { code: 'OGL', name: 'ONGOLE' },
  { code: 'RJY', name: 'RAJAHMUNDRY' },
  { code: 'TPT', name: 'TIRUPATI' },
  { code: 'VJA', name: 'VIJAYAWADA' },
  { code: 'VSP', name: 'VISAKHAPATNAM' },
];

const LOCATION_PRESETS = {
  BHIMAVARAM: {
    code: 'BHM',
    countryId: 'CTR-IN',
    country: 'India',
    stateId: 'ST-AP',
    state: 'Andhra Pradesh',
    stateCode: '37',
    districtId: 'DST-WG',
    district: 'West Godavari',
    cityId: 'CTY-BHM',
    city: 'Bhimavaram',
    pinCode: '534201',
    location: 'Bhimavaram, Andhra Pradesh',
  },
  ELURU: {
    code: 'ELR',
    countryId: 'CTR-IN',
    country: 'India',
    stateId: 'ST-AP',
    state: 'Andhra Pradesh',
    stateCode: '37',
    districtId: 'DST-ELR',
    district: 'Eluru',
    cityId: 'CTY-ELR',
    city: 'Eluru',
    pinCode: '534001',
    location: 'Eluru, Andhra Pradesh',
  },
  GUNTUR: {
    code: 'GNT',
    countryId: 'CTR-IN',
    country: 'India',
    stateId: 'ST-AP',
    state: 'Andhra Pradesh',
    stateCode: '37',
    districtId: 'DST-GNT',
    district: 'Guntur',
    cityId: 'CTY-GNT',
    city: 'Guntur',
    pinCode: '522001',
    location: 'Guntur, Andhra Pradesh',
  },
  HYDERABAD: {
    code: 'HYD',
    countryId: 'CTR-IN',
    country: 'India',
    stateId: 'ST-TS',
    state: 'Telangana',
    stateCode: '36',
    districtId: 'DST-HYD',
    district: 'Hyderabad',
    cityId: 'CTY-HYD',
    city: 'Hyderabad',
    pinCode: '500001',
    location: 'Hyderabad, Telangana',
  },
  VIJAYAWADA: {
    code: 'VJA',
    countryId: 'CTR-IN',
    country: 'India',
    stateId: 'ST-AP',
    state: 'Andhra Pradesh',
    stateCode: '37',
    districtId: 'DST-NTR',
    district: 'NTR (Vijayawada)',
    cityId: 'CTY-VJA',
    city: 'Vijayawada',
    pinCode: '520001',
    location: 'Vijayawada, Andhra Pradesh',
  },
  VISAKHAPATNAM: {
    code: 'VSP',
    countryId: 'CTR-IN',
    country: 'India',
    stateId: 'ST-AP',
    state: 'Andhra Pradesh',
    stateCode: '37',
    districtId: 'DST-VSP',
    district: 'Visakhapatnam',
    cityId: 'CTY-VSP',
    city: 'Visakhapatnam',
    pinCode: '530001',
    location: 'Visakhapatnam, Andhra Pradesh',
  },
};

export function createSeedBranchRecord({
  companyId,
  name,
  code = '',
  branchType = 'Branch Office',
  isHeadOffice = false,
  isDefault = false,
  companyGstin = '',
  companyPan = '',
  companyStateCode = '',
  shortName = '',
  legacyBranchKey = '',
}) {
  const upperName = String(name || '').trim().toUpperCase();
  const preset = LOCATION_PRESETS[upperName] || {};
  const legacyMatch = MOCK_BRANCHES.find((b) => b.name === upperName);
  const resolvedCode = (code || preset.code || legacyMatch?.code || upperName.slice(0, 3) || 'BR').toUpperCase();
  const sameStateAsCompany = !preset.stateCode || !companyStateCode || preset.stateCode === companyStateCode;
  const gstRegistrationStatus = companyGstin && sameStateAsCompany ? 'Same as Company' : 'Unregistered';

  return {
    id: `BR-${companyId}-${resolvedCode}`,
    companyId,
    code: resolvedCode,
    name: String(name || '').trim(),
    shortName: shortName || (isHeadOffice ? `${preset.city || name} HO` : ''),
    branchType: isHeadOffice ? 'Head Office' : branchType,
    isHeadOffice: Boolean(isHeadOffice),
    isDefault: Boolean(isDefault),
    managerName: '',
    contactPerson: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    landline: '',
    addressLine1: '',
    addressLine2: '',
    countryId: preset.countryId || 'CTR-IN',
    country: preset.country || 'India',
    stateId: preset.stateId || '',
    state: preset.state || '',
    stateCode: preset.stateCode || companyStateCode || '',
    districtId: preset.districtId || '',
    district: preset.district || '',
    cityId: preset.cityId || '',
    city: preset.city || '',
    pinCode: preset.pinCode || '',
    location: preset.location || '',
    gstRegistrationStatus,
    gstin: gstRegistrationStatus === 'Same as Company' ? companyGstin : '',
    pan: companyPan || (companyGstin ? String(companyGstin).slice(2, 12) : ''),
    openingDate: '2026-04-01',
    status: 'Active',
    isActive: true,
    remarks: 'Migrated from verified company records',
    legacyBranchKey: legacyBranchKey || upperName,
    createdAt: '2026-04-01T09:00:00.000Z',
    updatedAt: '2026-04-01T09:00:00.000Z',
  };
}

/**
 * Controlled initial company-wise branch seeding strictly from verified company ownership:
 * - KCPL: BHIMAVARAM (HO, Default), VIJAYAWADA, GUNTUR, HYDERABAD, ELURU
 * - NPMP: HYDERABAD (HO, Default), BHIMAVARAM
 * - CAPA: VISAKHAPATNAM (HO, Default)
 * - DSMA: GUNTUR (HO, Default - matches DSMA.defaultBranch)
 * Ambiguous legacy branches (KAKINADA, KHAMMAM, NELLORE, ONGOLE, RAJAHMUNDRY, TIRUPATI)
 * are NOT blindly assigned to every company.
 */
export function buildInitialCompanyBranches() {
  return [
    // KCPL
    createSeedBranchRecord({
      companyId: 'KCPL',
      name: 'BHIMAVARAM',
      branchType: 'Head Office',
      isHeadOffice: true,
      isDefault: true,
      companyGstin: '37AABCK1234F1Z5',
      companyPan: 'AABCK1234F',
      companyStateCode: '37',
    }),
    createSeedBranchRecord({
      companyId: 'KCPL',
      name: 'VIJAYAWADA',
      branchType: 'Regional Office',
      companyGstin: '37AABCK1234F1Z5',
      companyPan: 'AABCK1234F',
      companyStateCode: '37',
    }),
    createSeedBranchRecord({
      companyId: 'KCPL',
      name: 'GUNTUR',
      branchType: 'Branch Office',
      companyGstin: '37AABCK1234F1Z5',
      companyPan: 'AABCK1234F',
      companyStateCode: '37',
    }),
    createSeedBranchRecord({
      companyId: 'KCPL',
      name: 'HYDERABAD',
      branchType: 'Regional Office',
      companyGstin: '37AABCK1234F1Z5',
      companyPan: 'AABCK1234F',
      companyStateCode: '37',
    }),
    createSeedBranchRecord({
      companyId: 'KCPL',
      name: 'ELURU',
      branchType: 'Branch Office',
      companyGstin: '37AABCK1234F1Z5',
      companyPan: 'AABCK1234F',
      companyStateCode: '37',
    }),

    // NPMP
    createSeedBranchRecord({
      companyId: 'NPMP',
      name: 'HYDERABAD',
      branchType: 'Head Office',
      isHeadOffice: true,
      isDefault: true,
      companyGstin: '36AABCN5678G1Z2',
      companyPan: 'AABCN5678G',
      companyStateCode: '36',
    }),
    createSeedBranchRecord({
      companyId: 'NPMP',
      name: 'BHIMAVARAM',
      branchType: 'Branch Office',
      companyGstin: '36AABCN5678G1Z2',
      companyPan: 'AABCN5678G',
      companyStateCode: '36',
    }),

    // CAPA
    createSeedBranchRecord({
      companyId: 'CAPA',
      name: 'VISAKHAPATNAM',
      branchType: 'Head Office',
      isHeadOffice: true,
      isDefault: true,
      companyGstin: '37AABCC9012H1Z8',
      companyPan: 'AABCC9012H',
      companyStateCode: '37',
    }),

    // DSMA
    createSeedBranchRecord({
      companyId: 'DSMA',
      name: 'GUNTUR',
      branchType: 'Head Office',
      isHeadOffice: true,
      isDefault: true,
      companyGstin: '37AABCD3456J1Z4',
      companyPan: 'AABCD3456J',
      companyStateCode: '37',
    }),
  ];
}


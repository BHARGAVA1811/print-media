/**
 * Relational Phase 4 Master Seed Datasets.
 * Reuses Phase 3 Company, Branch, Client (CL-*), Supplier (SUP-*), and Publication/Channel (PUB-*, CHN-*) IDs.
 * Geographic and Language masters are shared reference data; Account Groups, Accounts, Publications,
 * Positions, and Editions are company-scoped (KCPL, NPMP, CAPA).
 */

export const SEED_COUNTRIES = [
  { id: 'CTR-IN', code: 'IN', name: 'India', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'CTR-US', code: 'US', name: 'United States', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'CTR-UK', code: 'UK', name: 'United Kingdom', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'CTR-AE', code: 'AE', name: 'United Arab Emirates', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
];

export const SEED_STATES = [
  { id: 'ST-AP', code: 'AP', name: 'Andhra Pradesh', countryId: 'CTR-IN', gstStateCode: '37', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'ST-TS', code: 'TS', name: 'Telangana', countryId: 'CTR-IN', gstStateCode: '36', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'ST-TN', code: 'TN', name: 'Tamil Nadu', countryId: 'CTR-IN', gstStateCode: '33', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'ST-KA', code: 'KA', name: 'Karnataka', countryId: 'CTR-IN', gstStateCode: '29', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'ST-MH', code: 'MH', name: 'Maharashtra', countryId: 'CTR-IN', gstStateCode: '27', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'ST-KL', code: 'KL', name: 'Kerala', countryId: 'CTR-IN', gstStateCode: '32', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
  { id: 'ST-OD', code: 'OD', name: 'Odisha', countryId: 'CTR-IN', gstStateCode: '21', status: 'Active', createdAt: '2026-04-01T09:00:00Z' },
];

export const SEED_DISTRICTS = [
  { id: 'DST-WG', code: 'WG', name: 'West Godavari', countryId: 'CTR-IN', stateId: 'ST-AP', status: 'Active' },
  { id: 'DST-ELR', code: 'ELR', name: 'Eluru', countryId: 'CTR-IN', stateId: 'ST-AP', status: 'Active' },
  { id: 'DST-NTR', code: 'NTR', name: 'NTR (Vijayawada)', countryId: 'CTR-IN', stateId: 'ST-AP', status: 'Active' },
  { id: 'DST-GNT', code: 'GNT', name: 'Guntur', countryId: 'CTR-IN', stateId: 'ST-AP', status: 'Active' },
  { id: 'DST-EG', code: 'EG', name: 'East Godavari', countryId: 'CTR-IN', stateId: 'ST-AP', status: 'Active' },
  { id: 'DST-VSP', code: 'VSP', name: 'Visakhapatnam', countryId: 'CTR-IN', stateId: 'ST-AP', status: 'Active' },
  { id: 'DST-HYD', code: 'HYD', name: 'Hyderabad', countryId: 'CTR-IN', stateId: 'ST-TS', status: 'Active' },
  { id: 'DST-CHN', code: 'CHN', name: 'Chennai', countryId: 'CTR-IN', stateId: 'ST-TN', status: 'Active' },
  { id: 'DST-BLR', code: 'BLR', name: 'Bengaluru Urban', countryId: 'CTR-IN', stateId: 'ST-KA', status: 'Active' },
];

export const SEED_CITIES = [
  { id: 'CTY-BHM', code: 'BHM', name: 'Bhimavaram', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-WG', pinCode: '534201', status: 'Active' },
  { id: 'CTY-ELR', code: 'ELR', name: 'Eluru', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-ELR', pinCode: '534001', status: 'Active' },
  { id: 'CTY-VJA', code: 'VJA', name: 'Vijayawada', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-NTR', pinCode: '520001', status: 'Active' },
  { id: 'CTY-GNT', code: 'GNT', name: 'Guntur', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-GNT', pinCode: '522001', status: 'Active' },
  { id: 'CTY-RJY', code: 'RJY', name: 'Rajahmundry', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-EG', pinCode: '533101', status: 'Active' },
  { id: 'CTY-VSP', code: 'VSP', name: 'Visakhapatnam', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-VSP', pinCode: '530001', status: 'Active' },
  { id: 'CTY-HYD', code: 'HYD', name: 'Hyderabad', countryId: 'CTR-IN', stateId: 'ST-TS', districtId: 'DST-HYD', pinCode: '500001', status: 'Active' },
  { id: 'CTY-CHN', code: 'CHN', name: 'Chennai', countryId: 'CTR-IN', stateId: 'ST-TN', districtId: 'DST-CHN', pinCode: '600001', status: 'Active' },
  { id: 'CTY-BLR', code: 'BLR', name: 'Bengaluru', countryId: 'CTR-IN', stateId: 'ST-KA', districtId: 'DST-BLR', pinCode: '560001', status: 'Active' },
];

export const SEED_AREAS = [
  { id: 'ARE-01', code: 'AR-BHM-01', name: 'Juvvalapalem Road', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-WG', cityId: 'CTY-BHM', pinCode: '534202', description: 'Commercial retail hub in Bhimavaram', status: 'Active' },
  { id: 'ARE-02', code: 'AR-BHM-02', name: 'PP Road', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-WG', cityId: 'CTY-BHM', pinCode: '534201', description: 'Main market & jewellery stretch', status: 'Active' },
  { id: 'ARE-03', code: 'AR-VJA-01', name: 'Benz Circle', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-NTR', cityId: 'CTY-VJA', pinCode: '520010', description: 'Central Vijayawada commercial corridor', status: 'Active' },
  { id: 'ARE-04', code: 'AR-GNT-01', name: 'Brodipet', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-GNT', cityId: 'CTY-GNT', pinCode: '522002', description: 'Guntur business & media zone', status: 'Active' },
  { id: 'ARE-05', code: 'AR-HYD-01', name: 'Somajiguda', countryId: 'CTR-IN', stateId: 'ST-TS', districtId: 'DST-HYD', cityId: 'CTY-HYD', pinCode: '500082', description: 'Press & media headquarters district', status: 'Active' },
  { id: 'ARE-06', code: 'AR-VSP-01', name: 'Dwaraka Nagar', countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-VSP', cityId: 'CTY-VSP', pinCode: '530016', description: 'Visakhapatnam central commercial area', status: 'Active' },
];

export const SEED_LANGUAGES = [
  { id: 'LNG-01', code: 'TE', name: 'Telugu', status: 'Active' },
  { id: 'LNG-02', code: 'EN', name: 'English', status: 'Active' },
  { id: 'LNG-03', code: 'HI', name: 'Hindi', status: 'Active' },
  { id: 'LNG-04', code: 'TA', name: 'Tamil', status: 'Active' },
  { id: 'LNG-05', code: 'KN', name: 'Kannada', status: 'Active' },
  { id: 'LNG-06', code: 'ML', name: 'Malayalam', status: 'Active' },
  { id: 'LNG-07', code: 'MR', name: 'Marathi', status: 'Active' },
  { id: 'LNG-08', code: 'UR', name: 'Urdu', status: 'Active' },
  { id: 'LNG-09', code: 'BN', name: 'Bengali', status: 'Active' },
  { id: 'LNG-10', code: 'GU', name: 'Gujarati', status: 'Active' },
  { id: 'LNG-11', code: 'OR', name: 'Odia', status: 'Active' },
];

function createCompanyAccountGroups(companyId) {
  const prefix = companyId;
  return [
    { id: `${prefix}-GRP-AST`, companyId, code: 'AST-01', name: 'Assets', parentId: null, category: 'Assets', accountOrder: 1, description: 'Primary Assets root group (demo)', status: 'Active' },
    { id: `${prefix}-GRP-LIA`, companyId, code: 'LIA-02', name: 'Liabilities', parentId: null, category: 'Liabilities', accountOrder: 2, description: 'Primary Liabilities root group (demo)', status: 'Active' },
    { id: `${prefix}-GRP-INC`, companyId, code: 'INC-03', name: 'Income', parentId: null, category: 'Income', accountOrder: 3, description: 'Primary Income root group (demo)', status: 'Active' },
    { id: `${prefix}-GRP-EXP`, companyId, code: 'EXP-04', name: 'Expenses', parentId: null, category: 'Expenses', accountOrder: 4, description: 'Primary Expenses root group (demo)', status: 'Active' },
    { id: `${prefix}-GRP-CAP`, companyId, code: 'CAP-05', name: 'Capital', parentId: null, category: 'Capital', accountOrder: 5, description: 'Primary Capital root group (demo)', status: 'Active' },
    { id: `${prefix}-GRP-DEB`, companyId, code: 'AST-11', name: 'Sundry Debtors', parentId: `${prefix}-GRP-AST`, category: 'Assets', accountOrder: 11, description: 'Advertising agency client receivables', status: 'Active' },
    { id: `${prefix}-GRP-BNK`, companyId, code: 'AST-12', name: 'Bank Accounts', parentId: `${prefix}-GRP-AST`, category: 'Assets', accountOrder: 12, description: 'Current and OD bank accounts', status: 'Active' },
    { id: `${prefix}-GRP-CSH`, companyId, code: 'AST-13', name: 'Cash Accounts', parentId: `${prefix}-GRP-AST`, category: 'Assets', accountOrder: 13, description: 'Branch petty & cash-in-hand ledgers', status: 'Active' },
    { id: `${prefix}-GRP-CRD`, companyId, code: 'LIA-21', name: 'Sundry Creditors', parentId: `${prefix}-GRP-LIA`, category: 'Liabilities', accountOrder: 21, description: 'Print publishers and electronic media companies', status: 'Active' },
    { id: `${prefix}-GRP-TAX`, companyId, code: 'LIA-22', name: 'Tax Accounts', parentId: `${prefix}-GRP-LIA`, category: 'Liabilities', accountOrder: 22, description: 'CGST, SGST, IGST & TDS payable accounts', status: 'Active' },
    { id: `${prefix}-GRP-ADI`, companyId, code: 'INC-31', name: 'Advertisement Income', parentId: `${prefix}-GRP-INC`, category: 'Income', accountOrder: 31, description: 'Print and electronic ad revenue', status: 'Active' },
    { id: `${prefix}-GRP-PBE`, companyId, code: 'EXP-41', name: 'Publisher Expenses', parentId: `${prefix}-GRP-EXP`, category: 'Expenses', accountOrder: 41, description: 'Print media space purchase cost', status: 'Active' },
    { id: `${prefix}-GRP-CHE`, companyId, code: 'EXP-42', name: 'Channel Expenses', parentId: `${prefix}-GRP-EXP`, category: 'Expenses', accountOrder: 42, description: 'Electronic airtime purchase cost', status: 'Active' },
    { id: `${prefix}-GRP-ADE`, companyId, code: 'EXP-43', name: 'Administrative Expenses', parentId: `${prefix}-GRP-EXP`, category: 'Expenses', accountOrder: 43, description: 'Branch operations and overheads', status: 'Active' },
  ];
}

export const SEED_ACCOUNT_GROUPS = [
  ...createCompanyAccountGroups('KCPL'),
  ...createCompanyAccountGroups('NPMP'),
  ...createCompanyAccountGroups('CAPA'),
];

export const SEED_ACCOUNTS = [
  // KCPL Clients (reusing CL-01..CL-07 IDs from Phase 3)
  {
    id: 'CL-01', companyId: 'KCPL', code: 'ACC-CL-001', name: 'Sri Venkateswara Jewellers',
    accountGroupId: 'KCPL-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'GST',
    permissionMode: 'All', personName: 'Ramesh Rao', address1: 'Door 14-2-9, PP Road',
    address2: 'Near Clock Tower', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: 'ARE-02', pinCode: '534201',
    phone: '08816-224411', mobile: '9848011223', email: 'accounts@svjewellers.demo',
    gstin: '37AABCS1122D1Z1', panNo: 'AABCS1122D', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: 'Regular print & TV advertiser', status: 'Active',
  },
  {
    id: 'CL-02', companyId: 'KCPL', code: 'ACC-CL-002', name: 'Godavari Aqua Feeds Pvt Ltd',
    accountGroupId: 'KCPL-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'GST',
    permissionMode: 'Limited', personName: 'K. Satyanarayana', address1: 'Plot 8, Industrial Estate',
    address2: 'Juvvalapalem Road', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: 'ARE-01', pinCode: '534202',
    phone: '08816-235500', mobile: '9848122334', email: 'finance@godavariaqua.demo',
    gstin: '37AABCG2233E1Z2', panNo: 'AABCG2233E', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: true, remarks: '', status: 'Active',
  },
  {
    id: 'CL-03', companyId: 'KCPL', code: 'ACC-CL-003', name: 'Vishnu Educational Society',
    accountGroupId: 'KCPL-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'GST',
    permissionMode: 'Limited', personName: 'Dr. Prasad Varma', address1: 'Vishnupur Campus',
    address2: 'Kovvada', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: 'ARE-01', pinCode: '534202',
    phone: '08816-250888', mobile: '9440011229', email: 'admissions@vishnu.demo',
    gstin: '37AABCV3344F1Z3', panNo: 'AABCV3344F', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: 'Seasonal admissions campaigns', status: 'Active',
  },
  {
    id: 'CL-04', companyId: 'KCPL', code: 'ACC-CL-004', name: 'Delta Super Speciality Hospital',
    accountGroupId: 'KCPL-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'GST',
    permissionMode: 'All', personName: 'M. Sridhar', address1: 'Main Road, Bhimavaram',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: 'ARE-02', pinCode: '534201',
    phone: '08816-229900', mobile: '9849055667', email: 'billing@deltahospital.demo',
    gstin: '37AABCD4455G1Z4', panNo: 'AABCD4455G', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: '', status: 'Active',
  },
  {
    id: 'CL-05', companyId: 'KCPL', code: 'ACC-CL-005', name: 'Amaravathi Heart Institute',
    accountGroupId: 'KCPL-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'GST',
    permissionMode: 'Limited', personName: 'V. Narasimha', address1: 'MG Road, Benz Circle',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-NTR', cityId: 'CTY-VJA', areaId: 'ARE-03', pinCode: '520010',
    phone: '0866-2477889', mobile: '9848233445', email: 'ap@amaravathiheart.demo',
    gstin: '37AABCA5566H1Z5', panNo: 'AABCA5566H', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: '', status: 'Active',
  },
  {
    id: 'CL-06', companyId: 'KCPL', code: 'ACC-CL-006', name: 'Deccan Infrastructure Ltd',
    accountGroupId: 'KCPL-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'IGST',
    permissionMode: 'All', personName: 'Anil Reddy', address1: 'Somajiguda Circle',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-TS',
    districtId: 'DST-HYD', cityId: 'CTY-HYD', areaId: 'ARE-05', pinCode: '500082',
    phone: '040-23314455', mobile: '9849011223', email: 'corp@deccaninfra.demo',
    gstin: '36AABCD6677J1Z6', panNo: 'AABCD6677J', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: true, remarks: '', status: 'Active',
  },
  {
    id: 'CL-07', companyId: 'KCPL', code: 'ACC-CL-007', name: 'Vignan Educational Trust',
    accountGroupId: 'KCPL-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'GST',
    permissionMode: 'Limited', personName: 'S. Koteswara Rao', address1: 'Brodipet 4th Lane',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-GNT', cityId: 'CTY-GNT', areaId: 'ARE-04', pinCode: '522002',
    phone: '0863-2233445', mobile: '9848344556', email: 'pr@vignantrust.demo',
    gstin: '37AABCV7788K1Z7', panNo: 'AABCV7788K', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: false, costCentreAnalysis: false, remarks: '', status: 'Active',
  },

  // KCPL Print Publishers (reusing SUP-P1..SUP-P4)
  {
    id: 'SUP-P1', companyId: 'KCPL', code: 'ACC-PB-001', name: 'Ushodaya Enterprises Pvt Ltd',
    accountGroupId: 'KCPL-GRP-CRD', accountCategory: 'Publisher', mediaType: 'Print Media', taxType: 'GST',
    permissionMode: 'All', personName: 'K. Venkatesh', address1: 'Eenadu Complex, Somajiguda',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-TS',
    districtId: 'DST-HYD', cityId: 'CTY-HYD', areaId: 'ARE-05', pinCode: '500082',
    phone: '040-23318181', mobile: '9849100200', email: 'advt@ushodaya.demo',
    gstin: '36AAACU1234A1Z1', panNo: 'AAACU1234A', hsnSac: '998363',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: 'Eenadu Daily publisher', status: 'Active',
  },
  {
    id: 'SUP-P2', companyId: 'KCPL', code: 'ACC-PB-002', name: 'Jagati Publications Ltd',
    accountGroupId: 'KCPL-GRP-CRD', accountCategory: 'Publisher', mediaType: 'Print Media', taxType: 'GST',
    permissionMode: 'All', personName: 'P. Ravi Kumar', address1: 'Banjara Hills Road 1',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-TS',
    districtId: 'DST-HYD', cityId: 'CTY-HYD', areaId: 'ARE-05', pinCode: '500034',
    phone: '040-23357777', mobile: '9849200300', email: 'billing@jagati.demo',
    gstin: '36AAACJ5678B1Z2', panNo: 'AAACJ5678B', hsnSac: '998363',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: 'Sakshi Daily publisher', status: 'Active',
  },
  {
    id: 'SUP-P3', companyId: 'KCPL', code: 'ACC-PB-003', name: 'Aamoda Publications Pvt Ltd',
    accountGroupId: 'KCPL-GRP-CRD', accountCategory: 'Publisher', mediaType: 'Print Media', taxType: 'GST',
    permissionMode: 'All', personName: 'N. Srinivas', address1: 'Autonagar Industrial Area',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-NTR', cityId: 'CTY-VJA', areaId: 'ARE-03', pinCode: '520007',
    phone: '0866-2544111', mobile: '9848300400', email: 'space@aamoda.demo',
    gstin: '37AAACA9012C1Z3', panNo: 'AAACA9012C', hsnSac: '998363',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: 'Andhra Jyothy publisher', status: 'Active',
  },
  {
    id: 'SUP-P4', companyId: 'KCPL', code: 'ACC-PB-004', name: 'THG Publishing Pvt Ltd',
    accountGroupId: 'KCPL-GRP-CRD', accountCategory: 'Publisher', mediaType: 'Print Media', taxType: 'IGST',
    permissionMode: 'All', personName: 'R. Subramanian', address1: 'Anna Salai, Chennai',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-TN',
    districtId: 'DST-CHN', cityId: 'CTY-CHN', areaId: '', pinCode: '600002',
    phone: '044-28576300', mobile: '9840100500', email: 'ads@thgpub.demo',
    gstin: '33AAACT3456D1Z4', panNo: 'AAACT3456D', hsnSac: '998363',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: 'The Hindu publisher', status: 'Active',
  },

  // KCPL Electronic Media Companies (reusing SUP-E1..SUP-E3)
  {
    id: 'SUP-E1', companyId: 'KCPL', code: 'ACC-MC-001', name: 'Eenadu Television Pvt Ltd',
    accountGroupId: 'KCPL-GRP-CRD', accountCategory: 'Media Company', mediaType: 'Electronic Media', taxType: 'GST',
    permissionMode: 'All', personName: 'B. Murali', address1: 'Ramoji Film City Road',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-TS',
    districtId: 'DST-HYD', cityId: 'CTY-HYD', areaId: 'ARE-05', pinCode: '501512',
    phone: '040-23234567', mobile: '9849400600', email: 'sales@etv.demo',
    gstin: '36AAACE7890E1Z5', panNo: 'AAACE7890E', hsnSac: '998366',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: 'ETV Network channels', status: 'Active',
  },
  {
    id: 'SUP-E2', companyId: 'KCPL', code: 'ACC-MC-002', name: 'Associated Broadcasting Co (TV9)',
    accountGroupId: 'KCPL-GRP-CRD', accountCategory: 'Media Company', mediaType: 'Electronic Media', taxType: 'GST',
    permissionMode: 'All', personName: 'G. Kishore', address1: 'Banjara Hills Road 3',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-TS',
    districtId: 'DST-HYD', cityId: 'CTY-HYD', areaId: 'ARE-05', pinCode: '500034',
    phone: '040-23359900', mobile: '9849500700', email: 'airtime@tv9.demo',
    gstin: '36AAACA4321F1Z6', panNo: 'AAACA4321F', hsnSac: '998366',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: 'TV9 Telugu broadcast slots', status: 'Active',
  },
  {
    id: 'SUP-E3', companyId: 'KCPL', code: 'ACC-MC-003', name: 'Star Maa Network Pvt Ltd',
    accountGroupId: 'KCPL-GRP-CRD', accountCategory: 'Media Company', mediaType: 'Electronic Media', taxType: 'GST',
    permissionMode: 'All', personName: 'V. Madhavi', address1: 'Jubilee Hills Checkpost',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-TS',
    districtId: 'DST-HYD', cityId: 'CTY-HYD', areaId: 'ARE-05', pinCode: '500033',
    phone: '040-23551234', mobile: '9849600800', email: 'bookings@starmaa.demo',
    gstin: '36AAACS6543G1Z7', panNo: 'AAACS6543G', hsnSac: '998366',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: '', status: 'Active',
  },

  // Bank, Cash, Income, Expense, Tax Accounts for KCPL
  {
    id: 'ACC-BNK-01', companyId: 'KCPL', code: 'ACC-BK-001', name: 'HDFC Bank - Bhimavaram Current A/c',
    accountGroupId: 'KCPL-GRP-BNK', accountCategory: 'Bank', mediaType: '', taxType: 'Exempt',
    permissionMode: 'All', personName: 'Branch Manager', address1: 'JP Road, Bhimavaram',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: 'ARE-01', pinCode: '534202',
    phone: '08816-221100', mobile: '', email: '',
    gstin: '', panNo: '', hsnSac: '', cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: false, costCentreAnalysis: false, remarks: 'Primary operating bank account', status: 'Active',
  },
  {
    id: 'ACC-CSH-01', companyId: 'KCPL', code: 'ACC-CS-001', name: 'Main Cash Account',
    accountGroupId: 'KCPL-GRP-CSH', accountCategory: 'Cash', mediaType: '', taxType: 'Exempt',
    permissionMode: 'All', personName: 'Cashier', address1: 'HO Bhimavaram',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: 'ARE-02', pinCode: '534201',
    phone: '', mobile: '', email: '',
    gstin: '', panNo: '', hsnSac: '', cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: false, costCentreAnalysis: false, remarks: '', status: 'Active',
  },
  {
    id: 'ACC-INC-01', companyId: 'KCPL', code: 'ACC-IN-001', name: 'Print Advertisement Sales',
    accountGroupId: 'KCPL-GRP-ADI', accountCategory: 'Income', mediaType: 'Print Media', taxType: 'GST',
    permissionMode: 'All', personName: '', address1: '', address2: '', address3: '',
    countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: '', pinCode: '',
    phone: '', mobile: '', email: '', gstin: '', panNo: '', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: false, costCentreAnalysis: true, remarks: '', status: 'Active',
  },
  {
    id: 'ACC-EXP-01', companyId: 'KCPL', code: 'ACC-EX-001', name: 'Print Space Purchase A/c',
    accountGroupId: 'KCPL-GRP-PBE', accountCategory: 'Expense', mediaType: 'Print Media', taxType: 'GST',
    permissionMode: 'All', personName: '', address1: '', address2: '', address3: '',
    countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: '', pinCode: '',
    phone: '', mobile: '', email: '', gstin: '', panNo: '', hsnSac: '998363',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: false, costCentreAnalysis: true, remarks: '', status: 'Active',
  },
  {
    id: 'ACC-TAX-01', companyId: 'KCPL', code: 'ACC-TX-001', name: 'Output CGST / SGST Payable',
    accountGroupId: 'KCPL-GRP-TAX', accountCategory: 'Tax', mediaType: '', taxType: 'GST',
    permissionMode: 'All', personName: '', address1: '', address2: '', address3: '',
    countryId: 'CTR-IN', stateId: 'ST-AP', districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: '', pinCode: '',
    phone: '', mobile: '', email: '', gstin: '', panNo: '', hsnSac: '',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: false, costCentreAnalysis: false, remarks: '', status: 'Active',
  },

  // NPMP Company Accounts (Company isolation)
  {
    id: 'CL-08', companyId: 'NPMP', code: 'ACC-CL-001', name: 'Surya Silk Emporium',
    accountGroupId: 'NPMP-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'GST',
    permissionMode: 'Limited', personName: 'Lakshmi Narayana', address1: 'Main Road, Bhimavaram',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-WG', cityId: 'CTY-BHM', areaId: 'ARE-02', pinCode: '534201',
    phone: '08816-220011', mobile: '9848778899', email: 'surya@silks.demo',
    gstin: '37AABCS8899L1Z8', panNo: 'AABCS8899L', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: '', status: 'Active',
  },
  {
    id: 'NPMP-PB-01', companyId: 'NPMP', code: 'ACC-PB-001', name: 'Jagati Publications Ltd (NPMP)',
    accountGroupId: 'NPMP-GRP-CRD', accountCategory: 'Publisher', mediaType: 'Print Media', taxType: 'GST',
    permissionMode: 'All', personName: 'P. Ravi Kumar', address1: 'Banjara Hills, Hyderabad',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-TS',
    districtId: 'DST-HYD', cityId: 'CTY-HYD', areaId: 'ARE-05', pinCode: '500034',
    phone: '040-23357777', mobile: '', email: 'billing@jagati.demo',
    gstin: '36AAACJ5678B1Z2', panNo: 'AAACJ5678B', hsnSac: '998363',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: '', status: 'Active',
  },

  // CAPA Company Account
  {
    id: 'CL-10', companyId: 'CAPA', code: 'ACC-CL-001', name: 'Coastal Motors Pvt Ltd',
    accountGroupId: 'CAPA-GRP-DEB', accountCategory: 'Client', mediaType: '', taxType: 'GST',
    permissionMode: 'Limited', personName: 'Vamsi Krishna', address1: 'Dwaraka Nagar, Vizag',
    address2: '', address3: '', countryId: 'CTR-IN', stateId: 'ST-AP',
    districtId: 'DST-VSP', cityId: 'CTY-VSP', areaId: 'ARE-06', pinCode: '530016',
    phone: '0891-2745678', mobile: '9848901234', email: 'ads@coastalmotors.demo',
    gstin: '37AABCC1010N1Z0', panNo: 'AABCC1010N', hsnSac: '998361',
    cstNo: '', tinNo: '', mflNo: '', serviceTaxNo: '',
    billToBillAdjustment: true, costCentreAnalysis: false, remarks: '', status: 'Active',
  },
];

export const SEED_ACCOUNT_BRANCH_PERMISSIONS = [
  { id: 'ABP-01', companyId: 'KCPL', accountId: 'CL-02', branchId: 'BHIMAVARAM' },
  { id: 'ABP-02', companyId: 'KCPL', accountId: 'CL-02', branchId: 'ELURU' },
  { id: 'ABP-03', companyId: 'KCPL', accountId: 'CL-03', branchId: 'BHIMAVARAM' },
  { id: 'ABP-04', companyId: 'KCPL', accountId: 'CL-05', branchId: 'VIJAYAWADA' },
  { id: 'ABP-05', companyId: 'KCPL', accountId: 'CL-07', branchId: 'GUNTUR' },
  { id: 'ABP-06', companyId: 'NPMP', accountId: 'CL-08', branchId: 'BHIMAVARAM' },
  { id: 'ABP-07', companyId: 'CAPA', accountId: 'CL-10', branchId: 'VISAKHAPATNAM' },
];

export const SEED_ACCOUNT_OPENING_BALANCES = [
  { id: 'AOB-01', companyId: 'KCPL', accountId: 'CL-01', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', openingBalance: 125000, drCr: 'Dr' },
  { id: 'AOB-02', companyId: 'KCPL', accountId: 'CL-02', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', openingBalance: 84000, drCr: 'Dr' },
  { id: 'AOB-03', companyId: 'KCPL', accountId: 'CL-03', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', openingBalance: 45000, drCr: 'Dr' },
  { id: 'AOB-04', companyId: 'KCPL', accountId: 'SUP-P1', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', openingBalance: 162000, drCr: 'Cr' },
  { id: 'AOB-05', companyId: 'KCPL', accountId: 'ACC-BNK-01', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', openingBalance: 940000, drCr: 'Dr' },
  { id: 'AOB-06', companyId: 'KCPL', accountId: 'CL-01', branchId: 'BHIMAVARAM', financialYearId: '2025-2026', openingBalance: 98000, drCr: 'Dr' },
];

export const SEED_PUBLICATIONS_UNIFIED = [
  { id: 'PUB-01', companyId: 'KCPL', code: 'PUB-001', name: 'Eenadu Daily', supplierId: 'SUP-P1', mediaType: 'Print Media', description: 'Leading Telugu daily newspaper', status: 'Active' },
  { id: 'PUB-02', companyId: 'KCPL', code: 'PUB-002', name: 'Sakshi Daily', supplierId: 'SUP-P2', mediaType: 'Print Media', description: 'State-wide Telugu print daily', status: 'Active' },
  { id: 'PUB-03', companyId: 'KCPL', code: 'PUB-003', name: 'Andhra Jyothy', supplierId: 'SUP-P3', mediaType: 'Print Media', description: 'Regional print daily & Sunday supplement', status: 'Active' },
  { id: 'PUB-04', companyId: 'KCPL', code: 'PUB-004', name: 'The Hindu', supplierId: 'SUP-P4', mediaType: 'Print Media', description: 'English national daily', status: 'Active' },
  { id: 'CHN-01', companyId: 'KCPL', code: 'CHN-001', name: 'ETV Telugu', supplierId: 'SUP-E1', mediaType: 'Electronic Media', description: 'Regional Telugu general entertainment & news', status: 'Active' },
  { id: 'CHN-02', companyId: 'KCPL', code: 'CHN-002', name: 'TV9 Telugu', supplierId: 'SUP-E2', mediaType: 'Electronic Media', description: '24x7 Telugu news broadcast channel', status: 'Active' },
  { id: 'CHN-03', companyId: 'KCPL', code: 'CHN-003', name: 'Star Maa', supplierId: 'SUP-E3', mediaType: 'Electronic Media', description: 'Prime entertainment satellite channel', status: 'Active' },
  { id: 'PUB-301', companyId: 'NPMP', code: 'PUB-001', name: 'Sakshi Daily', supplierId: 'NPMP-PB-01', mediaType: 'Print Media', description: 'NPMP Telugu daily partner', status: 'Active' },
];

export const SEED_POSITIONS = [
  // Print Media positions
  { id: 'POS-01', companyId: 'KCPL', code: 'POS-001', name: 'Front Page', mediaType: 'Print Media', supplierId: 'SUP-P1', publicationId: 'PUB-01', description: 'Main sheet front page premium solus', status: 'Active' },
  { id: 'POS-02', companyId: 'KCPL', code: 'POS-002', name: 'Back Page', mediaType: 'Print Media', supplierId: 'SUP-P1', publicationId: 'PUB-01', description: 'Main sheet back page display', status: 'Active' },
  { id: 'POS-03', companyId: 'KCPL', code: 'POS-003', name: 'Page 3', mediaType: 'Print Media', supplierId: 'SUP-P2', publicationId: 'PUB-02', description: 'Page 3 high-visibility placement', status: 'Active' },
  { id: 'POS-04', companyId: 'KCPL', code: 'POS-004', name: 'Inside Page', mediaType: 'Print Media', supplierId: 'SUP-P2', publicationId: 'PUB-02', description: 'Run of paper inside page', status: 'Active' },
  { id: 'POS-05', companyId: 'KCPL', code: 'POS-005', name: 'Classified Section', mediaType: 'Print Media', supplierId: 'SUP-P3', publicationId: 'PUB-03', description: 'Classifieds & display classifieds', status: 'Active' },
  { id: 'POS-06', companyId: 'KCPL', code: 'POS-006', name: 'Full Page', mediaType: 'Print Media', supplierId: 'SUP-P4', publicationId: 'PUB-04', description: 'Full broadsheet page', status: 'Active' },
  { id: 'POS-07', companyId: 'KCPL', code: 'POS-007', name: 'Half Page', mediaType: 'Print Media', supplierId: 'SUP-P1', publicationId: 'PUB-01', description: 'Horizontal/vertical half page', status: 'Active' },
  { id: 'POS-08', companyId: 'KCPL', code: 'POS-008', name: 'Quarter Page', mediaType: 'Print Media', supplierId: 'SUP-P3', publicationId: 'PUB-03', description: 'Quarter page standard display', status: 'Active' },
  // Electronic Media spots
  { id: 'POS-09', companyId: 'KCPL', code: 'SPT-001', name: 'Prime Time', mediaType: 'Electronic Media', supplierId: 'SUP-E1', publicationId: 'CHN-01', description: '7 PM – 10 PM peak viewership slot', status: 'Active' },
  { id: 'POS-10', companyId: 'KCPL', code: 'SPT-002', name: 'Morning Slot', mediaType: 'Electronic Media', supplierId: 'SUP-E2', publicationId: 'CHN-02', description: '7 AM – 11 AM news band', status: 'Active' },
  { id: 'POS-11', companyId: 'KCPL', code: 'SPT-003', name: 'Afternoon Slot', mediaType: 'Electronic Media', supplierId: 'SUP-E1', publicationId: 'CHN-01', description: '12 PM – 4 PM daytime band', status: 'Active' },
  { id: 'POS-12', companyId: 'KCPL', code: 'SPT-004', name: 'Evening Slot', mediaType: 'Electronic Media', supplierId: 'SUP-E3', publicationId: 'CHN-03', description: '4 PM – 7 PM evening band', status: 'Active' },
  { id: 'POS-13', companyId: 'KCPL', code: 'SPT-005', name: 'News Break', mediaType: 'Electronic Media', supplierId: 'SUP-E2', publicationId: 'CHN-02', description: 'Mid-bulletin commercial break', status: 'Active' },
  { id: 'POS-14', companyId: 'KCPL', code: 'SPT-006', name: 'Programme Break', mediaType: 'Electronic Media', supplierId: 'SUP-E3', publicationId: 'CHN-03', description: 'In-programme commercial break', status: 'Active' },
];

export const SEED_EDITIONS = [
  // Print Editions
  { id: 'ED-01', companyId: 'KCPL', code: 'EDT-001', name: 'Bhimavaram Edition', mediaType: 'Print Media', supplierId: 'SUP-P1', publicationId: 'PUB-01', description: 'West Godavari & Bhimavaram district pullout', status: 'Active' },
  { id: 'ED-02', companyId: 'KCPL', code: 'EDT-002', name: 'Vijayawada Edition', mediaType: 'Print Media', supplierId: 'SUP-P1', publicationId: 'PUB-01', description: 'Krishna & NTR main edition', status: 'Active' },
  { id: 'ED-03', companyId: 'KCPL', code: 'EDT-003', name: 'Hyderabad Edition', mediaType: 'Print Media', supplierId: 'SUP-P4', publicationId: 'PUB-04', description: 'Greater Hyderabad metropolitan edition', status: 'Active' },
  { id: 'ED-04', companyId: 'KCPL', code: 'EDT-004', name: 'Visakhapatnam Edition', mediaType: 'Print Media', supplierId: 'SUP-P2', publicationId: 'PUB-02', description: 'North Coastal AP edition', status: 'Active' },
  { id: 'ED-05', companyId: 'KCPL', code: 'EDT-005', name: 'Rajahmundry Edition', mediaType: 'Print Media', supplierId: 'SUP-P3', publicationId: 'PUB-03', description: 'East Godavari combined edition', status: 'Active' },
  // Electronic Programmes
  { id: 'ED-06', companyId: 'KCPL', code: 'PRG-001', name: 'Morning News', mediaType: 'Electronic Media', supplierId: 'SUP-E2', publicationId: 'CHN-02', description: 'Daily 8 AM live news programme', status: 'Active' },
  { id: 'ED-07', companyId: 'KCPL', code: 'PRG-002', name: 'Evening News', mediaType: 'Electronic Media', supplierId: 'SUP-E1', publicationId: 'CHN-01', description: 'Flagship 9 PM prime news', status: 'Active' },
  { id: 'ED-08', companyId: 'KCPL', code: 'PRG-003', name: 'Business News', mediaType: 'Electronic Media', supplierId: 'SUP-E2', publicationId: 'CHN-02', description: 'Markets & regional industry update', status: 'Active' },
  { id: 'ED-09', companyId: 'KCPL', code: 'PRG-004', name: 'Entertainment Programme', mediaType: 'Electronic Media', supplierId: 'SUP-E3', publicationId: 'CHN-03', description: 'Prime-time serial & family show', status: 'Active' },
  { id: 'ED-10', companyId: 'KCPL', code: 'PRG-005', name: 'Special Bulletin', mediaType: 'Electronic Media', supplierId: 'SUP-E1', publicationId: 'CHN-01', description: 'Weekend & festival special broadcast', status: 'Active' },
];

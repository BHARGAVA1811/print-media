/**
 * Interconnected Mock Datasets for Print & Electronic Media Agency Operations.
 * Anchored around FY 2026-2027 (default) with records in multiple companies, branches, and FY 2025-2026.
 * DSMA company & FY 2027-2028 intentionally have 0 transactions to test empty states.
 */

export const SEED_CLIENTS = [
  { id: 'CL-01', companyId: 'KCPL', branchId: 'BHIMAVARAM', name: 'Sri Venkateswara Jewellers', city: 'Bhimavaram', gstin: '37AABCS1122D1Z1' },
  { id: 'CL-02', companyId: 'KCPL', branchId: 'BHIMAVARAM', name: 'Godavari Aqua Feeds Pvt Ltd', city: 'Bhimavaram', gstin: '37AABCG2233E1Z2' },
  { id: 'CL-03', companyId: 'KCPL', branchId: 'BHIMAVARAM', name: 'Vishnu Educational Society', city: 'Bhimavaram', gstin: '37AABCV3344F1Z3' },
  { id: 'CL-04', companyId: 'KCPL', branchId: 'BHIMAVARAM', name: 'Delta Super Speciality Hospital', city: 'Bhimavaram', gstin: '37AABCD4455G1Z4' },
  { id: 'CL-05', companyId: 'KCPL', branchId: 'VIJAYAWADA', name: 'Amaravathi Heart Institute', city: 'Vijayawada', gstin: '37AABCA5566H1Z5' },
  { id: 'CL-06', companyId: 'KCPL', branchId: 'HYDERABAD', name: 'Deccan Infrastructure Ltd', city: 'Hyderabad', gstin: '36AABCD6677J1Z6' },
  { id: 'CL-07', companyId: 'KCPL', branchId: 'GUNTUR', name: 'Vignan Educational Trust', city: 'Guntur', gstin: '37AABCV7788K1Z7' },
  { id: 'CL-08', companyId: 'NPMP', branchId: 'BHIMAVARAM', name: 'Surya Silk Emporium', city: 'Bhimavaram', gstin: '37AABCS8899L1Z8' },
  { id: 'CL-09', companyId: 'NPMP', branchId: 'HYDERABAD', name: 'Telangana Builders Guild', city: 'Hyderabad', gstin: '36AABCT9900M1Z9' },
  { id: 'CL-10', companyId: 'CAPA', branchId: 'VISAKHAPATNAM', name: 'Coastal Motors Pvt Ltd', city: 'Visakhapatnam', gstin: '37AABCC1010N1Z0' },
];

export const SEED_PUBLISHERS = [
  { id: 'SUP-P1', name: 'Ushodaya Enterprises Pvt Ltd', type: 'Publisher', city: 'Hyderabad' },
  { id: 'SUP-P2', name: 'Jagati Publications Ltd', type: 'Publisher', city: 'Hyderabad' },
  { id: 'SUP-P3', name: 'Aamoda Publications Pvt Ltd', type: 'Publisher', city: 'Vijayawada' },
  { id: 'SUP-P4', name: 'THG Publishing Pvt Ltd', type: 'Publisher', city: 'Chennai' },
];

export const SEED_MEDIA_COMPANIES = [
  { id: 'SUP-E1', name: 'Eenadu Television Pvt Ltd', type: 'Media Company', city: 'Hyderabad' },
  { id: 'SUP-E2', name: 'Associated Broadcasting Co (TV9)', type: 'Media Company', city: 'Hyderabad' },
  { id: 'SUP-E3', name: 'Star Maa Network Pvt Ltd', type: 'Media Company', city: 'Hyderabad' },
];

export const SEED_PUBLICATIONS = [
  { id: 'PUB-01', supplierId: 'SUP-P1', name: 'Eenadu Daily', mediaType: 'Print', edition: 'West Godavari Main' },
  { id: 'PUB-02', supplierId: 'SUP-P2', name: 'Sakshi Daily', mediaType: 'Print', edition: 'Andhra Pradesh State' },
  { id: 'PUB-03', supplierId: 'SUP-P3', name: 'Andhra Jyothy', mediaType: 'Print', edition: 'Coastal Combined' },
  { id: 'PUB-04', supplierId: 'SUP-P4', name: 'The Hindu', mediaType: 'Print', edition: 'Vijayawada / Hyd' },
];

export const SEED_CHANNELS = [
  { id: 'CHN-01', supplierId: 'SUP-E1', name: 'ETV Telugu', mediaType: 'Electronic', programme: 'Prime News 9 PM' },
  { id: 'CHN-02', supplierId: 'SUP-E2', name: 'TV9 Telugu', mediaType: 'Electronic', programme: 'Morning Bulletins' },
  { id: 'CHN-03', supplierId: 'SUP-E3', name: 'Star Maa', mediaType: 'Electronic', programme: 'Evening Serial Break' },
];

export const SEED_ORDER_FORMS = [
  { id: 'OF-01', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-01', mediaType: 'Print', orderNumber: 'BHM-26-27/OF-01', transactionDate: '2026-11-20', status: 'Converted' },
  { id: 'OF-02', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-02', mediaType: 'Electronic', orderNumber: 'BHM-26-27/OF-02', transactionDate: '2026-11-24', status: 'Converted' },
];

export const SEED_RELEASE_ORDERS = [
  // KCPL - BHIMAVARAM - FY 2026-2027
  {
    id: 'RO-201', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-01', supplierId: 'SUP-P1', publicationOrChannel: 'Eenadu Daily', editionOrProgramme: 'West Godavari Main',
    roNumber: 'BHM-26-27/1038', mediaType: 'Print', transactionDate: '2026-04-12', scheduleDate: '2026-04-15', telecastTime: null,
    amount: 285000, status: 'Bill to Client', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-202', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-02', supplierId: 'SUP-E1', publicationOrChannel: 'ETV Telugu', editionOrProgramme: 'Prime News 9 PM',
    roNumber: 'BHM-26-27/E-041', mediaType: 'Electronic', transactionDate: '2026-05-08', scheduleDate: '2026-05-11', telecastTime: '09:00 PM',
    amount: 340000, status: 'Telecast', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-203', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-03', supplierId: 'SUP-P2', publicationOrChannel: 'Sakshi Daily', editionOrProgramme: 'Bhimavaram Tabloid',
    roNumber: 'BHM-26-27/1044', mediaType: 'Print', transactionDate: '2026-06-14', scheduleDate: '2026-06-18', telecastTime: null,
    amount: 215000, status: 'Bill to Client', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-204', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-04', supplierId: 'SUP-P3', publicationOrChannel: 'Andhra Jyothy', editionOrProgramme: 'Coastal Combined',
    roNumber: 'BHM-26-27/1049', mediaType: 'Print', transactionDate: '2026-07-19', scheduleDate: '2026-07-22', telecastTime: null,
    amount: 198000, status: 'Bill to Client', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-205', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-01', supplierId: 'SUP-E2', publicationOrChannel: 'TV9 Telugu', editionOrProgramme: 'Morning Bulletins',
    roNumber: 'BHM-26-27/E-058', mediaType: 'Electronic', transactionDate: '2026-08-22', scheduleDate: '2026-08-25', telecastTime: '08:30 AM',
    amount: 410000, status: 'Telecast', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-206', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-02', supplierId: 'SUP-P1', publicationOrChannel: 'Eenadu Daily', editionOrProgramme: 'Andhra Pradesh Main',
    roNumber: 'BHM-26-27/1062', mediaType: 'Print', transactionDate: '2026-09-14', scheduleDate: '2026-09-17', telecastTime: null,
    amount: 325000, status: 'Bill to Client', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-207', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-03', supplierId: 'SUP-P4', publicationOrChannel: 'The Hindu', editionOrProgramme: 'Education Supplement',
    roNumber: 'BHM-26-27/1075', mediaType: 'Print', transactionDate: '2026-10-10', scheduleDate: '2026-10-14', telecastTime: null,
    amount: 268000, status: 'Bill to Client', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-208', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-04', supplierId: 'SUP-E3', publicationOrChannel: 'Star Maa', editionOrProgramme: 'Evening Serial Break',
    roNumber: 'BHM-26-27/E-079', mediaType: 'Electronic', transactionDate: '2026-11-12', scheduleDate: '2026-11-15', telecastTime: '07:30 PM',
    amount: 295000, status: 'Telecast', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-209', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-01', supplierId: 'SUP-P1', publicationOrChannel: 'Eenadu Daily', editionOrProgramme: 'West Godavari Main',
    roNumber: 'BHM-26-27/1088', mediaType: 'Print', transactionDate: '2026-11-26', scheduleDate: '2026-11-29', telecastTime: null,
    amount: 148000, status: 'Published', billedToClient: false, publisherBillLogged: false,
  },
  {
    id: 'RO-210', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-02', supplierId: 'SUP-E1', publicationOrChannel: 'ETV Telugu', editionOrProgramme: 'Agri News 6 PM',
    roNumber: 'BHM-26-27/E-092', mediaType: 'Electronic', transactionDate: '2026-11-28', scheduleDate: '2026-11-30', telecastTime: '06:00 PM',
    amount: 175000, status: 'Telecast', billedToClient: false, publisherBillLogged: false,
  },
  {
    id: 'RO-211', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-03', supplierId: 'SUP-P2', publicationOrChannel: 'Sakshi Daily', editionOrProgramme: 'West Godavari Main',
    roNumber: 'BHM-26-27/1093', mediaType: 'Print', transactionDate: '2026-12-01', scheduleDate: '2026-12-03', telecastTime: null,
    amount: 96000, status: 'Pending', billedToClient: false, publisherBillLogged: false,
  },
  {
    id: 'RO-212', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-04', supplierId: 'SUP-E2', publicationOrChannel: 'TV9 Telugu', editionOrProgramme: 'Health Desk 11 AM',
    roNumber: 'BHM-26-27/E-097', mediaType: 'Electronic', transactionDate: '2026-12-02', scheduleDate: '2026-12-04', telecastTime: '11:00 AM',
    amount: 132000, status: 'Pending', billedToClient: false, publisherBillLogged: false,
  },
  {
    id: 'RO-213', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-01', supplierId: 'SUP-P3', publicationOrChannel: 'Andhra Jyothy', editionOrProgramme: 'Sunday Magazine',
    roNumber: 'BHM-26-27/1096', mediaType: 'Print', transactionDate: '2026-12-02', scheduleDate: '2026-12-06', telecastTime: null,
    amount: 112000, status: 'Pending', billedToClient: false, publisherBillLogged: false,
  },
  {
    id: 'RO-214', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-02', supplierId: 'SUP-P2', publicationOrChannel: 'Sakshi Daily', editionOrProgramme: 'Classifieds',
    roNumber: 'BHM-26-27/1084', mediaType: 'Print', transactionDate: '2026-11-22', scheduleDate: '2026-12-05', telecastTime: null,
    amount: 42000, status: 'Cancelled', billedToClient: false, publisherBillLogged: false,
  },
  {
    id: 'RO-215', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-03', supplierId: 'SUP-E1', publicationOrChannel: 'ETV Telugu', editionOrProgramme: 'Afternoon Movie Slot',
    roNumber: 'BHM-26-27/E-089', mediaType: 'Electronic', transactionDate: '2026-11-25', scheduleDate: '2026-11-27', telecastTime: '02:30 PM',
    amount: 88000, status: 'Not Telecast', billedToClient: false, publisherBillLogged: false,
  },

  // KCPL - VIJAYAWADA - FY 2026-2027
  {
    id: 'RO-220', companyId: 'KCPL', branchId: 'VIJAYAWADA', financialYearId: '2026-2027',
    clientId: 'CL-05', supplierId: 'SUP-P1', publicationOrChannel: 'Eenadu Daily', editionOrProgramme: 'Vijayawada City',
    roNumber: 'VJA-26-27/0882', mediaType: 'Print', transactionDate: '2026-10-18', scheduleDate: '2026-10-21', telecastTime: null,
    amount: 310000, status: 'Bill to Client', billedToClient: true, publisherBillLogged: true,
  },
  {
    id: 'RO-221', companyId: 'KCPL', branchId: 'VIJAYAWADA', financialYearId: '2026-2027',
    clientId: 'CL-05', supplierId: 'SUP-E1', publicationOrChannel: 'ETV Telugu', editionOrProgramme: 'Prime News 9 PM',
    roNumber: 'VJA-26-27/E-045', mediaType: 'Electronic', transactionDate: '2026-11-29', scheduleDate: '2026-12-05', telecastTime: '09:00 PM',
    amount: 165000, status: 'Pending', billedToClient: false, publisherBillLogged: false,
  },

  // NPMP - BHIMAVARAM - FY 2026-2027 (company isolation dataset)
  {
    id: 'RO-301', companyId: 'NPMP', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-08', supplierId: 'SUP-P2', publicationOrChannel: 'Sakshi Daily', editionOrProgramme: 'West Godavari Main',
    roNumber: 'NP-BHM-26-27/101', mediaType: 'Print', transactionDate: '2026-11-10', scheduleDate: '2026-11-14', telecastTime: null,
    amount: 185000, status: 'Published', billedToClient: false, publisherBillLogged: false,
  },

  // KCPL - BHIMAVARAM - FY 2025-2026 (financial year isolation dataset)
  {
    id: 'RO-401', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2025-2026',
    clientId: 'CL-01', supplierId: 'SUP-P1', publicationOrChannel: 'Eenadu Daily', editionOrProgramme: 'West Godavari Main',
    roNumber: 'BHM-25-26/912', mediaType: 'Print', transactionDate: '2026-02-10', scheduleDate: '2026-02-14', telecastTime: null,
    amount: 240000, status: 'Bill to Client', billedToClient: true, publisherBillLogged: true,
  },
];

export const SEED_CLIENT_BILLS = [
  // KCPL - BHIMAVARAM - FY 2026-2027
  {
    id: 'CB-101', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-01', releaseOrderId: 'RO-201', billNumber: 'GST/BHM-26-27/001',
    mediaType: 'Print', transactionDate: '2026-04-20', dueDate: '2026-05-20', totalAmount: 299250, status: 'Billed',
  },
  {
    id: 'CB-102', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-02', releaseOrderId: 'RO-202', billNumber: 'BHM-26-27/E/001',
    mediaType: 'Electronic', transactionDate: '2026-05-15', dueDate: '2026-06-14', totalAmount: 401200, status: 'Billed',
  },
  {
    id: 'CB-103', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-03', releaseOrderId: 'RO-203', billNumber: 'GST/BHM-26-27/002',
    mediaType: 'Print', transactionDate: '2026-06-22', dueDate: '2026-07-22', totalAmount: 225750, status: 'Billed',
  },
  {
    id: 'CB-104', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-04', releaseOrderId: 'RO-204', billNumber: 'GST/BHM-26-27/003',
    mediaType: 'Print', transactionDate: '2026-07-26', dueDate: '2026-08-25', totalAmount: 207900, status: 'Billed',
  },
  {
    id: 'CB-105', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-01', releaseOrderId: 'RO-205', billNumber: 'BHM-26-27/E/002',
    mediaType: 'Electronic', transactionDate: '2026-08-29', dueDate: '2026-09-28', totalAmount: 483800, status: 'Billed',
  },
  {
    id: 'CB-106', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-02', releaseOrderId: 'RO-206', billNumber: 'GST/BHM-26-27/004',
    mediaType: 'Print', transactionDate: '2026-09-20', dueDate: '2026-10-20', totalAmount: 341250, status: 'Billed',
  },
  {
    id: 'CB-107', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-03', releaseOrderId: 'RO-207', billNumber: 'GST/BHM-26-27/005',
    mediaType: 'Print', transactionDate: '2026-10-18', dueDate: '2026-11-17', totalAmount: 281400, status: 'Billed',
  },
  {
    id: 'CB-108', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-04', releaseOrderId: 'RO-208', billNumber: 'BHM-26-27/E/003',
    mediaType: 'Electronic', transactionDate: '2026-11-18', dueDate: '2026-12-18', totalAmount: 348100, status: 'Billed',
  },
  {
    id: 'CB-109', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-01', releaseOrderId: 'RO-201', billNumber: 'GST/BHM-26-27/006',
    mediaType: 'Print', transactionDate: '2026-12-01', dueDate: '2026-12-31', totalAmount: 196000, status: 'Billed',
  },

  // KCPL - VIJAYAWADA
  {
    id: 'CB-201', companyId: 'KCPL', branchId: 'VIJAYAWADA', financialYearId: '2026-2027',
    clientId: 'CL-05', releaseOrderId: 'RO-220', billNumber: 'GST/VJA-26-27/001',
    mediaType: 'Print', transactionDate: '2026-10-24', dueDate: '2026-11-23', totalAmount: 325500, status: 'Billed',
  },

  // NPMP - BHIMAVARAM
  {
    id: 'CB-301', companyId: 'NPMP', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    clientId: 'CL-08', releaseOrderId: 'RO-301', billNumber: 'NP/BHM-26-27/001',
    mediaType: 'Print', transactionDate: '2026-11-18', dueDate: '2026-12-18', totalAmount: 194250, status: 'Billed',
  },

  // KCPL - BHIMAVARAM - FY 2025-2026
  {
    id: 'CB-401', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2025-2026',
    clientId: 'CL-01', releaseOrderId: 'RO-401', billNumber: 'GST/BHM-25-26/088',
    mediaType: 'Print', transactionDate: '2026-02-18', dueDate: '2026-03-20', totalAmount: 252000, status: 'Billed',
  },
];

export const SEED_PUBLISHER_BILLS = [
  {
    id: 'PB-101', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    supplierId: 'SUP-P1', billNumber: 'USH/26-27/441', mediaType: 'Print',
    transactionDate: '2026-04-22', dueDate: '2026-05-22', netAmount: 242000, status: 'Approved',
  },
  {
    id: 'PB-102', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    supplierId: 'SUP-P2', billNumber: 'JGT/26-27/198', mediaType: 'Print',
    transactionDate: '2026-06-25', dueDate: '2026-07-25', netAmount: 182750, status: 'Approved',
  },
  {
    id: 'PB-103', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    supplierId: 'SUP-P3', billNumber: 'AMD/26-27/302', mediaType: 'Print',
    transactionDate: '2026-07-28', dueDate: '2026-08-27', netAmount: 168300, status: 'Approved',
  },
  {
    id: 'PB-104', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    supplierId: 'SUP-P1', billNumber: 'USH/26-27/815', mediaType: 'Print',
    transactionDate: '2026-09-24', dueDate: '2026-10-24', netAmount: 276250, status: 'Approved',
  },
  {
    id: 'PB-105', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    supplierId: 'SUP-P4', billNumber: 'THG/26-27/119', mediaType: 'Print',
    transactionDate: '2026-10-20', dueDate: '2026-11-19', netAmount: 227800, status: 'Approved',
  },
  {
    id: 'PB-201', companyId: 'KCPL', branchId: 'VIJAYAWADA', financialYearId: '2026-2027',
    supplierId: 'SUP-P1', billNumber: 'USH/VJA/26-27/12', mediaType: 'Print',
    transactionDate: '2026-10-28', dueDate: '2026-11-27', netAmount: 263500, status: 'Approved',
  },
  {
    id: 'PB-401', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2025-2026',
    supplierId: 'SUP-P1', billNumber: 'USH/25-26/990', mediaType: 'Print',
    transactionDate: '2026-02-22', dueDate: '2026-03-24', netAmount: 204000, status: 'Approved',
  },
];

export const SEED_CHANNEL_BILLS = [
  {
    id: 'CHB-101', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    supplierId: 'SUP-E1', billNumber: 'ETV/26-27/210', mediaType: 'Electronic',
    transactionDate: '2026-05-18', dueDate: '2026-06-17', netAmount: 312000, status: 'Approved',
  },
  {
    id: 'CHB-102', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    supplierId: 'SUP-E2', billNumber: 'TV9/26-27/504', mediaType: 'Electronic',
    transactionDate: '2026-08-31', dueDate: '2026-09-30', netAmount: 369000, status: 'Approved',
  },
  {
    id: 'CHB-103', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027',
    supplierId: 'SUP-E3', billNumber: 'MAA/26-27/144', mediaType: 'Electronic',
    transactionDate: '2026-11-21', dueDate: '2026-12-21', netAmount: 265500, status: 'Approved',
  },
];

export const SEED_CASH_RECEIPTS = [
  { id: 'CR-01', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-01', voucherNo: 'BHM/CR/26-27/01', transactionDate: '2026-05-05', amount: 299250, status: 'Posted' },
  { id: 'CR-02', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-02', voucherNo: 'BHM/CR/26-27/02', transactionDate: '2026-06-10', amount: 401200, status: 'Posted' },
  { id: 'CR-03', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-03', voucherNo: 'BHM/CR/26-27/03', transactionDate: '2026-07-15', amount: 225750, status: 'Posted' },
  { id: 'CR-04', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-04', voucherNo: 'BHM/CR/26-27/04', transactionDate: '2026-09-05', amount: 120000, status: 'Posted' },
  { id: 'CR-05', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-01', voucherNo: 'BHM/CR/26-27/05', transactionDate: '2026-10-08', amount: 300000, status: 'Posted' },
  { id: 'CR-06', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-02', voucherNo: 'BHM/CR/26-27/06', transactionDate: '2026-11-12', amount: 200000, status: 'Posted' },
  { id: 'CR-07', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', clientId: 'CL-04', voucherNo: 'BHM/CR/26-27/07', transactionDate: '2026-12-01', amount: 150000, status: 'Posted' },
  { id: 'CR-201', companyId: 'KCPL', branchId: 'VIJAYAWADA', financialYearId: '2026-2027', clientId: 'CL-05', voucherNo: 'VJA/CR/26-27/01', transactionDate: '2026-11-10', amount: 175500, status: 'Posted' },
  { id: 'CR-401', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2025-2026', clientId: 'CL-01', voucherNo: 'BHM/CR/25-26/44', transactionDate: '2026-03-10', amount: 252000, status: 'Posted' },
];

export const SEED_RECEIPT_ALLOCATIONS = [
  { id: 'RA-01', receiptId: 'CR-01', clientBillId: 'CB-101', allocationDate: '2026-05-05', amount: 299250 },
  { id: 'RA-02', receiptId: 'CR-02', clientBillId: 'CB-102', allocationDate: '2026-06-10', amount: 401200 },
  { id: 'RA-03', receiptId: 'CR-03', clientBillId: 'CB-103', allocationDate: '2026-07-15', amount: 225750 },
  { id: 'RA-04', receiptId: 'CR-04', clientBillId: 'CB-104', allocationDate: '2026-09-05', amount: 120000 }, // Leaves 87,900 > 90 days overdue!
  { id: 'RA-05', receiptId: 'CR-05', clientBillId: 'CB-105', allocationDate: '2026-10-08', amount: 300000 }, // Leaves 183,800 61-90 days overdue!
  { id: 'RA-06', receiptId: 'CR-06', clientBillId: 'CB-106', allocationDate: '2026-11-12', amount: 200000 }, // Leaves 141,250 31-60 days overdue!
  { id: 'RA-07', receiptId: 'CR-07', clientBillId: 'CB-108', allocationDate: '2026-12-01', amount: 150000 }, // Leaves 198,100 Not Yet Due!
  // CB-107 (281,400 due 2026-11-17) is 0-30 days overdue!
  // CB-109 (196,000 due 2026-12-31) is Not Yet Due!
  { id: 'RA-201', receiptId: 'CR-201', clientBillId: 'CB-201', allocationDate: '2026-11-10', amount: 175500 },
  { id: 'RA-401', receiptId: 'CR-401', clientBillId: 'CB-401', allocationDate: '2026-03-10', amount: 252000 },
];

export const SEED_BANK_PAYMENTS = [
  { id: 'BP-01', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', supplierId: 'SUP-P1', voucherNo: 'BHM/BP/26-27/01', transactionDate: '2026-05-12', amount: 242000, status: 'Posted' },
  { id: 'BP-02', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', supplierId: 'SUP-E1', voucherNo: 'BHM/BP/26-27/02', transactionDate: '2026-06-15', amount: 312000, status: 'Posted' },
  { id: 'BP-03', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', supplierId: 'SUP-P2', voucherNo: 'BHM/BP/26-27/03', transactionDate: '2026-07-20', amount: 182750, status: 'Posted' },
  { id: 'BP-04', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', supplierId: 'SUP-E2', voucherNo: 'BHM/BP/26-27/04', transactionDate: '2026-10-12', amount: 200000, status: 'Posted' },
  { id: 'BP-05', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2026-2027', supplierId: 'SUP-P1', voucherNo: 'BHM/BP/26-27/05', transactionDate: '2026-11-05', amount: 150000, status: 'Posted' },
  { id: 'BP-401', companyId: 'KCPL', branchId: 'BHIMAVARAM', financialYearId: '2025-2026', supplierId: 'SUP-P1', voucherNo: 'BHM/BP/25-26/31', transactionDate: '2026-03-18', amount: 204000, status: 'Posted' },
];

export const SEED_PAYMENT_ALLOCATIONS = [
  { id: 'PA-01', paymentId: 'BP-01', billType: 'Print', supplierBillId: 'PB-101', allocationDate: '2026-05-12', amount: 242000 },
  { id: 'PA-02', paymentId: 'BP-02', billType: 'Electronic', supplierBillId: 'CHB-101', allocationDate: '2026-06-15', amount: 312000 },
  { id: 'PA-03', paymentId: 'BP-03', billType: 'Print', supplierBillId: 'PB-102', allocationDate: '2026-07-20', amount: 182750 },
  { id: 'PA-04', paymentId: 'BP-04', billType: 'Electronic', supplierBillId: 'CHB-102', allocationDate: '2026-10-12', amount: 200000 },
  { id: 'PA-05', paymentId: 'BP-05', billType: 'Print', supplierBillId: 'PB-104', allocationDate: '2026-11-05', amount: 150000 },
  { id: 'PA-401', paymentId: 'BP-401', billType: 'Print', supplierBillId: 'PB-401', allocationDate: '2026-03-18', amount: 204000 },
];

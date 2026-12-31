/**
 * Dashboard DTO Adapter
 * Maps real ASP.NET Core DashboardController responses into normalized frontend structures.
 * Handles JsonIgnoreCondition.WhenWritingNull (omitted optional fields), camelCase/PascalCase,
 * zero/negative/null values safely, and never fabricates business records.
 */

const FALLBACK_CHART_PALETTE = ['#7C3AED', '#B794F6', '#047857', '#D97706', '#2563EB', '#DC2626'];

function toFiniteNumber(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

function toNullableNumber(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function toStringSafe(val, fallback = '') {
  if (val === null || val === undefined) return fallback;
  return String(val);
}

function toBooleanSafe(val) {
  return Boolean(val);
}

function requireArrayPayload(raw, context) {
  if (Array.isArray(raw)) return raw;
  const err = new Error(`Invalid API response format for ${context}: expected an array.`);
  err.code = 'INVALID_RESPONSE';
  err.status = 502;
  throw err;
}

function requireObjectPayload(raw, context) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  const err = new Error(`Invalid API response format for ${context}: expected an object.`);
  err.code = 'INVALID_RESPONSE';
  err.status = 502;
  throw err;
}

/**
 * Builds only backend-supported query parameters for DashboardFilterQuery endpoints.
 */
export function toDashboardQueryParams(filters = {}) {
  const params = {};
  const companyId = toStringSafe(filters.companyId).trim();
  const branchId = toStringSafe(filters.branchId).trim();
  const financialYearId = toStringSafe(filters.financialYearId).trim();
  const datePreset = toStringSafe(filters.datePreset || 'this_fy').trim();

  if (companyId) params.companyId = companyId;
  if (branchId && branchId.toUpperCase() !== 'ALL') params.branchId = branchId;
  if (financialYearId) params.financialYearId = financialYearId;
  if (datePreset) params.datePreset = datePreset;

  if (datePreset === 'custom') {
    const customStart = toStringSafe(filters.customStart).trim();
    const customEnd = toStringSafe(filters.customEnd).trim();
    if (customStart) params.customStart = customStart;
    if (customEnd) params.customEnd = customEnd;
  }

  return params;
}

export function fromRangeDto(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    preset: toStringSafe(raw.preset ?? raw.Preset, 'this_fy'),
    startDate: toStringSafe(raw.startDate ?? raw.StartDate),
    endDate: toStringSafe(raw.endDate ?? raw.EndDate),
    prevStartDate: toStringSafe(raw.prevStartDate ?? raw.PrevStartDate),
    prevEndDate: toStringSafe(raw.prevEndDate ?? raw.PrevEndDate),
    cutoffDate: toStringSafe(raw.cutoffDate ?? raw.CutoffDate),
    spanDays: toFiniteNumber(raw.spanDays ?? raw.SpanDays, 0),
  };
}

export function fromKpisDto(raw) {
  const list = requireArrayPayload(raw, 'dashboard KPIs');
  return list.map((item, idx) => ({
    id: toStringSafe(item?.id ?? item?.Id, `kpi-${idx}`),
    title: toStringSafe(item?.title ?? item?.Title, 'Metric'),
    value: toFiniteNumber(item?.value ?? item?.Value, 0),
    isCurrency: toBooleanSafe(item?.isCurrency ?? item?.IsCurrency),
    changePct: toNullableNumber(item?.changePct ?? item?.ChangePct),
    description: toStringSafe(item?.description ?? item?.Description),
    statusTone: toStringSafe(item?.statusTone ?? item?.StatusTone, 'info'),
    icon: toStringSafe(item?.icon ?? item?.Icon, 'Receipt'),
    to: toStringSafe(item?.to ?? item?.To, '/dashboard'),
  }));
}

function mapBillingCollectionPoint(point) {
  return {
    period: toStringSafe(point?.period ?? point?.Period),
    billing: toFiniteNumber(point?.billing ?? point?.Billing, 0),
    collections: toFiniteNumber(point?.collections ?? point?.Collections, 0),
  };
}

export function fromBillingVsCollectionsDto(raw) {
  const obj = requireObjectPayload(raw, 'billing vs collections');
  const rawSeries = Array.isArray(obj.series ?? obj.Series) ? (obj.series ?? obj.Series) : [];
  const series = rawSeries.map(mapBillingCollectionPoint);
  return {
    range: fromRangeDto(obj.range ?? obj.Range),
    totalBilling: toFiniteNumber(obj.totalBilling ?? obj.TotalBilling, 0),
    totalCollections: toFiniteNumber(obj.totalCollections ?? obj.TotalCollections, 0),
    series,
  };
}

export function fromMediaDistributionDto(raw) {
  const obj = requireObjectPayload(raw, 'media distribution');
  const rawItems = Array.isArray(obj.items ?? obj.Items) ? (obj.items ?? obj.Items) : [];
  return {
    total: toFiniteNumber(obj.total ?? obj.Total, 0),
    items: rawItems.map((item, idx) => ({
      name: toStringSafe(item?.name ?? item?.Name, 'Other'),
      value: toFiniteNumber(item?.value ?? item?.Value, 0),
      percentage: toFiniteNumber(item?.percentage ?? item?.Percentage, 0),
      color: toStringSafe(
        item?.color ?? item?.Color,
        FALLBACK_CHART_PALETTE[idx % FALLBACK_CHART_PALETTE.length]
      ),
    })),
  };
}

export function fromOutstandingAgingDto(raw) {
  const obj = requireObjectPayload(raw, 'outstanding aging');
  const rawBuckets = Array.isArray(obj.buckets ?? obj.Buckets) ? (obj.buckets ?? obj.Buckets) : [];
  return {
    totalOutstanding: toFiniteNumber(obj.totalOutstanding ?? obj.TotalOutstanding, 0),
    cutoffDate: toStringSafe(obj.cutoffDate ?? obj.CutoffDate),
    buckets: rawBuckets.map((bucket, idx) => ({
      key: toStringSafe(bucket?.key ?? bucket?.Key, `bucket-${idx}`),
      label: toStringSafe(bucket?.label ?? bucket?.Label, 'Unspecified'),
      tone: toStringSafe(bucket?.tone ?? bucket?.Tone, 'info'),
      amount: toFiniteNumber(bucket?.amount ?? bucket?.Amount, 0),
      percentage: toFiniteNumber(bucket?.percentage ?? bucket?.Percentage, 0),
      invoiceCount: toFiniteNumber(bucket?.invoiceCount ?? bucket?.InvoiceCount, 0),
    })),
  };
}

export function fromPublisherExpensesDto(raw) {
  const obj = requireObjectPayload(raw, 'publisher expenses');
  const rawSeries = Array.isArray(obj.series ?? obj.Series) ? (obj.series ?? obj.Series) : [];
  return {
    printTotal: toFiniteNumber(obj.printTotal ?? obj.PrintTotal, 0),
    electronicTotal: toFiniteNumber(obj.electronicTotal ?? obj.ElectronicTotal, 0),
    combinedTotal: toFiniteNumber(obj.combinedTotal ?? obj.CombinedTotal, 0),
    series: rawSeries.map((point) => ({
      period: toStringSafe(point?.period ?? point?.Period),
      printExpense: toFiniteNumber(point?.printExpense ?? point?.PrintExpense, 0),
      electronicExpense: toFiniteNumber(point?.electronicExpense ?? point?.ElectronicExpense, 0),
    })),
  };
}

export function fromRecentReleaseOrdersDto(raw) {
  const list = requireArrayPayload(raw, 'recent release orders');
  return list.map((ro) => ({
    id: toStringSafe(ro?.id ?? ro?.Id),
    roNumber: toStringSafe(ro?.roNumber ?? ro?.RoNumber, '—'),
    transactionDate: toStringSafe(ro?.transactionDate ?? ro?.TransactionDate),
    clientId: toStringSafe(ro?.clientId ?? ro?.ClientId),
    clientName: toStringSafe(ro?.clientName ?? ro?.ClientName, '—'),
    mediaType: toStringSafe(ro?.mediaType ?? ro?.MediaType, 'Print'),
    publicationOrChannel: toStringSafe(ro?.publicationOrChannel ?? ro?.PublicationOrChannel, '—'),
    editionOrProgramme: toStringSafe(ro?.editionOrProgramme ?? ro?.EditionOrProgramme, '—'),
    scheduleDate: toStringSafe(ro?.scheduleDate ?? ro?.ScheduleDate),
    telecastTime: toStringSafe(ro?.telecastTime ?? ro?.TelecastTime) || null,
    amount: toFiniteNumber(ro?.amount ?? ro?.Amount, 0),
    status: toStringSafe(ro?.status ?? ro?.Status, 'Pending'),
    billedToClient: toBooleanSafe(ro?.billedToClient ?? ro?.BilledToClient),
    publisherBillLogged: toBooleanSafe(ro?.publisherBillLogged ?? ro?.PublisherBillLogged),
  }));
}

export function fromRecentClientBillsDto(raw) {
  const list = requireArrayPayload(raw, 'recent client bills');
  return list.map((bill) => ({
    id: toStringSafe(bill?.id ?? bill?.Id),
    billNumber: toStringSafe(bill?.billNumber ?? bill?.BillNumber, '—'),
    clientId: toStringSafe(bill?.clientId ?? bill?.ClientId),
    clientName: toStringSafe(bill?.clientName ?? bill?.ClientName, '—'),
    transactionDate: toStringSafe(bill?.transactionDate ?? bill?.TransactionDate),
    dueDate: toStringSafe(bill?.dueDate ?? bill?.DueDate),
    mediaType: toStringSafe(bill?.mediaType ?? bill?.MediaType, 'Print'),
    totalAmount: toFiniteNumber(bill?.totalAmount ?? bill?.TotalAmount, 0),
    receivedAmount: toFiniteNumber(bill?.receivedAmount ?? bill?.ReceivedAmount, 0),
    outstandingAmount: toFiniteNumber(bill?.outstandingAmount ?? bill?.OutstandingAmount, 0),
    paymentStatus: toStringSafe(bill?.paymentStatus ?? bill?.PaymentStatus, 'Unpaid'),
  }));
}

export function fromUpcomingScheduleDto(raw) {
  const list = requireArrayPayload(raw, 'upcoming schedule');
  return list.map((item) => ({
    id: toStringSafe(item?.id ?? item?.Id),
    roNumber: toStringSafe(item?.roNumber ?? item?.RoNumber, '—'),
    clientName: toStringSafe(item?.clientName ?? item?.ClientName, '—'),
    mediaType: toStringSafe(item?.mediaType ?? item?.MediaType, 'Print'),
    publicationOrChannel: toStringSafe(item?.publicationOrChannel ?? item?.PublicationOrChannel, '—'),
    editionOrProgramme: toStringSafe(item?.editionOrProgramme ?? item?.EditionOrProgramme, '—'),
    scheduleDate: toStringSafe(item?.scheduleDate ?? item?.ScheduleDate),
    telecastTime: toStringSafe(item?.telecastTime ?? item?.TelecastTime) || null,
    status: toStringSafe(item?.status ?? item?.Status, 'Pending'),
  }));
}

export function fromPendingTasksDto(raw) {
  const list = requireArrayPayload(raw, 'pending tasks');
  return list.map((task, idx) => ({
    id: toStringSafe(task?.id ?? task?.Id, `task-${idx}`),
    label: toStringSafe(task?.label ?? task?.Label, 'Task'),
    count: toFiniteNumber(task?.count ?? task?.Count, 0),
    tone: toStringSafe(task?.tone ?? task?.Tone, 'success'),
    to: toStringSafe(task?.to ?? task?.To, ''),
    rule: toStringSafe(task?.rule ?? task?.Rule),
  }));
}

export function fromFiltersDto(raw) {
  const obj = requireObjectPayload(raw, 'dashboard filters');
  const rawCompanies = Array.isArray(obj.companies ?? obj.Companies) ? (obj.companies ?? obj.Companies) : [];
  const rawBranches = Array.isArray(obj.branches ?? obj.Branches) ? (obj.branches ?? obj.Branches) : [];
  const rawFYs = Array.isArray(obj.financialYears ?? obj.FinancialYears)
    ? (obj.financialYears ?? obj.FinancialYears)
    : [];
  const rawPresets = Array.isArray(obj.dateRangePresets ?? obj.DateRangePresets)
    ? (obj.dateRangePresets ?? obj.DateRangePresets)
    : [];

  return {
    companies: rawCompanies.map((c) => ({
      id: toStringSafe(c?.id ?? c?.Id),
      code: toStringSafe(c?.code ?? c?.Code),
      name: toStringSafe(c?.name ?? c?.Name),
      shortName: toStringSafe(c?.shortName ?? c?.ShortName),
      initials: toStringSafe(c?.initials ?? c?.Initials),
      defaultFinancialYearId: toStringSafe(c?.defaultFinancialYearId ?? c?.DefaultFinancialYearId) || null,
      defaultBranch: toStringSafe(c?.defaultBranch ?? c?.DefaultBranch) || null,
    })),
    branches: rawBranches.map((b) => ({
      id: toStringSafe(b?.id ?? b?.Id),
      companyId: toStringSafe(b?.companyId ?? b?.CompanyId),
      code: toStringSafe(b?.code ?? b?.Code),
      name: toStringSafe(b?.name ?? b?.Name),
    })),
    financialYears: rawFYs.map((fy) => ({
      id: toStringSafe(fy?.id ?? fy?.Id),
      code: toStringSafe(fy?.code ?? fy?.Code),
      yearRange: toStringSafe(fy?.yearRange ?? fy?.YearRange),
      label: toStringSafe(fy?.label ?? fy?.Label),
      shortLabel: toStringSafe(fy?.shortLabel ?? fy?.ShortLabel),
      startDate: toStringSafe(fy?.startDate ?? fy?.StartDate),
      endDate: toStringSafe(fy?.endDate ?? fy?.EndDate),
      isActive: typeof (fy?.isActive ?? fy?.IsActive) === 'boolean' ? Boolean(fy?.isActive ?? fy?.IsActive) : true,
      isClosed: Boolean(fy?.isClosed ?? fy?.IsClosed ?? false),
      isDefault: Boolean(fy?.isDefault ?? fy?.IsDefault ?? false),
    })),
    dateRangePresets: rawPresets.map((p) => ({
      value: toStringSafe(p?.value ?? p?.Value),
      label: toStringSafe(p?.label ?? p?.Label),
    })),
  };
}

export function fromOverviewDto(raw) {
  const obj = requireObjectPayload(raw, 'dashboard overview');
  const rawBillingSeries = obj.billingVsCollections ?? obj.BillingVsCollections;
  return {
    range: fromRangeDto(obj.range ?? obj.Range),
    lastUpdated: toStringSafe(obj.lastUpdated ?? obj.LastUpdated),
    kpis: fromKpisDto(obj.kpis ?? obj.Kpis ?? []),
    billingVsCollections: Array.isArray(rawBillingSeries)
      ? rawBillingSeries.map(mapBillingCollectionPoint)
      : [],
    mediaDistribution:
      obj.mediaDistribution || obj.MediaDistribution
        ? fromMediaDistributionDto(obj.mediaDistribution ?? obj.MediaDistribution)
        : { total: 0, items: [] },
    outstandingAging:
      obj.outstandingAging || obj.OutstandingAging
        ? fromOutstandingAgingDto(obj.outstandingAging ?? obj.OutstandingAging)
        : { totalOutstanding: 0, cutoffDate: '', buckets: [] },
    publisherExpenses:
      obj.publisherExpenses || obj.PublisherExpenses
        ? fromPublisherExpensesDto(obj.publisherExpenses ?? obj.PublisherExpenses)
        : { printTotal: 0, electronicTotal: 0, combinedTotal: 0, series: [] },
    recentReleaseOrders: fromRecentReleaseOrdersDto(
      obj.recentReleaseOrders ?? obj.RecentReleaseOrders ?? []
    ),
    recentClientBills: fromRecentClientBillsDto(
      obj.recentClientBills ?? obj.RecentClientBills ?? []
    ),
    upcomingSchedule: fromUpcomingScheduleDto(
      obj.upcomingSchedule ?? obj.UpcomingSchedule ?? []
    ),
    pendingTasks: fromPendingTasksDto(obj.pendingTasks ?? obj.PendingTasks ?? []),
  };
}

export const dashboardAdapter = {
  toDashboardQueryParams,
  fromRangeDto,
  fromOverviewDto,
  fromKpisDto,
  fromBillingVsCollectionsDto,
  fromMediaDistributionDto,
  fromOutstandingAgingDto,
  fromPublisherExpensesDto,
  fromRecentReleaseOrdersDto,
  fromRecentClientBillsDto,
  fromUpcomingScheduleDto,
  fromPendingTasksDto,
  fromFiltersDto,
};

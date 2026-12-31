import { toApiDateOnly } from '../utils/dateUtils.js';

function toFiniteNumber(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Print & Electronic Media Order DTO Adapter (Phase 13 + Electronic Orders Integration).
 * Preserves server-calculated financial totals, concurrency RowVersion tokens,
 * release dependency info, and linked release orders cleanly.
 */
export const orderAdapter = {
  fromSummaryDto(dto = {}) {
    const src = dto && typeof dto === 'object' ? dto : {};
    return {
      total: toFiniteNumber(src.total ?? src.Total, 0),
      drafts: toFiniteNumber(src.drafts ?? src.Drafts, 0),
      confirmed: toFiniteNumber(src.confirmed ?? src.Confirmed, 0),
      totalBookingValue: toFiniteNumber(src.totalBookingValue ?? src.TotalBookingValue, 0),
    };
  },

  fromNextNumberDto(raw) {
    if (typeof raw === 'string') {
      return { orderNumber: raw, prefix: '', nextSequence: 0 };
    }
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      orderNumber: String(src.orderNumber ?? src.OrderNumber ?? ''),
      prefix: String(src.prefix ?? src.Prefix ?? ''),
      nextSequence: toFiniteNumber(src.nextSequence ?? src.NextSequence, 0),
    };
  },

  fromReleaseDependenciesDto(dto = {}) {
    const src = dto && typeof dto === 'object' ? dto : {};
    const releaseOrders = Array.isArray(src.releaseOrders ?? src.ReleaseOrders)
      ? (src.releaseOrders ?? src.ReleaseOrders).map((ro) => ({
          id: String(ro?.id ?? ro?.Id ?? ''),
          roNumber: String(ro?.roNumber ?? ro?.RoNumber ?? '—'),
          lifecycleStatus: String(ro?.lifecycleStatus ?? ro?.LifecycleStatus ?? ''),
          status: String(ro?.status ?? ro?.Status ?? ''),
          scheduleDate: toApiDateOnly(ro?.scheduleDate ?? ro?.ScheduleDate) || String(ro?.scheduleDate ?? ''),
          amount: toFiniteNumber(ro?.amount ?? ro?.Amount, 0),
        }))
      : [];
    const linkedEntryIds = Array.isArray(src.linkedEntryIds ?? src.LinkedEntryIds)
      ? (src.linkedEntryIds ?? src.LinkedEntryIds).map((id) => String(id)).filter(Boolean)
      : [];

    return {
      hasDependencies: Boolean(src.hasDependencies ?? src.HasDependencies),
      releaseOrders,
      linkedEntryIds,
    };
  },

  fromEligiblePrintOrderDto(dto = {}) {
    if (!dto || typeof dto !== 'object') return null;
    return {
      id: String(dto.id ?? dto.Id ?? ''),
      companyId: String(dto.companyId ?? dto.CompanyId ?? ''),
      branchId: String(dto.branchId ?? dto.BranchId ?? ''),
      financialYearId: String(dto.financialYearId ?? dto.FinancialYearId ?? ''),
      orderNumber: String(dto.orderNumber ?? dto.OrderNumber ?? ''),
      orderDate: toApiDateOnly(dto.orderDate ?? dto.OrderDate) || String(dto.orderDate ?? ''),
      clientId: String(dto.clientId ?? dto.ClientId ?? ''),
      clientName: String(dto.clientName ?? dto.ClientName ?? ''),
      supplierAccountId: String(dto.supplierAccountId ?? dto.SupplierAccountId ?? ''),
      supplierName: String(dto.supplierName ?? dto.SupplierName ?? ''),
      publicationId: String(dto.publicationId ?? dto.PublicationId ?? ''),
      publicationName: String(dto.publicationName ?? dto.PublicationName ?? ''),
      executiveId: String(dto.executiveId ?? dto.ExecutiveId ?? ''),
      executiveName: String(dto.executiveName ?? dto.ExecutiveName ?? ''),
      caption: dto.caption ?? dto.Caption ?? '',
      scheme: dto.scheme ?? dto.Scheme ?? '',
      request: dto.request ?? dto.Request ?? '',
      status: String(dto.status ?? dto.Status ?? 'Confirmed'),
      totalEntries: toFiniteNumber(dto.totalEntries ?? dto.TotalEntries, 0),
      releasedCount: toFiniteNumber(dto.releasedCount ?? dto.ReleasedCount, 0),
      availableCount: toFiniteNumber(dto.availableCount ?? dto.AvailableCount, 0),
      releasedEntryIds: Array.isArray(dto.releasedEntryIds ?? dto.ReleasedEntryIds)
        ? (dto.releasedEntryIds ?? dto.ReleasedEntryIds).map(String)
        : [],
      entries: Array.isArray(dto.entries ?? dto.Entries)
        ? (dto.entries ?? dto.Entries).map((item) => ({
            ...item,
            publishDate: toApiDateOnly(item.publishDate ?? item.PublishDate) || item.publishDate || '',
            width: toFiniteNumber(item.width ?? item.Width, 0),
            height: toFiniteNumber(item.height ?? item.Height, 0),
            clientRate: toFiniteNumber(item.clientRate ?? item.ClientRate, 0),
            extraPercentage: toFiniteNumber(item.extraPercentage ?? item.ExtraPercentage, 0),
            designCharges: toFiniteNumber(item.designCharges ?? item.DesignCharges, 0),
            clientValue: toFiniteNumber(item.clientValue ?? item.ClientValue, 0),
            publisherColumnCM: toFiniteNumber(
              item.publisherColumnCM ?? item.publisherColumnCm ?? item.PublisherColumnCm,
              0
            ),
            publisherRate: toFiniteNumber(item.publisherRate ?? item.PublisherRate, 0),
            supplierValue: toFiniteNumber(item.supplierValue ?? item.SupplierValue, 0),
            publisherValue: toFiniteNumber(
              item.publisherValue ?? item.supplierValue ?? item.SupplierValue,
              0
            ),
          }))
        : [],
    };
  },

  fromEligibleElectronicOrderDto(dto = {}) {
    if (!dto || typeof dto !== 'object') return null;
    return {
      id: String(dto.id ?? dto.Id ?? ''),
      companyId: String(dto.companyId ?? dto.CompanyId ?? ''),
      branchId: String(dto.branchId ?? dto.BranchId ?? ''),
      financialYearId: String(dto.financialYearId ?? dto.FinancialYearId ?? ''),
      orderNumber: String(dto.orderNumber ?? dto.OrderNumber ?? ''),
      orderDate: toApiDateOnly(dto.orderDate ?? dto.OrderDate) || String(dto.orderDate ?? ''),
      clientId: String(dto.clientId ?? dto.ClientId ?? ''),
      clientName: String(dto.clientName ?? dto.ClientName ?? ''),
      supplierAccountId: String(dto.supplierAccountId ?? dto.SupplierAccountId ?? ''),
      supplierName: String(dto.supplierName ?? dto.SupplierName ?? ''),
      publicationId: String(dto.publicationId ?? dto.PublicationId ?? ''),
      publicationName: String(dto.publicationName ?? dto.PublicationName ?? ''),
      programmeId: String(dto.programmeId ?? dto.ProgrammeId ?? '') || '',
      programmeName: String(dto.programmeName ?? dto.ProgrammeName ?? '—'),
      executiveId: String(dto.executiveId ?? dto.ExecutiveId ?? ''),
      executiveName: String(dto.executiveName ?? dto.ExecutiveName ?? ''),
      product: dto.product ?? dto.Product ?? '',
      caption: dto.caption ?? dto.Caption ?? '',
      keyNumber: dto.keyNumber ?? dto.KeyNumber ?? '',
      status: String(dto.status ?? dto.Status ?? 'Confirmed'),
      totalEntries: toFiniteNumber(dto.totalEntries ?? dto.TotalEntries, 0),
      releasedCount: toFiniteNumber(dto.releasedCount ?? dto.ReleasedCount, 0),
      availableCount: toFiniteNumber(dto.availableCount ?? dto.AvailableCount, 0),
      releasedEntryIds: Array.isArray(dto.releasedEntryIds ?? dto.ReleasedEntryIds)
        ? (dto.releasedEntryIds ?? dto.ReleasedEntryIds).map(String)
        : [],
      entries: Array.isArray(dto.entries ?? dto.Entries)
        ? (dto.entries ?? dto.Entries).map((item) => ({
            ...item,
            telecastDate: toApiDateOnly(item.telecastDate ?? item.TelecastDate) || item.telecastDate || '',
            durationSeconds: toFiniteNumber(item.durationSeconds ?? item.DurationSeconds, 0),
            clientRate: toFiniteNumber(item.clientRate ?? item.ClientRate, 0),
            designCharges: toFiniteNumber(item.designCharges ?? item.DesignCharges, 0),
            clientValue: toFiniteNumber(item.clientValue ?? item.ClientValue, 0),
            mediaCompanyDurationSeconds: toFiniteNumber(
              item.mediaCompanyDurationSeconds ?? item.MediaCompanyDurationSeconds,
              0
            ),
            mediaCompanyRate: toFiniteNumber(item.mediaCompanyRate ?? item.MediaCompanyRate, 0),
            mediaCompanyValue: toFiniteNumber(item.mediaCompanyValue ?? item.MediaCompanyValue, 0),
            supplierValue: toFiniteNumber(item.supplierValue ?? item.SupplierValue, 0),
          }))
        : [],
    };
  },

  fromDto(dto = {}) {
    if (!dto) return null;
    const rawLinked = dto.linkedReleaseOrders ?? dto.LinkedReleaseOrders;
    return {
      ...dto,
      id: String(dto.id ?? dto.orderId ?? ''),
      companyId: String(dto.companyId ?? dto.CompanyId ?? ''),
      branchId: String(dto.branchId ?? dto.BranchId ?? ''),
      financialYearId: String(dto.financialYearId ?? dto.FinancialYearId ?? ''),
      orderNumber: String(dto.orderNumber ?? dto.orderNo ?? ''),
      orderDate: toApiDateOnly(dto.orderDate) || dto.orderDate || '',
      mediaCategory: dto.mediaCategory || dto.mediaType || 'Print',
      mediaType: dto.mediaType || dto.mediaCategory || 'Print',
      clientId: String(dto.clientId ?? ''),
      clientName: String(dto.clientName ?? ''),
      supplierAccountId: String(dto.supplierAccountId ?? ''),
      supplierName: String(dto.supplierName ?? ''),
      publicationId: String(dto.publicationId ?? ''),
      publicationName: String(dto.publicationName ?? ''),
      programmeId: dto.programmeId ?? '',
      programmeName: String(dto.programmeName ?? '—'),
      brandName: dto.brandName || '',
<<<<<<< HEAD
      executiveId: String(dto.executiveId ?? ''),
      executiveName: String(dto.executiveName ?? ''),
      branch: dto.branch || dto.branchId || '',
      financialYear: dto.financialYear || dto.financialYearId || '',
      caption: dto.caption ?? '',
      product: dto.product ?? '',
      keyNumber: dto.keyNumber ?? '',
      entryCount: toFiniteNumber(dto.entryCount ?? (Array.isArray(dto.entries) ? dto.entries.length : 0), 0),
      totalClientValue: toFiniteNumber(dto.totalClientValue, 0),
      totalSupplierValue: toFiniteNumber(dto.totalSupplierValue, 0),
      estimatedMargin: toFiniteNumber(dto.estimatedMargin, 0),
      grossAmount: toFiniteNumber(dto.grossAmount, 0),
      discountAmount: toFiniteNumber(dto.discountAmount, 0),
      commissionAmount: toFiniteNumber(dto.commissionAmount, 0),
      taxAmount: toFiniteNumber(dto.taxAmount ?? dto.gstAmount, 0),
      netAmount: toFiniteNumber(dto.netAmount, 0),
      status: String(dto.status || 'Draft'),
      hasReleaseOrders: Boolean(dto.hasReleaseOrders),
      cancellationReason: dto.cancellationReason ?? '',
      linkedReleaseOrders: Array.isArray(rawLinked)
        ? rawLinked.map((ro) => ({
            id: String(ro?.id ?? ro?.Id ?? ''),
            roNumber: String(ro?.roNumber ?? ro?.RoNumber ?? '—'),
            lifecycleStatus: String(ro?.lifecycleStatus ?? ro?.LifecycleStatus ?? ''),
            status: String(ro?.status ?? ro?.Status ?? ''),
            scheduleDate: toApiDateOnly(ro?.scheduleDate ?? ro?.ScheduleDate) || String(ro?.scheduleDate ?? ''),
            amount: toFiniteNumber(ro?.amount ?? ro?.Amount, 0),
          }))
        : [],
=======
      executiveName: dto.executiveName || '',
      branch: dto.branch || '',
      financialYear: dto.financialYear || '',
      grossAmount: Number(dto.grossAmount ?? 0),
      discountAmount: Number(dto.discountAmount ?? 0),
      commissionAmount: Number(dto.commissionAmount ?? 0),
      taxAmount: Number(dto.taxAmount ?? dto.gstAmount ?? 0),
      netAmount: Number(dto.netAmount ?? 0),
      status: dto.status || 'Draft',
      attachmentIds: Array.isArray(dto.attachmentIds) ? dto.attachmentIds : [],
>>>>>>> 9cea815d7d5a15019593197afc4d4c4dcb4d1df5
      insertions: Array.isArray(dto.insertions)
        ? dto.insertions.map((item) => ({
            ...item,
            insertionDate: toApiDateOnly(item.insertionDate) || item.insertionDate || '',
          }))
        : [],
      rowVersion: dto.rowVersion || dto.etag || '',
      createdBy: dto.createdBy || '',
      createdAt: dto.createdAt || dto.createdAtUtc || '',
      updatedAt: dto.updatedAt || dto.updatedAtUtc || '',
      cancelledAt: dto.cancelledAt || dto.cancelledAtUtc || '',
      entries: Array.isArray(dto.entries)
        ? dto.entries.map((item) => ({
            ...item,
            ...(item.publishDate
              ? { publishDate: toApiDateOnly(item.publishDate) || item.publishDate }
              : {}),
            ...(item.telecastDate
              ? { telecastDate: toApiDateOnly(item.telecastDate) || item.telecastDate }
              : {}),
            ...(item.publisherColumnCm !== undefined || item.publisherColumnCM !== undefined
              ? {
                  publisherColumnCM: toFiniteNumber(
                    item.publisherColumnCM ?? item.publisherColumnCm,
                    0
                  ),
                }
              : {}),
            ...(item.supplierValue !== undefined && item.publisherValue === undefined
              ? { publisherValue: toFiniteNumber(item.supplierValue, 0) }
              : {}),
          }))
        : undefined,
    };
  },

  toRequest(model = {}) {
    const isElectronic = String(model.mediaCategory || model.mediaType || '').toLowerCase() === 'electronic';
    const entries = Array.isArray(model.entries)
      ? model.entries.map((item) =>
          isElectronic
            ? {
                id: item.id || undefined,
                telecastDate: toApiDateOnly(item.telecastDate),
                telecastTime: item.telecastTime || '20:00',
                channelId: item.channelId || undefined,
                spotId: item.spotId || undefined,
                category: item.category || undefined,
                durationSeconds: toFiniteNumber(item.durationSeconds, 0),
                clientRateBasis: item.clientRateBasis || 'Per 10 Seconds',
                clientRate: toFiniteNumber(item.clientRate, 0),
                designCharges: toFiniteNumber(item.designCharges, 0),
                mediaCompanyDurationSeconds: toFiniteNumber(item.mediaCompanyDurationSeconds, 0),
                mediaCompanyRateBasis: item.mediaCompanyRateBasis || item.clientRateBasis || 'Per 10 Seconds',
                mediaCompanyRate: toFiniteNumber(item.mediaCompanyRate, 0),
              }
            : {
                id: item.id || undefined,
                publishDate: toApiDateOnly(item.publishDate),
                publicationId: item.publicationId || model.publicationId || undefined,
                editionId: item.editionId || undefined,
                positionId: item.positionId || undefined,
                languageId: item.languageId || undefined,
                material: item.material || undefined,
                width: toFiniteNumber(item.width, 0),
                height: toFiniteNumber(item.height, 0),
                clientRate: toFiniteNumber(item.clientRate, 0),
                extraPercentage: toFiniteNumber(item.extraPercentage, 0),
                designCharges: toFiniteNumber(item.designCharges, 0),
                publisherColumnCM: toFiniteNumber(item.publisherColumnCM, 0),
                publisherRate: toFiniteNumber(item.publisherRate, 0),
              }
        )
      : undefined;

    return {
      id: model.id || undefined,
      companyId: model.companyId || undefined,
      branchId: model.branchId || undefined,
      financialYearId: model.financialYearId || undefined,
      orderNumber: model.orderNumber || undefined,
      orderDate: toApiDateOnly(model.orderDate),
      mediaCategory: model.mediaCategory || model.mediaType || 'Print',
      clientId: model.clientId || '',
      supplierAccountId: model.supplierAccountId || undefined,
      publicationId: model.publicationId || undefined,
      programmeId: model.programmeId || undefined,
      brandId: model.brandId || undefined,
      executiveId: model.executiveId || undefined,
      branch: model.branch || '',
      caption: model.caption ?? undefined,
      scheme: model.scheme ?? undefined,
      request: model.request ?? undefined,
      product: model.product ?? undefined,
      keyNumber: model.keyNumber ?? undefined,
      grossAmount: toFiniteNumber(model.grossAmount, 0),
      discountAmount: toFiniteNumber(model.discountAmount, 0),
      commissionAmount: toFiniteNumber(model.commissionAmount, 0),
      taxAmount: toFiniteNumber(model.taxAmount, 0),
      netAmount: toFiniteNumber(model.netAmount, 0),
      status: model.status || 'Draft',
      ...(Array.isArray(model.attachmentIds) ? { attachmentIds: model.attachmentIds } : {}),
      ...(entries ? { entries } : {}),
      insertions: Array.isArray(model.insertions)
        ? model.insertions.map((item) => ({
            ...item,
            insertionDate: toApiDateOnly(item.insertionDate),
          }))
        : [],
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },
};

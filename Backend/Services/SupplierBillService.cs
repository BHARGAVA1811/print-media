using System.Globalization;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.SupplierBills;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface ISupplierBillService
{
    Task<SupplierBillListResponseDto> GetBillsAsync(SupplierBillFilterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportCsvAsync(SupplierBillFilterQuery query, CancellationToken ct = default);
    Task<SupplierBillDetailDto> GetByIdAsync(string id, string? companyId, string? mediaType, CancellationToken ct = default);
    Task<NextSupplierRefResponseDto> PreviewNextInternalRefAsync(string companyId, string financialYearId, string mediaType, bool isDraft, CancellationToken ct = default);
    Task<SupplierProfileDto?> GetSupplierProfileAsync(string supplierId, string? companyId, CancellationToken ct = default);
    Task<IReadOnlyList<EligibleSupplierRoEntryDto>> GetEligibleRoEntriesAsync(EligibleSupplierRoEntryFilterQuery query, CancellationToken ct = default);
    Task<SupplierBillDetailDto> CreateBillAsync(SaveSupplierBillRequestDto request, string username, CancellationToken ct = default);
    Task<SupplierBillDetailDto> UpdateBillAsync(string id, SaveSupplierBillRequestDto request, string? ifMatchVersion, string username, CancellationToken ct = default);
    Task<SupplierBillDetailDto> RecordBillAsync(string id, SaveSupplierBillRequestDto request, string? ifMatchVersion, string username, CancellationToken ct = default);
    Task<SupplierBillDetailDto> CancelBillAsync(string id, CancelSupplierBillRequestDto request, CancellationToken ct = default);
    Task DeleteDraftAsync(string id, CancellationToken ct = default);
}

public sealed class SupplierBillService : ISupplierBillService
{
    private const decimal DefaultPrintSupplierTaxRate = 5m;
    private const decimal DefaultChannelSupplierTaxRate = 18m;
    private const decimal ReconciliationTolerance = 5m;
    private readonly AppDbContext _db;

    public SupplierBillService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<SupplierBillListResponseDto> GetBillsAsync(SupplierBillFilterQuery query, CancellationToken ct = default)
    {
        var enriched = await LoadFilteredListItemsAsync(query, ct);

        // KPIs strictly from active Recorded bills (excludes Draft & Cancelled)
        var recorded = enriched.Where(b => string.Equals(b.LifecycleStatus, "Recorded", StringComparison.OrdinalIgnoreCase)).ToList();
        var summary = new SupplierBillSummaryDto
        {
            TotalBills = RoundCurrency(recorded.Sum(b => b.NetPayable)),
            TotalPaid = RoundCurrency(recorded.Sum(b => b.PaidAmount)),
            TotalOutstanding = RoundCurrency(recorded.Sum(b => b.OutstandingPayable)),
            TotalOverdue = RoundCurrency(recorded.Where(b => b.IsOverdue).Sum(b => b.OutstandingPayable)),
            RecordedCount = recorded.Count
        };

        var sorted = ApplySorting(enriched, query.SortBy, query.SortDir).ToList();
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 10 : query.PageSize, 1, 200);
        var paged = sorted.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new SupplierBillListResponseDto
        {
            Summary = summary,
            Items = paged,
            TotalCount = sorted.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<byte[]> ExportCsvAsync(SupplierBillFilterQuery query, CancellationToken ct = default)
    {
        var enriched = ApplySorting(await LoadFilteredListItemsAsync(query, ct), query.SortBy, query.SortDir);

        var sb = new StringBuilder();
        sb.AppendLine("Internal Ref,Supplier Bill No,Publisher,Client,Branch,Bill Date,Due Date,RO Entries,Gross Amount,Tax Amount,Net Amount,Paid Amount,Outstanding Payable,Bill Status,Payment Status");

        foreach (var b in enriched)
        {
            var payStatus = b.IsOverdue ? $"{b.PaymentStatus} (Overdue)" : b.PaymentStatus;
            sb.Append(EscapeCsv(b.InternalReferenceNumber)).Append(',')
              .Append(EscapeCsv(b.SupplierBillNumber)).Append(',')
              .Append(EscapeCsv(b.SupplierName)).Append(',')
              .Append(EscapeCsv(b.ClientName)).Append(',')
              .Append(EscapeCsv(b.BranchId)).Append(',')
              .Append(EscapeCsv(b.BillDate)).Append(',')
              .Append(EscapeCsv(b.DueDate)).Append(',')
              .Append(b.EntryCount.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(b.ActualGrossAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(b.TaxAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(b.NetPayable.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(b.PaidAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(b.OutstandingPayable.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(b.LifecycleStatus)).Append(',')
              .Append(EscapeCsv(payStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<SupplierBillDetailDto> GetByIdAsync(string id, string? companyId, string? mediaType, CancellationToken ct = default)
    {
        var q = _db.SupplierBills.AsNoTracking()
            .Include(b => b.Entries)
            .Include(b => b.PaymentAllocations)
            .Where(b => b.Id == id);

        if (!string.IsNullOrWhiteSpace(companyId))
            q = q.Where(b => b.CompanyId == companyId);

        if (!string.IsNullOrWhiteSpace(mediaType))
        {
            var normMedia = NormalizeMediaType(mediaType);
            q = q.Where(b => b.MediaType == normMedia);
        }

        var bill = await q.FirstOrDefaultAsync(ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "SUPPLIER_BILL_NOT_FOUND",
                $"Supplier Bill '{id}' was not found.");

        return MapDetailDto(bill, GetIstToday());
    }

    public async Task<NextSupplierRefResponseDto> PreviewNextInternalRefAsync(
        string companyId,
        string financialYearId,
        string mediaType,
        bool isDraft,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(companyId) || string.IsNullOrWhiteSpace(financialYearId))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_NUMBER_SCOPE",
                "CompanyId and FinancialYearId are required to preview the next internal reference.");
        }

        var normalizedMedia = NormalizeMediaType(mediaType);
        var (prefix, nextSeq, _) = await ComputeInternalSequenceAsync(companyId, financialYearId, normalizedMedia, isDraft, ct);
        var width = isDraft ? 2 : (nextSeq >= 1000 ? 4 : 3);

        return new NextSupplierRefResponseDto
        {
            InternalReferenceNumber = $"{prefix}{nextSeq.ToString(new string('0', width), CultureInfo.InvariantCulture)}",
            Prefix = prefix,
            NextSequence = nextSeq
        };
    }

    public async Task<SupplierProfileDto?> GetSupplierProfileAsync(
        string supplierId,
        string? companyId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(supplierId)) return null;

        var account = await _db.AccountMasters.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == supplierId && (string.IsNullOrWhiteSpace(companyId) || a.CompanyId == companyId), ct);

        var publisher = await _db.Publishers.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == supplierId && (string.IsNullOrWhiteSpace(companyId) || p.CompanyId == companyId), ct);

        if (account is null && publisher is null) return null;

        var name = account?.Name ?? publisher?.Name ?? string.Empty;
        var city = account?.CityName ?? string.Empty;
        var state = account?.StateName ?? string.Empty;
        var gstin = account?.Gstin ?? publisher?.Gstin ?? string.Empty;
        var stateCode = gstin.Length >= 2 ? gstin[..2] : string.Empty;
        var placeOfSupply = !string.IsNullOrWhiteSpace(state) && !string.IsNullOrWhiteSpace(stateCode)
            ? $"{stateCode} - {state}"
            : (!string.IsNullOrWhiteSpace(state) ? state : city);

        var addrParts = new List<string>();
        if (!string.IsNullOrWhiteSpace(city)) addrParts.Add(city);
        if (!string.IsNullOrWhiteSpace(state)) addrParts.Add(state);

        return new SupplierProfileDto
        {
            SupplierId = supplierId,
            SupplierNameSnapshot = name,
            SupplierAddressSnapshot = string.Join(", ", addrParts),
            SupplierGstinSnapshot = gstin,
            SupplierState = state,
            StateCode = stateCode,
            PlaceOfSupply = placeOfSupply,
            CreditDays = null
        };
    }

    public async Task<IReadOnlyList<EligibleSupplierRoEntryDto>> GetEligibleRoEntriesAsync(
        EligibleSupplierRoEntryFilterQuery query,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(query.CompanyId) || string.IsNullOrWhiteSpace(query.SupplierId))
            return [];

        var mediaType = NormalizeMediaType(query.MediaType);
        var isElectronic = mediaType == "Electronic";
        var requiredExec = isElectronic ? "Telecast" : "Published";

        var activeBilledEntryIds = (await _db.SupplierBillEntries.AsNoTracking()
            .Where(e =>
                e.SupplierBill.LifecycleStatus == "Recorded" &&
                (string.IsNullOrWhiteSpace(query.ExcludeBillId) || e.SupplierBillId != query.ExcludeBillId))
            .Select(e => e.ReleaseOrderEntryId)
            .ToListAsync(ct))
            .ToHashSet(StringComparer.Ordinal);

        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r =>
                r.CompanyId == query.CompanyId &&
                r.MediaType == mediaType &&
                r.LifecycleStatus == "Issued" &&
                r.SupplierId == query.SupplierId);

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(r => r.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == bk);
        }

        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(r => r.ClientId == query.ClientId);

        if (!string.IsNullOrWhiteSpace(query.RoNumber))
        {
            var term = query.RoNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.RoNumber.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(query.SourceOrderNumber))
        {
            var term = query.SourceOrderNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.SourceOrderNumber != null && r.SourceOrderNumber.ToLower().Contains(term));
        }

        var startDate = TryParseDate(query.StartDate);
        var endDate = TryParseDate(query.EndDate);
        var ros = await q.ToListAsync(ct);

        var results = new List<EligibleSupplierRoEntryDto>();
        foreach (var ro in ros)
        {
            foreach (var entry in ro.Entries)
            {
                if (string.Equals(entry.ExecutionStatus, "Cancelled", StringComparison.OrdinalIgnoreCase)) continue;
                if (!query.AllowPreExecution && !string.Equals(entry.ExecutionStatus, requiredExec, StringComparison.OrdinalIgnoreCase)) continue;
                if (query.AllowPreExecution && string.Equals(entry.ExecutionStatus, "Not Telecast", StringComparison.OrdinalIgnoreCase)) continue;
                if (activeBilledEntryIds.Contains(entry.Id)) continue;
                if (!string.IsNullOrWhiteSpace(entry.PublisherBillId) &&
                    entry.PublisherBillId != query.ExcludeBillId &&
                    string.Equals(entry.PublisherBillingStatus, "Billed", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var execDate = entry.PublishDate ?? ro.ScheduleDate;
                if (startDate.HasValue && execDate < startDate.Value) continue;
                if (endDate.HasValue && execDate > endDate.Value) continue;

                var pubOrChannelId = entry.PublicationId ?? ro.PublicationId ?? string.Empty;
                if (!string.IsNullOrWhiteSpace(query.PublicationId) &&
                    !string.Equals(pubOrChannelId, query.PublicationId, StringComparison.Ordinal))
                {
                    continue;
                }

                if (!string.IsNullOrWhiteSpace(query.EditionId) &&
                    !string.Equals(entry.EditionId, query.EditionId, StringComparison.Ordinal) &&
                    !string.Equals(ro.ProgrammeId, query.EditionId, StringComparison.Ordinal))
                {
                    continue;
                }

                var expectedCost = RoundCurrency(entry.SupplierValue);
                var expectedRate = RoundCurrency(isElectronic ? entry.MediaCompanyRate : entry.PublisherRate);
                var pubW = entry.PublisherWidth > 0 ? entry.PublisherWidth : entry.Width;
                var pubH = entry.PublisherHeight > 0 ? entry.PublisherHeight : entry.Height;
                var pubColCm = entry.PublisherColumnCm > 0 ? entry.PublisherColumnCm : RoundCurrency(pubW * pubH);
                var pubOrChName = entry.PublicationName ?? ro.PublicationOrChannel;

                results.Add(new EligibleSupplierRoEntryDto
                {
                    ReleaseOrderEntryId = entry.Id,
                    ReleaseOrderId = ro.Id,
                    ReleaseOrderNumber = ro.RoNumber,
                    RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    SourceOrderId = ro.SourceOrderId ?? string.Empty,
                    SourceOrderNumber = ro.SourceOrderNumber ?? string.Empty,
                    ClientId = ro.ClientId,
                    ClientName = ro.ClientName,
                    MediaType = ro.MediaType,
                    PublisherId = isElectronic ? string.Empty : query.SupplierId,
                    MediaCompanyId = isElectronic ? query.SupplierId : string.Empty,
                    ChannelId = isElectronic ? pubOrChannelId : string.Empty,
                    PublicationId = isElectronic ? string.Empty : pubOrChannelId,
                    PublicationSnapshot = isElectronic ? string.Empty : pubOrChName,
                    EditionSnapshot = isElectronic ? string.Empty : (entry.EditionName ?? ro.EditionOrProgramme),
                    ChannelSnapshot = isElectronic ? pubOrChName : string.Empty,
                    ProgrammeSnapshot = isElectronic
                        ? (!string.IsNullOrWhiteSpace(ro.ProgrammeName) ? ro.ProgrammeName : (entry.Category ?? "—"))
                        : string.Empty,
                    PositionSnapshot = entry.PositionName ?? "—",
                    ExecutionDate = execDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    TimeFrom = entry.TelecastTimeFrom ?? string.Empty,
                    TimeTo = entry.TelecastTimeTo ?? string.Empty,
                    IsNextDay = entry.IsNextDay,
                    AdvertisementSize = isElectronic
                        ? string.Empty
                        : $"{pubW:0.##} Col × {pubH:0.##} CM ({pubColCm:0.##} sq.cm)",
                    Duration = isElectronic
                        ? (entry.MediaCompanyDurationSeconds > 0 ? entry.MediaCompanyDurationSeconds : entry.DurationSeconds)
                        : 0,
                    RateBasis = isElectronic ? (entry.MediaCompanyRateBasis ?? "Per 10 Seconds") : "Per Sq.CM",
                    ExpectedSupplierRate = expectedRate,
                    ExpectedSupplierCost = expectedCost,
                    ActualSupplierCost = expectedCost,
                    CostVariance = 0,
                    VarianceReason = string.Empty,
                    ExecutionStatus = entry.ExecutionStatus,
                    PublisherBillingStatus = string.IsNullOrWhiteSpace(entry.PublisherBillingStatus) ? "Not Billed" : entry.PublisherBillingStatus,
                    ApplicableTaxConfiguration = isElectronic ? DefaultChannelSupplierTaxRate : DefaultPrintSupplierTaxRate,
                    TaxTreatment = string.Empty
                });
            }
        }

        return results
            .OrderByDescending(r => r.ExecutionDate, StringComparer.Ordinal)
            .ThenByDescending(r => r.ReleaseOrderNumber, StringComparer.Ordinal)
            .ToList();
    }

    public Task<SupplierBillDetailDto> CreateBillAsync(SaveSupplierBillRequestDto request, string username, CancellationToken ct = default)
    {
        var isRecord = string.Equals(request.LifecycleStatus, "Recorded", StringComparison.OrdinalIgnoreCase);
        return PersistBillAsync(null, request, null, isRecord, username, ct);
    }

    public Task<SupplierBillDetailDto> UpdateBillAsync(
        string id,
        SaveSupplierBillRequestDto request,
        string? ifMatchVersion,
        string username,
        CancellationToken ct = default)
    {
        var isRecord = string.Equals(request.LifecycleStatus, "Recorded", StringComparison.OrdinalIgnoreCase);
        return PersistBillAsync(id, request, ifMatchVersion, isRecord, username, ct);
    }

    public Task<SupplierBillDetailDto> RecordBillAsync(
        string id,
        SaveSupplierBillRequestDto request,
        string? ifMatchVersion,
        string username,
        CancellationToken ct = default)
    {
        return PersistBillAsync(id, request, ifMatchVersion, true, username, ct);
    }

    private async Task<SupplierBillDetailDto> PersistBillAsync(
        string? existingId,
        SaveSupplierBillRequestDto request,
        string? ifMatchVersion,
        bool isRecording,
        string username,
        CancellationToken ct)
    {
        var mediaType = NormalizeMediaType(request.MediaType);
        var isElectronic = mediaType == "Electronic";
        SupplierBill? existing = null;

        if (!string.IsNullOrWhiteSpace(existingId))
        {
            existing = await _db.SupplierBills
                .Include(b => b.Entries)
                .Include(b => b.PaymentAllocations)
                .FirstOrDefaultAsync(b => b.Id == existingId, ct)
                ?? throw new AppException(StatusCodes.Status404NotFound, "SUPPLIER_BILL_NOT_FOUND",
                    $"Supplier Bill '{existingId}' was not found.");

            if (!string.Equals(existing.LifecycleStatus, "Draft", StringComparison.OrdinalIgnoreCase))
            {
                throw new AppException(StatusCodes.Status409Conflict, "SUPPLIER_BILL_LOCKED",
                    $"Recorded or Cancelled bills cannot be edited directly. Current status: '{existing.LifecycleStatus}'.");
            }

            var expectedVersion = !string.IsNullOrWhiteSpace(ifMatchVersion)
                ? ifMatchVersion.Trim().Trim('"')
                : request.RowVersion?.Trim();

            if (!string.IsNullOrWhiteSpace(expectedVersion) &&
                !string.IsNullOrWhiteSpace(existing.RowVersion) &&
                !string.Equals(existing.RowVersion, expectedVersion, StringComparison.Ordinal))
            {
                throw new AppException(StatusCodes.Status409Conflict, "CONCURRENCY_CONFLICT",
                    "This supplier bill was modified by another user. Refresh and try again.");
            }
        }

        var companyId = !string.IsNullOrWhiteSpace(request.CompanyId) ? request.CompanyId.Trim() : existing?.CompanyId ?? string.Empty;
        var branchId = !string.IsNullOrWhiteSpace(request.BranchId) ? request.BranchId.Trim() : existing?.BranchId ?? string.Empty;
        var fyId = !string.IsNullOrWhiteSpace(request.FinancialYearId) ? request.FinancialYearId.Trim() : existing?.FinancialYearId ?? string.Empty;

        if (string.IsNullOrWhiteSpace(companyId) || string.IsNullOrWhiteSpace(branchId) || string.IsNullOrWhiteSpace(fyId))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_BILL_SCOPE",
                "Company, Branch, and Financial Year are required.");
        }

        var billDate = TryParseDate(request.BillDate)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_BILL_DATE",
                "Valid Supplier Bill Date (yyyy-MM-dd) is required.");

        var dueDate = TryParseDate(request.DueDate) ?? billDate;
        if (dueDate < billDate)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DUE_DATE",
                "Due Date cannot be earlier than Bill Date.");
        }

        var billReceivedDate = TryParseDate(request.BillReceivedDate) ?? billDate;
        var supplierId = request.SupplierId?.Trim() ?? existing?.SupplierId ?? string.Empty;
        var supplierBillNumber = request.SupplierBillNumber?.Trim() ?? string.Empty;
        var invoiceFy = ResolveIndianFyFromDate(billDate, fyId);

        if (isRecording)
        {
            if (string.IsNullOrWhiteSpace(supplierId))
                throw new AppException(StatusCodes.Status400BadRequest, "SUPPLIER_REQUIRED",
                    $"Select an active {(isElectronic ? "Media Company" : "Publisher")} before recording.");
            if (string.IsNullOrWhiteSpace(supplierBillNumber))
                throw new AppException(StatusCodes.Status400BadRequest, "SUPPLIER_BILL_NUMBER_REQUIRED",
                    "Supplier Invoice / Bill Number is mandatory.");
            if (request.Entries.Count == 0)
                throw new AppException(StatusCodes.Status400BadRequest, "ENTRIES_REQUIRED",
                    "Select at least one eligible Release Order entry before recording.");

            var dupSupplierBill = await _db.SupplierBills.AsNoTracking()
                .AnyAsync(b =>
                    b.CompanyId == companyId &&
                    b.SupplierId == supplierId &&
                    b.SupplierInvoiceFinancialYear == invoiceFy &&
                    b.SupplierBillNumber == supplierBillNumber &&
                    b.LifecycleStatus == "Recorded" &&
                    (existingId == null || b.Id != existingId), ct);

            if (dupSupplierBill)
            {
                throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_SUPPLIER_INVOICE",
                    $"Duplicate supplier invoice: '{supplierBillNumber}' is already active for this supplier in FY {invoiceFy}.");
            }
        }

        if (request.BoxAndPostage < 0 || request.MiscellaneousCharges < 0 || request.OtherCharges < 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_CHARGES",
                "Additional charges cannot be negative.");
        }

        if (request.TaxPercentage < 0 || request.TaxPercentage > 40)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_TAX_RATE",
                "Configured Tax Rate (%) must be between 0% and 40%.");
        }

        var requestedEntryIds = request.Entries
            .Where(e => !string.IsNullOrWhiteSpace(e.ReleaseOrderEntryId))
            .Select(e => e.ReleaseOrderEntryId.Trim())
            .Distinct(StringComparer.Ordinal)
            .ToList();

        var roEntriesMap = requestedEntryIds.Count == 0
            ? new Dictionary<string, ReleaseOrderEntry>(StringComparer.Ordinal)
            : await _db.ReleaseOrderEntries
                .Include(e => e.ReleaseOrder)
                .Where(e => requestedEntryIds.Contains(e.Id))
                .ToDictionaryAsync(e => e.Id, StringComparer.Ordinal, ct);

        if (isRecording)
        {
            var requiredExec = isElectronic ? "Telecast" : "Published";
            var resolvedBranchKey = await ResolveBranchKeyAsync(companyId, branchId, ct);

            var activeBilled = (await _db.SupplierBillEntries.AsNoTracking()
                .Where(e =>
                    requestedEntryIds.Contains(e.ReleaseOrderEntryId) &&
                    e.SupplierBill.LifecycleStatus == "Recorded" &&
                    (existingId == null || e.SupplierBillId != existingId))
                .Select(e => new { e.ReleaseOrderEntryId, e.SupplierBill.InternalReferenceNumber, e.SupplierBill.SupplierBillNumber })
                .ToListAsync(ct))
                .ToDictionary(x => x.ReleaseOrderEntryId, x => x, StringComparer.Ordinal);

            foreach (var reqEntry in request.Entries)
            {
                if (!roEntriesMap.TryGetValue(reqEntry.ReleaseOrderEntryId, out var roEntry))
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "RO_ENTRY_NOT_FOUND",
                        $"Source RO entry '{reqEntry.ReleaseOrderEntryId}' no longer exists.");
                }
                var ro = roEntry.ReleaseOrder;
                if (!string.Equals(ro.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "RO_NOT_ISSUED",
                        $"Release Order '{ro.RoNumber}' is not active Issued.");
                }
                if (ro.CompanyId != companyId || (ro.BranchId != branchId && ro.BranchId != resolvedBranchKey))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "RO_SCOPE_MISMATCH",
                        $"Release Order '{ro.RoNumber}' does not belong to selected Company/Branch scope.");
                }
                if (!string.Equals(ro.SupplierId, supplierId, StringComparison.Ordinal))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "RO_SUPPLIER_MISMATCH",
                        $"Release Order '{ro.RoNumber}' belongs to a different supplier.");
                }
                if (!string.Equals(roEntry.ExecutionStatus, requiredExec, StringComparison.OrdinalIgnoreCase))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "RO_ENTRY_NOT_EXECUTED",
                        $"RO '{ro.RoNumber}' entry is '{roEntry.ExecutionStatus}'. Only '{requiredExec}' entries can be billed.");
                }
                if (activeBilled.TryGetValue(roEntry.Id, out var dup))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_SUPPLIER_BILLING",
                        $"Entry already linked to recorded supplier bill '{dup.InternalReferenceNumber}' ({dup.SupplierBillNumber}). Duplicate billing blocked.");
                }
            }
        }

        var billId = existing?.Id ?? GenerateId(isElectronic ? "CHB" : "PB");
        var billEntries = new List<SupplierBillEntry>();

        for (var i = 0; i < request.Entries.Count; i++)
        {
            var reqEntry = request.Entries[i];
            if (!roEntriesMap.TryGetValue(reqEntry.ReleaseOrderEntryId, out var roEntry)) continue;
            var ro = roEntry.ReleaseOrder;

            var expectedCost = Math.Max(0, RoundCurrency(roEntry.SupplierValue));
            var actualCost = reqEntry.ActualSupplierCost.HasValue
                ? Math.Max(0, RoundCurrency(reqEntry.ActualSupplierCost.Value))
                : expectedCost;
            var variance = RoundCurrency(actualCost - expectedCost);

            if (isRecording && Math.Abs(variance) > 0.01m && string.IsNullOrWhiteSpace(reqEntry.VarianceReason))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "VARIANCE_REASON_REQUIRED",
                    $"Variance reason is required for RO '{ro.RoNumber}' where actual cost (₹{actualCost:N2}) differs from expected cost (₹{expectedCost:N2}).");
            }

            var pubW = roEntry.PublisherWidth > 0 ? roEntry.PublisherWidth : roEntry.Width;
            var pubH = roEntry.PublisherHeight > 0 ? roEntry.PublisherHeight : roEntry.Height;
            var pubColCm = roEntry.PublisherColumnCm > 0 ? roEntry.PublisherColumnCm : RoundCurrency(pubW * pubH);
            var pubOrChannelId = roEntry.PublicationId ?? ro.PublicationId;
            var pubOrChannelName = roEntry.PublicationName ?? ro.PublicationOrChannel;

            billEntries.Add(new SupplierBillEntry
            {
                Id = !string.IsNullOrWhiteSpace(reqEntry.Id) ? reqEntry.Id! : $"{billId}-E{i + 1}",
                SupplierBillId = billId,
                ReleaseOrderEntryId = roEntry.Id,
                ReleaseOrderId = ro.Id,
                ReleaseOrderNumber = ro.RoNumber,
                RoDate = ro.TransactionDate,
                SourceOrderId = ro.SourceOrderId,
                SourceOrderNumber = ro.SourceOrderNumber,
                ClientId = ro.ClientId,
                ClientName = ro.ClientName,
                MediaType = mediaType,
                PublisherId = isElectronic ? null : supplierId,
                MediaCompanyId = isElectronic ? supplierId : null,
                PublicationId = isElectronic ? null : pubOrChannelId,
                ChannelId = isElectronic ? pubOrChannelId : null,
                PublicationSnapshot = isElectronic ? null : pubOrChannelName,
                EditionSnapshot = isElectronic ? null : (roEntry.EditionName ?? ro.EditionOrProgramme),
                ChannelSnapshot = isElectronic ? pubOrChannelName : null,
                ProgrammeSnapshot = isElectronic
                    ? (!string.IsNullOrWhiteSpace(ro.ProgrammeName) ? ro.ProgrammeName : roEntry.Category)
                    : null,
                PositionSnapshot = roEntry.PositionName,
                ExecutionDate = roEntry.PublishDate ?? ro.ScheduleDate,
                TimeFrom = roEntry.TelecastTimeFrom,
                TimeTo = roEntry.TelecastTimeTo,
                IsNextDay = roEntry.IsNextDay,
                AdvertisementSize = isElectronic ? null : $"{pubW:0.##} Col × {pubH:0.##} CM ({pubColCm:0.##} sq.cm)",
                Duration = isElectronic
                    ? (roEntry.MediaCompanyDurationSeconds > 0 ? roEntry.MediaCompanyDurationSeconds : roEntry.DurationSeconds)
                    : 0,
                RateBasis = isElectronic ? (roEntry.MediaCompanyRateBasis ?? "Per 10 Seconds") : "Per Sq.CM",
                ExpectedSupplierRate = RoundCurrency(isElectronic ? roEntry.MediaCompanyRate : roEntry.PublisherRate),
                ExpectedSupplierCost = expectedCost,
                ActualSupplierCost = actualCost,
                CostVariance = variance,
                VarianceReason = NullIfBlank(reqEntry.VarianceReason),
                ExecutionStatus = roEntry.ExecutionStatus,
                TaxRate = reqEntry.TaxRate,
                TaxTreatment = NullIfBlank(reqEntry.TaxTreatment)
            });
        }

        var calc = CalculateTotals(mediaType, billEntries, request);

        if (isRecording)
        {
            if (calc.ReconciliationStatus == "MATERIAL_MISMATCH")
            {
                throw new AppException(StatusCodes.Status400BadRequest, "RECONCILIATION_MISMATCH",
                    $"Supplier invoice total mismatch of ₹{Math.Abs(calc.ReconciliationDifference):N2} exceeds the ±₹{ReconciliationTolerance:0.00} tolerance.");
            }
            if (calc.ReconciliationStatus == "WITHIN_TOLERANCE" && string.IsNullOrWhiteSpace(request.ReconciliationReason))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "RECONCILIATION_REASON_REQUIRED",
                    "Reconciliation reason is required when supplier invoice total differs within tolerance.");
            }
        }

        var profile = string.IsNullOrWhiteSpace(supplierId) ? null : await GetSupplierProfileAsync(supplierId, companyId, ct);
        var now = DateTime.UtcNow;
        SupplierBill target = null!;

        var strategy = _db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var internalRef = isRecording
                ? await ReserveInternalReferenceAsync(companyId, fyId, mediaType, request.InternalReferenceNumber, existing?.Id, ct)
                : await ResolveDraftInternalReferenceAsync(companyId, fyId, mediaType, request.InternalReferenceNumber, existing?.Id, ct);

            if (existing is null)
            {
                target = new SupplierBill
                {
                    Id = billId,
                    CompanyId = companyId,
                    BranchId = branchId,
                    FinancialYearId = fyId,
                    MediaType = mediaType,
                    CreatedBy = username,
                    CreatedAtUtc = now
                };
                _db.SupplierBills.Add(target);
            }
            else
            {
                target = existing;
                _db.SupplierBillEntries.RemoveRange(target.Entries);
                target.Entries.Clear();
            }

            target.BranchId = branchId;
            target.SupplierInvoiceFinancialYear = invoiceFy;
            target.SupplierType = isElectronic ? "Media Company" : "Publisher";
            target.SupplierId = supplierId;
            target.PublisherId = isElectronic ? null : supplierId;
            target.MediaCompanyId = isElectronic ? supplierId : null;
            target.ClientId = NullIfBlank(request.ClientId);
            target.InternalReferenceNumber = internalRef;
            target.SupplierBillNumber = NullIfBlank(supplierBillNumber);
            // Keep BillNumber unique (existing DB unique index) by using internal reference
            target.BillNumber = internalRef;
            target.SupplierReferenceNumber = NullIfBlank(request.SupplierReferenceNumber);
            target.TransactionDate = billDate;
            target.DueDate = dueDate;
            target.BillReceivedDate = billReceivedDate;
            target.SupplierNameSnapshot = profile?.SupplierNameSnapshot;
            target.SupplierAddressSnapshot = NullIfBlank(request.SupplierAddress) ?? profile?.SupplierAddressSnapshot;
            target.SupplierGstinSnapshot = NullIfBlank(request.SupplierGstin) ?? profile?.SupplierGstinSnapshot;
            target.SupplierState = NullIfBlank(request.SupplierState) ?? profile?.SupplierState;
            target.StateCode = NullIfBlank(request.StateCode) ?? profile?.StateCode;
            target.PlaceOfSupply = NullIfBlank(request.PlaceOfSupply) ?? profile?.PlaceOfSupply;

            target.ExpectedCost = calc.ExpectedCost;
            target.ActualGrossAmount = calc.ActualGrossAmount;
            target.CostVariance = calc.CostVariance;
            target.TradeDiscountType = calc.TradeDiscountType;
            target.TradeDiscountPercentage = calc.TradeDiscountPercentage;
            target.TradeDiscountAmount = calc.TradeDiscountAmount;
            target.AdditionalDiscountType = calc.AdditionalDiscountType;
            target.AdditionalDiscountPercentage = calc.AdditionalDiscountPercentage;
            target.AdditionalDiscountAmount = calc.AdditionalDiscountAmount;
            target.AddlDiscountBase = calc.AddlDiscountBase;
            target.DiscountAmount = calc.DiscountAmount;
            target.BoxAndPostage = calc.BoxAndPostage;
            target.MiscellaneousCharges = calc.MiscellaneousCharges;
            target.OtherCharges = calc.OtherCharges;
            target.BoldTickFlag = NullIfBlank(request.BoldTickFlag);

            target.TaxableAmount = calc.TaxableAmount;
            target.TaxType = calc.TaxType;
            target.TaxPercentage = calc.TaxPercentage;
            target.CgstRate = calc.CgstRate;
            target.SgstRate = calc.SgstRate;
            target.IgstRate = calc.IgstRate;
            target.CgstAmount = calc.CgstAmount;
            target.SgstAmount = calc.SgstAmount;
            target.IgstAmount = calc.IgstAmount;
            target.TaxAmount = calc.TaxAmount;
            target.LegacyCessEnabled = calc.LegacyCessEnabled;
            target.LegacyCessRate = calc.LegacyCessRate;
            target.LegacyCessAmount = calc.LegacyCessAmount;
            target.RoundOffEnabled = request.RoundOffEnabled;
            target.RoundOff = calc.RoundOff;
            target.NetPayable = calc.NetPayable;

            target.SupplierInvoiceStatedTotal = calc.SupplierInvoiceStatedTotal;
            target.SupplierStatedTaxAmount = request.SupplierStatedTaxAmount.HasValue
                ? RoundCurrency(request.SupplierStatedTaxAmount.Value)
                : null;
            target.ReconciliationDifference = calc.ReconciliationDifference;
            target.ReconciliationStatus = calc.ReconciliationStatus;
            target.ReconciliationReason = NullIfBlank(request.ReconciliationReason);

            target.AttachmentIdsJson = request.AttachmentIds is { Count: > 0 }
                ? JsonSerializer.Serialize(request.AttachmentIds.Where(a => !string.IsNullOrWhiteSpace(a)).Distinct(StringComparer.Ordinal))
                : null;
            target.Remarks = NullIfBlank(request.Remarks);
            target.LifecycleStatus = isRecording ? "Recorded" : "Draft";
            target.Status = isRecording ? "Recorded" : "Draft";
            target.RecordedBy = isRecording ? username : null;
            target.RecordedAtUtc = isRecording ? now : null;
            target.UpdatedAtUtc = now;
            target.RowVersion = Guid.NewGuid().ToString("N");

            foreach (var entry in billEntries)
            {
                _db.SupplierBillEntries.Add(entry);
                target.Entries.Add(entry);
            }

            if (isRecording)
            {
                var affectedRoIds = new HashSet<string>(StringComparer.Ordinal);
                foreach (var entry in billEntries)
                {
                    if (roEntriesMap.TryGetValue(entry.ReleaseOrderEntryId, out var roEntry))
                    {
                        roEntry.PublisherBillId = target.Id;
                        roEntry.PublisherBillingStatus = "Billed";
                        affectedRoIds.Add(roEntry.ReleaseOrderId);
                    }
                }

                await _db.SaveChangesAsync(ct);

                var rosToUpdate = await _db.ReleaseOrders
                    .Include(r => r.Entries)
                    .Where(r => affectedRoIds.Contains(r.Id))
                    .ToListAsync(ct);

                foreach (var ro in rosToUpdate)
                {
                    var billable = ro.Entries.Where(e => e.ExecutionStatus != "Cancelled").ToList();
                    ro.PublisherBillLogged = billable.Count > 0 && billable.All(e => e.PublisherBillingStatus == "Billed");
                    ro.UpdatedAtUtc = now;
                }
            }

            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });

        return MapDetailDto(target, GetIstToday());
    }

    public async Task<SupplierBillDetailDto> CancelBillAsync(
        string id,
        CancelSupplierBillRequestDto request,
        CancellationToken ct = default)
    {
        var bill = await _db.SupplierBills
            .Include(b => b.Entries)
            .Include(b => b.PaymentAllocations)
            .FirstOrDefaultAsync(b => b.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "SUPPLIER_BILL_NOT_FOUND",
                $"Supplier Bill '{id}' was not found.");

        if (string.Equals(bill.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "SUPPLIER_BILL_ALREADY_CANCELLED",
                "This supplier bill is already cancelled.");
        }

        if (string.Equals(bill.LifecycleStatus, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "DRAFT_CANNOT_CANCEL",
                "Draft supplier bills cannot be cancelled; delete the draft instead.");
        }

        var allocated = RoundCurrency(bill.PaymentAllocations.Sum(a => Math.Max(0, a.Amount)));
        if (allocated > 0)
        {
            throw new AppException(StatusCodes.Status409Conflict, "SUPPLIER_BILL_HAS_ALLOCATIONS",
                $"Cannot cancel {bill.InternalReferenceNumber ?? bill.BillNumber}: ₹{allocated:N2} has already been paid via {bill.PaymentAllocations.Count} payment allocation(s). Reverse payment vouchers first.");
        }

        var reason = request.Reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(reason))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "CANCELLATION_REASON_REQUIRED",
                "Cancellation reason is required to cancel a recorded supplier bill.");
        }

        var now = DateTime.UtcNow;
        bill.LifecycleStatus = "Cancelled";
        bill.Status = "Cancelled";
        bill.CancelledAtUtc = now;
        bill.CancellationReason = Truncate(reason, 500);
        bill.UpdatedAtUtc = now;
        bill.RowVersion = Guid.NewGuid().ToString("N");

        var roEntryIds = bill.Entries.Select(e => e.ReleaseOrderEntryId).Distinct(StringComparer.Ordinal).ToList();
        if (roEntryIds.Count > 0)
        {
            var roEntries = await _db.ReleaseOrderEntries
                .Include(e => e.ReleaseOrder)
                .Where(e => roEntryIds.Contains(e.Id) && e.PublisherBillId == bill.Id)
                .ToListAsync(ct);

            foreach (var roEntry in roEntries)
            {
                roEntry.PublisherBillId = null;
                roEntry.PublisherBillingStatus = "Unbilled";
                roEntry.ReleaseOrder.PublisherBillLogged = false;
                roEntry.ReleaseOrder.UpdatedAtUtc = now;
            }
        }

        await _db.SaveChangesAsync(ct);
        return MapDetailDto(bill, GetIstToday());
    }

    public async Task DeleteDraftAsync(string id, CancellationToken ct = default)
    {
        var bill = await _db.SupplierBills.FirstOrDefaultAsync(b => b.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "SUPPLIER_BILL_NOT_FOUND",
                $"Supplier Bill '{id}' was not found.");

        if (!string.Equals(bill.LifecycleStatus, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "ONLY_DRAFT_DELETABLE",
                "Only Draft supplier bills can be deleted. Recorded bills require Cancellation workflow.");
        }

        _db.SupplierBills.Remove(bill);
        await _db.SaveChangesAsync(ct);
    }

    private async Task<List<SupplierBillListItemDto>> LoadFilteredListItemsAsync(
        SupplierBillFilterQuery query,
        CancellationToken ct)
    {
        var mediaType = NormalizeMediaType(query.MediaType);
        var q = _db.SupplierBills.AsNoTracking()
            .Include(b => b.Entries)
            .Include(b => b.PaymentAllocations)
            .Where(b => b.MediaType == mediaType);

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            q = q.Where(b => b.CompanyId == query.CompanyId);
        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(b => b.FinancialYearId == query.FinancialYearId);
        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(b => b.BranchId == query.BranchId || b.BranchId == bk);
        }
        if (!string.IsNullOrWhiteSpace(query.SupplierId))
            q = q.Where(b => b.SupplierId == query.SupplierId);
        if (!string.IsNullOrWhiteSpace(query.State))
            q = q.Where(b => b.SupplierState == query.State || b.StateCode == query.State);
        if (!string.IsNullOrWhiteSpace(query.LifecycleStatus) && !string.Equals(query.LifecycleStatus, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(b => b.LifecycleStatus == query.LifecycleStatus);

        var billStart = TryParseDate(query.BillStartDate);
        var billEnd = TryParseDate(query.BillEndDate);
        if (billStart.HasValue) q = q.Where(b => b.TransactionDate >= billStart.Value);
        if (billEnd.HasValue) q = q.Where(b => b.TransactionDate <= billEnd.Value);

        var dueStart = TryParseDate(query.DueStartDate);
        var dueEnd = TryParseDate(query.DueEndDate);
        if (dueStart.HasValue) q = q.Where(b => b.DueDate >= dueStart.Value);
        if (dueEnd.HasValue) q = q.Where(b => b.DueDate <= dueEnd.Value);

        if (!string.IsNullOrWhiteSpace(query.SupplierBillNumber))
        {
            var term = query.SupplierBillNumber.Trim().ToLowerInvariant();
            q = q.Where(b => b.SupplierBillNumber != null && b.SupplierBillNumber.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(query.InternalReferenceNumber))
        {
            var term = query.InternalReferenceNumber.Trim().ToLowerInvariant();
            q = q.Where(b => (b.InternalReferenceNumber != null && b.InternalReferenceNumber.ToLower().Contains(term)) ||
                             b.BillNumber.ToLower().Contains(term));
        }

        var bills = await q.ToListAsync(ct);

        if (!string.IsNullOrWhiteSpace(query.ClientId))
        {
            bills = bills
                .Where(b => b.ClientId == query.ClientId || b.Entries.Any(e => e.ClientId == query.ClientId))
                .ToList();
        }

        if (!string.IsNullOrWhiteSpace(query.ChannelId))
        {
            bills = bills
                .Where(b => b.Entries.Any(e => e.ChannelId == query.ChannelId))
                .ToList();
        }

        var today = GetIstToday();
        var items = bills.Select(b => MapListItemDto(b, today)).ToList();

        if (!string.IsNullOrWhiteSpace(query.PaymentStatus) && !string.Equals(query.PaymentStatus, "all", StringComparison.OrdinalIgnoreCase))
        {
            var pay = query.PaymentStatus.Trim();
            items = string.Equals(pay, "Overdue", StringComparison.OrdinalIgnoreCase)
                ? items.Where(x => x.IsOverdue).ToList()
                : items.Where(x => string.Equals(x.PaymentStatus, pay, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        if (!string.IsNullOrWhiteSpace(query.RoNumber))
        {
            var roTerm = query.RoNumber.Trim().ToLowerInvariant();
            items = items.Where(x => x.RoNumbersLabel.ToLowerInvariant().Contains(roTerm)).ToList();
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var qLower = query.Search.Trim().ToLowerInvariant();
            items = items.Where(x =>
                x.InternalReferenceNumber.ToLowerInvariant().Contains(qLower) ||
                x.SupplierBillNumber.ToLowerInvariant().Contains(qLower) ||
                x.SupplierName.ToLowerInvariant().Contains(qLower) ||
                x.ClientName.ToLowerInvariant().Contains(qLower) ||
                x.RoNumbersLabel.ToLowerInvariant().Contains(qLower)).ToList();
        }

        return items;
    }

    private async Task<(string Prefix, int NextSeq, SupplierBillNumberCounter? Counter)> ComputeInternalSequenceAsync(
        string companyId,
        string financialYearId,
        string mediaType,
        bool isDraft,
        CancellationToken ct)
    {
        var fyCode = FormatFyShort(financialYearId);
        var typeCode = mediaType == "Electronic" ? "CHB" : "PB";
        var prefix = isDraft ? $"DRAFT-{typeCode}-{fyCode}-" : $"{typeCode}-{fyCode}-";
        var counterKey = $"{companyId}::{financialYearId}::{mediaType}";

        var counter = isDraft
            ? null
            : await _db.SupplierBillNumberCounters.FirstOrDefaultAsync(c => c.CounterKey == counterKey, ct);

        var highWater = counter?.LastSequence ?? 0;

        var existingRefs = await _db.SupplierBills.AsNoTracking()
            .Where(b => b.CompanyId == companyId && b.BillNumber.StartsWith(prefix))
            .Select(b => b.BillNumber)
            .ToListAsync(ct);

        foreach (var number in existingRefs)
        {
            if (int.TryParse(number[prefix.Length..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var seq))
            {
                highWater = Math.Max(highWater, seq);
            }
        }

        return (prefix, highWater + 1, counter);
    }

    private async Task<string> ReserveInternalReferenceAsync(
        string companyId,
        string financialYearId,
        string mediaType,
        string? candidate,
        string? excludeId,
        CancellationToken ct)
    {
        var (prefix, nextSeq, counter) = await ComputeInternalSequenceAsync(companyId, financialYearId, mediaType, false, ct);
        var counterKey = $"{companyId}::{financialYearId}::{mediaType}";

        var cleaned = (candidate ?? string.Empty).Trim().ToUpperInvariant();
        var isDraftRef = cleaned.StartsWith("DRAFT-", StringComparison.Ordinal);
        var duplicate = !string.IsNullOrWhiteSpace(cleaned) && await _db.SupplierBills.AsNoTracking()
            .AnyAsync(b => b.BillNumber == cleaned && (excludeId == null || b.Id != excludeId), ct);

        var assigned = cleaned;
        if (string.IsNullOrWhiteSpace(assigned) || isDraftRef || duplicate)
        {
            var width = nextSeq >= 1000 ? 4 : 3;
            assigned = $"{prefix}{nextSeq.ToString(new string('0', width), CultureInfo.InvariantCulture)}";
        }

        var usedSeq = assigned.StartsWith(prefix, StringComparison.Ordinal) &&
                      int.TryParse(assigned[prefix.Length..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed)
            ? Math.Max(nextSeq - 1, parsed)
            : nextSeq;

        if (counter is null)
        {
            _db.SupplierBillNumberCounters.Add(new SupplierBillNumberCounter
            {
                CounterKey = counterKey,
                LastSequence = Math.Max(1, usedSeq),
                UpdatedAtUtc = DateTime.UtcNow
            });
        }
        else
        {
            counter.LastSequence = Math.Max(counter.LastSequence, usedSeq);
            counter.UpdatedAtUtc = DateTime.UtcNow;
        }

        return assigned;
    }

    private async Task<string> ResolveDraftInternalReferenceAsync(
        string companyId,
        string financialYearId,
        string mediaType,
        string? candidate,
        string? excludeId,
        CancellationToken ct)
    {
        var cleaned = (candidate ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(cleaned))
        {
            var (prefix, nextSeq, _) = await ComputeInternalSequenceAsync(companyId, financialYearId, mediaType, true, ct);
            return $"{prefix}{nextSeq:00}";
        }

        var exists = await _db.SupplierBills.AsNoTracking()
            .AnyAsync(b => b.BillNumber == cleaned && (excludeId == null || b.Id != excludeId), ct);
        if (exists)
        {
            var (prefix, nextSeq, _) = await ComputeInternalSequenceAsync(companyId, financialYearId, mediaType, true, ct);
            return $"{prefix}{nextSeq:00}";
        }

        return cleaned;
    }

    private sealed record CalcResult(
        decimal ExpectedCost,
        decimal ActualGrossAmount,
        decimal CostVariance,
        string TradeDiscountType,
        decimal TradeDiscountPercentage,
        decimal TradeDiscountAmount,
        string AdditionalDiscountType,
        decimal AdditionalDiscountPercentage,
        decimal AdditionalDiscountAmount,
        string AddlDiscountBase,
        decimal DiscountAmount,
        decimal BoxAndPostage,
        decimal MiscellaneousCharges,
        decimal OtherCharges,
        decimal TaxableAmount,
        string TaxType,
        decimal TaxPercentage,
        decimal CgstRate,
        decimal SgstRate,
        decimal IgstRate,
        decimal CgstAmount,
        decimal SgstAmount,
        decimal IgstAmount,
        decimal TaxAmount,
        bool LegacyCessEnabled,
        decimal LegacyCessRate,
        decimal LegacyCessAmount,
        decimal RoundOff,
        decimal NetPayable,
        decimal? SupplierInvoiceStatedTotal,
        decimal ReconciliationDifference,
        string ReconciliationStatus);

    private static CalcResult CalculateTotals(
        string mediaType,
        IReadOnlyList<SupplierBillEntry> entries,
        SaveSupplierBillRequestDto req)
    {
        var isElectronic = mediaType == "Electronic";
        var expectedPaise = entries.Sum(e => ToPaise(e.ExpectedSupplierCost));
        var actualGrossPaise = entries.Sum(e => ToPaise(e.ActualSupplierCost));
        var variancePaise = actualGrossPaise - expectedPaise;

        var trade = ResolveDiscountPaise(req.TradeDiscountType, req.TradeDiscountPercentage, req.TradeDiscountAmountInput, actualGrossPaise);
        var afterTradePaise = Math.Max(0, actualGrossPaise - trade.AmountPaise);

        var addlBase = string.Equals(req.AddlDiscountBase, "GROSS", StringComparison.OrdinalIgnoreCase) ? "GROSS" : "AFTER_TRADE";
        var addl = (Type: "NONE", Pct: 0m, AmountPaise: 0L);
        if (!isElectronic)
        {
            var baseForAddl = addlBase == "GROSS" ? actualGrossPaise : afterTradePaise;
            var rawAddl = ResolveDiscountPaise(req.AdditionalDiscountType, req.AdditionalDiscountPercentage, req.AdditionalDiscountAmountInput, baseForAddl);
            addl = (rawAddl.Type, rawAddl.Pct, Math.Min(afterTradePaise, rawAddl.AmountPaise));
        }

        var totalDiscountPaise = trade.AmountPaise + addl.AmountPaise;
        var netAdvPaise = Math.Max(0, actualGrossPaise - totalDiscountPaise);

        var boxPaise = !isElectronic ? Math.Max(0, ToPaise(req.BoxAndPostage)) : 0L;
        var miscPaise = isElectronic ? Math.Max(0, ToPaise(req.MiscellaneousCharges)) : 0L;
        var otherPaise = Math.Max(0, ToPaise(req.OtherCharges));
        var taxablePaise = netAdvPaise + boxPaise + miscPaise + otherPaise;

        var safeTaxType = req.TaxType is "IGST" or "EXEMPT" ? req.TaxType : "GST";
        var safeRate = safeTaxType == "EXEMPT" ? 0m : Math.Clamp(req.TaxPercentage, 0m, 40m);

        decimal cgstRate = 0, sgstRate = 0, igstRate = 0;
        long cgstPaise = 0, sgstPaise = 0, igstPaise = 0;

        if (taxablePaise > 0 && safeTaxType == "IGST")
        {
            igstRate = safeRate;
            igstPaise = (long)Math.Round(taxablePaise * (safeRate / 100m), 0, MidpointRounding.AwayFromZero);
        }
        else if (taxablePaise > 0 && safeTaxType == "GST")
        {
            cgstRate = RoundCurrency(safeRate / 2m);
            sgstRate = RoundCurrency(safeRate / 2m);
            cgstPaise = (long)Math.Round(taxablePaise * (cgstRate / 100m), 0, MidpointRounding.AwayFromZero);
            sgstPaise = (long)Math.Round(taxablePaise * (sgstRate / 100m), 0, MidpointRounding.AwayFromZero);
        }

        var taxPaise = cgstPaise + sgstPaise + igstPaise;

        long cessPaise = 0;
        var cessEnabled = isElectronic && req.LegacyCessEnabled;
        var cessRate = cessEnabled ? Math.Max(0, RoundCurrency(req.LegacyCessRate)) : 0m;
        if (cessEnabled)
        {
            if (req.LegacyCessAmountInput.HasValue)
                cessPaise = Math.Max(0, ToPaise(req.LegacyCessAmountInput.Value));
            else if (cessRate > 0 && taxPaise > 0)
                cessPaise = (long)Math.Round(taxPaise * (cessRate / 100m), 0, MidpointRounding.AwayFromZero);
        }

        var beforeRoundPaise = taxablePaise + taxPaise + cessPaise;
        long roundOffPaise = 0;
        if (req.RoundOffEnabled && beforeRoundPaise > 0)
        {
            var roundedRupees = (long)Math.Round(beforeRoundPaise / 100m, 0, MidpointRounding.AwayFromZero) * 100;
            roundOffPaise = roundedRupees - beforeRoundPaise;
        }

        var netPayablePaise = Math.Max(0, beforeRoundPaise + roundOffPaise);
        var netPayable = FromPaise(netPayablePaise);

        decimal? statedTotal = req.SupplierInvoiceStatedTotal.HasValue
            ? RoundCurrency(req.SupplierInvoiceStatedTotal.Value)
            : null;
        var reconDiff = statedTotal.HasValue ? RoundCurrency(statedTotal.Value - netPayable) : 0m;
        var absDiff = Math.Abs(reconDiff);
        var reconStatus = !statedTotal.HasValue
            ? "NOT_ENTERED"
            : absDiff <= 0.01m
                ? "MATCHED"
                : absDiff <= ReconciliationTolerance
                    ? "WITHIN_TOLERANCE"
                    : "MATERIAL_MISMATCH";

        return new CalcResult(
            FromPaise(expectedPaise),
            FromPaise(actualGrossPaise),
            FromPaise(variancePaise),
            trade.Type,
            trade.Pct,
            FromPaise(trade.AmountPaise),
            addl.Type,
            addl.Pct,
            FromPaise(addl.AmountPaise),
            addlBase,
            FromPaise(totalDiscountPaise),
            FromPaise(boxPaise),
            FromPaise(miscPaise),
            FromPaise(otherPaise),
            FromPaise(taxablePaise),
            safeTaxType,
            safeRate,
            cgstRate,
            sgstRate,
            igstRate,
            FromPaise(cgstPaise),
            FromPaise(sgstPaise),
            FromPaise(igstPaise),
            FromPaise(taxPaise),
            cessEnabled,
            cessRate,
            FromPaise(cessPaise),
            FromPaise(roundOffPaise),
            netPayable,
            statedTotal,
            reconDiff,
            reconStatus);
    }

    private static (string Type, decimal Pct, long AmountPaise) ResolveDiscountPaise(
        string? rawType,
        decimal pctValue,
        decimal fixedValue,
        long basePaise)
    {
        if (basePaise <= 0) return ("NONE", 0, 0);
        var type = (rawType ?? "NONE").Trim().ToUpperInvariant();
        if (type == "PERCENTAGE")
        {
            var pct = Math.Clamp(pctValue, 0m, 100m);
            var amt = Math.Min(basePaise, (long)Math.Round(basePaise * (pct / 100m), 0, MidpointRounding.AwayFromZero));
            return ("PERCENTAGE", RoundCurrency(pct), amt);
        }
        if (type == "FIXED")
        {
            var amt = Math.Min(basePaise, Math.Max(0, ToPaise(fixedValue)));
            var pct = RoundCurrency((decimal)amt / basePaise * 100m);
            return ("FIXED", pct, amt);
        }
        return ("NONE", 0, 0);
    }

    internal static (decimal PaidAmount, decimal OutstandingPayable, string PaymentStatus, bool IsOverdue, int OverdueDays) ComputePaymentSummary(
        SupplierBill bill,
        DateOnly referenceDate)
    {
        var total = RoundCurrency(bill.NetPayable);
        if (!string.Equals(bill.LifecycleStatus, "Recorded", StringComparison.OrdinalIgnoreCase))
        {
            return (0, 0, bill.LifecycleStatus == "Cancelled" ? "Cancelled" : "Draft", false, 0);
        }

        var allocated = bill.PaymentAllocations
            .Where(a => a.AllocationDate <= referenceDate)
            .Sum(a => Math.Max(0, a.Amount));

        var paid = Math.Min(total, RoundCurrency(allocated));
        var outstanding = Math.Max(0, RoundCurrency(total - paid));

        var status = outstanding <= 0 && total > 0
            ? "Paid"
            : paid > 0 && outstanding > 0
                ? "Partially Paid"
                : "Unpaid";

        var isOverdue = outstanding > 0 && bill.DueDate < referenceDate;
        var overdueDays = isOverdue ? Math.Max(1, referenceDate.DayNumber - bill.DueDate.DayNumber) : 0;

        return (paid, outstanding, status, isOverdue, overdueDays);
    }

    private static SupplierBillListItemDto MapListItemDto(SupplierBill bill, DateOnly today)
    {
        var pay = ComputePaymentSummary(bill, today);
        var distinctRos = bill.Entries.Select(e => e.ReleaseOrderNumber).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct(StringComparer.Ordinal).ToList();
        var distinctClients = bill.Entries.Select(e => e.ClientName).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct(StringComparer.Ordinal).ToList();
        var billDate = bill.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        return new SupplierBillListItemDto
        {
            Id = bill.Id,
            CompanyId = bill.CompanyId,
            BranchId = bill.BranchId,
            FinancialYearId = bill.FinancialYearId,
            MediaType = bill.MediaType,
            InternalReferenceNumber = !string.IsNullOrWhiteSpace(bill.InternalReferenceNumber) ? bill.InternalReferenceNumber : bill.BillNumber,
            SupplierBillNumber = bill.SupplierBillNumber ?? string.Empty,
            BillNumber = bill.SupplierBillNumber ?? bill.BillNumber,
            SupplierId = bill.SupplierId ?? string.Empty,
            SupplierName = !string.IsNullOrWhiteSpace(bill.SupplierNameSnapshot) ? bill.SupplierNameSnapshot : (bill.SupplierId ?? "—"),
            SupplierState = bill.SupplierState,
            ClientId = bill.ClientId,
            ClientName = distinctClients.Count > 0 ? string.Join(", ", distinctClients) : "—",
            BillDate = billDate,
            TransactionDate = billDate,
            DueDate = bill.DueDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            EntryCount = bill.Entries.Count,
            RoCount = distinctRos.Count,
            RoNumbersLabel = distinctRos.Count > 0 ? string.Join(", ", distinctRos) : "—",
            ActualGrossAmount = bill.ActualGrossAmount,
            TaxAmount = bill.TaxAmount,
            NetPayable = RoundCurrency(bill.NetPayable),
            NetAmount = RoundCurrency(bill.NetPayable),
            PaidAmount = pay.PaidAmount,
            OutstandingPayable = pay.OutstandingPayable,
            LifecycleStatus = bill.LifecycleStatus,
            Status = bill.Status,
            PaymentStatus = pay.PaymentStatus,
            IsOverdue = pay.IsOverdue,
            OverdueDays = pay.OverdueDays,
            ReconciliationStatus = bill.ReconciliationStatus,
            AttachmentIds = ParseAttachmentIds(bill.AttachmentIdsJson),
            RowVersion = bill.RowVersion ?? string.Empty
        };
    }

    internal static SupplierBillDetailDto MapDetailDto(SupplierBill bill, DateOnly today)
    {
        var pay = ComputePaymentSummary(bill, today);
        var distinctRos = bill.Entries.Select(e => e.ReleaseOrderNumber).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct(StringComparer.Ordinal).ToList();
        var distinctClients = bill.Entries.Select(e => e.ClientName).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct(StringComparer.Ordinal).ToList();
        var billDate = bill.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        return new SupplierBillDetailDto
        {
            Id = bill.Id,
            CompanyId = bill.CompanyId,
            BranchId = bill.BranchId,
            FinancialYearId = bill.FinancialYearId,
            SupplierInvoiceFinancialYear = bill.SupplierInvoiceFinancialYear,
            MediaType = bill.MediaType,
            SupplierType = bill.SupplierType ?? (bill.MediaType == "Electronic" ? "Media Company" : "Publisher"),
            SupplierId = bill.SupplierId ?? string.Empty,
            PublisherId = bill.PublisherId,
            MediaCompanyId = bill.MediaCompanyId,
            ClientId = bill.ClientId,
            ClientName = distinctClients.Count > 0 ? string.Join(", ", distinctClients) : "—",
            SupplierName = !string.IsNullOrWhiteSpace(bill.SupplierNameSnapshot) ? bill.SupplierNameSnapshot : (bill.SupplierId ?? "—"),
            SupplierNameSnapshot = bill.SupplierNameSnapshot,
            SupplierAddressSnapshot = bill.SupplierAddressSnapshot,
            SupplierGstinSnapshot = bill.SupplierGstinSnapshot,
            SupplierState = bill.SupplierState,
            StateCode = bill.StateCode,
            PlaceOfSupply = bill.PlaceOfSupply,
            InternalReferenceNumber = !string.IsNullOrWhiteSpace(bill.InternalReferenceNumber) ? bill.InternalReferenceNumber : bill.BillNumber,
            SupplierBillNumber = bill.SupplierBillNumber ?? string.Empty,
            BillNumber = bill.SupplierBillNumber ?? bill.BillNumber,
            SupplierReferenceNumber = bill.SupplierReferenceNumber,
            BillDate = billDate,
            TransactionDate = billDate,
            DueDate = bill.DueDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            BillReceivedDate = bill.BillReceivedDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            ExpectedCost = bill.ExpectedCost,
            ActualGrossAmount = bill.ActualGrossAmount,
            CostVariance = bill.CostVariance,
            TradeDiscountType = bill.TradeDiscountType,
            TradeDiscountPercentage = bill.TradeDiscountPercentage,
            TradeDiscountAmount = bill.TradeDiscountAmount,
            AdditionalDiscountType = bill.AdditionalDiscountType,
            AdditionalDiscountPercentage = bill.AdditionalDiscountPercentage,
            AdditionalDiscountAmount = bill.AdditionalDiscountAmount,
            AddlDiscountBase = bill.AddlDiscountBase,
            DiscountAmount = bill.DiscountAmount,
            BoxAndPostage = bill.BoxAndPostage,
            MiscellaneousCharges = bill.MiscellaneousCharges,
            OtherCharges = bill.OtherCharges,
            BoldTickFlag = bill.BoldTickFlag,
            TaxableAmount = bill.TaxableAmount,
            TaxType = bill.TaxType,
            TaxPercentage = bill.TaxPercentage,
            TaxBreakdown = new SupplierBillTaxBreakdownDto
            {
                TaxType = bill.TaxType,
                TaxPercentage = bill.TaxPercentage,
                CgstRate = bill.CgstRate,
                SgstRate = bill.SgstRate,
                IgstRate = bill.IgstRate,
                CgstAmount = bill.CgstAmount,
                SgstAmount = bill.SgstAmount,
                IgstAmount = bill.IgstAmount,
                TotalTaxAmount = bill.TaxAmount
            },
            TaxAmount = bill.TaxAmount,
            LegacyCessEnabled = bill.LegacyCessEnabled,
            LegacyCessRate = bill.LegacyCessRate,
            LegacyCessAmount = bill.LegacyCessAmount,
            RoundOffEnabled = bill.RoundOffEnabled,
            RoundOff = bill.RoundOff,
            NetPayable = RoundCurrency(bill.NetPayable),
            NetAmount = RoundCurrency(bill.NetPayable),
            PaidAmount = pay.PaidAmount,
            OutstandingPayable = pay.OutstandingPayable,
            SupplierInvoiceStatedTotal = bill.SupplierInvoiceStatedTotal,
            SupplierStatedTaxAmount = bill.SupplierStatedTaxAmount,
            ReconciliationDifference = bill.ReconciliationDifference,
            ReconciliationStatus = bill.ReconciliationStatus,
            ReconciliationReason = bill.ReconciliationReason,
            LifecycleStatus = bill.LifecycleStatus,
            Status = bill.Status,
            PaymentStatus = pay.PaymentStatus,
            IsOverdue = pay.IsOverdue,
            OverdueDays = pay.OverdueDays,
            EntryCount = bill.Entries.Count,
            RoCount = distinctRos.Count,
            RoNumbersLabel = distinctRos.Count > 0 ? string.Join(", ", distinctRos) : "—",
            AttachmentIds = ParseAttachmentIds(bill.AttachmentIdsJson),
            Remarks = bill.Remarks,
            CreatedBy = bill.CreatedBy,
            RecordedBy = bill.RecordedBy,
            CreatedAt = bill.CreatedAtUtc.ToString("O"),
            UpdatedAt = (bill.UpdatedAtUtc ?? bill.CreatedAtUtc).ToString("O"),
            RecordedAt = bill.RecordedAtUtc?.ToString("O"),
            CancelledAt = bill.CancelledAtUtc?.ToString("O"),
            CancellationReason = bill.CancellationReason,
            RowVersion = bill.RowVersion ?? string.Empty,
            Entries = bill.Entries.Select(e => new SupplierBillEntryDto
            {
                Id = e.Id,
                SupplierBillId = e.SupplierBillId,
                ReleaseOrderEntryId = e.ReleaseOrderEntryId,
                ReleaseOrderId = e.ReleaseOrderId,
                ReleaseOrderNumber = e.ReleaseOrderNumber,
                RoDate = e.RoDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                SourceOrderId = e.SourceOrderId,
                SourceOrderNumber = e.SourceOrderNumber,
                ClientId = e.ClientId,
                ClientName = e.ClientName,
                MediaType = e.MediaType,
                PublisherId = e.PublisherId,
                MediaCompanyId = e.MediaCompanyId,
                PublicationId = e.PublicationId,
                ChannelId = e.ChannelId,
                PublicationSnapshot = e.PublicationSnapshot,
                EditionSnapshot = e.EditionSnapshot,
                ChannelSnapshot = e.ChannelSnapshot,
                ProgrammeSnapshot = e.ProgrammeSnapshot,
                PositionSnapshot = e.PositionSnapshot,
                ExecutionDate = e.ExecutionDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                TimeFrom = e.TimeFrom,
                TimeTo = e.TimeTo,
                IsNextDay = e.IsNextDay,
                AdvertisementSize = e.AdvertisementSize,
                Duration = e.Duration,
                RateBasis = e.RateBasis,
                ExpectedSupplierRate = e.ExpectedSupplierRate,
                ExpectedSupplierCost = e.ExpectedSupplierCost,
                ActualSupplierCost = e.ActualSupplierCost,
                CostVariance = e.CostVariance,
                VarianceReason = e.VarianceReason,
                ExecutionStatus = e.ExecutionStatus,
                TaxRate = e.TaxRate,
                TaxTreatment = e.TaxTreatment
            }).ToList()
        };
    }

    private async Task<string> ResolveBranchKeyAsync(string? companyId, string branchId, CancellationToken ct)
    {
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                (string.IsNullOrWhiteSpace(companyId) || b.CompanyId == companyId) &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);
        return branch?.Name ?? branchId;
    }

    private static IEnumerable<SupplierBillListItemDto> ApplySorting(
        IEnumerable<SupplierBillListItemDto> items,
        string? sortBy,
        string? sortDir)
    {
        var desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
        return (sortBy?.Trim().ToLowerInvariant()) switch
        {
            "internalreferencenumber" => desc ? items.OrderByDescending(x => x.InternalReferenceNumber) : items.OrderBy(x => x.InternalReferenceNumber),
            "supplierbillnumber" => desc ? items.OrderByDescending(x => x.SupplierBillNumber) : items.OrderBy(x => x.SupplierBillNumber),
            "suppliername" => desc ? items.OrderByDescending(x => x.SupplierName) : items.OrderBy(x => x.SupplierName),
            "duedate" => desc ? items.OrderByDescending(x => x.DueDate) : items.OrderBy(x => x.DueDate),
            "netpayable" => desc ? items.OrderByDescending(x => x.NetPayable) : items.OrderBy(x => x.NetPayable),
            "outstandingpayable" => desc ? items.OrderByDescending(x => x.OutstandingPayable) : items.OrderBy(x => x.OutstandingPayable),
            _ => desc
                ? items.OrderByDescending(x => x.BillDate).ThenByDescending(x => x.InternalReferenceNumber)
                : items.OrderBy(x => x.BillDate).ThenBy(x => x.InternalReferenceNumber)
        };
    }

    private static string ResolveIndianFyFromDate(DateOnly date, string fallbackFyId)
    {
        if (date.Year < 2000) return fallbackFyId;
        var startYear = date.Month >= 4 ? date.Year : date.Year - 1;
        return $"{startYear}-{startYear + 1}";
    }

    private static string FormatFyShort(string fyId)
    {
        var parts = (fyId ?? string.Empty).Split('-', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 2 && parts[0].Length == 4 && parts[1].Length >= 2)
            return $"{parts[0][2..]}{parts[1][^2..]}";
        return "2627";
    }

    private static List<string> ParseAttachmentIds(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch { return []; }
    }

    private static DateOnly GetIstToday() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
    private static DateOnly? TryParseDate(string? raw) =>
        DateOnly.TryParseExact(raw?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) ? d : null;
    private static long ToPaise(decimal amount) => (long)Math.Round(amount * 100m, 0, MidpointRounding.AwayFromZero);
    private static decimal FromPaise(long paise) => Math.Round(paise / 100m, 2, MidpointRounding.AwayFromZero);
    private static decimal RoundCurrency(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);
    private static string NormalizeMediaType(string? mediaType) =>
        string.Equals(mediaType?.Trim(), "Electronic", StringComparison.OrdinalIgnoreCase) ? "Electronic" : "Print";
    private static string? NullIfBlank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    private static string? Truncate(string? value, int maxLength) =>
        string.IsNullOrWhiteSpace(value) ? null : (value.Trim().Length <= maxLength ? value.Trim() : value.Trim()[..maxLength]);
    private static string GenerateId(string prefix) =>
        $"{prefix}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds():X}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";

    private static string EscapeCsv(string? value)
    {
        var s = value ?? string.Empty;
        if (s.Length > 0 && s[0] is '=' or '+' or '-' or '@' or '\t' or '\r') s = "'" + s;
        return s.Contains('"') || s.Contains(',') || s.Contains('\n') || s.Contains('\r')
            ? $"\"{s.Replace("\"", "\"\"")}\""
            : s;
    }
}

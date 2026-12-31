using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.ClientBills;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IClientBillService
{
    Task<ClientBillListResponseDto> GetBillsAsync(ClientBillFilterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportCsvAsync(ClientBillFilterQuery query, CancellationToken ct = default);
    Task<ClientBillDetailDto> GetByIdAsync(string id, string? companyId, CancellationToken ct = default);
    Task<NextBillNumberResponseDto> PreviewNextBillNumberAsync(string companyId, string branchId, string financialYearId, string mediaType, bool isDraft, CancellationToken ct = default);
    Task<ClientBillProfileDto?> GetClientProfileAsync(string clientId, string? companyId, CancellationToken ct = default);
    Task<ClientPreviousDueDto> GetClientPreviousDueAsync(string clientId, string companyId, string? branchId, string? excludeBillId, string? asOnDate, CancellationToken ct = default);
    Task<IReadOnlyList<EligibleRoEntryDto>> GetEligibleRoEntriesAsync(EligibleRoEntryFilterQuery query, CancellationToken ct = default);
    Task<ClientBillDetailDto> CreateBillAsync(SaveClientBillRequestDto request, string username, CancellationToken ct = default);
    Task<ClientBillDetailDto> UpdateBillAsync(string id, SaveClientBillRequestDto request, string? ifMatchVersion, string username, CancellationToken ct = default);
    Task<ClientBillDetailDto> IssueBillAsync(string id, SaveClientBillRequestDto request, string? ifMatchVersion, string username, CancellationToken ct = default);
    Task<ClientBillDetailDto> CancelBillAsync(string id, CancelClientBillRequestDto request, CancellationToken ct = default);
    Task DeleteDraftAsync(string id, CancellationToken ct = default);
}

public sealed class ClientBillService : IClientBillService
{
    private const decimal DefaultPrintTaxRate = 5m;
    private const decimal DefaultElectronicTaxRate = 18m;
    private readonly AppDbContext _db;

    public ClientBillService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<ClientBillListResponseDto> GetBillsAsync(ClientBillFilterQuery query, CancellationToken ct = default)
    {
        var enriched = await LoadFilteredListItemsAsync(query, ct);

        // KPIs strictly derived from active Issued invoices (excludes Draft & Cancelled)
        var issued = enriched.Where(b => string.Equals(b.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase)).ToList();
        var summary = new ClientBillSummaryDto
        {
            TotalBilled = RoundCurrency(issued.Sum(b => b.GrandTotal)),
            TotalCollected = RoundCurrency(issued.Sum(b => b.ReceivedAmount)),
            TotalOutstanding = RoundCurrency(issued.Sum(b => b.OutstandingAmount)),
            TotalOverdue = RoundCurrency(issued.Where(b => b.IsOverdue).Sum(b => b.OutstandingAmount)),
            IssuedCount = issued.Count
        };

        var sorted = ApplySorting(enriched, query.SortBy, query.SortDir).ToList();
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 10 : query.PageSize, 1, 200);
        var paged = sorted.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new ClientBillListResponseDto
        {
            Summary = summary,
            Items = paged,
            TotalCount = sorted.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<byte[]> ExportCsvAsync(ClientBillFilterQuery query, CancellationToken ct = default)
    {
        var enriched = ApplySorting(await LoadFilteredListItemsAsync(query, ct), query.SortBy, query.SortDir);

        var sb = new StringBuilder();
        sb.AppendLine("Bill Number,Bill Date,Client,Branch,RO Entries,Due Date,Taxable Value,Tax Amount,Total Amount,Received Amount,Outstanding Amount,Bill Status,Payment Status");

        foreach (var b in enriched)
        {
            var payStatus = b.IsOverdue ? $"{b.PaymentStatus} (Overdue)" : b.PaymentStatus;
            sb.Append(EscapeCsv(b.BillNumber)).Append(',')
              .Append(EscapeCsv(b.BillDate)).Append(',')
              .Append(EscapeCsv(b.ClientName)).Append(',')
              .Append(EscapeCsv(b.BranchId)).Append(',')
              .Append(b.EntryCount.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(b.DueDate)).Append(',')
              .Append(b.TaxableValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(b.TaxAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(b.GrandTotal.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(b.ReceivedAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(b.OutstandingAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(b.LifecycleStatus)).Append(',')
              .Append(EscapeCsv(payStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<ClientBillDetailDto> GetByIdAsync(string id, string? companyId, CancellationToken ct = default)
    {
        var bill = await _db.ClientBills.AsNoTracking()
            .Include(b => b.Entries)
            .Include(b => b.ReceiptAllocations)
            .FirstOrDefaultAsync(b =>
                b.Id == id &&
                (string.IsNullOrWhiteSpace(companyId) || b.CompanyId == companyId), ct);

        if (bill is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "CLIENT_BILL_NOT_FOUND",
                $"Client Bill '{id}' was not found.");
        }

        return MapDetailDto(bill, GetIstToday());
    }

    public async Task<NextBillNumberResponseDto> PreviewNextBillNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string mediaType,
        bool isDraft,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(companyId) || string.IsNullOrWhiteSpace(branchId) || string.IsNullOrWhiteSpace(financialYearId))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_NUMBER_SCOPE",
                "CompanyId, BranchId, and FinancialYearId are required to preview the next bill number.");
        }

        var normalizedMedia = NormalizeMediaType(mediaType);
        var (prefix, nextSeq, _) = await ComputeBillSequenceAsync(companyId, branchId, financialYearId, normalizedMedia, isDraft, ct);
        var width = isDraft ? 2 : (nextSeq >= 1000 ? 4 : 3);

        return new NextBillNumberResponseDto
        {
            BillNumber = $"{prefix}{nextSeq.ToString(new string('0', width), CultureInfo.InvariantCulture)}",
            Prefix = prefix,
            NextSequence = nextSeq
        };
    }

    public async Task<ClientBillProfileDto?> GetClientProfileAsync(
        string clientId,
        string? companyId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(clientId)) return null;

        var client = await _db.Clients.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == clientId && (string.IsNullOrWhiteSpace(companyId) || c.CompanyId == companyId), ct);

        var account = await _db.AccountMasters.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == clientId && (string.IsNullOrWhiteSpace(companyId) || a.CompanyId == companyId), ct);

        if (client is null && account is null) return null;

        var name = account?.Name ?? client?.Name ?? string.Empty;
        var city = account?.CityName ?? client?.City ?? string.Empty;
        var state = account?.StateName ?? string.Empty;
        var gstin = account?.Gstin ?? client?.Gstin ?? string.Empty;
        var stateCode = gstin.Length >= 2 ? gstin[..2] : string.Empty;
        var placeOfSupply = !string.IsNullOrWhiteSpace(state) && !string.IsNullOrWhiteSpace(stateCode)
            ? $"{stateCode} - {state}"
            : (!string.IsNullOrWhiteSpace(state) ? state : city);

        return new ClientBillProfileDto
        {
            ClientId = clientId,
            BillingNameSnapshot = name,
            BillingAddressSnapshot = string.Empty,
            City = city,
            BillingState = state,
            StateCode = stateCode,
            PlaceOfSupply = placeOfSupply,
            ClientGstinSnapshot = gstin,
            ClientMobileSnapshot = string.Empty,
            ClientEmailSnapshot = string.Empty,
            CreditDays = null
        };
    }

    public async Task<ClientPreviousDueDto> GetClientPreviousDueAsync(
        string clientId,
        string companyId,
        string? branchId,
        string? excludeBillId,
        string? asOnDate,
        CancellationToken ct = default)
    {
        var refDate = TryParseDate(asOnDate) ?? GetIstToday();
        if (string.IsNullOrWhiteSpace(clientId) || string.IsNullOrWhiteSpace(companyId))
        {
            return new ClientPreviousDueDto
            {
                PreviousDue = 0,
                OpenInvoiceCount = 0,
                AsOnDate = refDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
            };
        }

        var q = _db.ClientBills.AsNoTracking()
            .Include(b => b.ReceiptAllocations)
            .Where(b =>
                b.CompanyId == companyId &&
                b.ClientId == clientId &&
                b.LifecycleStatus == "Issued");

        if (!string.IsNullOrWhiteSpace(excludeBillId))
            q = q.Where(b => b.Id != excludeBillId);

        if (!string.IsNullOrWhiteSpace(branchId) && !string.Equals(branchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(companyId, branchId, ct);
            q = q.Where(b => b.BranchId == branchId || b.BranchId == bk);
        }

        var bills = await q.ToListAsync(ct);
        decimal prevDue = 0;
        var openCount = 0;

        foreach (var bill in bills)
        {
            var summary = ComputePaymentSummary(bill, refDate);
            if (summary.OutstandingAmount > 0)
            {
                prevDue = RoundCurrency(prevDue + summary.OutstandingAmount);
                openCount++;
            }
        }

        return new ClientPreviousDueDto
        {
            PreviousDue = prevDue,
            OpenInvoiceCount = openCount,
            AsOnDate = refDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
        };
    }

    public async Task<IReadOnlyList<EligibleRoEntryDto>> GetEligibleRoEntriesAsync(
        EligibleRoEntryFilterQuery query,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(query.CompanyId) || string.IsNullOrWhiteSpace(query.ClientId))
        {
            return [];
        }

        var mediaType = NormalizeMediaType(query.MediaType);
        var isElectronic = mediaType == "Electronic";
        var requiredExecStatus = isElectronic ? "Telecast" : "Published";

        var activeBilledEntryIds = (await _db.ClientBillEntries.AsNoTracking()
            .Where(e =>
                e.ClientBill.LifecycleStatus == "Issued" &&
                (string.IsNullOrWhiteSpace(query.ExcludeBillId) || e.ClientBillId != query.ExcludeBillId))
            .Select(e => e.ReleaseOrderEntryId)
            .ToListAsync(ct))
            .ToHashSet(StringComparer.Ordinal);

        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r =>
                r.CompanyId == query.CompanyId &&
                r.ClientId == query.ClientId &&
                r.MediaType == mediaType &&
                r.LifecycleStatus == "Issued");

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(r => r.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == bk);
        }

        if (!string.IsNullOrWhiteSpace(query.SupplierAccountId))
            q = q.Where(r => r.SupplierId == query.SupplierAccountId);

        if (!string.IsNullOrWhiteSpace(query.RoNumber))
        {
            var roTerm = query.RoNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.RoNumber.ToLower().Contains(roTerm));
        }

        if (!string.IsNullOrWhiteSpace(query.SourceOrderNumber))
        {
            var srcTerm = query.SourceOrderNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.SourceOrderNumber != null && r.SourceOrderNumber.ToLower().Contains(srcTerm));
        }

        var startDate = TryParseDate(query.StartDate);
        var endDate = TryParseDate(query.EndDate);
        var ros = await q.ToListAsync(ct);

        var results = new List<EligibleRoEntryDto>();
        foreach (var ro in ros)
        {
            foreach (var entry in ro.Entries)
            {
                if (entry.ExecutionStatus != requiredExecStatus) continue;
                if (activeBilledEntryIds.Contains(entry.Id)) continue;
                if (!string.IsNullOrWhiteSpace(entry.ClientBillId) &&
                    entry.ClientBillId != query.ExcludeBillId &&
                    entry.BillingStatus == "Billed to Client")
                {
                    continue;
                }

                var execDate = entry.PublishDate ?? ro.ScheduleDate;
                if (startDate.HasValue && execDate < startDate.Value) continue;
                if (endDate.HasValue && execDate > endDate.Value) continue;

                if (!string.IsNullOrWhiteSpace(query.PublicationId) &&
                    !string.Equals(entry.PublicationId ?? ro.PublicationId, query.PublicationId, StringComparison.Ordinal))
                {
                    continue;
                }

                if (!string.IsNullOrWhiteSpace(query.EditionId) &&
                    !string.Equals(entry.EditionId, query.EditionId, StringComparison.Ordinal) &&
                    !string.Equals(ro.ProgrammeId, query.EditionId, StringComparison.Ordinal))
                {
                    continue;
                }

                var (advBase, extraAmt, designAmt, lineVal) = DeriveRoEntryComponents(entry);
                var totalColCm = RoundCurrency(entry.Width * entry.Height);
                var pubName = entry.PublicationName ?? ro.PublicationOrChannel;

                results.Add(new EligibleRoEntryDto
                {
                    ReleaseOrderEntryId = entry.Id,
                    ReleaseOrderId = ro.Id,
                    ReleaseOrderNumber = ro.RoNumber,
                    RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    SourceOrderId = ro.SourceOrderId ?? string.Empty,
                    SourceOrderNumber = ro.SourceOrderNumber ?? string.Empty,
                    CompanyId = ro.CompanyId,
                    BranchId = ro.BranchId,
                    FinancialYearId = ro.FinancialYearId,
                    ClientId = ro.ClientId,
                    ClientName = ro.ClientName,
                    SupplierAccountId = ro.SupplierId,
                    SupplierName = ro.SupplierName,
                    MediaType = ro.MediaType,
                    PublicationOrChannelSnapshot = pubName,
                    EditionOrProgrammeSnapshot = isElectronic
                        ? (!string.IsNullOrWhiteSpace(ro.ProgrammeName) ? ro.ProgrammeName : entry.Category ?? "—")
                        : (entry.EditionName ?? ro.EditionOrProgramme),
                    PositionOrSpotSnapshot = entry.PositionName ?? "—",
                    AdvertisementDescription = !string.IsNullOrWhiteSpace(ro.Caption)
                        ? ro.Caption
                        : (!string.IsNullOrWhiteSpace(entry.Material) ? entry.Material : $"{pubName} Ad"),
                    ExecutionDate = execDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    TimeFrom = entry.TelecastTimeFrom ?? string.Empty,
                    TimeTo = entry.TelecastTimeTo ?? string.Empty,
                    IsNextDay = entry.IsNextDay,
                    Category = entry.Category ?? string.Empty,
                    AdvertisementDimensions = isElectronic
                        ? string.Empty
                        : $"{entry.Width:0.##} Col × {entry.Height:0.##} CM ({totalColCm:0.##} sq.cm)",
                    Duration = isElectronic ? entry.DurationSeconds : 0,
                    RateBasis = isElectronic ? (entry.ClientRateBasis ?? "Per 10 Seconds") : "Per Sq.CM",
                    Rate = entry.ClientRate,
                    AdvertisementBaseValue = advBase,
                    ExtraCharges = extraAmt,
                    DesignCharges = designAmt,
                    LineValue = lineVal,
                    ExecutionStatus = entry.ExecutionStatus,
                    ApplicableTaxConfiguration = isElectronic ? DefaultElectronicTaxRate : DefaultPrintTaxRate,
                    TaxTreatment = string.Empty
                });
            }
        }

        return results
            .OrderByDescending(r => r.ExecutionDate, StringComparer.Ordinal)
            .ThenByDescending(r => r.ReleaseOrderNumber, StringComparer.Ordinal)
            .ToList();
    }

    public Task<ClientBillDetailDto> CreateBillAsync(SaveClientBillRequestDto request, string username, CancellationToken ct = default)
    {
        var isIssue = string.Equals(request.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase);
        return PersistBillAsync(null, request, null, isIssue, username, ct);
    }

    public Task<ClientBillDetailDto> UpdateBillAsync(
        string id,
        SaveClientBillRequestDto request,
        string? ifMatchVersion,
        string username,
        CancellationToken ct = default)
    {
        var isIssue = string.Equals(request.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase);
        return PersistBillAsync(id, request, ifMatchVersion, isIssue, username, ct);
    }

    public Task<ClientBillDetailDto> IssueBillAsync(
        string id,
        SaveClientBillRequestDto request,
        string? ifMatchVersion,
        string username,
        CancellationToken ct = default)
    {
        return PersistBillAsync(id, request, ifMatchVersion, true, username, ct);
    }

    private async Task<ClientBillDetailDto> PersistBillAsync(
        string? existingId,
        SaveClientBillRequestDto request,
        string? ifMatchVersion,
        bool isIssuing,
        string username,
        CancellationToken ct)
    {
        var mediaType = NormalizeMediaType(request.MediaType);
        ClientBill? existing = null;

        if (!string.IsNullOrWhiteSpace(existingId))
        {
            existing = await _db.ClientBills
                .Include(b => b.Entries)
                .Include(b => b.ReceiptAllocations)
                .FirstOrDefaultAsync(b => b.Id == existingId, ct);

            if (existing is null)
            {
                throw new AppException(StatusCodes.Status404NotFound, "CLIENT_BILL_NOT_FOUND",
                    $"Client Bill '{existingId}' was not found.");
            }

            if (!string.Equals(existing.LifecycleStatus, "Draft", StringComparison.OrdinalIgnoreCase))
            {
                throw new AppException(StatusCodes.Status409Conflict, "CLIENT_BILL_LOCKED",
                    $"Issued or Cancelled invoices cannot be edited directly. Current status: '{existing.LifecycleStatus}'.");
            }

            var expectedVersion = !string.IsNullOrWhiteSpace(ifMatchVersion)
                ? ifMatchVersion.Trim().Trim('"')
                : request.RowVersion?.Trim();

            if (!string.IsNullOrWhiteSpace(expectedVersion) &&
                !string.IsNullOrWhiteSpace(existing.RowVersion) &&
                !string.Equals(existing.RowVersion, expectedVersion, StringComparison.Ordinal))
            {
                throw new AppException(StatusCodes.Status409Conflict, "CONCURRENCY_CONFLICT",
                    "This invoice was modified by another user. Refresh and try again.");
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
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_BILL_DATE", "Valid Bill Date (yyyy-MM-dd) is required.");

        var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == fyId, ct);
        if (fy is not null && (billDate < fy.StartDate || billDate > fy.EndDate))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "BILL_DATE_OUT_OF_FY",
                $"Bill Date must fall within Financial Year {fyId}.");
        }

        var dueDate = TryParseDate(request.DueDate) ?? billDate;
        if (dueDate < billDate)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DUE_DATE",
                "Due Date cannot be earlier than Bill Date.");
        }

        var clientId = request.ClientId?.Trim() ?? existing?.ClientId ?? string.Empty;
        if (isIssuing)
        {
            if (string.IsNullOrWhiteSpace(clientId))
                throw new AppException(StatusCodes.Status400BadRequest, "CLIENT_REQUIRED", "Select an active Client before issuing.");
            if (string.IsNullOrWhiteSpace(request.BillToClient))
                throw new AppException(StatusCodes.Status400BadRequest, "BILL_TO_REQUIRED", "Bill To Client name is required.");
            if (request.Entries.Count == 0)
                throw new AppException(StatusCodes.Status400BadRequest, "ENTRIES_REQUIRED", "Select at least one eligible executed RO entry before issuing.");
        }

        // Validate charges, discounts, and tax settings
        ValidateFinancialInputs(request);

        // Load and validate referenced RO entries from DB so values are never fabricated client-side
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

        if (isIssuing)
        {
            var requiredExec = mediaType == "Electronic" ? "Telecast" : "Published";
            var resolvedBranchKey = await ResolveBranchKeyAsync(companyId, branchId, ct);

            var activeBilled = (await _db.ClientBillEntries.AsNoTracking()
                .Where(e =>
                    requestedEntryIds.Contains(e.ReleaseOrderEntryId) &&
                    e.ClientBill.LifecycleStatus == "Issued" &&
                    (existingId == null || e.ClientBillId != existingId))
                .Select(e => new { e.ReleaseOrderEntryId, e.ClientBill.BillNumber })
                .ToListAsync(ct))
                .ToDictionary(x => x.ReleaseOrderEntryId, x => x.BillNumber, StringComparer.Ordinal);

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
                if (!string.Equals(ro.ClientId, clientId, StringComparison.Ordinal))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "RO_CLIENT_MISMATCH",
                        $"Release Order '{ro.RoNumber}' belongs to a different client.");
                }
                if (!string.Equals(roEntry.ExecutionStatus, requiredExec, StringComparison.OrdinalIgnoreCase))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "RO_ENTRY_NOT_EXECUTED",
                        $"RO '{ro.RoNumber}' entry is '{roEntry.ExecutionStatus}'. Only '{requiredExec}' entries can be billed.");
                }
                if (activeBilled.TryGetValue(roEntry.Id, out var dupBillNo))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_BILLING",
                        $"Entry already billed under active invoice '{dupBillNo}'. Duplicate billing blocked.");
                }
            }
        }

        // Compute authoritative bill line items & financial totals server-side
        var billId = existing?.Id ?? GenerateId("CB");
        var billEntries = new List<ClientBillEntry>();
        for (var i = 0; i < request.Entries.Count; i++)
        {
            var reqEntry = request.Entries[i];
            if (!roEntriesMap.TryGetValue(reqEntry.ReleaseOrderEntryId, out var roEntry)) continue;
            var ro = roEntry.ReleaseOrder;
            var (advBase, extraAmt, designAmt, lineVal) = DeriveRoEntryComponents(roEntry);
            var isElectronic = mediaType == "Electronic";
            var totalColCm = RoundCurrency(roEntry.Width * roEntry.Height);
            var pubName = roEntry.PublicationName ?? ro.PublicationOrChannel;

            billEntries.Add(new ClientBillEntry
            {
                Id = !string.IsNullOrWhiteSpace(reqEntry.Id) ? reqEntry.Id! : $"{billId}-E{i + 1}",
                ClientBillId = billId,
                ReleaseOrderEntryId = roEntry.Id,
                ReleaseOrderId = ro.Id,
                ReleaseOrderNumber = ro.RoNumber,
                RoDate = ro.TransactionDate,
                SourceOrderId = ro.SourceOrderId,
                SourceOrderNumber = ro.SourceOrderNumber,
                SupplierAccountId = ro.SupplierId,
                SupplierName = ro.SupplierName,
                MediaType = mediaType,
                PublicationOrChannelSnapshot = pubName,
                EditionOrProgrammeSnapshot = isElectronic
                    ? (!string.IsNullOrWhiteSpace(ro.ProgrammeName) ? ro.ProgrammeName : roEntry.Category)
                    : (roEntry.EditionName ?? ro.EditionOrProgramme),
                PositionOrSpotSnapshot = roEntry.PositionName,
                AdvertisementDescription = !string.IsNullOrWhiteSpace(ro.Caption) ? ro.Caption : (roEntry.Material ?? $"{pubName} Ad"),
                ExecutionDate = roEntry.PublishDate ?? ro.ScheduleDate,
                TimeFrom = roEntry.TelecastTimeFrom,
                TimeTo = roEntry.TelecastTimeTo,
                IsNextDay = roEntry.IsNextDay,
                Category = roEntry.Category,
                AdvertisementDimensions = isElectronic ? null : $"{roEntry.Width:0.##} Col × {roEntry.Height:0.##} CM ({totalColCm:0.##} sq.cm)",
                Duration = isElectronic ? roEntry.DurationSeconds : 0,
                RateBasis = isElectronic ? (roEntry.ClientRateBasis ?? "Per 10 Seconds") : "Per Sq.CM",
                Rate = roEntry.ClientRate,
                AdvertisementBaseValue = advBase,
                ExtraCharges = extraAmt,
                DesignCharges = designAmt,
                LineValue = lineVal,
                ExecutionStatus = roEntry.ExecutionStatus,
                TaxRate = reqEntry.TaxRate,
                TaxTreatment = NullIfBlank(reqEntry.TaxTreatment)
            });
        }

        var calc = CalculateTotals(
            billEntries,
            request.OtherCharges,
            request.DiscountType,
            request.DiscountPercentage,
            request.DiscountAmountInput,
            request.DiscountPreTax,
            request.TaxType,
            request.TaxPercentage,
            request.RoundOffEnabled);

        if (calc.DiscountAmount > 0 && string.IsNullOrWhiteSpace(request.AdjustmentReason))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ADJUSTMENT_REASON_REQUIRED",
                "Discount / Adjustment Reason is required when applying an invoice discount.");
        }

        var profile = string.IsNullOrWhiteSpace(clientId) ? null : await GetClientProfileAsync(clientId, companyId, ct);
        var now = DateTime.UtcNow;
        ClientBill target = null!;

        var strategy = _db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var billNumber = isIssuing
                ? await ReserveIssuedBillNumberAsync(companyId, branchId, fyId, mediaType, request.BillNumber, existing?.Id, ct)
                : await ResolveDraftBillNumberAsync(companyId, branchId, fyId, mediaType, request.BillNumber, existing?.Id, ct);

            if (existing is null)
            {
                target = new ClientBill
                {
                    Id = billId,
                    CompanyId = companyId,
                    BranchId = branchId,
                    FinancialYearId = fyId,
                    MediaType = mediaType,
                    CreatedBy = username,
                    CreatedAtUtc = now
                };
                _db.ClientBills.Add(target);
            }
            else
            {
                target = existing;
                _db.ClientBillEntries.RemoveRange(target.Entries);
                target.Entries.Clear();
            }

            target.BranchId = branchId;
            target.ClientId = clientId;
            target.ClientName = !string.IsNullOrWhiteSpace(request.BillToClient)
                ? request.BillToClient.Trim()
                : (profile?.BillingNameSnapshot ?? string.Empty);
            target.ReleaseOrderId = billEntries.FirstOrDefault()?.ReleaseOrderId;
            target.BillNumber = billNumber;
            target.TransactionDate = billDate;
            target.DueDate = dueDate;
            target.BillToClient = target.ClientName;
            target.BillingAddressSnapshot = NullIfBlank(request.Address) ?? profile?.BillingAddressSnapshot;
            target.City = NullIfBlank(request.City) ?? profile?.City;
            target.BillingState = NullIfBlank(request.BillingState) ?? profile?.BillingState;
            target.StateCode = NullIfBlank(request.StateCode) ?? profile?.StateCode;
            target.PlaceOfSupply = NullIfBlank(request.PlaceOfSupply) ?? profile?.PlaceOfSupply;
            target.ClientGstinSnapshot = NullIfBlank(request.ClientGstin) ?? profile?.ClientGstinSnapshot;
            target.ClientMobileSnapshot = NullIfBlank(request.ClientMobile) ?? profile?.ClientMobileSnapshot;
            target.ClientEmailSnapshot = NullIfBlank(request.ClientEmail) ?? profile?.ClientEmailSnapshot;

            target.AdvertisementBaseValue = calc.AdvertisementBaseValue;
            target.ExtraCharges = calc.ExtraCharges;
            target.BillValue = calc.BillValue;
            target.DesignCharges = calc.DesignCharges;
            target.OtherCharges = calc.OtherCharges;
            target.OtherChargesDescription = NullIfBlank(request.OtherChargesDescription);
            target.GrossAmount = calc.GrossAmount;
            target.DiscountType = calc.DiscountType;
            target.DiscountPercentage = calc.DiscountPercentage;
            target.DiscountAmount = calc.DiscountAmount;
            target.DiscountPreTax = calc.DiscountPreTax;
            target.AdjustmentReason = NullIfBlank(request.AdjustmentReason);
            target.TaxableValue = calc.TaxableValue;
            target.TaxType = calc.TaxType;
            target.TaxPercentage = calc.TaxPercentage;
            target.CgstRate = calc.CgstRate;
            target.SgstRate = calc.SgstRate;
            target.IgstRate = calc.IgstRate;
            target.CgstAmount = calc.CgstAmount;
            target.SgstAmount = calc.SgstAmount;
            target.IgstAmount = calc.IgstAmount;
            target.TaxAmount = calc.TaxAmount;
            target.RoundOffEnabled = request.RoundOffEnabled;
            target.RoundOff = calc.RoundOff;
            target.GrandTotal = calc.GrandTotal;
            target.TotalAmount = calc.GrandTotal;
            target.PreviousDueSnapshot = RoundCurrency(request.PreviousDueSnapshot);

            target.LifecycleStatus = isIssuing ? "Issued" : "Draft";
            target.Status = isIssuing ? "Billed" : "Draft";
            target.BillDoneBy = NullIfBlank(request.BillDoneBy) ?? target.BillDoneBy ?? username;
            target.IssuedBy = isIssuing ? (target.BillDoneBy ?? username) : null;
            target.IssuedAtUtc = isIssuing ? now : null;
            target.UpdatedAtUtc = now;
            target.RowVersion = Guid.NewGuid().ToString("N");

            foreach (var entry in billEntries)
            {
                _db.ClientBillEntries.Add(entry);
                target.Entries.Add(entry);
            }

            if (isIssuing)
            {
                var affectedRoIds = new HashSet<string>(StringComparer.Ordinal);
                foreach (var entry in billEntries)
                {
                    if (roEntriesMap.TryGetValue(entry.ReleaseOrderEntryId, out var roEntry))
                    {
                        roEntry.ClientBillId = target.Id;
                        roEntry.BillingStatus = "Billed to Client";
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
                    var allBilled = billable.Count > 0 && billable.All(e => e.BillingStatus == "Billed to Client");
                    ro.BilledToClient = allBilled;
                    if (allBilled && ro.MediaType == "Print")
                        ro.Status = "Bill to Client";
                    ro.UpdatedAtUtc = now;
                }
            }

            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });

        return MapDetailDto(target, GetIstToday());
    }

    public async Task<ClientBillDetailDto> CancelBillAsync(
        string id,
        CancelClientBillRequestDto request,
        CancellationToken ct = default)
    {
        var bill = await _db.ClientBills
            .Include(b => b.Entries)
            .Include(b => b.ReceiptAllocations)
            .FirstOrDefaultAsync(b => b.Id == id, ct);

        if (bill is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "CLIENT_BILL_NOT_FOUND",
                $"Client Bill '{id}' was not found.");
        }

        if (string.Equals(bill.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "CLIENT_BILL_ALREADY_CANCELLED",
                "This invoice is already cancelled.");
        }

        if (string.Equals(bill.LifecycleStatus, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "DRAFT_CANNOT_CANCEL",
                "Draft invoices cannot be cancelled; delete the draft instead.");
        }

        var allocated = RoundCurrency(bill.ReceiptAllocations.Sum(a => Math.Max(0, a.Amount)));
        if (allocated > 0)
        {
            throw new AppException(StatusCodes.Status409Conflict, "CLIENT_BILL_HAS_ALLOCATIONS",
                $"Cannot cancel {bill.BillNumber}: ₹{allocated:N2} has already been allocated via {bill.ReceiptAllocations.Count} receipt(s). Reverse receipt allocations first.");
        }

        var reason = request.Reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(reason))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "CANCELLATION_REASON_REQUIRED",
                "Cancellation reason is required to cancel an issued invoice.");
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
                .ThenInclude(r => r.Entries)
                .Where(e => roEntryIds.Contains(e.Id) && e.ClientBillId == bill.Id)
                .ToListAsync(ct);

            foreach (var roEntry in roEntries)
            {
                roEntry.ClientBillId = null;
                roEntry.BillingStatus = "Not Billed";
                roEntry.ReleaseOrder.BilledToClient = false;
                if (roEntry.ReleaseOrder.MediaType == "Print" && roEntry.ReleaseOrder.Status == "Bill to Client")
                {
                    roEntry.ReleaseOrder.Status = roEntry.ReleaseOrder.Entries.Any(x => x.ExecutionStatus == "Pending")
                        ? "Pending"
                        : "Published";
                }
                roEntry.ReleaseOrder.UpdatedAtUtc = now;
            }
        }

        await _db.SaveChangesAsync(ct);
        return MapDetailDto(bill, GetIstToday());
    }

    public async Task DeleteDraftAsync(string id, CancellationToken ct = default)
    {
        var bill = await _db.ClientBills.FirstOrDefaultAsync(b => b.Id == id, ct);
        if (bill is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "CLIENT_BILL_NOT_FOUND",
                $"Client Bill '{id}' was not found.");
        }

        if (!string.Equals(bill.LifecycleStatus, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "ONLY_DRAFT_DELETABLE",
                "Only Draft invoices can be deleted. Issued invoices must follow Cancellation workflow.");
        }

        _db.ClientBills.Remove(bill);
        await _db.SaveChangesAsync(ct);
    }

    private async Task<List<ClientBillListItemDto>> LoadFilteredListItemsAsync(
        ClientBillFilterQuery query,
        CancellationToken ct)
    {
        var mediaType = NormalizeMediaType(query.MediaType);
        var q = _db.ClientBills.AsNoTracking()
            .Include(b => b.Entries)
            .Include(b => b.ReceiptAllocations)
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
        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(b => b.ClientId == query.ClientId);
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

        if (!string.IsNullOrWhiteSpace(query.BillDoneBy))
        {
            var by = query.BillDoneBy.Trim().ToLowerInvariant();
            q = q.Where(b => b.BillDoneBy != null && b.BillDoneBy.ToLower().Contains(by));
        }

        var bills = await q.ToListAsync(ct);
        var today = GetIstToday();
        var items = bills.Select(b => MapListItemDto(b, today)).ToList();

        if (!string.IsNullOrWhiteSpace(query.PaymentStatus) && !string.Equals(query.PaymentStatus, "all", StringComparison.OrdinalIgnoreCase))
        {
            items = string.Equals(query.PaymentStatus, "Overdue", StringComparison.OrdinalIgnoreCase)
                ? items.Where(i => i.IsOverdue).ToList()
                : items.Where(i => string.Equals(i.PaymentStatus, query.PaymentStatus, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        if (!string.IsNullOrWhiteSpace(query.RoNumber))
        {
            var roTerm = query.RoNumber.Trim().ToUpperInvariant();
            items = items.Where(i => i.RoNumbersLabel.ToUpperInvariant().Contains(roTerm)).ToList();
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim().ToLowerInvariant();
            items = items.Where(i =>
                i.BillNumber.ToLowerInvariant().Contains(s) ||
                i.ClientName.ToLowerInvariant().Contains(s) ||
                i.RoNumbersLabel.ToLowerInvariant().Contains(s)).ToList();
        }

        return items;
    }

    private async Task<(string Prefix, int NextSequence, ClientBillNumberCounter? Counter)> ComputeBillSequenceAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string mediaType,
        bool isDraft,
        CancellationToken ct)
    {
        var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == financialYearId, ct);
        var fyCode = fy?.Code ?? (financialYearId.Length >= 9 ? $"{financialYearId[2..4]}-{financialYearId[7..9]}" : "26-27");

        if (isDraft)
        {
            var mediaCode = mediaType == "Electronic" ? "E" : "P";
            var draftPrefix = $"DRAFT-{mediaCode}-{fyCode}-";
            var drafts = await _db.ClientBills.AsNoTracking()
                .Where(b => b.CompanyId == companyId && b.LifecycleStatus == "Draft" && b.BillNumber.StartsWith(draftPrefix))
                .Select(b => b.BillNumber)
                .ToListAsync(ct);

            var maxDraft = drafts
                .Select(n => int.TryParse(n[draftPrefix.Length..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var s) ? s : 0)
                .DefaultIfEmpty(0)
                .Max();

            return (draftPrefix, maxDraft + 1, null);
        }

        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b => b.CompanyId == companyId && (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);

        var branchCode = branch?.Code ?? (branchId.Length >= 3 ? branchId[..3].ToUpperInvariant() : branchId.ToUpperInvariant());
        var prefix = mediaType == "Electronic"
            ? $"{branchCode}-{fyCode}/E/"
            : $"GST/{branchCode}-{fyCode}/";
        var counterKey = $"{companyId}::{branch?.Name ?? branchId}::{financialYearId}::{mediaType}";

        var counter = await _db.ClientBillNumberCounters.FirstOrDefaultAsync(c => c.CounterKey == counterKey, ct);
        var highWater = counter?.LastSequence ?? 0;

        var existingNumbers = await _db.ClientBills.AsNoTracking()
            .Where(b => b.CompanyId == companyId && b.FinancialYearId == financialYearId && b.LifecycleStatus != "Draft" && b.BillNumber.StartsWith(prefix))
            .Select(b => b.BillNumber)
            .ToListAsync(ct);

        foreach (var number in existingNumbers)
        {
            if (int.TryParse(number[prefix.Length..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var seq))
            {
                highWater = Math.Max(highWater, seq);
            }
        }

        return (prefix, highWater + 1, counter);
    }

    private async Task<string> ReserveIssuedBillNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string mediaType,
        string? candidate,
        string? excludeId,
        CancellationToken ct)
    {
        var (prefix, nextSeq, counter) = await ComputeBillSequenceAsync(companyId, branchId, financialYearId, mediaType, false, ct);
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b => b.CompanyId == companyId && (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);
        var counterKey = $"{companyId}::{branch?.Name ?? branchId}::{financialYearId}::{mediaType}";

        var cleaned = (candidate ?? string.Empty).Trim().ToUpperInvariant();
        var isDraftRef = cleaned.StartsWith("DRAFT-", StringComparison.Ordinal);
        var duplicate = !string.IsNullOrWhiteSpace(cleaned) && await _db.ClientBills.AsNoTracking()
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
            _db.ClientBillNumberCounters.Add(new ClientBillNumberCounter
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

    private async Task<string> ResolveDraftBillNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string mediaType,
        string? candidate,
        string? excludeId,
        CancellationToken ct)
    {
        var cleaned = (candidate ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(cleaned))
        {
            var (prefix, nextSeq, _) = await ComputeBillSequenceAsync(companyId, branchId, financialYearId, mediaType, true, ct);
            return $"{prefix}{nextSeq:00}";
        }

        var exists = await _db.ClientBills.AsNoTracking()
            .AnyAsync(b => b.BillNumber == cleaned && (excludeId == null || b.Id != excludeId), ct);
        if (exists)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_BILL_NUMBER",
                $"Bill Number '{cleaned}' already exists.");
        }

        return cleaned;
    }

    private sealed record CalcResult(
        decimal AdvertisementBaseValue,
        decimal ExtraCharges,
        decimal BillValue,
        decimal DesignCharges,
        decimal OtherCharges,
        decimal GrossAmount,
        string DiscountType,
        decimal DiscountPercentage,
        decimal DiscountAmount,
        bool DiscountPreTax,
        decimal TaxableValue,
        string TaxType,
        decimal TaxPercentage,
        decimal CgstRate,
        decimal SgstRate,
        decimal IgstRate,
        decimal CgstAmount,
        decimal SgstAmount,
        decimal IgstAmount,
        decimal TaxAmount,
        decimal RoundOff,
        decimal GrandTotal);

    private static CalcResult CalculateTotals(
        IReadOnlyList<ClientBillEntry> entries,
        decimal otherCharges,
        string? discountType,
        decimal discountPercentage,
        decimal discountAmountInput,
        bool discountPreTax,
        string? taxType,
        decimal taxPercentage,
        bool roundOffEnabled)
    {
        var basePaise = entries.Sum(e => ToPaise(e.AdvertisementBaseValue));
        var extraPaise = entries.Sum(e => ToPaise(e.ExtraCharges));
        var designPaise = entries.Sum(e => ToPaise(e.DesignCharges));
        var otherPaise = Math.Max(0, ToPaise(otherCharges));
        var billValuePaise = basePaise + extraPaise;
        var grossPaise = billValuePaise + designPaise + otherPaise;

        var resolvedDiscType = discountType is "PERCENTAGE" or "FIXED" ? discountType : "NONE";
        decimal effectiveDiscPct = 0;
        long discountPaise = 0;

        if (resolvedDiscType == "PERCENTAGE")
        {
            var pct = Math.Clamp(discountPercentage, 0, 100);
            effectiveDiscPct = RoundCurrency(pct);
            discountPaise = Math.Min(grossPaise, (long)Math.Round(grossPaise * (pct / 100m), 0, MidpointRounding.AwayFromZero));
        }
        else if (resolvedDiscType == "FIXED")
        {
            discountPaise = Math.Min(grossPaise, Math.Max(0, ToPaise(discountAmountInput)));
            effectiveDiscPct = grossPaise > 0 ? RoundCurrency((decimal)discountPaise / grossPaise * 100m) : 0;
        }

        var taxablePaise = discountPreTax ? Math.Max(0, grossPaise - discountPaise) : grossPaise;
        var safeTaxType = taxType is "IGST" or "EXEMPT" ? taxType : "GST";
        var safeRate = safeTaxType == "EXEMPT" ? 0m : Math.Clamp(taxPercentage, 0m, 100m);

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
        var postTaxPaise = discountPreTax
            ? taxablePaise + taxPaise
            : Math.Max(0, grossPaise + taxPaise - discountPaise);

        long roundOffPaise = 0;
        if (roundOffEnabled && postTaxPaise > 0)
        {
            var roundedRupees = (long)Math.Round(postTaxPaise / 100m, 0, MidpointRounding.AwayFromZero) * 100;
            roundOffPaise = roundedRupees - postTaxPaise;
        }

        var grandTotalPaise = Math.Max(0, postTaxPaise + roundOffPaise);

        return new CalcResult(
            FromPaise(basePaise),
            FromPaise(extraPaise),
            FromPaise(billValuePaise),
            FromPaise(designPaise),
            FromPaise(otherPaise),
            FromPaise(grossPaise),
            resolvedDiscType,
            effectiveDiscPct,
            FromPaise(discountPaise),
            discountPreTax,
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
            FromPaise(roundOffPaise),
            FromPaise(grandTotalPaise));
    }

    private static void ValidateFinancialInputs(SaveClientBillRequestDto request)
    {
        if (request.OtherCharges < 0)
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_OTHER_CHARGES", "Other Charges cannot be negative.");
        if (request.OtherCharges > 0 && string.IsNullOrWhiteSpace(request.OtherChargesDescription))
            throw new AppException(StatusCodes.Status400BadRequest, "OTHER_CHARGES_DESC_REQUIRED", "Others Description is required when Other Charges exceed ₹0.");
        if (request.DiscountType == "PERCENTAGE" && (request.DiscountPercentage < 0 || request.DiscountPercentage > 100))
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DISCOUNT_PCT", "Discount Percentage must be between 0% and 100%.");
        if (request.DiscountType == "FIXED" && request.DiscountAmountInput < 0)
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DISCOUNT_AMT", "Discount Amount cannot be negative.");
        if (request.TaxPercentage < 0 || request.TaxPercentage > 40)
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_TAX_RATE", "Configured Tax Rate (%) must be between 0% and 40%.");
    }

    private static (decimal AdvBase, decimal ExtraAmt, decimal DesignAmt, decimal LineValue) DeriveRoEntryComponents(ReleaseOrderEntry entry)
    {
        var design = Math.Max(0, RoundCurrency(entry.DesignCharges));
        var colCm = entry.Width * entry.Height;
        var baseFromDims = colCm > 0 && entry.ClientRate > 0 ? RoundCurrency(colCm * entry.ClientRate) : 0;
        var extraFromPct = baseFromDims > 0 && entry.ExtraPercentage > 0 ? RoundCurrency(baseFromDims * (entry.ExtraPercentage / 100m)) : 0;

        decimal advBase;
        decimal extraAmt;
        if (baseFromDims > 0)
        {
            advBase = baseFromDims;
            extraAmt = extraFromPct;
        }
        else
        {
            advBase = Math.Max(0, RoundCurrency(entry.ClientValue - design));
            extraAmt = 0;
        }

        return (advBase, extraAmt, design, RoundCurrency(advBase + extraAmt + design));
    }

    internal static (decimal ReceivedAmount, decimal OutstandingAmount, string PaymentStatus, bool IsOverdue, int OverdueDays) ComputePaymentSummary(
        ClientBill bill,
        DateOnly referenceDate)
    {
        var total = RoundCurrency(bill.GrandTotal > 0 ? bill.GrandTotal : bill.TotalAmount);
        if (!string.Equals(bill.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase))
        {
            return (0, 0, bill.LifecycleStatus == "Cancelled" ? "Cancelled" : "Draft", false, 0);
        }

        var allocated = bill.ReceiptAllocations
            .Where(a => a.AllocationDate <= referenceDate)
            .Sum(a => Math.Max(0, a.Amount));

        var received = Math.Min(total, RoundCurrency(allocated));
        var outstanding = Math.Max(0, RoundCurrency(total - received));

        var status = outstanding <= 0 && total > 0
            ? "Paid"
            : received > 0 && outstanding > 0
                ? "Partially Paid"
                : "Unpaid";

        var isOverdue = outstanding > 0 && bill.DueDate < referenceDate;
        var overdueDays = isOverdue ? Math.Max(1, referenceDate.DayNumber - bill.DueDate.DayNumber) : 0;

        return (received, outstanding, status, isOverdue, overdueDays);
    }

    private static ClientBillListItemDto MapListItemDto(ClientBill bill, DateOnly today)
    {
        var pay = ComputePaymentSummary(bill, today);
        var distinctRos = bill.Entries.Select(e => e.ReleaseOrderNumber).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct(StringComparer.Ordinal).ToList();
        var grandTotal = RoundCurrency(bill.GrandTotal > 0 ? bill.GrandTotal : bill.TotalAmount);
        var billDate = bill.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        return new ClientBillListItemDto
        {
            Id = bill.Id,
            CompanyId = bill.CompanyId,
            BranchId = bill.BranchId,
            FinancialYearId = bill.FinancialYearId,
            MediaType = bill.MediaType,
            BillNumber = bill.BillNumber,
            BillDate = billDate,
            TransactionDate = billDate,
            DueDate = bill.DueDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            ClientId = bill.ClientId,
            ClientName = !string.IsNullOrWhiteSpace(bill.BillToClient) ? bill.BillToClient : bill.ClientName,
            BillToClient = !string.IsNullOrWhiteSpace(bill.BillToClient) ? bill.BillToClient : bill.ClientName,
            EntryCount = bill.Entries.Count,
            RoCount = distinctRos.Count,
            RoNumbersLabel = distinctRos.Count > 0 ? string.Join(", ", distinctRos) : "—",
            TaxableValue = bill.TaxableValue,
            TaxAmount = bill.TaxAmount,
            GrandTotal = grandTotal,
            TotalAmount = grandTotal,
            ReceivedAmount = pay.ReceivedAmount,
            OutstandingAmount = pay.OutstandingAmount,
            LifecycleStatus = bill.LifecycleStatus,
            Status = bill.Status,
            PaymentStatus = pay.PaymentStatus,
            IsOverdue = pay.IsOverdue,
            OverdueDays = pay.OverdueDays,
            BillDoneBy = bill.BillDoneBy,
            RowVersion = bill.RowVersion ?? string.Empty
        };
    }

    internal static ClientBillDetailDto MapDetailDto(ClientBill bill, DateOnly today)
    {
        var pay = ComputePaymentSummary(bill, today);
        var distinctRos = bill.Entries.Select(e => e.ReleaseOrderNumber).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct(StringComparer.Ordinal).ToList();
        var grandTotal = RoundCurrency(bill.GrandTotal > 0 ? bill.GrandTotal : bill.TotalAmount);
        var billDate = bill.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        return new ClientBillDetailDto
        {
            Id = bill.Id,
            CompanyId = bill.CompanyId,
            BranchId = bill.BranchId,
            FinancialYearId = bill.FinancialYearId,
            MediaType = bill.MediaType,
            BillNumber = bill.BillNumber,
            BillDate = billDate,
            TransactionDate = billDate,
            DueDate = bill.DueDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            ClientId = bill.ClientId,
            ClientName = !string.IsNullOrWhiteSpace(bill.BillToClient) ? bill.BillToClient : bill.ClientName,
            BillToClient = !string.IsNullOrWhiteSpace(bill.BillToClient) ? bill.BillToClient : bill.ClientName,
            BillingNameSnapshot = bill.ClientName,
            BillingAddressSnapshot = bill.BillingAddressSnapshot,
            City = bill.City,
            BillingState = bill.BillingState,
            StateCode = bill.StateCode,
            PlaceOfSupply = bill.PlaceOfSupply,
            ClientGstinSnapshot = bill.ClientGstinSnapshot,
            ClientMobileSnapshot = bill.ClientMobileSnapshot,
            ClientEmailSnapshot = bill.ClientEmailSnapshot,
            AdvertisementBaseValue = bill.AdvertisementBaseValue,
            ExtraCharges = bill.ExtraCharges,
            BillValue = bill.BillValue,
            DesignCharges = bill.DesignCharges,
            OtherCharges = bill.OtherCharges,
            OtherChargesDescription = bill.OtherChargesDescription,
            GrossAmount = bill.GrossAmount,
            DiscountType = bill.DiscountType,
            DiscountPercentage = bill.DiscountPercentage,
            DiscountAmount = bill.DiscountAmount,
            DiscountPreTax = bill.DiscountPreTax,
            AdjustmentReason = bill.AdjustmentReason,
            TaxableValue = bill.TaxableValue,
            TaxType = bill.TaxType,
            TaxPercentage = bill.TaxPercentage,
            TaxBreakdown = new ClientBillTaxBreakdownDto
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
            RoundOffEnabled = bill.RoundOffEnabled,
            RoundOff = bill.RoundOff,
            GrandTotal = grandTotal,
            TotalAmount = grandTotal,
            PreviousDueSnapshot = bill.PreviousDueSnapshot,
            ReceivedAmount = pay.ReceivedAmount,
            OutstandingAmount = pay.OutstandingAmount,
            LifecycleStatus = bill.LifecycleStatus,
            Status = bill.Status,
            PaymentStatus = pay.PaymentStatus,
            IsOverdue = pay.IsOverdue,
            OverdueDays = pay.OverdueDays,
            EntryCount = bill.Entries.Count,
            RoCount = distinctRos.Count,
            RoNumbersLabel = distinctRos.Count > 0 ? string.Join(", ", distinctRos) : "—",
            BillDoneBy = bill.BillDoneBy,
            CreatedBy = bill.CreatedBy,
            IssuedBy = bill.IssuedBy,
            CreatedAt = bill.CreatedAtUtc.ToString("O"),
            UpdatedAt = (bill.UpdatedAtUtc ?? bill.CreatedAtUtc).ToString("O"),
            IssuedAt = bill.IssuedAtUtc?.ToString("O"),
            CancelledAt = bill.CancelledAtUtc?.ToString("O"),
            CancellationReason = bill.CancellationReason,
            RowVersion = bill.RowVersion ?? string.Empty,
            Entries = bill.Entries.Select(e => new ClientBillEntryDto
            {
                Id = e.Id,
                ClientBillId = e.ClientBillId,
                ReleaseOrderEntryId = e.ReleaseOrderEntryId,
                ReleaseOrderId = e.ReleaseOrderId,
                ReleaseOrderNumber = e.ReleaseOrderNumber,
                RoDate = e.RoDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                SourceOrderId = e.SourceOrderId,
                SourceOrderNumber = e.SourceOrderNumber,
                SupplierAccountId = e.SupplierAccountId,
                SupplierName = e.SupplierName,
                MediaType = e.MediaType,
                PublicationOrChannelSnapshot = e.PublicationOrChannelSnapshot,
                EditionOrProgrammeSnapshot = e.EditionOrProgrammeSnapshot,
                PositionOrSpotSnapshot = e.PositionOrSpotSnapshot,
                AdvertisementDescription = e.AdvertisementDescription,
                ExecutionDate = e.ExecutionDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                TimeFrom = e.TimeFrom,
                TimeTo = e.TimeTo,
                IsNextDay = e.IsNextDay,
                Category = e.Category,
                AdvertisementDimensions = e.AdvertisementDimensions,
                Duration = e.Duration,
                RateBasis = e.RateBasis,
                Rate = e.Rate,
                AdvertisementBaseValue = e.AdvertisementBaseValue,
                ExtraCharges = e.ExtraCharges,
                DesignCharges = e.DesignCharges,
                LineValue = e.LineValue,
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

    private static IEnumerable<ClientBillListItemDto> ApplySorting(
        IEnumerable<ClientBillListItemDto> items,
        string? sortBy,
        string? sortDir)
    {
        var desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
        return (sortBy?.Trim().ToLowerInvariant()) switch
        {
            "billnumber" => desc ? items.OrderByDescending(x => x.BillNumber) : items.OrderBy(x => x.BillNumber),
            "clientname" => desc ? items.OrderByDescending(x => x.ClientName) : items.OrderBy(x => x.ClientName),
            "duedate" => desc ? items.OrderByDescending(x => x.DueDate) : items.OrderBy(x => x.DueDate),
            "grandtotal" => desc ? items.OrderByDescending(x => x.GrandTotal) : items.OrderBy(x => x.GrandTotal),
            "outstandingamount" => desc ? items.OrderByDescending(x => x.OutstandingAmount) : items.OrderBy(x => x.OutstandingAmount),
            _ => desc
                ? items.OrderByDescending(x => x.BillDate).ThenByDescending(x => x.BillNumber)
                : items.OrderBy(x => x.BillDate).ThenBy(x => x.BillNumber)
        };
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

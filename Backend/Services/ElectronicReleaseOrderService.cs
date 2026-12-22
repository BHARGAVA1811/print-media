using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Orders;
using Printmedia.DTOs.ReleaseOrders;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IElectronicReleaseOrderService
{
    Task<ElectronicRoListResponseDto> GetElectronicRosAsync(ElectronicRoFilterQuery query, CancellationToken ct = default);
    Task<PrintRoSummaryDto> GetSummaryAsync(ElectronicRoFilterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportCsvAsync(ElectronicRoFilterQuery query, CancellationToken ct = default);
    Task<ElectronicRoDetailDto> GetByIdAsync(string id, string? companyId, CancellationToken ct = default);
    Task<IReadOnlyList<EligibleElectronicOrderDto>> GetEligibleElectronicOrdersAsync(string? companyId, string? branchId, string? financialYearId, CancellationToken ct = default);
    Task<ElectronicRoDetailDto> CreateElectronicRoAsync(SaveElectronicRoRequestDto request, string username, CancellationToken ct = default);
    Task<ElectronicRoDetailDto> UpdateRoAsync(string id, SaveElectronicRoRequestDto request, string? ifMatchVersion, string username, CancellationToken ct = default);
    Task<ElectronicRoDetailDto> IssueRoAsync(string id, SaveElectronicRoRequestDto request, string? ifMatchVersion, string username, CancellationToken ct = default);
    Task<ElectronicRoDetailDto> DuplicateRoAsync(string id, DuplicateRoRequestDto request, string username, CancellationToken ct = default);
}

public sealed class ElectronicReleaseOrderService : IElectronicReleaseOrderService
{
    private const string ElectronicMediaType = "Electronic";
    private readonly AppDbContext _db;

    public ElectronicReleaseOrderService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<ElectronicRoListResponseDto> GetElectronicRosAsync(
        ElectronicRoFilterQuery query,
        CancellationToken ct = default)
    {
        var filtered = await BuildFilteredQueryAsync(query, ct);
        var ros = await filtered.Include(r => r.Entries).ToListAsync(ct);

        var items = ProjectListItems(ros);
        var summary = ComputeSummary(ros);
        var sorted = ApplySorting(items, query.SortBy, query.SortDir).ToList();

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 10 : query.PageSize, 1, 200);
        var paged = sorted.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new ElectronicRoListResponseDto
        {
            Summary = summary,
            Items = paged,
            TotalCount = sorted.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<PrintRoSummaryDto> GetSummaryAsync(
        ElectronicRoFilterQuery query,
        CancellationToken ct = default)
    {
        var filtered = await BuildFilteredQueryAsync(query, ct);
        var ros = await filtered.Include(r => r.Entries).ToListAsync(ct);
        return ComputeSummary(ros);
    }

    public async Task<byte[]> ExportCsvAsync(
        ElectronicRoFilterQuery query,
        CancellationToken ct = default)
    {
        var filtered = await BuildFilteredQueryAsync(query, ct);
        var ros = await filtered.Include(r => r.Entries).ToListAsync(ct);
        var items = ApplySorting(ProjectListItems(ros), query.SortBy, query.SortDir);

        var sb = new StringBuilder();
        sb.AppendLine("RO Number,RO Date,Order Form No,Client,Channel Account,Channel,Programme,Telecast Date(s),Spots,Client Value,Media Co. Value,RO Status");

        foreach (var item in items)
        {
            sb.Append(EscapeCsv(item.RoNumber)).Append(',')
              .Append(EscapeCsv(FormatDdMmYyyy(item.RoDate))).Append(',')
              .Append(EscapeCsv(item.SourceOrderNumber ?? (item.SourceType == "DIRECT" ? "Direct RO" : "—"))).Append(',')
              .Append(EscapeCsv(item.ClientName)).Append(',')
              .Append(EscapeCsv(item.SupplierName)).Append(',')
              .Append(EscapeCsv(item.PublicationName)).Append(',')
              .Append(EscapeCsv(item.ProgrammeName)).Append(',')
              .Append(EscapeCsv(item.DateRangeLabel)).Append(',')
              .Append(item.EntryCount.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(item.TotalClientValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(item.TotalSupplierValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(item.LifecycleStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<ElectronicRoDetailDto> GetByIdAsync(
        string id,
        string? companyId,
        CancellationToken ct = default)
    {
        var ro = await _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .FirstOrDefaultAsync(r =>
                r.Id == id &&
                r.MediaType == ElectronicMediaType &&
                (string.IsNullOrWhiteSpace(companyId) || r.CompanyId == companyId), ct);

        if (ro is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "RO_NOT_FOUND",
                $"Electronic Release Order '{id}' was not found.");
        }

        return await BuildDetailDtoAsync(ro, ct);
    }

    public async Task<IReadOnlyList<EligibleElectronicOrderDto>> GetEligibleElectronicOrdersAsync(
        string? companyId,
        string? branchId,
        string? financialYearId,
        CancellationToken ct = default)
    {
        var q = _db.OrderForms.AsNoTracking()
            .Include(o => o.Entries)
            .Where(o =>
                o.MediaType == ElectronicMediaType &&
                (o.Status == "Confirmed" || o.Status == "Partially Released"));

        if (!string.IsNullOrWhiteSpace(companyId))
            q = q.Where(o => o.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(financialYearId))
            q = q.Where(o => o.FinancialYearId == financialYearId);
        if (!string.IsNullOrWhiteSpace(branchId) && !string.Equals(branchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(companyId, branchId, ct);
            q = q.Where(o => o.BranchId == branchId || o.BranchId == bk);
        }

        var orders = await q.OrderByDescending(o => o.OrderDate).ThenByDescending(o => o.OrderNumber).ToListAsync(ct);
        if (orders.Count == 0) return [];

        var activeReleasedEntryIds = (await _db.ReleaseOrderEntries.AsNoTracking()
            .Where(e =>
                e.SourceOrderEntryId != null &&
                e.ExecutionStatus != "Cancelled" &&
                e.ReleaseOrder.LifecycleStatus == "Issued" &&
                e.ReleaseOrder.Status != "Cancelled")
            .Select(e => e.SourceOrderEntryId!)
            .ToListAsync(ct))
            .ToHashSet(StringComparer.Ordinal);

        var result = new List<EligibleElectronicOrderDto>();
        foreach (var o in orders)
        {
            var releasedIds = o.Entries.Where(e => activeReleasedEntryIds.Contains(e.Id)).Select(e => e.Id).ToList();
            var availableCount = o.Entries.Count - releasedIds.Count;
            if (availableCount <= 0) continue;

            result.Add(new EligibleElectronicOrderDto
            {
                Id = o.Id,
                CompanyId = o.CompanyId,
                BranchId = o.BranchId,
                FinancialYearId = o.FinancialYearId,
                OrderNumber = o.OrderNumber,
                OrderDate = o.OrderDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                ClientId = o.ClientId,
                ClientName = o.ClientNameSnapshot,
                SupplierAccountId = o.SupplierAccountId,
                SupplierName = o.SupplierNameSnapshot,
                PublicationId = o.PublicationId,
                PublicationName = o.PublicationNameSnapshot,
                ProgrammeId = o.ProgrammeId,
                ProgrammeName = !string.IsNullOrWhiteSpace(o.ProgrammeNameSnapshot) ? o.ProgrammeNameSnapshot : "—",
                ExecutiveId = o.ExecutiveId,
                ExecutiveName = o.ExecutiveNameSnapshot,
                Product = o.Product,
                Caption = o.Caption,
                KeyNumber = o.KeyNumber,
                Status = o.Status,
                TotalEntries = o.Entries.Count,
                ReleasedCount = releasedIds.Count,
                AvailableCount = availableCount,
                ReleasedEntryIds = releasedIds,
                Entries = o.Entries.Select(e => new ElectronicOrderEntryDto
                {
                    Id = e.Id,
                    OrderId = e.OrderFormId,
                    TelecastDate = e.PublishDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    TelecastTime = string.IsNullOrWhiteSpace(e.TelecastTime) ? "19:00" : e.TelecastTime,
                    ChannelId = e.PublicationId,
                    ChannelName = e.PublicationName,
                    SpotId = e.PositionId,
                    SpotName = e.PositionName,
                    Category = e.Category,
                    DurationSeconds = e.DurationSeconds,
                    ClientRateBasis = string.IsNullOrWhiteSpace(e.ClientRateBasis) ? "Per 10 Seconds" : e.ClientRateBasis,
                    ClientRate = e.ClientRate,
                    DesignCharges = e.DesignCharges,
                    ClientValue = e.ClientValue,
                    MediaCompanyDurationSeconds = e.MediaCompanyDurationSeconds,
                    MediaCompanyRateBasis = string.IsNullOrWhiteSpace(e.MediaCompanyRateBasis) ? "Per 10 Seconds" : e.MediaCompanyRateBasis,
                    MediaCompanyRate = e.MediaCompanyRate,
                    MediaCompanyValue = e.SupplierValue,
                    SupplierValue = e.SupplierValue
                }).ToList()
            });
        }

        return result;
    }

    public async Task<ElectronicRoDetailDto> CreateElectronicRoAsync(
        SaveElectronicRoRequestDto request,
        string username,
        CancellationToken ct = default)
    {
        var isIssue = string.Equals(request.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase);
        var (companyId, branchId, financialYearId, roDate) = await ValidateHeaderAndDateAsync(request, isIssue, ct);
        var selectedProgramme = string.IsNullOrWhiteSpace(request.ProgrammeId)
            ? null
            : await _db.Editions.AsNoTracking().FirstOrDefaultAsync(e => e.Id == request.ProgrammeId, ct);

        var calcEntries = BuildAndValidateEntries(request.Entries, selectedProgramme, isIssue);
        var derivedChannelId = !string.IsNullOrWhiteSpace(request.PublicationId)
            ? request.PublicationId.Trim()
            : calcEntries.FirstOrDefault()?.ChannelId ?? selectedProgramme?.PublicationId ?? string.Empty;

        var strategy = _db.Database.CreateExecutionStrategy();
        ReleaseOrder created = null!;

        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == financialYearId, ct);
            var roNumber = await ReserveNextRoNumberAsync(companyId, branchId, financialYearId, fy?.Code, request.RoNumber, ct);
            var roId = GenerateId("RO");
            var now = DateTime.UtcNow;

            var snaps = await ResolveSnapshotsAsync(request, derivedChannelId, calcEntries, ct);
            var entityEntries = MapEntries(roId, calcEntries, snaps);

            var totalClient = entityEntries.Sum(e => e.ClientValue);
            var totalSupplier = entityEntries.Sum(e => e.SupplierValue);
            var firstEntry = entityEntries.FirstOrDefault();
            var scheduleDate = entityEntries.Select(e => e.PublishDate).Where(d => d.HasValue).Select(d => d!.Value).DefaultIfEmpty(roDate).Min();

            created = new ReleaseOrder
            {
                Id = roId,
                CompanyId = companyId,
                BranchId = branchId,
                FinancialYearId = financialYearId,
                ClientId = request.ClientId?.Trim() ?? string.Empty,
                ClientName = snaps.ClientName,
                SupplierId = NullIfBlank(request.SupplierAccountId),
                SupplierName = snaps.SupplierName,
                PublicationId = NullIfBlank(derivedChannelId),
                PublicationOrChannel = snaps.ChannelName,
                ProgrammeId = NullIfBlank(request.ProgrammeId),
                ProgrammeName = NullIfBlank(snaps.ProgrammeName),
                EditionOrProgramme = !string.IsNullOrWhiteSpace(snaps.ProgrammeName) ? snaps.ProgrammeName : "—",
                ExecutiveId = NullIfBlank(request.ExecutiveId),
                ExecutiveName = snaps.ExecutiveName,
                RoNumber = roNumber,
                MediaType = ElectronicMediaType,
                SourceType = string.Equals(request.SourceType, "ORDER_FORM", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(request.SourceOrderId)
                    ? "ORDER_FORM"
                    : "DIRECT",
                SourceOrderId = NullIfBlank(request.SourceOrderId),
                SourceOrderNumber = snaps.SourceOrderNumber,
                TransactionDate = roDate,
                ScheduleDate = scheduleDate,
                TelecastTime = firstEntry?.TelecastTimeFrom,
                Amount = totalClient,
                TotalSupplierValue = totalSupplier,
                EstimatedMargin = totalClient - totalSupplier,
                LifecycleStatus = isIssue ? "Issued" : "Draft",
                Status = isIssue ? "Pending" : "Draft",
                Product = NullIfBlank(request.Product),
                Caption = NullIfBlank(request.Caption),
                KeyNumber = NullIfBlank(request.KeyNumber),
                SpecialInstructions = NullIfBlank(request.SpecialInstructions),
                RoDoneBy = NullIfBlank(request.RoDoneBy) ?? username,
                IssuedAtUtc = isIssue ? now : null,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                RowVersion = Guid.NewGuid().ToString("N"),
                Entries = entityEntries
            };

            _db.ReleaseOrders.Add(created);
            await _db.SaveChangesAsync(ct);

            if (isIssue && !string.IsNullOrWhiteSpace(created.SourceOrderId))
            {
                await SyncOrderReleaseLinksAndProgressAsync(created.SourceOrderId, ct);
            }

            await tx.CommitAsync(ct);
        });

        return await BuildDetailDtoAsync(created, ct);
    }

    public Task<ElectronicRoDetailDto> UpdateRoAsync(
        string id,
        SaveElectronicRoRequestDto request,
        string? ifMatchVersion,
        string username,
        CancellationToken ct = default)
    {
        var isIssue = string.Equals(request.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase);
        return SaveExistingRoAsync(id, request, ifMatchVersion, forceIssue: isIssue, username, ct);
    }

    public Task<ElectronicRoDetailDto> IssueRoAsync(
        string id,
        SaveElectronicRoRequestDto request,
        string? ifMatchVersion,
        string username,
        CancellationToken ct = default)
    {
        return SaveExistingRoAsync(id, request, ifMatchVersion, forceIssue: true, username, ct);
    }

    private async Task<ElectronicRoDetailDto> SaveExistingRoAsync(
        string id,
        SaveElectronicRoRequestDto request,
        string? ifMatchVersion,
        bool forceIssue,
        string username,
        CancellationToken ct)
    {
        var existing = await _db.ReleaseOrders
            .Include(r => r.Entries)
            .FirstOrDefaultAsync(r => r.Id == id && r.MediaType == ElectronicMediaType, ct);

        if (existing is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "RO_NOT_FOUND",
                $"Electronic Release Order '{id}' was not found.");
        }

        if (existing.LifecycleStatus == "Cancelled")
        {
            throw new AppException(StatusCodes.Status409Conflict, "RO_CANCELLED_IMMUTABLE",
                "Cancelled Release Orders cannot be modified. Duplicate as Draft instead.");
        }

        var expectedVersion = !string.IsNullOrWhiteSpace(ifMatchVersion)
            ? ifMatchVersion.Trim().Trim('"')
            : request.RowVersion?.Trim();

        if (!string.IsNullOrWhiteSpace(expectedVersion) &&
            !string.IsNullOrWhiteSpace(existing.RowVersion) &&
            !string.Equals(existing.RowVersion, expectedVersion, StringComparison.Ordinal))
        {
            throw new AppException(StatusCodes.Status409Conflict, "CONCURRENCY_CONFLICT",
                "This Release Order was modified by another user. Refresh and try again.");
        }

        if (existing.LifecycleStatus == "Issued" && forceIssue && string.IsNullOrWhiteSpace(request.EditReason))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "EDIT_REASON_REQUIRED",
                "Provide an audit reason for modifying an Issued Release Order.");
        }

        var merged = new SaveElectronicRoRequestDto
        {
            CompanyId = existing.CompanyId,
            BranchId = string.IsNullOrWhiteSpace(request.BranchId) ? existing.BranchId : request.BranchId,
            FinancialYearId = existing.FinancialYearId,
            RoNumber = string.IsNullOrWhiteSpace(request.RoNumber) ? existing.RoNumber : request.RoNumber,
            RoDate = string.IsNullOrWhiteSpace(request.RoDate)
                ? existing.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
                : request.RoDate,
            SourceType = request.SourceType ?? existing.SourceType,
            SourceOrderId = request.SourceOrderId ?? existing.SourceOrderId,
            ClientId = request.ClientId ?? existing.ClientId,
            SupplierAccountId = request.SupplierAccountId ?? existing.SupplierId,
            PublicationId = request.PublicationId ?? existing.PublicationId,
            ProgrammeId = request.ProgrammeId ?? existing.ProgrammeId,
            ExecutiveId = request.ExecutiveId ?? existing.ExecutiveId,
            Product = request.Product,
            Caption = request.Caption,
            KeyNumber = request.KeyNumber,
            SpecialInstructions = request.SpecialInstructions,
            RoDoneBy = request.RoDoneBy ?? existing.RoDoneBy ?? username,
            EditReason = request.EditReason,
            LifecycleStatus = forceIssue ? "Issued" : existing.LifecycleStatus,
            Entries = request.Entries
        };

        var (_, branchId, financialYearId, roDate) = await ValidateHeaderAndDateAsync(merged, forceIssue, ct);
        var selectedProgramme = string.IsNullOrWhiteSpace(merged.ProgrammeId)
            ? null
            : await _db.Editions.AsNoTracking().FirstOrDefaultAsync(e => e.Id == merged.ProgrammeId, ct);

        var calcEntries = BuildAndValidateEntries(merged.Entries, selectedProgramme, forceIssue);
        var derivedChannelId = !string.IsNullOrWhiteSpace(merged.PublicationId)
            ? merged.PublicationId.Trim()
            : calcEntries.FirstOrDefault()?.ChannelId ?? selectedProgramme?.PublicationId ?? existing.PublicationId ?? string.Empty;

        var hasExecutedOrBilled = HasExecutedOrBilled(existing.Entries);
        if (hasExecutedOrBilled &&
            (!string.Equals(existing.ClientId, merged.ClientId?.Trim() ?? string.Empty, StringComparison.Ordinal) ||
             !string.Equals(existing.SupplierId ?? string.Empty, merged.SupplierAccountId?.Trim() ?? string.Empty, StringComparison.Ordinal) ||
             !string.Equals(existing.BranchId, branchId, StringComparison.Ordinal)))
        {
            throw new AppException(StatusCodes.Status409Conflict, "RO_PARTIES_LOCKED",
                "Branch, Client, and Channel Account cannot be changed after telecast entries are executed or billed.");
        }

        var candidateNo = (merged.RoNumber ?? existing.RoNumber).Trim().ToUpperInvariant();
        var duplicateExists = await _db.ReleaseOrders.AsNoTracking()
            .AnyAsync(r =>
                r.CompanyId == existing.CompanyId &&
                r.FinancialYearId == existing.FinancialYearId &&
                r.Id != existing.Id &&
                r.RoNumber == candidateNo, ct);

        if (duplicateExists)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_RO_NUMBER",
                $"RO Number '{candidateNo}' already exists in Financial Year {financialYearId}.");
        }

        var previousSourceOrderId = existing.SourceOrderId;
        var snaps = await ResolveSnapshotsAsync(merged, derivedChannelId, calcEntries, ct);
        var updatedEntries = MapEntries(existing.Id, calcEntries, snaps);

        var totalClient = updatedEntries.Sum(e => e.ClientValue);
        var totalSupplier = updatedEntries.Sum(e => e.SupplierValue);
        var firstEntry = updatedEntries.FirstOrDefault();
        var scheduleDate = updatedEntries.Select(e => e.PublishDate).Where(d => d.HasValue).Select(d => d!.Value).DefaultIfEmpty(roDate).Min();
        var nextLifecycle = forceIssue ? "Issued" : existing.LifecycleStatus;
        var now = DateTime.UtcNow;

        existing.BranchId = branchId;
        existing.RoNumber = candidateNo;
        existing.TransactionDate = roDate;
        existing.ScheduleDate = scheduleDate;
        existing.TelecastTime = firstEntry?.TelecastTimeFrom;
        existing.SourceType = string.Equals(merged.SourceType, "ORDER_FORM", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(merged.SourceOrderId)
            ? "ORDER_FORM"
            : "DIRECT";
        existing.SourceOrderId = NullIfBlank(merged.SourceOrderId);
        existing.SourceOrderNumber = snaps.SourceOrderNumber;
        existing.ClientId = merged.ClientId?.Trim() ?? string.Empty;
        existing.ClientName = !string.IsNullOrWhiteSpace(snaps.ClientName) ? snaps.ClientName : existing.ClientName;
        existing.SupplierId = NullIfBlank(merged.SupplierAccountId);
        existing.SupplierName = !string.IsNullOrWhiteSpace(snaps.SupplierName) ? snaps.SupplierName : existing.SupplierName;
        existing.PublicationId = NullIfBlank(derivedChannelId);
        existing.PublicationOrChannel = !string.IsNullOrWhiteSpace(snaps.ChannelName) ? snaps.ChannelName : existing.PublicationOrChannel;
        existing.ProgrammeId = NullIfBlank(merged.ProgrammeId);
        existing.ProgrammeName = NullIfBlank(snaps.ProgrammeName);
        existing.EditionOrProgramme = !string.IsNullOrWhiteSpace(snaps.ProgrammeName) ? snaps.ProgrammeName : existing.EditionOrProgramme;
        existing.ExecutiveId = NullIfBlank(merged.ExecutiveId);
        existing.ExecutiveName = !string.IsNullOrWhiteSpace(snaps.ExecutiveName) ? snaps.ExecutiveName : existing.ExecutiveName;
        existing.Product = NullIfBlank(merged.Product);
        existing.Caption = NullIfBlank(merged.Caption);
        existing.KeyNumber = NullIfBlank(merged.KeyNumber);
        existing.SpecialInstructions = NullIfBlank(merged.SpecialInstructions);
        existing.RoDoneBy = NullIfBlank(merged.RoDoneBy) ?? existing.RoDoneBy ?? username;
        existing.EditReason = NullIfBlank(merged.EditReason);
        existing.Amount = totalClient;
        existing.TotalSupplierValue = totalSupplier;
        existing.EstimatedMargin = totalClient - totalSupplier;
        existing.LifecycleStatus = nextLifecycle;
        existing.Status = DeriveOperationalStatus(nextLifecycle, updatedEntries);
        existing.IssuedAtUtc = nextLifecycle == "Issued" ? existing.IssuedAtUtc ?? now : null;
        existing.UpdatedAtUtc = now;
        existing.RowVersion = Guid.NewGuid().ToString("N");

        _db.ReleaseOrderEntries.RemoveRange(existing.Entries);
        existing.Entries.Clear();
        foreach (var entry in updatedEntries)
        {
            _db.ReleaseOrderEntries.Add(entry);
            existing.Entries.Add(entry);
        }

        await _db.SaveChangesAsync(ct);

        if (!string.IsNullOrWhiteSpace(previousSourceOrderId))
            await SyncOrderReleaseLinksAndProgressAsync(previousSourceOrderId, ct);
        if (!string.IsNullOrWhiteSpace(existing.SourceOrderId) && existing.SourceOrderId != previousSourceOrderId)
            await SyncOrderReleaseLinksAndProgressAsync(existing.SourceOrderId, ct);

        return await BuildDetailDtoAsync(existing, ct);
    }

    public async Task<ElectronicRoDetailDto> DuplicateRoAsync(
        string id,
        DuplicateRoRequestDto request,
        string username,
        CancellationToken ct = default)
    {
        var source = await _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .FirstOrDefaultAsync(r => r.Id == id && r.MediaType == ElectronicMediaType, ct);

        if (source is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "RO_NOT_FOUND",
                $"Source Electronic Release Order '{id}' was not found.");
        }

        var targetCompanyId = string.IsNullOrWhiteSpace(request.CompanyId) ? source.CompanyId : request.CompanyId.Trim();
        var targetBranchId = string.IsNullOrWhiteSpace(request.BranchId) ? source.BranchId : request.BranchId.Trim();
        var targetFyId = string.IsNullOrWhiteSpace(request.FinancialYearId) ? source.FinancialYearId : request.FinancialYearId.Trim();
        var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == targetFyId, ct);
        var todayIst = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var roDate = fy is not null && todayIst >= fy.StartDate && todayIst <= fy.EndDate ? todayIst : source.TransactionDate;

        var strategy = _db.Database.CreateExecutionStrategy();
        ReleaseOrder created = null!;

        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            var roNumber = await ReserveNextRoNumberAsync(targetCompanyId, targetBranchId, targetFyId, fy?.Code, null, ct);
            var newId = GenerateId("RO");
            var now = DateTime.UtcNow;

            var newEntries = source.Entries.Select(e => new ReleaseOrderEntry
            {
                Id = GenerateId("ROE-E"),
                ReleaseOrderId = newId,
                ExecutionStatus = "Pending",
                BillingStatus = "Not Billed",
                PublisherBillingStatus = "Unbilled",
                PublishDate = e.PublishDate,
                PublicationId = e.PublicationId,
                PublicationName = e.PublicationName,
                PositionId = e.PositionId,
                PositionName = e.PositionName,
                TelecastTimeFrom = e.TelecastTimeFrom,
                TelecastTimeTo = e.TelecastTimeTo,
                IsNextDay = e.IsNextDay,
                Category = e.Category,
                DurationSeconds = e.DurationSeconds,
                ClientRateBasis = e.ClientRateBasis,
                ClientRate = e.ClientRate,
                DesignCharges = e.DesignCharges,
                ClientValue = e.ClientValue,
                MediaCompanyDurationSeconds = e.MediaCompanyDurationSeconds,
                MediaCompanyRateBasis = e.MediaCompanyRateBasis,
                MediaCompanyRate = e.MediaCompanyRate,
                SupplierValue = e.SupplierValue
            }).ToList();

            created = new ReleaseOrder
            {
                Id = newId,
                CompanyId = targetCompanyId,
                BranchId = targetBranchId,
                FinancialYearId = targetFyId,
                ClientId = source.ClientId,
                ClientName = source.ClientName,
                SupplierId = source.SupplierId,
                SupplierName = source.SupplierName,
                PublicationId = source.PublicationId,
                PublicationOrChannel = source.PublicationOrChannel,
                ProgrammeId = source.ProgrammeId,
                ProgrammeName = source.ProgrammeName,
                EditionOrProgramme = source.EditionOrProgramme,
                ExecutiveId = source.ExecutiveId,
                ExecutiveName = source.ExecutiveName,
                RoNumber = roNumber,
                MediaType = ElectronicMediaType,
                SourceType = "DIRECT",
                SourceOrderId = null,
                SourceOrderNumber = null,
                TransactionDate = roDate,
                ScheduleDate = source.ScheduleDate,
                TelecastTime = source.TelecastTime,
                Amount = newEntries.Sum(e => e.ClientValue),
                TotalSupplierValue = newEntries.Sum(e => e.SupplierValue),
                EstimatedMargin = newEntries.Sum(e => e.ClientValue - e.SupplierValue),
                LifecycleStatus = "Draft",
                Status = "Draft",
                Product = source.Product,
                Caption = source.Caption,
                KeyNumber = source.KeyNumber,
                SpecialInstructions = source.SpecialInstructions,
                RoDoneBy = username,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                RowVersion = Guid.NewGuid().ToString("N"),
                Entries = newEntries
            };

            _db.ReleaseOrders.Add(created);
            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });

        return await BuildDetailDtoAsync(created, ct);
    }

    private async Task SyncOrderReleaseLinksAndProgressAsync(string orderId, CancellationToken ct)
    {
        var order = await _db.OrderForms.Include(o => o.Entries).FirstOrDefaultAsync(o => o.Id == orderId, ct);
        if (order is null || order.Status is "Draft" or "Cancelled") return;

        var activeRos = await _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.SourceOrderId == orderId && r.LifecycleStatus == "Issued" && r.Status != "Cancelled")
            .ToListAsync(ct);

        var existingLinks = await _db.OrderReleaseLinks.Where(l => l.OrderFormId == orderId).ToListAsync(ct);
        _db.OrderReleaseLinks.RemoveRange(existingLinks);

        var releasedEntryIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var ro in activeRos)
        {
            var firstSrcId = ro.Entries
                .Where(e => e.ExecutionStatus != "Cancelled" && !string.IsNullOrWhiteSpace(e.SourceOrderEntryId))
                .Select(e => e.SourceOrderEntryId)
                .FirstOrDefault();

            _db.OrderReleaseLinks.Add(new OrderReleaseLink
            {
                OrderFormId = orderId,
                ReleaseOrderId = ro.Id,
                SourceOrderEntryId = firstSrcId,
                CreatedAtUtc = DateTime.UtcNow
            });

            foreach (var e in ro.Entries.Where(e => e.ExecutionStatus != "Cancelled" && !string.IsNullOrWhiteSpace(e.SourceOrderEntryId)))
            {
                releasedEntryIds.Add(e.SourceOrderEntryId!);
            }
        }

        var totalEntries = order.Entries.Count;
        var releasedCount = order.Entries.Count(e => releasedEntryIds.Contains(e.Id));
        order.Status = totalEntries > 0 && releasedCount >= totalEntries
            ? "Released"
            : releasedCount > 0
                ? "Partially Released"
                : "Confirmed";
        order.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
    }

    private async Task<IQueryable<ReleaseOrder>> BuildFilteredQueryAsync(
        ElectronicRoFilterQuery query,
        CancellationToken ct)
    {
        var q = _db.ReleaseOrders.AsNoTracking().Where(r => r.MediaType == ElectronicMediaType);

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            q = q.Where(r => r.CompanyId == query.CompanyId);

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(r => r.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == bk);
        }

        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(r => r.ClientId == query.ClientId);

        if (!string.IsNullOrWhiteSpace(query.SupplierAccountId))
            q = q.Where(r => r.SupplierId == query.SupplierAccountId);

        if (!string.IsNullOrWhiteSpace(query.ChannelId))
        {
            var chnId = query.ChannelId;
            q = q.Where(r => r.PublicationId == chnId || r.Entries.Any(e => e.PublicationId == chnId));
        }

        if (!string.IsNullOrWhiteSpace(query.ExecutiveId))
            q = q.Where(r => r.ExecutiveId == query.ExecutiveId);

        if (!string.IsNullOrWhiteSpace(query.LifecycleStatus) && !string.Equals(query.LifecycleStatus, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(r => r.LifecycleStatus == query.LifecycleStatus);

        if (!string.IsNullOrWhiteSpace(query.ExecutionStatus) && !string.Equals(query.ExecutionStatus, "all", StringComparison.OrdinalIgnoreCase))
        {
            var exec = query.ExecutionStatus;
            q = q.Where(r => r.Entries.Any(e => e.ExecutionStatus == exec));
        }

        if (!string.IsNullOrWhiteSpace(query.OrderNumber))
        {
            var oq = query.OrderNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.SourceOrderNumber != null && r.SourceOrderNumber.ToLower().Contains(oq));
        }

        if (DateOnly.TryParseExact(query.RoStartDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var roStart))
            q = q.Where(r => r.TransactionDate >= roStart);

        if (DateOnly.TryParseExact(query.RoEndDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var roEnd))
            q = q.Where(r => r.TransactionDate <= roEnd);

        if (DateOnly.TryParseExact(query.TelecastStartDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var tStart))
            q = q.Where(r => r.Entries.Any(e => (e.PublishDate ?? r.ScheduleDate) >= tStart));

        if (DateOnly.TryParseExact(query.TelecastEndDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var tEnd))
            q = q.Where(r => r.Entries.Any(e => (e.PublishDate ?? r.ScheduleDate) <= tEnd));

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(r =>
                r.RoNumber.ToLower().Contains(term) ||
                (r.SourceOrderNumber != null && r.SourceOrderNumber.ToLower().Contains(term)) ||
                r.ClientName.ToLower().Contains(term) ||
                (r.SupplierName != null && r.SupplierName.ToLower().Contains(term)) ||
                r.PublicationOrChannel.ToLower().Contains(term) ||
                (r.ProgrammeName != null && r.ProgrammeName.ToLower().Contains(term)));
        }

        return q;
    }

    private static List<ElectronicRoListItemDto> ProjectListItems(IReadOnlyCollection<ReleaseOrder> ros) =>
        ros.Select(r =>
        {
            var totalClient = r.Entries.Count > 0 ? r.Entries.Sum(e => e.ClientValue) : r.Amount;
            var totalSupplier = r.Entries.Count > 0 ? r.Entries.Sum(e => e.SupplierValue) : r.TotalSupplierValue;
            return new ElectronicRoListItemDto
            {
                Id = r.Id,
                CompanyId = r.CompanyId,
                BranchId = r.BranchId,
                FinancialYearId = r.FinancialYearId,
                RoNumber = r.RoNumber,
                RoDate = r.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                MediaType = r.MediaType,
                SourceType = string.IsNullOrWhiteSpace(r.SourceType) ? "DIRECT" : r.SourceType,
                SourceOrderId = r.SourceOrderId,
                SourceOrderNumber = r.SourceOrderNumber,
                ClientId = r.ClientId,
                ClientName = r.ClientName,
                SupplierAccountId = r.SupplierId,
                SupplierName = !string.IsNullOrWhiteSpace(r.SupplierName) ? r.SupplierName : r.SupplierId ?? "—",
                PublicationId = r.PublicationId,
                PublicationName = r.PublicationOrChannel,
                ProgrammeId = r.ProgrammeId,
                ProgrammeName = !string.IsNullOrWhiteSpace(r.ProgrammeName) ? r.ProgrammeName : r.EditionOrProgramme,
                ExecutiveId = r.ExecutiveId,
                ExecutiveName = !string.IsNullOrWhiteSpace(r.ExecutiveName) ? r.ExecutiveName : "—",
                Caption = r.Caption,
                DateRangeLabel = BuildDateRangeLabel(r),
                EntryCount = r.Entries.Count,
                TotalClientValue = totalClient,
                TotalSupplierValue = totalSupplier,
                EstimatedMargin = totalClient - totalSupplier,
                LifecycleStatus = r.LifecycleStatus,
                Status = r.Status,
                BillingStatus = DeriveBillingStatus(r.Entries),
                HasExecutedOrBilledEntries = HasExecutedOrBilled(r.Entries),
                RowVersion = r.RowVersion ?? string.Empty
            };
        }).ToList();

    private static PrintRoSummaryDto ComputeSummary(IReadOnlyCollection<ReleaseOrder> ros)
    {
        var issued = ros.Where(r => r.LifecycleStatus == "Issued").ToList();
        return new PrintRoSummaryDto
        {
            TotalROs = ros.Count,
            DraftROs = ros.Count(r => r.LifecycleStatus == "Draft"),
            IssuedROs = issued.Count,
            PendingEntries = issued.Sum(r => r.Entries.Count(e => e.ExecutionStatus == "Pending")),
            CompletedEntries = issued.Sum(r => r.Entries.Count(e => e.ExecutionStatus == "Telecast")),
            CancelledROs = ros.Count(r => r.LifecycleStatus == "Cancelled")
        };
    }

    private async Task<ElectronicRoDetailDto> BuildDetailDtoAsync(ReleaseOrder ro, CancellationToken ct)
    {
        var cbIds = ro.Entries.Where(e => !string.IsNullOrWhiteSpace(e.ClientBillId)).Select(e => e.ClientBillId!).Distinct().ToList();
        var sbIds = ro.Entries.Where(e => !string.IsNullOrWhiteSpace(e.PublisherBillId)).Select(e => e.PublisherBillId!).Distinct().ToList();

        var linkedClientBills = cbIds.Count == 0
            ? []
            : await _db.ClientBills.AsNoTracking()
                .Where(b => cbIds.Contains(b.Id) && b.LifecycleStatus == "Issued")
                .Select(b => new LinkedBillRefDto { Id = b.Id, BillNumber = b.BillNumber })
                .ToListAsync(ct);

        var linkedSupplierBills = sbIds.Count == 0
            ? []
            : await _db.SupplierBills.AsNoTracking()
                .Where(b => sbIds.Contains(b.Id) && b.LifecycleStatus == "Recorded")
                .Select(b => new LinkedBillRefDto { Id = b.Id, BillNumber = b.BillNumber })
                .ToListAsync(ct);

        var totalClient = ro.Entries.Count > 0 ? ro.Entries.Sum(e => e.ClientValue) : ro.Amount;
        var totalSupplier = ro.Entries.Count > 0 ? ro.Entries.Sum(e => e.SupplierValue) : ro.TotalSupplierValue;
        var billingStatus = DeriveBillingStatus(ro.Entries);

        var billable = ro.Entries.Where(e => e.ExecutionStatus != "Cancelled").ToList();
        var pubBilledCount = billable.Count(e => e.PublisherBillingStatus == "Billed" || !string.IsNullOrWhiteSpace(e.PublisherBillId));
        var pubBillingStatus = billable.Count > 0 && pubBilledCount == billable.Count
            ? "Fully Billed"
            : pubBilledCount > 0
                ? "Partially Billed"
                : "Not Billed";

        return new ElectronicRoDetailDto
        {
            Id = ro.Id,
            CompanyId = ro.CompanyId,
            BranchId = ro.BranchId,
            FinancialYearId = ro.FinancialYearId,
            RoNumber = ro.RoNumber,
            RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            MediaType = ro.MediaType,
            SourceType = string.IsNullOrWhiteSpace(ro.SourceType) ? "DIRECT" : ro.SourceType,
            SourceOrderId = ro.SourceOrderId,
            SourceOrderNumber = ro.SourceOrderNumber,
            ClientId = ro.ClientId,
            ClientName = ro.ClientName,
            SupplierAccountId = ro.SupplierId,
            SupplierName = !string.IsNullOrWhiteSpace(ro.SupplierName) ? ro.SupplierName : ro.SupplierId ?? "—",
            PublicationId = ro.PublicationId,
            PublicationName = ro.PublicationOrChannel,
            ProgrammeId = ro.ProgrammeId,
            ProgrammeName = !string.IsNullOrWhiteSpace(ro.ProgrammeName) ? ro.ProgrammeName : ro.EditionOrProgramme,
            ExecutiveId = ro.ExecutiveId,
            ExecutiveName = !string.IsNullOrWhiteSpace(ro.ExecutiveName) ? ro.ExecutiveName : "—",
            Product = ro.Product,
            Caption = ro.Caption,
            KeyNumber = ro.KeyNumber,
            SpecialInstructions = ro.SpecialInstructions,
            RoDoneBy = ro.RoDoneBy ?? "admin",
            DateRangeLabel = BuildDateRangeLabel(ro),
            EntryCount = ro.Entries.Count,
            TotalClientValue = totalClient,
            TotalSupplierValue = totalSupplier,
            EstimatedMargin = totalClient - totalSupplier,
            LifecycleStatus = ro.LifecycleStatus,
            Status = ro.Status,
            BillingStatus = billingStatus,
            PublisherBillingStatus = pubBillingStatus,
            BilledToClient = billingStatus == "Billed to Client",
            PublisherBillLogged = pubBillingStatus == "Fully Billed",
            HasExecutedOrBilledEntries = HasExecutedOrBilled(ro.Entries),
            CreatedAt = ro.CreatedAtUtc.ToString("O"),
            IssuedAt = ro.IssuedAtUtc?.ToString("O"),
            UpdatedAt = (ro.UpdatedAtUtc ?? ro.CreatedAtUtc).ToString("O"),
            CancelledAt = ro.CancelledAtUtc?.ToString("O"),
            CancellationReason = ro.CancellationReason,
            EditReason = ro.EditReason,
            RowVersion = ro.RowVersion ?? string.Empty,
            Entries = ro.Entries.Select(e => new ElectronicRoEntryDto
            {
                Id = e.Id,
                SourceOrderEntryId = e.SourceOrderEntryId,
                TelecastDate = (e.PublishDate ?? ro.ScheduleDate).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                TelecastTimeFrom = string.IsNullOrWhiteSpace(e.TelecastTimeFrom) ? ro.TelecastTime ?? "19:00" : e.TelecastTimeFrom,
                TelecastTimeTo = string.IsNullOrWhiteSpace(e.TelecastTimeTo) ? "20:00" : e.TelecastTimeTo,
                IsNextDay = e.IsNextDay,
                ChannelId = e.PublicationId ?? ro.PublicationId,
                ChannelName = !string.IsNullOrWhiteSpace(e.PublicationName) ? e.PublicationName : ro.PublicationOrChannel,
                SpotId = e.PositionId,
                SpotName = !string.IsNullOrWhiteSpace(e.PositionName) ? e.PositionName : "—",
                Category = e.Category,
                DurationSeconds = e.DurationSeconds,
                ClientRateBasis = string.IsNullOrWhiteSpace(e.ClientRateBasis) ? "Per 10 Seconds" : e.ClientRateBasis,
                ClientRate = e.ClientRate,
                DesignCharges = e.DesignCharges,
                ClientValue = e.ClientValue,
                MediaCompanyDurationSeconds = e.MediaCompanyDurationSeconds,
                MediaCompanyRateBasis = string.IsNullOrWhiteSpace(e.MediaCompanyRateBasis) ? "Per 10 Seconds" : e.MediaCompanyRateBasis,
                MediaCompanyRate = e.MediaCompanyRate,
                MediaCompanyValue = e.SupplierValue,
                SupplierValue = e.SupplierValue,
                OriginalClientValue = e.OriginalClientValue,
                OriginalMediaCompanyValue = e.OriginalPublisherValue,
                ExecutionStatus = e.ExecutionStatus,
                BillingStatus = e.BillingStatus,
                ClientBillId = e.ClientBillId,
                PublisherBillId = e.PublisherBillId,
                PublisherBillingStatus = e.PublisherBillingStatus
            }).ToList(),
            LinkedClientBills = linkedClientBills,
            LinkedSupplierBills = linkedSupplierBills
        };
    }

    private async Task<string> ReserveNextRoNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string? fyCode,
        string? candidateNumber,
        CancellationToken ct)
    {
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                b.CompanyId == companyId &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);

        var branchCode = branch?.Code ?? (branchId.Length >= 3 ? branchId[..3].ToUpperInvariant() : branchId.ToUpperInvariant());
        var resolvedFyCode = !string.IsNullOrWhiteSpace(fyCode)
            ? fyCode
            : financialYearId.Length >= 9
                ? $"{financialYearId[2..4]}-{financialYearId[7..9]}"
                : "26-27";
        var prefix = $"{branchCode}-{resolvedFyCode}-RO-E-";
        var counterKey = $"{companyId}::{branch?.Name ?? branchId}::{financialYearId}::{ElectronicMediaType}";

        var counter = await _db.RoNumberCounters.FirstOrDefaultAsync(c => c.CounterKey == counterKey, ct);
        var highWater = counter?.LastSequence ?? 0;

        var existingNumbers = await _db.ReleaseOrders.AsNoTracking()
            .Where(r => r.CompanyId == companyId && r.FinancialYearId == financialYearId && r.RoNumber.StartsWith(prefix))
            .Select(r => r.RoNumber)
            .ToListAsync(ct);

        foreach (var number in existingNumbers)
        {
            if (int.TryParse(number[prefix.Length..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var seq))
            {
                highWater = Math.Max(highWater, seq);
            }
        }

        var nextSeq = highWater + 1;
        var assigned = (candidateNumber ?? string.Empty).Trim().ToUpperInvariant();
        var dup = !string.IsNullOrWhiteSpace(assigned) && await _db.ReleaseOrders.AsNoTracking()
            .AnyAsync(r => r.CompanyId == companyId && r.FinancialYearId == financialYearId && r.RoNumber == assigned, ct);

        if (string.IsNullOrWhiteSpace(assigned) || dup)
        {
            assigned = $"{prefix}{nextSeq:0000}";
        }

        var usedSeq = assigned.StartsWith(prefix, StringComparison.Ordinal) &&
                      int.TryParse(assigned[prefix.Length..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var candidateSeq)
            ? Math.Max(highWater, candidateSeq)
            : nextSeq;

        if (counter is null)
        {
            _db.RoNumberCounters.Add(new RoNumberCounter { CounterKey = counterKey, LastSequence = usedSeq, UpdatedAtUtc = DateTime.UtcNow });
        }
        else
        {
            counter.LastSequence = usedSeq;
            counter.UpdatedAtUtc = DateTime.UtcNow;
        }

        return assigned;
    }

    private async Task<(string CompanyId, string BranchId, string FinancialYearId, DateOnly RoDate)> ValidateHeaderAndDateAsync(
        SaveElectronicRoRequestDto request,
        bool strict,
        CancellationToken ct)
    {
        var companyId = request.CompanyId?.Trim() ?? string.Empty;
        var branchId = request.BranchId?.Trim() ?? string.Empty;
        var financialYearId = request.FinancialYearId?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(companyId) || string.IsNullOrWhiteSpace(branchId) || string.IsNullOrWhiteSpace(financialYearId))
            throw new AppException(StatusCodes.Status400BadRequest, "MISSING_RO_SCOPE", "Company, Branch, and Financial Year are required.");

        if (!DateOnly.TryParseExact(request.RoDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var roDate))
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_RO_DATE", "RO Date is required in YYYY-MM-DD format.");

        var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == financialYearId, ct);
        if (fy is not null && (roDate < fy.StartDate || roDate > fy.EndDate))
            throw new AppException(StatusCodes.Status400BadRequest, "RO_DATE_OUT_OF_FY", $"RO Date must fall within Financial Year {financialYearId}.");

        if (strict)
        {
            if (string.IsNullOrWhiteSpace(request.ClientId))
                throw new AppException(StatusCodes.Status400BadRequest, "CLIENT_REQUIRED", "Client is required.");
            if (string.IsNullOrWhiteSpace(request.SupplierAccountId))
                throw new AppException(StatusCodes.Status400BadRequest, "CHANNEL_ACCOUNT_REQUIRED", "Channel Account (Media Company) is required.");
            if (string.IsNullOrWhiteSpace(request.ExecutiveId))
                throw new AppException(StatusCodes.Status400BadRequest, "EXECUTIVE_REQUIRED", "Executive is required.");
        }

        return (companyId, branchId, financialYearId, roDate);
    }

    private sealed record CalcElecRoEntry(
        string? Id,
        string? SourceOrderEntryId,
        DateOnly TelecastDate,
        string TimeFrom,
        string TimeTo,
        bool IsNextDay,
        string ChannelId,
        string? SpotId,
        string? Category,
        decimal DurationSeconds,
        string ClientRateBasis,
        decimal ClientRate,
        decimal DesignCharges,
        decimal ClientValue,
        decimal McDurationSeconds,
        string McRateBasis,
        decimal McRate,
        decimal McValue,
        decimal OriginalClientValue,
        decimal OriginalMcValue,
        string ExecutionStatus,
        string BillingStatus);

    private static List<CalcElecRoEntry> BuildAndValidateEntries(
        IReadOnlyList<SaveElectronicRoEntryRequestDto>? rawEntries,
        EditionMaster? selectedProgramme,
        bool strict)
    {
        var list = rawEntries ?? [];
        if (strict && list.Count == 0)
            throw new AppException(StatusCodes.Status400BadRequest, "ENTRIES_REQUIRED", "Add or import at least one Telecast Entry before issuing this Release Order.");

        var result = new List<CalcElecRoEntry>(list.Count);
        foreach (var raw in list)
        {
            var channelId = raw.ChannelId?.Trim() ?? string.Empty;
            var timeFrom = raw.TelecastTimeFrom?.Trim() ?? string.Empty;
            var timeTo = raw.TelecastTimeTo?.Trim() ?? string.Empty;

            if (!DateOnly.TryParseExact(raw.TelecastDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var tDate))
            {
                if (strict)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_TELECAST_DATE", "Telecast Date is required in YYYY-MM-DD format.");
                tDate = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
            }

            if (strict)
            {
                if (string.IsNullOrWhiteSpace(timeFrom) || string.IsNullOrWhiteSpace(timeTo))
                    throw new AppException(StatusCodes.Status400BadRequest, "TELECAST_TIME_REQUIRED", "Telecast Time From and To are required.");
                if (!raw.IsNextDay && string.CompareOrdinal(timeTo, timeFrom) <= 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_TELECAST_RANGE", "Telecast Time To must be later than Time From unless Overnight / Next Day is checked.");
                if (string.IsNullOrWhiteSpace(channelId))
                    throw new AppException(StatusCodes.Status400BadRequest, "CHANNEL_REQUIRED", "Channel is required.");
                if (string.IsNullOrWhiteSpace(raw.SpotId))
                    throw new AppException(StatusCodes.Status400BadRequest, "SPOT_REQUIRED", "Spot is required.");
                if (selectedProgramme is not null && !string.IsNullOrWhiteSpace(selectedProgramme.PublicationId) && selectedProgramme.PublicationId != channelId)
                    throw new AppException(StatusCodes.Status400BadRequest, "PROGRAMME_CHANNEL_MISMATCH", $"Programme '{selectedProgramme.Name}' belongs to another channel and conflicts with this entry.");
                if (raw.DurationSeconds <= 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DURATION", "Client Duration (seconds) must be > 0.");
                if (raw.ClientRate < 0 || raw.MediaCompanyDurationSeconds < 0 || raw.MediaCompanyRate < 0 || raw.DesignCharges < 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "NEGATIVE_AMOUNT", "Rates, durations, and design charges cannot be negative.");
            }

            var dur = Math.Max(0m, raw.DurationSeconds);
            var clientBasis = NormalizeRateBasis(raw.ClientRateBasis);
            var clientRate = Math.Max(0m, raw.ClientRate);
            var design = Math.Max(0m, raw.DesignCharges);
            var mcDur = Math.Max(0m, raw.MediaCompanyDurationSeconds);
            var mcBasis = NormalizeRateBasis(raw.MediaCompanyRateBasis ?? clientBasis);
            var mcRate = Math.Max(0m, raw.MediaCompanyRate);

            var clientVal = RoundCurrency(CalculateBase(dur, clientRate, clientBasis) + design);
            var mcVal = CalculateBase(mcDur, mcRate, mcBasis);

            result.Add(new CalcElecRoEntry(
                NullIfBlank(raw.Id),
                NullIfBlank(raw.SourceOrderEntryId),
                tDate,
                string.IsNullOrWhiteSpace(timeFrom) ? "19:00" : timeFrom,
                string.IsNullOrWhiteSpace(timeTo) ? "20:00" : timeTo,
                raw.IsNextDay,
                channelId,
                NullIfBlank(raw.SpotId),
                NullIfBlank(raw.Category),
                dur, clientBasis, clientRate, design, clientVal,
                mcDur, mcBasis, mcRate, mcVal,
                raw.OriginalClientValue,
                raw.OriginalMediaCompanyValue,
                string.IsNullOrWhiteSpace(raw.ExecutionStatus) ? "Pending" : raw.ExecutionStatus.Trim(),
                string.IsNullOrWhiteSpace(raw.BillingStatus) ? "Not Billed" : raw.BillingStatus.Trim()));
        }

        return result;
    }

    private sealed record ElecSnapshots(
        string ClientName,
        string SupplierName,
        string ChannelName,
        string ProgrammeName,
        string ExecutiveName,
        string? SourceOrderNumber,
        Dictionary<string, string> ChannelNames,
        Dictionary<string, string> SpotNames);

    private async Task<ElecSnapshots> ResolveSnapshotsAsync(
        SaveElectronicRoRequestDto request,
        string derivedChannelId,
        IReadOnlyCollection<CalcElecRoEntry> entries,
        CancellationToken ct)
    {
        var clientName = string.IsNullOrWhiteSpace(request.ClientId) ? string.Empty : (await _db.Clients.AsNoTracking().Where(c => c.Id == request.ClientId).Select(c => c.Name).FirstOrDefaultAsync(ct)) ?? string.Empty;
        var supplierName = string.IsNullOrWhiteSpace(request.SupplierAccountId) ? string.Empty : (await _db.Publishers.AsNoTracking().Where(p => p.Id == request.SupplierAccountId).Select(p => p.Name).FirstOrDefaultAsync(ct)) ?? string.Empty;
        var execName = string.IsNullOrWhiteSpace(request.ExecutiveId) ? string.Empty : (await _db.Executives.AsNoTracking().Where(e => e.Id == request.ExecutiveId).Select(e => e.Name).FirstOrDefaultAsync(ct)) ?? string.Empty;
        var progName = string.IsNullOrWhiteSpace(request.ProgrammeId) ? string.Empty : (await _db.Editions.AsNoTracking().Where(e => e.Id == request.ProgrammeId).Select(e => e.Name).FirstOrDefaultAsync(ct)) ?? string.Empty;
        var srcOrdNo = string.IsNullOrWhiteSpace(request.SourceOrderId) ? null : await _db.OrderForms.AsNoTracking().Where(o => o.Id == request.SourceOrderId).Select(o => o.OrderNumber).FirstOrDefaultAsync(ct);

        var chIds = entries.Select(e => e.ChannelId).Append(derivedChannelId).Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().ToList();
        var spIds = entries.Select(e => e.SpotId).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!).Distinct().ToList();
        var chNames = chIds.Count == 0 ? new Dictionary<string, string>(StringComparer.Ordinal) : await _db.Publications.AsNoTracking().Where(p => chIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        var spNames = spIds.Count == 0 ? new Dictionary<string, string>(StringComparer.Ordinal) : await _db.Positions.AsNoTracking().Where(p => spIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);

        var headerChName = !string.IsNullOrWhiteSpace(derivedChannelId) && chNames.TryGetValue(derivedChannelId, out var cn) ? cn : string.Empty;
        return new ElecSnapshots(clientName, supplierName, headerChName, progName, execName, srcOrdNo, chNames, spNames);
    }

    private static List<ReleaseOrderEntry> MapEntries(string roId, IReadOnlyCollection<CalcElecRoEntry> entries, ElecSnapshots snaps) =>
        entries.Select(e => new ReleaseOrderEntry
        {
            Id = !string.IsNullOrWhiteSpace(e.Id) ? e.Id! : GenerateId("ROE-E"),
            ReleaseOrderId = roId,
            SourceOrderEntryId = e.SourceOrderEntryId,
            PublishDate = e.TelecastDate,
            PublicationId = e.ChannelId,
            PublicationName = snaps.ChannelNames.TryGetValue(e.ChannelId, out var cn) ? cn : string.Empty,
            PositionId = e.SpotId,
            PositionName = e.SpotId != null && snaps.SpotNames.TryGetValue(e.SpotId, out var sn) ? sn : null,
            TelecastTimeFrom = e.TimeFrom,
            TelecastTimeTo = e.TimeTo,
            IsNextDay = e.IsNextDay,
            Category = e.Category,
            DurationSeconds = e.DurationSeconds,
            ClientRateBasis = e.ClientRateBasis,
            ClientRate = e.ClientRate,
            DesignCharges = e.DesignCharges,
            ClientValue = e.ClientValue,
            MediaCompanyDurationSeconds = e.McDurationSeconds,
            MediaCompanyRateBasis = e.McRateBasis,
            MediaCompanyRate = e.McRate,
            SupplierValue = e.McValue,
            OriginalClientValue = e.OriginalClientValue,
            OriginalPublisherValue = e.OriginalMcValue,
            ExecutionStatus = e.ExecutionStatus,
            BillingStatus = e.BillingStatus,
            PublisherBillingStatus = "Unbilled"
        }).ToList();

    private async Task<string> ResolveBranchKeyAsync(string? companyId, string branchId, CancellationToken ct)
    {
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                (string.IsNullOrWhiteSpace(companyId) || b.CompanyId == companyId) &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);

        return branch?.Name ?? branchId;
    }

    private static string NormalizeRateBasis(string? basis) => basis?.Trim() switch
    {
        "Per Second" => "Per Second",
        "Per Spot" => "Per Spot",
        _ => "Per 10 Seconds"
    };

    private static decimal CalculateBase(decimal dur, decimal rate, string basis) => basis switch
    {
        "Per Second" => RoundCurrency(dur * rate),
        "Per Spot" => RoundCurrency(rate),
        _ => RoundCurrency((dur / 10m) * rate)
    };

    private static bool HasExecutedOrBilled(ICollection<ReleaseOrderEntry> entries) =>
        entries.Any(e =>
            e.ExecutionStatus is "Published" or "Telecast" ||
            e.BillingStatus == "Billed to Client" ||
            e.PublisherBillingStatus == "Billed" ||
            !string.IsNullOrWhiteSpace(e.ClientBillId) ||
            !string.IsNullOrWhiteSpace(e.PublisherBillId));

    private static string DeriveBillingStatus(ICollection<ReleaseOrderEntry> entries)
    {
        var billable = entries.Where(e => e.ExecutionStatus != "Cancelled").ToList();
        var billed = billable.Count(e => e.BillingStatus == "Billed to Client" || !string.IsNullOrWhiteSpace(e.ClientBillId));
        if (billable.Count > 0 && billed == billable.Count) return "Billed to Client";
        if (billed > 0) return "Partially Billed";
        return "Not Billed";
    }

    private static string DeriveOperationalStatus(string lifecycle, ICollection<ReleaseOrderEntry> entries)
    {
        if (lifecycle == "Cancelled") return "Cancelled";
        if (lifecycle == "Draft") return "Draft";
        if (entries.Count == 0) return "Pending";
        if (entries.All(e => e.ExecutionStatus == "Cancelled")) return "Cancelled";
        if (entries.Any(e => e.ExecutionStatus == "Pending")) return "Pending";
        if (entries.Any(e => e.ExecutionStatus == "Telecast")) return "Telecast";
        if (entries.All(e => e.ExecutionStatus is "Not Telecast" or "Cancelled")) return "Not Telecast";
        return "Telecast";
    }

    private static string BuildDateRangeLabel(ReleaseOrder r)
    {
        var dates = r.Entries.Select(e => e.PublishDate ?? r.ScheduleDate).OrderBy(d => d).ToList();
        if (dates.Count == 0) return r.ScheduleDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var min = dates.First().ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var max = dates.Last().ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        return min == max ? min : $"{min} → {max}";
    }

    private static IEnumerable<ElectronicRoListItemDto> ApplySorting(
        IEnumerable<ElectronicRoListItemDto> items,
        string? sortBy,
        string? sortDir)
    {
        var desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
        return (sortBy?.Trim().ToLowerInvariant()) switch
        {
            "ronumber" => desc ? items.OrderByDescending(x => x.RoNumber) : items.OrderBy(x => x.RoNumber),
            "sourceordernumber" => desc ? items.OrderByDescending(x => x.SourceOrderNumber) : items.OrderBy(x => x.SourceOrderNumber),
            "clientname" => desc ? items.OrderByDescending(x => x.ClientName) : items.OrderBy(x => x.ClientName),
            "suppliername" => desc ? items.OrderByDescending(x => x.SupplierName) : items.OrderBy(x => x.SupplierName),
            "publicationname" => desc ? items.OrderByDescending(x => x.PublicationName) : items.OrderBy(x => x.PublicationName),
            "programmename" => desc ? items.OrderByDescending(x => x.ProgrammeName) : items.OrderBy(x => x.ProgrammeName),
            "daterangelabel" => desc ? items.OrderByDescending(x => x.DateRangeLabel) : items.OrderBy(x => x.DateRangeLabel),
            "entrycount" => desc ? items.OrderByDescending(x => x.EntryCount) : items.OrderBy(x => x.EntryCount),
            "totalclientvalue" => desc ? items.OrderByDescending(x => x.TotalClientValue) : items.OrderBy(x => x.TotalClientValue),
            "totalsuppliervalue" => desc ? items.OrderByDescending(x => x.TotalSupplierValue) : items.OrderBy(x => x.TotalSupplierValue),
            "lifecyclestatus" => desc ? items.OrderByDescending(x => x.LifecycleStatus) : items.OrderBy(x => x.LifecycleStatus),
            _ => desc
                ? items.OrderByDescending(x => x.RoDate).ThenByDescending(x => x.RoNumber)
                : items.OrderBy(x => x.RoDate).ThenBy(x => x.RoNumber)
        };
    }

    private static decimal RoundCurrency(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);
    private static string? NullIfBlank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    private static string GenerateId(string prefix) => $"{prefix}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds():X}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";

    private static string FormatDdMmYyyy(string isoDate) =>
        DateOnly.TryParseExact(isoDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d)
            ? d.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)
            : isoDate;

    private static string EscapeCsv(string? value)
    {
        var s = value ?? string.Empty;
        if (s.Length > 0 && s[0] is '=' or '+' or '-' or '@' or '\t' or '\r') s = "'" + s;
        return s.Contains('"') || s.Contains(',') || s.Contains('\n') || s.Contains('\r')
            ? $"\"{s.Replace("\"", "\"\"")}\""
            : s;
    }
}

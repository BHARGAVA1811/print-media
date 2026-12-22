using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Orders;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IElectronicMediaOrderService
{
    Task<ElectronicOrderListResponseDto> GetOrdersAsync(ElectronicOrderFilterQuery query, CancellationToken ct = default);
    Task<PrintOrderSummaryDto> GetSummaryAsync(ElectronicOrderFilterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportCsvAsync(ElectronicOrderFilterQuery query, CancellationToken ct = default);
    Task<ElectronicOrderDetailDto> GetOrderByIdAsync(string id, string? companyId, CancellationToken ct = default);
    Task<ReleaseDependenciesResponseDto> GetReleaseDependenciesAsync(string id, CancellationToken ct = default);
    Task<NextOrderNumberResponseDto> PreviewNextOrderNumberAsync(string companyId, string branchId, string financialYearId, CancellationToken ct = default);
    Task<ElectronicOrderDetailDto> CreateOrderAsync(SaveElectronicOrderRequestDto request, string createdBy, CancellationToken ct = default);
    Task<ElectronicOrderDetailDto> UpdateOrderAsync(string id, SaveElectronicOrderRequestDto request, string? ifMatchVersion, CancellationToken ct = default);
    Task<ElectronicOrderDetailDto> ConfirmOrderAsync(string id, SaveElectronicOrderRequestDto request, string? ifMatchVersion, CancellationToken ct = default);
    Task<ElectronicOrderDetailDto> DuplicateOrderAsync(string id, DuplicatePrintOrderRequestDto request, string createdBy, CancellationToken ct = default);
    Task<ElectronicOrderDetailDto> CancelOrderAsync(string id, CancelPrintOrderRequestDto request, CancellationToken ct = default);
    Task DeleteDraftAsync(string id, CancellationToken ct = default);
}

public sealed class ElectronicMediaOrderService : IElectronicMediaOrderService
{
    private const string ElectronicMediaType = "Electronic";
    private readonly AppDbContext _db;

    public ElectronicMediaOrderService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<ElectronicOrderListResponseDto> GetOrdersAsync(
        ElectronicOrderFilterQuery query,
        CancellationToken ct = default)
    {
        var filtered = await BuildFilteredQueryAsync(query, ct);
        var orders = await filtered
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .ToListAsync(ct);

        var items = await ProjectListItemsAsync(orders, ct);
        var summary = ComputeSummary(items);
        var sorted = ApplySorting(items, query.SortBy, query.SortDir).ToList();

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 10 : query.PageSize, 1, 200);
        var paged = sorted.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new ElectronicOrderListResponseDto
        {
            Summary = summary,
            Items = paged,
            TotalCount = sorted.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<PrintOrderSummaryDto> GetSummaryAsync(
        ElectronicOrderFilterQuery query,
        CancellationToken ct = default)
    {
        var filtered = await BuildFilteredQueryAsync(query, ct);
        var orders = await filtered
            .Select(o => new { o.Status, o.TotalClientValue })
            .ToListAsync(ct);

        return new PrintOrderSummaryDto
        {
            Total = orders.Count,
            Drafts = orders.Count(o => o.Status == "Draft"),
            Confirmed = orders.Count(o => o.Status is "Confirmed" or "Partially Released" or "Released"),
            TotalBookingValue = orders.Where(o => o.Status != "Cancelled").Sum(o => o.TotalClientValue)
        };
    }

    public async Task<byte[]> ExportCsvAsync(
        ElectronicOrderFilterQuery query,
        CancellationToken ct = default)
    {
        var filtered = await BuildFilteredQueryAsync(query, ct);
        var orders = await filtered
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .ToListAsync(ct);

        var items = ApplySorting(await ProjectListItemsAsync(orders, ct), query.SortBy, query.SortDir);

        var sb = new StringBuilder();
        sb.AppendLine("Order Number,Order Date,Client Name,Channel Account,Channel,Programme,Entries,Client Value,Media Co. Value,Status");

        foreach (var item in items)
        {
            sb.Append(EscapeCsv(item.OrderNumber)).Append(',')
              .Append(EscapeCsv(FormatDdMmYyyy(item.OrderDate))).Append(',')
              .Append(EscapeCsv(item.ClientName)).Append(',')
              .Append(EscapeCsv(item.SupplierName)).Append(',')
              .Append(EscapeCsv(item.PublicationName)).Append(',')
              .Append(EscapeCsv(item.ProgrammeName)).Append(',')
              .Append(item.EntryCount.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(item.TotalClientValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(item.TotalSupplierValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(item.Status))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<ElectronicOrderDetailDto> GetOrderByIdAsync(
        string id,
        string? companyId,
        CancellationToken ct = default)
    {
        var order = await _db.OrderForms.AsNoTracking()
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .FirstOrDefaultAsync(o =>
                o.Id == id &&
                o.MediaType == ElectronicMediaType &&
                (string.IsNullOrWhiteSpace(companyId) || o.CompanyId == companyId), ct);

        if (order is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Electronic Media Order '{id}' was not found.");
        }

        var linkedRos = await LoadActiveLinkedReleaseOrdersAsync(order.Id, ct);
        return ToDetailDto(order, linkedRos);
    }

    public async Task<ReleaseDependenciesResponseDto> GetReleaseDependenciesAsync(
        string id,
        CancellationToken ct = default)
    {
        var order = await _db.OrderForms.AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == ElectronicMediaType, ct);

        if (order is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Electronic Media Order '{id}' was not found.");
        }

        var links = await _db.OrderReleaseLinks.AsNoTracking()
            .Where(l => l.OrderFormId == id)
            .ToListAsync(ct);

        var activeRos = await LoadActiveLinkedReleaseOrdersAsync(id, ct);
        var activeRoIds = activeRos.Select(r => r.Id).ToHashSet(StringComparer.Ordinal);
        var linkedEntryIds = links
            .Where(l => activeRoIds.Contains(l.ReleaseOrderId) && !string.IsNullOrWhiteSpace(l.SourceOrderEntryId))
            .Select(l => l.SourceOrderEntryId!)
            .Distinct()
            .ToList();

        return new ReleaseDependenciesResponseDto
        {
            HasDependencies = activeRos.Count > 0 || order.Status is "Released" or "Partially Released",
            ReleaseOrders = activeRos,
            LinkedEntryIds = linkedEntryIds
        };
    }

    public async Task<NextOrderNumberResponseDto> PreviewNextOrderNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(companyId) || string.IsNullOrWhiteSpace(branchId) || string.IsNullOrWhiteSpace(financialYearId))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_NUMBER_SCOPE",
                "CompanyId, BranchId, and FinancialYearId are required to preview the next order number.");
        }

        var fy = await _db.FinancialYears.AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == financialYearId, ct);

        var (prefix, nextSeq, _) = await ComputeOrderNumberSequenceAsync(
            companyId, branchId, financialYearId, fy?.Code, ct);

        return new NextOrderNumberResponseDto
        {
            OrderNumber = $"{prefix}{nextSeq:0000}",
            Prefix = prefix,
            NextSequence = nextSeq
        };
    }

    public async Task<ElectronicOrderDetailDto> CreateOrderAsync(
        SaveElectronicOrderRequestDto request,
        string createdBy,
        CancellationToken ct = default)
    {
        var isConfirm = string.Equals(request.Status, "Confirmed", StringComparison.OrdinalIgnoreCase);
        var (companyId, branchId, financialYearId, orderDate) = await ValidateHeaderAndDateAsync(request, isConfirm, ct);
        var selectedProgramme = string.IsNullOrWhiteSpace(request.ProgrammeId)
            ? null
            : await _db.Editions.AsNoTracking().FirstOrDefaultAsync(e => e.Id == request.ProgrammeId, ct);

        var calculatedEntries = BuildAndValidateEntries(request.Entries, selectedProgramme, isConfirm);
        var derivedChannelId = !string.IsNullOrWhiteSpace(request.PublicationId)
            ? request.PublicationId.Trim()
            : calculatedEntries.FirstOrDefault()?.ChannelId ?? selectedProgramme?.PublicationId ?? string.Empty;

        var strategy = _db.Database.CreateExecutionStrategy();
        OrderForm created = null!;

        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == financialYearId, ct);
            var assignedNumber = await ReserveNextOrderNumberAsync(
                companyId, branchId, financialYearId, fy?.Code, request.OrderNumber, ct);

            var orderId = GenerateId("OF");
            var now = DateTime.UtcNow;
            var snapshots = await ResolveSnapshotsAsync(request, derivedChannelId, calculatedEntries, ct);
            var entityEntries = MapEntries(orderId, calculatedEntries, snapshots.ChannelNames, snapshots.SpotNames);

            created = new OrderForm
            {
                Id = orderId,
                CompanyId = companyId,
                BranchId = branchId,
                FinancialYearId = financialYearId,
                OrderNumber = assignedNumber,
                OrderDate = orderDate,
                MediaType = ElectronicMediaType,
                ClientId = request.ClientId?.Trim() ?? string.Empty,
                ClientNameSnapshot = snapshots.ClientName,
                SupplierAccountId = request.SupplierAccountId?.Trim() ?? string.Empty,
                SupplierNameSnapshot = snapshots.SupplierName,
                PublicationId = derivedChannelId,
                PublicationNameSnapshot = snapshots.ChannelName,
                ProgrammeId = NullIfBlank(request.ProgrammeId),
                ProgrammeNameSnapshot = NullIfBlank(snapshots.ProgrammeName),
                ExecutiveId = request.ExecutiveId?.Trim() ?? string.Empty,
                ExecutiveNameSnapshot = snapshots.ExecutiveName,
                Caption = NullIfBlank(request.Caption),
                Product = NullIfBlank(request.Product),
                KeyNumber = NullIfBlank(request.KeyNumber),
                Status = isConfirm ? "Confirmed" : "Draft",
                TotalClientValue = entityEntries.Sum(e => e.ClientValue),
                TotalSupplierValue = entityEntries.Sum(e => e.SupplierValue),
                EstimatedMargin = entityEntries.Sum(e => e.ClientValue - e.SupplierValue),
                CreatedBy = string.IsNullOrWhiteSpace(createdBy) ? "admin" : createdBy,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                RowVersion = Guid.NewGuid().ToString("N"),
                Entries = entityEntries
            };

            _db.OrderForms.Add(created);
            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });

        return ToDetailDto(created, []);
    }

    public Task<ElectronicOrderDetailDto> UpdateOrderAsync(
        string id,
        SaveElectronicOrderRequestDto request,
        string? ifMatchVersion,
        CancellationToken ct = default)
    {
        var isConfirm = string.Equals(request.Status, "Confirmed", StringComparison.OrdinalIgnoreCase);
        return SaveExistingOrderAsync(id, request, ifMatchVersion, forceConfirm: isConfirm, ct);
    }

    public Task<ElectronicOrderDetailDto> ConfirmOrderAsync(
        string id,
        SaveElectronicOrderRequestDto request,
        string? ifMatchVersion,
        CancellationToken ct = default)
    {
        return SaveExistingOrderAsync(id, request, ifMatchVersion, forceConfirm: true, ct);
    }

    private async Task<ElectronicOrderDetailDto> SaveExistingOrderAsync(
        string id,
        SaveElectronicOrderRequestDto request,
        string? ifMatchVersion,
        bool forceConfirm,
        CancellationToken ct)
    {
        var existing = await _db.OrderForms
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == ElectronicMediaType, ct);

        if (existing is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Electronic Media Order '{id}' was not found.");
        }

        if (existing.Status == "Cancelled")
        {
            throw new AppException(StatusCodes.Status409Conflict, "ORDER_CANCELLED_IMMUTABLE",
                "Cancelled orders cannot be modified. Duplicate the order instead.");
        }

        var expectedVersion = !string.IsNullOrWhiteSpace(ifMatchVersion)
            ? ifMatchVersion.Trim().Trim('"')
            : request.RowVersion?.Trim();

        if (!string.IsNullOrWhiteSpace(expectedVersion) &&
            !string.Equals(existing.RowVersion, expectedVersion, StringComparison.Ordinal))
        {
            throw new AppException(StatusCodes.Status409Conflict, "CONCURRENCY_CONFLICT",
                "This order was modified by another user. Refresh and try again.");
        }

        var merged = new SaveElectronicOrderRequestDto
        {
            CompanyId = existing.CompanyId,
            BranchId = string.IsNullOrWhiteSpace(request.BranchId) ? existing.BranchId : request.BranchId,
            FinancialYearId = existing.FinancialYearId,
            OrderNumber = string.IsNullOrWhiteSpace(request.OrderNumber) ? existing.OrderNumber : request.OrderNumber,
            OrderDate = string.IsNullOrWhiteSpace(request.OrderDate)
                ? existing.OrderDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
                : request.OrderDate,
            ClientId = request.ClientId ?? existing.ClientId,
            SupplierAccountId = request.SupplierAccountId ?? existing.SupplierAccountId,
            PublicationId = request.PublicationId ?? existing.PublicationId,
            ProgrammeId = request.ProgrammeId ?? existing.ProgrammeId,
            ExecutiveId = request.ExecutiveId ?? existing.ExecutiveId,
            Caption = request.Caption,
            Product = request.Product,
            KeyNumber = request.KeyNumber,
            Status = forceConfirm ? "Confirmed" : "Draft",
            Entries = request.Entries
        };

        var (_, branchId, financialYearId, orderDate) = await ValidateHeaderAndDateAsync(merged, forceConfirm, ct);
        var selectedProgramme = string.IsNullOrWhiteSpace(merged.ProgrammeId)
            ? null
            : await _db.Editions.AsNoTracking().FirstOrDefaultAsync(e => e.Id == merged.ProgrammeId, ct);

        var calculatedEntries = BuildAndValidateEntries(merged.Entries, selectedProgramme, forceConfirm);
        var derivedChannelId = !string.IsNullOrWhiteSpace(merged.PublicationId)
            ? merged.PublicationId.Trim()
            : calculatedEntries.FirstOrDefault()?.ChannelId ?? selectedProgramme?.PublicationId ?? existing.PublicationId;

        var deps = await GetReleaseDependenciesAsync(id, ct);
        if (deps.HasDependencies)
        {
            if (!string.Equals(existing.ClientId, merged.ClientId?.Trim() ?? string.Empty, StringComparison.Ordinal) ||
                !string.Equals(existing.SupplierAccountId, merged.SupplierAccountId?.Trim() ?? string.Empty, StringComparison.Ordinal) ||
                !string.Equals(existing.BranchId, branchId, StringComparison.Ordinal))
            {
                throw new AppException(StatusCodes.Status409Conflict, "ORDER_PARTIES_LOCKED",
                    "Branch, Client, and Channel Account cannot be changed because active Release Order(s) reference this order.");
            }

            var remainingIds = calculatedEntries
                .Where(e => !string.IsNullOrWhiteSpace(e.Id))
                .Select(e => e.Id!)
                .ToHashSet(StringComparer.Ordinal);

            if (deps.LinkedEntryIds.Any(lid => !remainingIds.Contains(lid)))
            {
                throw new AppException(StatusCodes.Status409Conflict, "LINKED_ENTRY_PROTECTED",
                    "Cannot delete telecast entries already linked to active Release Orders.");
            }

            if (calculatedEntries.Count == 0)
            {
                throw new AppException(StatusCodes.Status409Conflict, "ORDER_ENTRIES_REQUIRED",
                    "Cannot remove all entries from an order referenced by Release Orders.");
            }
        }

        var candidateNo = (merged.OrderNumber ?? existing.OrderNumber).Trim().ToUpperInvariant();
        var duplicateExists = await _db.OrderForms.AsNoTracking()
            .AnyAsync(o =>
                o.CompanyId == existing.CompanyId &&
                o.FinancialYearId == existing.FinancialYearId &&
                o.Id != existing.Id &&
                o.OrderNumber == candidateNo, ct);

        if (duplicateExists)
        {
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_ORDER_NUMBER",
                $"Order Number '{candidateNo}' already exists in Financial Year {financialYearId}.");
        }

        var nextStatus = forceConfirm
            ? existing.Status is "Partially Released" or "Released" ? existing.Status : "Confirmed"
            : existing.Status == "Draft" ? "Draft" : existing.Status;

        var snapshots = await ResolveSnapshotsAsync(merged, derivedChannelId, calculatedEntries, ct);
        var updatedEntries = MapEntries(existing.Id, calculatedEntries, snapshots.ChannelNames, snapshots.SpotNames);

        existing.BranchId = branchId;
        existing.OrderNumber = candidateNo;
        existing.OrderDate = orderDate;
        existing.ClientId = merged.ClientId?.Trim() ?? string.Empty;
        existing.ClientNameSnapshot = !string.IsNullOrWhiteSpace(snapshots.ClientName) ? snapshots.ClientName : existing.ClientNameSnapshot;
        existing.SupplierAccountId = merged.SupplierAccountId?.Trim() ?? string.Empty;
        existing.SupplierNameSnapshot = !string.IsNullOrWhiteSpace(snapshots.SupplierName) ? snapshots.SupplierName : existing.SupplierNameSnapshot;
        existing.PublicationId = derivedChannelId;
        existing.PublicationNameSnapshot = !string.IsNullOrWhiteSpace(snapshots.ChannelName) ? snapshots.ChannelName : existing.PublicationNameSnapshot;
        existing.ProgrammeId = NullIfBlank(merged.ProgrammeId);
        existing.ProgrammeNameSnapshot = NullIfBlank(snapshots.ProgrammeName);
        existing.ExecutiveId = merged.ExecutiveId?.Trim() ?? string.Empty;
        existing.ExecutiveNameSnapshot = !string.IsNullOrWhiteSpace(snapshots.ExecutiveName) ? snapshots.ExecutiveName : existing.ExecutiveNameSnapshot;
        existing.Caption = NullIfBlank(merged.Caption);
        existing.Product = NullIfBlank(merged.Product);
        existing.KeyNumber = NullIfBlank(merged.KeyNumber);
        existing.Status = nextStatus;
        existing.TotalClientValue = updatedEntries.Sum(e => e.ClientValue);
        existing.TotalSupplierValue = updatedEntries.Sum(e => e.SupplierValue);
        existing.EstimatedMargin = updatedEntries.Sum(e => e.ClientValue - e.SupplierValue);
        existing.UpdatedAtUtc = DateTime.UtcNow;
        existing.RowVersion = Guid.NewGuid().ToString("N");

        _db.OrderFormEntries.RemoveRange(existing.Entries);
        existing.Entries.Clear();
        foreach (var entry in updatedEntries)
        {
            _db.OrderFormEntries.Add(entry);
            existing.Entries.Add(entry);
        }

        await _db.SaveChangesAsync(ct);

        var linkedRos = await LoadActiveLinkedReleaseOrdersAsync(existing.Id, ct);
        return ToDetailDto(existing, linkedRos);
    }

    public async Task<ElectronicOrderDetailDto> DuplicateOrderAsync(
        string id,
        DuplicatePrintOrderRequestDto request,
        string createdBy,
        CancellationToken ct = default)
    {
        var source = await _db.OrderForms.AsNoTracking()
            .Include(o => o.Entries)
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == ElectronicMediaType, ct);

        if (source is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Source Electronic Media Order '{id}' was not found.");
        }

        var targetCompanyId = string.IsNullOrWhiteSpace(request.CompanyId) ? source.CompanyId : request.CompanyId.Trim();
        var targetBranchId = string.IsNullOrWhiteSpace(request.BranchId) ? source.BranchId : request.BranchId.Trim();
        var targetFyId = string.IsNullOrWhiteSpace(request.FinancialYearId) ? source.FinancialYearId : request.FinancialYearId.Trim();

        var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == targetFyId, ct);
        var todayIst = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var orderDate = fy is not null && todayIst >= fy.StartDate && todayIst <= fy.EndDate ? todayIst : source.OrderDate;

        var strategy = _db.Database.CreateExecutionStrategy();
        OrderForm created = null!;

        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var orderNumber = await ReserveNextOrderNumberAsync(targetCompanyId, targetBranchId, targetFyId, fy?.Code, null, ct);
            var newId = GenerateId("OF");
            var now = DateTime.UtcNow;

            var newEntries = source.Entries.Select(e => new OrderFormEntry
            {
                Id = GenerateId("OFE-E"),
                OrderFormId = newId,
                PublishDate = e.PublishDate,
                PublicationId = e.PublicationId,
                PublicationName = e.PublicationName,
                PositionId = e.PositionId,
                PositionName = e.PositionName,
                TelecastTime = e.TelecastTime,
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

            created = new OrderForm
            {
                Id = newId,
                CompanyId = targetCompanyId,
                BranchId = targetBranchId,
                FinancialYearId = targetFyId,
                OrderNumber = orderNumber,
                OrderDate = orderDate,
                MediaType = ElectronicMediaType,
                ClientId = source.ClientId,
                ClientNameSnapshot = source.ClientNameSnapshot,
                SupplierAccountId = source.SupplierAccountId,
                SupplierNameSnapshot = source.SupplierNameSnapshot,
                PublicationId = source.PublicationId,
                PublicationNameSnapshot = source.PublicationNameSnapshot,
                ProgrammeId = source.ProgrammeId,
                ProgrammeNameSnapshot = source.ProgrammeNameSnapshot,
                ExecutiveId = source.ExecutiveId,
                ExecutiveNameSnapshot = source.ExecutiveNameSnapshot,
                Caption = source.Caption,
                Product = source.Product,
                KeyNumber = source.KeyNumber,
                Status = "Draft",
                TotalClientValue = newEntries.Sum(e => e.ClientValue),
                TotalSupplierValue = newEntries.Sum(e => e.SupplierValue),
                EstimatedMargin = newEntries.Sum(e => e.ClientValue - e.SupplierValue),
                CreatedBy = string.IsNullOrWhiteSpace(createdBy) ? "admin" : createdBy,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                RowVersion = Guid.NewGuid().ToString("N"),
                Entries = newEntries
            };

            _db.OrderForms.Add(created);
            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });

        return ToDetailDto(created, []);
    }

    public async Task<ElectronicOrderDetailDto> CancelOrderAsync(
        string id,
        CancelPrintOrderRequestDto request,
        CancellationToken ct = default)
    {
        var order = await _db.OrderForms
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == ElectronicMediaType, ct);

        if (order is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Electronic Media Order '{id}' was not found.");
        }

        if (order.Status == "Cancelled")
        {
            throw new AppException(StatusCodes.Status409Conflict, "ORDER_ALREADY_CANCELLED",
                "This order is already cancelled.");
        }

        var deps = await GetReleaseDependenciesAsync(id, ct);
        if (deps.HasDependencies)
        {
            throw new AppException(StatusCodes.Status409Conflict, "ORDER_HAS_RELEASE_ORDERS",
                $"Cannot cancel: {Math.Max(1, deps.ReleaseOrders.Count)} active Release Order(s) reference this order.");
        }

        var reason = request.Reason?.Trim() ?? string.Empty;
        if (order.Status != "Draft" && string.IsNullOrWhiteSpace(reason))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "CANCELLATION_REASON_REQUIRED",
                "Cancellation reason is required to cancel a confirmed order.");
        }

        var now = DateTime.UtcNow;
        order.Status = "Cancelled";
        order.CancelledAtUtc = now;
        order.CancellationReason = string.IsNullOrWhiteSpace(reason) ? "Cancelled by user." : reason;
        order.UpdatedAtUtc = now;
        order.RowVersion = Guid.NewGuid().ToString("N");

        await _db.SaveChangesAsync(ct);
        return ToDetailDto(order, []);
    }

    public async Task DeleteDraftAsync(string id, CancellationToken ct = default)
    {
        var order = await _db.OrderForms
            .Include(o => o.ReleaseLinks)
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == ElectronicMediaType, ct);

        if (order is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Electronic Media Order '{id}' was not found.");
        }

        if (order.Status != "Draft")
        {
            throw new AppException(StatusCodes.Status409Conflict, "ONLY_DRAFT_DELETABLE",
                $"Only Draft orders can be deleted. Current status is '{order.Status}' — use Cancel Order instead.");
        }

        var deps = await GetReleaseDependenciesAsync(id, ct);
        if (deps.HasDependencies)
        {
            throw new AppException(StatusCodes.Status409Conflict, "ORDER_HAS_RELEASE_ORDERS",
                "Cannot delete draft because release order references exist.");
        }

        _db.OrderForms.Remove(order);
        await _db.SaveChangesAsync(ct);
    }

    private async Task<IQueryable<OrderForm>> BuildFilteredQueryAsync(
        ElectronicOrderFilterQuery query,
        CancellationToken ct)
    {
        var q = _db.OrderForms.AsNoTracking()
            .Where(o => o.MediaType == ElectronicMediaType);

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            q = q.Where(o => o.CompanyId == query.CompanyId);

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(o => o.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var branchKey = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(o => o.BranchId == query.BranchId || o.BranchId == branchKey);
        }

        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(o => o.ClientId == query.ClientId);

        if (!string.IsNullOrWhiteSpace(query.SupplierAccountId))
            q = q.Where(o => o.SupplierAccountId == query.SupplierAccountId);

        if (!string.IsNullOrWhiteSpace(query.ChannelId))
        {
            var chnId = query.ChannelId;
            q = q.Where(o => o.PublicationId == chnId || o.Entries.Any(e => e.PublicationId == chnId));
        }

        if (!string.IsNullOrWhiteSpace(query.ExecutiveId))
            q = q.Where(o => o.ExecutiveId == query.ExecutiveId);

        if (!string.IsNullOrWhiteSpace(query.Status) && !string.Equals(query.Status, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(o => o.Status == query.Status);

        if (DateOnly.TryParseExact(query.StartDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var start))
            q = q.Where(o => o.OrderDate >= start);

        if (DateOnly.TryParseExact(query.EndDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var end))
            q = q.Where(o => o.OrderDate <= end);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(o =>
                o.OrderNumber.ToLower().Contains(term) ||
                o.ClientNameSnapshot.ToLower().Contains(term) ||
                o.SupplierNameSnapshot.ToLower().Contains(term) ||
                o.PublicationNameSnapshot.ToLower().Contains(term) ||
                (o.ProgrammeNameSnapshot != null && o.ProgrammeNameSnapshot.ToLower().Contains(term)) ||
                (o.Product != null && o.Product.ToLower().Contains(term)));
        }

        return q;
    }

    private async Task<List<ElectronicOrderListItemDto>> ProjectListItemsAsync(
        List<OrderForm> orders,
        CancellationToken ct)
    {
        if (orders.Count == 0) return [];

        var allRoIds = orders.SelectMany(o => o.ReleaseLinks.Select(l => l.ReleaseOrderId)).Distinct().ToList();
        var activeRoIds = allRoIds.Count == 0
            ? new HashSet<string>(StringComparer.Ordinal)
            : (await _db.ReleaseOrders.AsNoTracking()
                .Where(r => allRoIds.Contains(r.Id) && r.LifecycleStatus == "Issued" && r.Status != "Cancelled")
                .Select(r => r.Id)
                .ToListAsync(ct))
                .ToHashSet(StringComparer.Ordinal);

        return orders.Select(o => new ElectronicOrderListItemDto
        {
            Id = o.Id,
            CompanyId = o.CompanyId,
            BranchId = o.BranchId,
            FinancialYearId = o.FinancialYearId,
            OrderNumber = o.OrderNumber,
            OrderDate = o.OrderDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            MediaType = o.MediaType,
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
            EntryCount = o.Entries.Count,
            TotalClientValue = o.TotalClientValue,
            TotalSupplierValue = o.TotalSupplierValue,
            EstimatedMargin = o.EstimatedMargin,
            Status = o.Status,
            HasReleaseOrders = o.ReleaseLinks.Any(l => activeRoIds.Contains(l.ReleaseOrderId)),
            RowVersion = o.RowVersion
        }).ToList();
    }

    private async Task<List<LinkedReleaseOrderSummaryDto>> LoadActiveLinkedReleaseOrdersAsync(
        string orderId,
        CancellationToken ct)
    {
        var roIds = await _db.OrderReleaseLinks.AsNoTracking()
            .Where(l => l.OrderFormId == orderId)
            .Select(l => l.ReleaseOrderId)
            .Distinct()
            .ToListAsync(ct);

        if (roIds.Count == 0) return [];

        return await _db.ReleaseOrders.AsNoTracking()
            .Where(r => roIds.Contains(r.Id) && r.LifecycleStatus == "Issued" && r.Status != "Cancelled")
            .Select(r => new LinkedReleaseOrderSummaryDto
            {
                Id = r.Id,
                RoNumber = r.RoNumber,
                LifecycleStatus = r.LifecycleStatus,
                Status = r.Status,
                ScheduleDate = r.ScheduleDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                Amount = r.Amount
            })
            .ToListAsync(ct);
    }

    private async Task<(string Prefix, int NextSequence, OrderNumberCounter? Counter)> ComputeOrderNumberSequenceAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string? fyCode,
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
        var prefix = $"{branchCode}-{resolvedFyCode}-E-";
        var counterKey = $"{companyId}::{branch?.Name ?? branchId}::{financialYearId}::{ElectronicMediaType}";

        var counter = await _db.OrderNumberCounters.FirstOrDefaultAsync(c => c.CounterKey == counterKey, ct);
        var highWater = counter?.LastSequence ?? 0;

        var existingNumbers = await _db.OrderForms.AsNoTracking()
            .Where(o => o.CompanyId == companyId && o.FinancialYearId == financialYearId && o.OrderNumber.StartsWith(prefix))
            .Select(o => o.OrderNumber)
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

    private async Task<string> ReserveNextOrderNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string? fyCode,
        string? candidateNumber,
        CancellationToken ct)
    {
        var (prefix, nextSeq, counter) = await ComputeOrderNumberSequenceAsync(
            companyId, branchId, financialYearId, fyCode, ct);

        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                b.CompanyId == companyId &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);
        var counterKey = $"{companyId}::{branch?.Name ?? branchId}::{financialYearId}::{ElectronicMediaType}";

        var assigned = (candidateNumber ?? string.Empty).Trim().ToUpperInvariant();
        var duplicateExists = !string.IsNullOrWhiteSpace(assigned) && await _db.OrderForms.AsNoTracking()
            .AnyAsync(o => o.CompanyId == companyId && o.FinancialYearId == financialYearId && o.OrderNumber == assigned, ct);

        if (string.IsNullOrWhiteSpace(assigned) || duplicateExists)
        {
            assigned = $"{prefix}{nextSeq:0000}";
        }

        var usedSeq = assigned.StartsWith(prefix, StringComparison.Ordinal) &&
                      int.TryParse(assigned[prefix.Length..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var candidateSeq)
            ? Math.Max(counter?.LastSequence ?? 0, Math.Max(nextSeq - 1, candidateSeq))
            : Math.Max(counter?.LastSequence ?? 0, nextSeq);

        if (counter is null)
        {
            _db.OrderNumberCounters.Add(new OrderNumberCounter
            {
                CounterKey = counterKey,
                LastSequence = usedSeq,
                UpdatedAtUtc = DateTime.UtcNow
            });
        }
        else
        {
            counter.LastSequence = usedSeq;
            counter.UpdatedAtUtc = DateTime.UtcNow;
        }

        return assigned;
    }

    private async Task<(string CompanyId, string BranchId, string FinancialYearId, DateOnly OrderDate)> ValidateHeaderAndDateAsync(
        SaveElectronicOrderRequestDto request,
        bool strict,
        CancellationToken ct)
    {
        var companyId = request.CompanyId?.Trim() ?? string.Empty;
        var branchId = request.BranchId?.Trim() ?? string.Empty;
        var financialYearId = request.FinancialYearId?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(companyId) || string.IsNullOrWhiteSpace(branchId) || string.IsNullOrWhiteSpace(financialYearId))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "MISSING_ORDER_SCOPE",
                "Company, Branch, and Financial Year are required even for Draft orders.");
        }

        if (!DateOnly.TryParseExact(request.OrderDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var orderDate))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_ORDER_DATE",
                "Order Date is required in YYYY-MM-DD format.");
        }

        var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == financialYearId, ct);
        if (fy is not null && (orderDate < fy.StartDate || orderDate > fy.EndDate))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ORDER_DATE_OUT_OF_FY",
                $"Order Date must fall within Financial Year {financialYearId} ({fy.StartDate:yyyy-MM-dd} to {fy.EndDate:yyyy-MM-dd}).");
        }

        if (strict)
        {
            if (string.IsNullOrWhiteSpace(request.ClientId))
                throw new AppException(StatusCodes.Status400BadRequest, "CLIENT_REQUIRED", "Client is required.");
            if (string.IsNullOrWhiteSpace(request.SupplierAccountId))
                throw new AppException(StatusCodes.Status400BadRequest, "CHANNEL_ACCOUNT_REQUIRED", "Channel Account (Media Company) is required.");
            if (string.IsNullOrWhiteSpace(request.ExecutiveId))
                throw new AppException(StatusCodes.Status400BadRequest, "EXECUTIVE_REQUIRED", "Executive is required.");
        }

        return (companyId, branchId, financialYearId, orderDate);
    }

    private sealed record CalculatedTelecastEntry(
        string? Id,
        DateOnly TelecastDate,
        string TelecastTime,
        string ChannelId,
        string? SpotId,
        string? Category,
        decimal DurationSeconds,
        string ClientRateBasis,
        decimal ClientRate,
        decimal DesignCharges,
        decimal ClientValue,
        decimal MediaCompanyDurationSeconds,
        string MediaCompanyRateBasis,
        decimal MediaCompanyRate,
        decimal MediaCompanyValue);

    private static List<CalculatedTelecastEntry> BuildAndValidateEntries(
        IReadOnlyList<SaveElectronicOrderEntryRequestDto>? rawEntries,
        EditionMaster? selectedProgramme,
        bool strict)
    {
        var list = rawEntries ?? [];
        if (strict && list.Count == 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ENTRIES_REQUIRED",
                "Add at least one Telecast Entry before saving a confirmed Electronic Order.");
        }

        var result = new List<CalculatedTelecastEntry>(list.Count);
        foreach (var raw in list)
        {
            var channelId = raw.ChannelId?.Trim() ?? string.Empty;
            var telecastTime = raw.TelecastTime?.Trim() ?? string.Empty;

            if (!DateOnly.TryParseExact(raw.TelecastDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var telecastDate))
            {
                if (strict)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_TELECAST_DATE", "Telecast Date is required in YYYY-MM-DD format.");
                telecastDate = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
            }

            if (strict)
            {
                if (string.IsNullOrWhiteSpace(telecastTime))
                    throw new AppException(StatusCodes.Status400BadRequest, "TELECAST_TIME_REQUIRED", "Telecast Time is required.");
                if (string.IsNullOrWhiteSpace(channelId))
                    throw new AppException(StatusCodes.Status400BadRequest, "CHANNEL_REQUIRED", "Channel is required.");
                if (string.IsNullOrWhiteSpace(raw.SpotId))
                    throw new AppException(StatusCodes.Status400BadRequest, "SPOT_REQUIRED", "Spot is required.");
                if (selectedProgramme is not null &&
                    !string.IsNullOrWhiteSpace(selectedProgramme.PublicationId) &&
                    selectedProgramme.PublicationId != channelId)
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "PROGRAMME_CHANNEL_MISMATCH",
                        $"Programme '{selectedProgramme.Name}' belongs to another channel and cannot be paired with this entry.");
                }
                if (raw.DurationSeconds <= 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DURATION", "Client Duration (seconds) must be greater than 0.");
                if (raw.ClientRate < 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_CLIENT_RATE", "Client Rate must be 0 or greater.");
                if (raw.MediaCompanyDurationSeconds < 0 || raw.MediaCompanyRate < 0 || raw.DesignCharges < 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "NEGATIVE_AMOUNT", "Media Company Duration, Rate, and Design Charges cannot be negative.");
            }

            var duration = Math.Max(0m, raw.DurationSeconds);
            var clientBasis = NormalizeRateBasis(raw.ClientRateBasis);
            var clientRate = Math.Max(0m, raw.ClientRate);
            var designCharges = Math.Max(0m, raw.DesignCharges);

            var mcDuration = Math.Max(0m, raw.MediaCompanyDurationSeconds);
            var mcBasis = NormalizeRateBasis(raw.MediaCompanyRateBasis ?? clientBasis);
            var mcRate = Math.Max(0m, raw.MediaCompanyRate);

            var baseValue = CalculateElectronicBaseValue(duration, clientRate, clientBasis);
            var clientValue = RoundCurrency(baseValue + designCharges);
            var mcValue = CalculateElectronicBaseValue(mcDuration, mcRate, mcBasis);

            result.Add(new CalculatedTelecastEntry(
                NullIfBlank(raw.Id),
                telecastDate,
                string.IsNullOrWhiteSpace(telecastTime) ? "20:00" : telecastTime,
                channelId,
                NullIfBlank(raw.SpotId),
                NullIfBlank(raw.Category),
                duration,
                clientBasis,
                clientRate,
                designCharges,
                clientValue,
                mcDuration,
                mcBasis,
                mcRate,
                mcValue));
        }

        return result;
    }

    private static string NormalizeRateBasis(string? basis) => basis?.Trim() switch
    {
        "Per Second" => "Per Second",
        "Per Spot" => "Per Spot",
        _ => "Per 10 Seconds"
    };

    private static decimal CalculateElectronicBaseValue(decimal durationSeconds, decimal rate, string rateBasis) =>
        rateBasis switch
        {
            "Per Second" => RoundCurrency(durationSeconds * rate),
            "Per Spot" => RoundCurrency(rate),
            _ => RoundCurrency((durationSeconds / 10m) * rate)
        };

    private sealed record ElectronicSnapshots(
        string ClientName,
        string SupplierName,
        string ChannelName,
        string ProgrammeName,
        string ExecutiveName,
        Dictionary<string, string> ChannelNames,
        Dictionary<string, string> SpotNames);

    private async Task<ElectronicSnapshots> ResolveSnapshotsAsync(
        SaveElectronicOrderRequestDto request,
        string derivedChannelId,
        IReadOnlyCollection<CalculatedTelecastEntry> entries,
        CancellationToken ct)
    {
        var clientName = string.IsNullOrWhiteSpace(request.ClientId)
            ? string.Empty
            : (await _db.Clients.AsNoTracking().Where(c => c.Id == request.ClientId).Select(c => c.Name).FirstOrDefaultAsync(ct)) ?? string.Empty;

        var supplierName = string.IsNullOrWhiteSpace(request.SupplierAccountId)
            ? string.Empty
            : (await _db.Publishers.AsNoTracking().Where(p => p.Id == request.SupplierAccountId).Select(p => p.Name).FirstOrDefaultAsync(ct)) ?? string.Empty;

        var execName = string.IsNullOrWhiteSpace(request.ExecutiveId)
            ? string.Empty
            : (await _db.Executives.AsNoTracking().Where(e => e.Id == request.ExecutiveId).Select(e => e.Name).FirstOrDefaultAsync(ct)) ?? string.Empty;

        var progName = string.IsNullOrWhiteSpace(request.ProgrammeId)
            ? string.Empty
            : (await _db.Editions.AsNoTracking().Where(e => e.Id == request.ProgrammeId).Select(e => e.Name).FirstOrDefaultAsync(ct)) ?? string.Empty;

        var channelIds = entries.Select(e => e.ChannelId).Append(derivedChannelId)
            .Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().ToList();
        var spotIds = entries.Select(e => e.SpotId).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!).Distinct().ToList();

        var channelNames = channelIds.Count == 0
            ? new Dictionary<string, string>(StringComparer.Ordinal)
            : await _db.Publications.AsNoTracking().Where(p => channelIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        var spotNames = spotIds.Count == 0
            ? new Dictionary<string, string>(StringComparer.Ordinal)
            : await _db.Positions.AsNoTracking().Where(p => spotIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);

        var headerChannelName = !string.IsNullOrWhiteSpace(derivedChannelId) && channelNames.TryGetValue(derivedChannelId, out var cn)
            ? cn
            : string.Empty;

        return new ElectronicSnapshots(clientName, supplierName, headerChannelName, progName, execName, channelNames, spotNames);
    }

    private static List<OrderFormEntry> MapEntries(
        string orderId,
        IReadOnlyCollection<CalculatedTelecastEntry> entries,
        IReadOnlyDictionary<string, string> channelNames,
        IReadOnlyDictionary<string, string> spotNames) =>
        entries.Select(e => new OrderFormEntry
        {
            Id = !string.IsNullOrWhiteSpace(e.Id) ? e.Id! : GenerateId("OFE-E"),
            OrderFormId = orderId,
            PublishDate = e.TelecastDate,
            PublicationId = e.ChannelId,
            PublicationName = channelNames.TryGetValue(e.ChannelId, out var cn) ? cn : string.Empty,
            PositionId = e.SpotId,
            PositionName = e.SpotId != null && spotNames.TryGetValue(e.SpotId, out var sn) ? sn : null,
            TelecastTime = e.TelecastTime,
            Category = e.Category,
            DurationSeconds = e.DurationSeconds,
            ClientRateBasis = e.ClientRateBasis,
            ClientRate = e.ClientRate,
            DesignCharges = e.DesignCharges,
            ClientValue = e.ClientValue,
            MediaCompanyDurationSeconds = e.MediaCompanyDurationSeconds,
            MediaCompanyRateBasis = e.MediaCompanyRateBasis,
            MediaCompanyRate = e.MediaCompanyRate,
            SupplierValue = e.MediaCompanyValue
        }).ToList();

    private async Task<string> ResolveBranchKeyAsync(string? companyId, string branchId, CancellationToken ct)
    {
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                (string.IsNullOrWhiteSpace(companyId) || b.CompanyId == companyId) &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);

        return branch?.Name ?? branchId;
    }

    private static PrintOrderSummaryDto ComputeSummary(IReadOnlyCollection<ElectronicOrderListItemDto> items) =>
        new()
        {
            Total = items.Count,
            Drafts = items.Count(o => o.Status == "Draft"),
            Confirmed = items.Count(o => o.Status is "Confirmed" or "Partially Released" or "Released"),
            TotalBookingValue = items.Where(o => o.Status != "Cancelled").Sum(o => o.TotalClientValue)
        };

    private static IEnumerable<ElectronicOrderListItemDto> ApplySorting(
        IEnumerable<ElectronicOrderListItemDto> items,
        string? sortBy,
        string? sortDir)
    {
        var desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);

        return (sortBy?.Trim().ToLowerInvariant()) switch
        {
            "ordernumber" => desc ? items.OrderByDescending(x => x.OrderNumber) : items.OrderBy(x => x.OrderNumber),
            "clientname" => desc ? items.OrderByDescending(x => x.ClientName) : items.OrderBy(x => x.ClientName),
            "suppliername" => desc ? items.OrderByDescending(x => x.SupplierName) : items.OrderBy(x => x.SupplierName),
            "publicationname" => desc ? items.OrderByDescending(x => x.PublicationName) : items.OrderBy(x => x.PublicationName),
            "programmename" => desc ? items.OrderByDescending(x => x.ProgrammeName) : items.OrderBy(x => x.ProgrammeName),
            "entrycount" => desc ? items.OrderByDescending(x => x.EntryCount) : items.OrderBy(x => x.EntryCount),
            "totalclientvalue" => desc ? items.OrderByDescending(x => x.TotalClientValue) : items.OrderBy(x => x.TotalClientValue),
            "totalsuppliervalue" => desc ? items.OrderByDescending(x => x.TotalSupplierValue) : items.OrderBy(x => x.TotalSupplierValue),
            "status" => desc ? items.OrderByDescending(x => x.Status) : items.OrderBy(x => x.Status),
            _ => desc
                ? items.OrderByDescending(x => x.OrderDate).ThenByDescending(x => x.OrderNumber)
                : items.OrderBy(x => x.OrderDate).ThenBy(x => x.OrderNumber)
        };
    }

    private static ElectronicOrderDetailDto ToDetailDto(
        OrderForm order,
        IReadOnlyList<LinkedReleaseOrderSummaryDto> linkedRos) =>
        new()
        {
            Id = order.Id,
            CompanyId = order.CompanyId,
            BranchId = order.BranchId,
            FinancialYearId = order.FinancialYearId,
            OrderNumber = order.OrderNumber,
            OrderDate = order.OrderDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            MediaType = order.MediaType,
            ClientId = order.ClientId,
            ClientName = order.ClientNameSnapshot,
            SupplierAccountId = order.SupplierAccountId,
            SupplierName = order.SupplierNameSnapshot,
            PublicationId = order.PublicationId,
            PublicationName = order.PublicationNameSnapshot,
            ProgrammeId = order.ProgrammeId,
            ProgrammeName = !string.IsNullOrWhiteSpace(order.ProgrammeNameSnapshot) ? order.ProgrammeNameSnapshot : "—",
            ExecutiveId = order.ExecutiveId,
            ExecutiveName = order.ExecutiveNameSnapshot,
            Caption = order.Caption,
            Product = order.Product,
            KeyNumber = order.KeyNumber,
            Status = order.Status,
            EntryCount = order.Entries.Count,
            TotalClientValue = order.TotalClientValue,
            TotalSupplierValue = order.TotalSupplierValue,
            EstimatedMargin = order.EstimatedMargin,
            HasReleaseOrders = linkedRos.Count > 0,
            CancelledAtUtc = order.CancelledAtUtc?.ToString("O"),
            CancellationReason = order.CancellationReason,
            CreatedBy = order.CreatedBy,
            CreatedAtUtc = order.CreatedAtUtc.ToString("O"),
            UpdatedAtUtc = order.UpdatedAtUtc.ToString("O"),
            RowVersion = order.RowVersion,
            Entries = order.Entries.Select(e => new ElectronicOrderEntryDto
            {
                Id = e.Id,
                OrderId = e.OrderFormId,
                TelecastDate = e.PublishDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                TelecastTime = string.IsNullOrWhiteSpace(e.TelecastTime) ? "20:00" : e.TelecastTime,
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
            }).ToList(),
            LinkedReleaseOrders = linkedRos
        };

    private static decimal RoundCurrency(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string GenerateId(string prefix)
    {
        var token = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
        return $"{prefix}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds():X}-{token}";
    }

    private static string FormatDdMmYyyy(string isoDate)
    {
        if (DateOnly.TryParseExact(isoDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
        {
            return d.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);
        }
        return isoDate;
    }

    private static string EscapeCsv(string? value)
    {
        var s = value ?? string.Empty;
        if (s.Length > 0 && s[0] is '=' or '+' or '-' or '@' or '\t' or '\r')
        {
            s = "'" + s;
        }
        if (s.Contains('"') || s.Contains(',') || s.Contains('\n') || s.Contains('\r'))
        {
            return $"\"{s.Replace("\"", "\"\"")}\"";
        }
        return s;
    }
}

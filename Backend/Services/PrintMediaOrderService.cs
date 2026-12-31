using System.Globalization;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Orders;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IPrintMediaOrderService
{
    Task<PrintOrderListResponseDto> GetOrdersAsync(PrintOrderFilterQuery query, CancellationToken ct = default);
    Task<PrintOrderSummaryDto> GetSummaryAsync(PrintOrderFilterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportCsvAsync(PrintOrderFilterQuery query, CancellationToken ct = default);
    Task<PrintOrderDetailDto> GetOrderByIdAsync(string id, string? companyId, CancellationToken ct = default);
    Task<ReleaseDependenciesResponseDto> GetReleaseDependenciesAsync(string id, CancellationToken ct = default);
    Task<NextOrderNumberResponseDto> PreviewNextOrderNumberAsync(string companyId, string branchId, string financialYearId, CancellationToken ct = default);
    Task<PrintOrderDetailDto> CreateOrderAsync(SavePrintOrderRequestDto request, string createdBy, CancellationToken ct = default);
    Task<PrintOrderDetailDto> UpdateOrderAsync(string id, SavePrintOrderRequestDto request, string? ifMatchVersion, CancellationToken ct = default);
    Task<PrintOrderDetailDto> ConfirmOrderAsync(string id, SavePrintOrderRequestDto request, string? ifMatchVersion, CancellationToken ct = default);
    Task<PrintOrderDetailDto> DuplicateOrderAsync(string id, DuplicatePrintOrderRequestDto request, string createdBy, CancellationToken ct = default);
    Task<PrintOrderDetailDto> CancelOrderAsync(string id, CancelPrintOrderRequestDto request, CancellationToken ct = default);
    Task DeleteDraftAsync(string id, CancellationToken ct = default);
}

public sealed class PrintMediaOrderService : IPrintMediaOrderService
{
    private const string PrintMediaType = "Print";
    private readonly AppDbContext _db;

    public PrintMediaOrderService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PrintOrderListResponseDto> GetOrdersAsync(
        PrintOrderFilterQuery query,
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

        return new PrintOrderListResponseDto
        {
            Summary = summary,
            Items = paged,
            TotalCount = sorted.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<PrintOrderSummaryDto> GetSummaryAsync(
        PrintOrderFilterQuery query,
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
        PrintOrderFilterQuery query,
        CancellationToken ct = default)
    {
        var filtered = await BuildFilteredQueryAsync(query, ct);
        var orders = await filtered
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .ToListAsync(ct);

        var items = ApplySorting(await ProjectListItemsAsync(orders, ct), query.SortBy, query.SortDir);

        var sb = new StringBuilder();
        sb.AppendLine("Order Number,Order Date,Client Name,Publisher,Publication,Entries,Client Value,Publisher Value,Status");

        foreach (var item in items)
        {
            sb.Append(EscapeCsv(item.OrderNumber)).Append(',')
              .Append(EscapeCsv(FormatDdMmYyyy(item.OrderDate))).Append(',')
              .Append(EscapeCsv(item.ClientName)).Append(',')
              .Append(EscapeCsv(item.SupplierName)).Append(',')
              .Append(EscapeCsv(item.PublicationName)).Append(',')
              .Append(item.EntryCount.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(item.TotalClientValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(item.TotalSupplierValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(item.Status))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<PrintOrderDetailDto> GetOrderByIdAsync(
        string id,
        string? companyId,
        CancellationToken ct = default)
    {
        var order = await _db.OrderForms.AsNoTracking()
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .FirstOrDefaultAsync(o =>
                o.Id == id &&
                o.MediaType == PrintMediaType &&
                (string.IsNullOrWhiteSpace(companyId) || o.CompanyId == companyId), ct);

        if (order is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Print Media Order '{id}' was not found.");
        }

        var linkedRos = await LoadActiveLinkedReleaseOrdersAsync(order.Id, ct);
        return ToDetailDto(order, linkedRos);
    }

    public async Task<ReleaseDependenciesResponseDto> GetReleaseDependenciesAsync(
        string id,
        CancellationToken ct = default)
    {
        var order = await _db.OrderForms.AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == PrintMediaType, ct);

        if (order is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Print Media Order '{id}' was not found.");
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
            companyId, branchId, financialYearId, PrintMediaType, fy?.Code, ct);

        return new NextOrderNumberResponseDto
        {
            OrderNumber = $"{prefix}{nextSeq:0000}",
            Prefix = prefix,
            NextSequence = nextSeq
        };
    }

    public async Task<PrintOrderDetailDto> CreateOrderAsync(
        SavePrintOrderRequestDto request,
        string createdBy,
        CancellationToken ct = default)
    {
        var isConfirm = string.Equals(request.Status, "Confirmed", StringComparison.OrdinalIgnoreCase);
        var (companyId, branchId, financialYearId, orderDate) = await ValidateHeaderAndDateAsync(request, isConfirm, ct);
        var calculatedEntries = BuildAndValidateEntries(request.Entries, request.PublicationId, isConfirm);

        var strategy = _db.Database.CreateExecutionStrategy();
        OrderForm created = null!;

        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var fy = await _db.FinancialYears.AsNoTracking()
                .FirstOrDefaultAsync(f => f.Id == financialYearId, ct);

            var assignedNumber = await ReserveNextOrderNumberAsync(
                companyId,
                branchId,
                financialYearId,
                PrintMediaType,
                fy?.Code,
                request.OrderNumber,
                ct);

            var orderId = GenerateId("OF");
            var now = DateTime.UtcNow;
            var snapshots = await ResolveSnapshotsAsync(request, calculatedEntries, ct);

            var entityEntries = MapEntries(orderId, calculatedEntries, snapshots.PublicationNames, snapshots.EditionNames, snapshots.PositionNames, snapshots.LanguageNames);

            created = new OrderForm
            {
                Id = orderId,
                CompanyId = companyId,
                BranchId = branchId,
                FinancialYearId = financialYearId,
                OrderNumber = assignedNumber,
                OrderDate = orderDate,
                MediaType = PrintMediaType,
                ClientId = request.ClientId?.Trim() ?? string.Empty,
                ClientNameSnapshot = snapshots.ClientName,
                SupplierAccountId = request.SupplierAccountId?.Trim() ?? string.Empty,
                SupplierNameSnapshot = snapshots.SupplierName,
                PublicationId = request.PublicationId?.Trim() ?? string.Empty,
                PublicationNameSnapshot = snapshots.PublicationName,
                ExecutiveId = request.ExecutiveId?.Trim() ?? string.Empty,
                ExecutiveNameSnapshot = snapshots.ExecutiveName,
                Caption = NullIfBlank(request.Caption),
                Scheme = NullIfBlank(request.Scheme),
                Request = NullIfBlank(request.Request),
                Product = NullIfBlank(request.Product),
                KeyNumber = NullIfBlank(request.KeyNumber),
                Status = isConfirm ? "Confirmed" : "Draft",
                AttachmentIdsJson = SerializeAttachmentIds(request.AttachmentIds),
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

    public Task<PrintOrderDetailDto> UpdateOrderAsync(
        string id,
        SavePrintOrderRequestDto request,
        string? ifMatchVersion,
        CancellationToken ct = default)
    {
        var isConfirm = string.Equals(request.Status, "Confirmed", StringComparison.OrdinalIgnoreCase);
        return SaveExistingOrderAsync(id, request, ifMatchVersion, forceConfirm: isConfirm, ct);
    }

    public Task<PrintOrderDetailDto> ConfirmOrderAsync(
        string id,
        SavePrintOrderRequestDto request,
        string? ifMatchVersion,
        CancellationToken ct = default)
    {
        return SaveExistingOrderAsync(id, request, ifMatchVersion, forceConfirm: true, ct);
    }

    private async Task<PrintOrderDetailDto> SaveExistingOrderAsync(
        string id,
        SavePrintOrderRequestDto request,
        string? ifMatchVersion,
        bool forceConfirm,
        CancellationToken ct)
    {
        var existing = await _db.OrderForms
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == PrintMediaType, ct);

        if (existing is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Print Media Order '{id}' was not found.");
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

        var mergedRequest = new SavePrintOrderRequestDto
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
            ExecutiveId = request.ExecutiveId ?? existing.ExecutiveId,
            Caption = request.Caption,
            Scheme = request.Scheme,
            Request = request.Request,
            Product = request.Product,
            KeyNumber = request.KeyNumber,
            Status = forceConfirm ? "Confirmed" : "Draft",
            AttachmentIds = request.AttachmentIds,
            Entries = request.Entries
        };

        var (_, branchId, financialYearId, orderDate) = await ValidateHeaderAndDateAsync(mergedRequest, forceConfirm, ct);
        var calculatedEntries = BuildAndValidateEntries(mergedRequest.Entries, mergedRequest.PublicationId, forceConfirm);

        var deps = await GetReleaseDependenciesAsync(id, ct);
        if (deps.HasDependencies)
        {
            if (!string.Equals(existing.ClientId, mergedRequest.ClientId?.Trim() ?? string.Empty, StringComparison.Ordinal) ||
                !string.Equals(existing.SupplierAccountId, mergedRequest.SupplierAccountId?.Trim() ?? string.Empty, StringComparison.Ordinal) ||
                !string.Equals(existing.BranchId, branchId, StringComparison.Ordinal))
            {
                throw new AppException(StatusCodes.Status409Conflict, "ORDER_PARTIES_LOCKED",
                    "Branch, Client, and Publisher cannot be changed because active Release Order(s) reference this order.");
            }

            var remainingIds = calculatedEntries
                .Where(e => !string.IsNullOrWhiteSpace(e.Id))
                .Select(e => e.Id!)
                .ToHashSet(StringComparer.Ordinal);

            if (deps.LinkedEntryIds.Any(lid => !remainingIds.Contains(lid)))
            {
                throw new AppException(StatusCodes.Status409Conflict, "LINKED_ENTRY_PROTECTED",
                    "Cannot delete advertisement entries already linked to active Release Orders.");
            }

            if (calculatedEntries.Count == 0)
            {
                throw new AppException(StatusCodes.Status409Conflict, "ORDER_ENTRIES_REQUIRED",
                    "Cannot remove all entries from an order referenced by Release Orders.");
            }
        }

        var candidateNo = (mergedRequest.OrderNumber ?? existing.OrderNumber).Trim().ToUpperInvariant();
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
            : existing.Status is "Draft" ? "Draft" : existing.Status;

        var snapshots = await ResolveSnapshotsAsync(mergedRequest, calculatedEntries, ct);
        var updatedEntries = MapEntries(existing.Id, calculatedEntries, snapshots.PublicationNames, snapshots.EditionNames, snapshots.PositionNames, snapshots.LanguageNames);

        existing.BranchId = branchId;
        existing.OrderNumber = candidateNo;
        existing.OrderDate = orderDate;
        existing.ClientId = mergedRequest.ClientId?.Trim() ?? string.Empty;
        existing.ClientNameSnapshot = !string.IsNullOrWhiteSpace(snapshots.ClientName) ? snapshots.ClientName : existing.ClientNameSnapshot;
        existing.SupplierAccountId = mergedRequest.SupplierAccountId?.Trim() ?? string.Empty;
        existing.SupplierNameSnapshot = !string.IsNullOrWhiteSpace(snapshots.SupplierName) ? snapshots.SupplierName : existing.SupplierNameSnapshot;
        existing.PublicationId = mergedRequest.PublicationId?.Trim() ?? string.Empty;
        existing.PublicationNameSnapshot = !string.IsNullOrWhiteSpace(snapshots.PublicationName) ? snapshots.PublicationName : existing.PublicationNameSnapshot;
        existing.ExecutiveId = mergedRequest.ExecutiveId?.Trim() ?? string.Empty;
        existing.ExecutiveNameSnapshot = !string.IsNullOrWhiteSpace(snapshots.ExecutiveName) ? snapshots.ExecutiveName : existing.ExecutiveNameSnapshot;
        existing.Caption = NullIfBlank(mergedRequest.Caption);
        existing.Scheme = NullIfBlank(mergedRequest.Scheme);
        existing.Request = NullIfBlank(mergedRequest.Request);
        existing.Product = NullIfBlank(mergedRequest.Product);
        existing.KeyNumber = NullIfBlank(mergedRequest.KeyNumber);
        existing.Status = nextStatus;
        if (mergedRequest.AttachmentIds is not null)
        {
            existing.AttachmentIdsJson = SerializeAttachmentIds(mergedRequest.AttachmentIds);
        }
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

    public async Task<PrintOrderDetailDto> DuplicateOrderAsync(
        string id,
        DuplicatePrintOrderRequestDto request,
        string createdBy,
        CancellationToken ct = default)
    {
        var source = await _db.OrderForms.AsNoTracking()
            .Include(o => o.Entries)
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == PrintMediaType, ct);

        if (source is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Source Print Media Order '{id}' was not found.");
        }

        var targetCompanyId = string.IsNullOrWhiteSpace(request.CompanyId) ? source.CompanyId : request.CompanyId.Trim();
        var targetBranchId = string.IsNullOrWhiteSpace(request.BranchId) ? source.BranchId : request.BranchId.Trim();
        var targetFyId = string.IsNullOrWhiteSpace(request.FinancialYearId) ? source.FinancialYearId : request.FinancialYearId.Trim();

        var fy = await _db.FinancialYears.AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == targetFyId, ct);

        var todayIst = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var orderDate = fy is not null && todayIst >= fy.StartDate && todayIst <= fy.EndDate
            ? todayIst
            : source.OrderDate;

        var strategy = _db.Database.CreateExecutionStrategy();
        OrderForm created = null!;

        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var orderNumber = await ReserveNextOrderNumberAsync(targetCompanyId, targetBranchId, targetFyId, PrintMediaType, fy?.Code, ct);
            var newId = GenerateId("OF");
            var now = DateTime.UtcNow;

            var newEntries = source.Entries.Select(e => new OrderFormEntry
            {
                Id = GenerateId("OFE-P"),
                OrderFormId = newId,
                PublishDate = e.PublishDate,
                PublicationId = e.PublicationId,
                PublicationName = e.PublicationName,
                EditionId = e.EditionId,
                EditionName = e.EditionName,
                PositionId = e.PositionId,
                PositionName = e.PositionName,
                LanguageId = e.LanguageId,
                LanguageName = e.LanguageName,
                Material = e.Material,
                Width = e.Width,
                Height = e.Height,
                ClientRate = e.ClientRate,
                ExtraPercentage = e.ExtraPercentage,
                DesignCharges = e.DesignCharges,
                ClientValue = e.ClientValue,
                PublisherColumnCm = e.PublisherColumnCm,
                PublisherRate = e.PublisherRate,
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
                MediaType = PrintMediaType,
                ClientId = source.ClientId,
                ClientNameSnapshot = source.ClientNameSnapshot,
                SupplierAccountId = source.SupplierAccountId,
                SupplierNameSnapshot = source.SupplierNameSnapshot,
                PublicationId = source.PublicationId,
                PublicationNameSnapshot = source.PublicationNameSnapshot,
                ExecutiveId = source.ExecutiveId,
                ExecutiveNameSnapshot = source.ExecutiveNameSnapshot,
                Caption = source.Caption,
                Scheme = source.Scheme,
                Request = source.Request,
                Product = source.Product,
                KeyNumber = source.KeyNumber,
                Status = "Draft",
                AttachmentIdsJson = source.AttachmentIdsJson,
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

    public async Task<PrintOrderDetailDto> CancelOrderAsync(
        string id,
        CancelPrintOrderRequestDto request,
        CancellationToken ct = default)
    {
        var order = await _db.OrderForms
            .Include(o => o.Entries)
            .Include(o => o.ReleaseLinks)
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == PrintMediaType, ct);

        if (order is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Print Media Order '{id}' was not found.");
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
            .FirstOrDefaultAsync(o => o.Id == id && o.MediaType == PrintMediaType, ct);

        if (order is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ORDER_NOT_FOUND",
                $"Print Media Order '{id}' was not found.");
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
        PrintOrderFilterQuery query,
        CancellationToken ct)
    {
        var q = _db.OrderForms.AsNoTracking()
            .Where(o => o.MediaType == PrintMediaType);

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
        {
            q = q.Where(o => o.CompanyId == query.CompanyId);
        }

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
        {
            q = q.Where(o => o.FinancialYearId == query.FinancialYearId);
        }

        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var branchKey = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(o => o.BranchId == query.BranchId || o.BranchId == branchKey);
        }

        if (!string.IsNullOrWhiteSpace(query.ClientId))
        {
            q = q.Where(o => o.ClientId == query.ClientId);
        }

        if (!string.IsNullOrWhiteSpace(query.SupplierAccountId))
        {
            q = q.Where(o => o.SupplierAccountId == query.SupplierAccountId);
        }

        if (!string.IsNullOrWhiteSpace(query.PublicationId))
        {
            var pubId = query.PublicationId;
            q = q.Where(o => o.PublicationId == pubId || o.Entries.Any(e => e.PublicationId == pubId));
        }

        if (!string.IsNullOrWhiteSpace(query.ExecutiveId))
        {
            q = q.Where(o => o.ExecutiveId == query.ExecutiveId);
        }

        if (!string.IsNullOrWhiteSpace(query.Status) && !string.Equals(query.Status, "all", StringComparison.OrdinalIgnoreCase))
        {
            q = q.Where(o => o.Status == query.Status);
        }

        if (DateOnly.TryParseExact(query.StartDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var start))
        {
            q = q.Where(o => o.OrderDate >= start);
        }

        if (DateOnly.TryParseExact(query.EndDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var end))
        {
            q = q.Where(o => o.OrderDate <= end);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(o =>
                o.OrderNumber.ToLower().Contains(term) ||
                o.ClientNameSnapshot.ToLower().Contains(term) ||
                o.SupplierNameSnapshot.ToLower().Contains(term) ||
                o.PublicationNameSnapshot.ToLower().Contains(term) ||
                (o.Caption != null && o.Caption.ToLower().Contains(term)));
        }

        return q;
    }

    private async Task<List<PrintOrderListItemDto>> ProjectListItemsAsync(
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

        return orders.Select(o => new PrintOrderListItemDto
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
            ExecutiveId = o.ExecutiveId,
            ExecutiveName = o.ExecutiveNameSnapshot,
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
        string mediaType,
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
        var mediaCode = string.Equals(mediaType, "Electronic", StringComparison.OrdinalIgnoreCase) ? "E" : "P";
        var prefix = $"{branchCode}-{resolvedFyCode}-{mediaCode}-";
        var counterKey = $"{companyId}::{branch?.Name ?? branchId}::{financialYearId}::{mediaType}";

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

    private Task<string> ReserveNextOrderNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string mediaType,
        string? fyCode,
        CancellationToken ct) =>
        ReserveNextOrderNumberAsync(companyId, branchId, financialYearId, mediaType, fyCode, null, ct);

    private async Task<string> ReserveNextOrderNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string mediaType,
        string? fyCode,
        string? candidateNumber,
        CancellationToken ct)
    {
        var (prefix, nextSeq, counter) = await ComputeOrderNumberSequenceAsync(
            companyId, branchId, financialYearId, mediaType, fyCode, ct);

        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                b.CompanyId == companyId &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);
        var counterKey = $"{companyId}::{branch?.Name ?? branchId}::{financialYearId}::{mediaType}";

        var assigned = (candidateNumber ?? string.Empty).Trim().ToUpperInvariant();
        var duplicateExists = !string.IsNullOrWhiteSpace(assigned) && await _db.OrderForms.AsNoTracking()
            .AnyAsync(o => o.CompanyId == companyId && o.FinancialYearId == financialYearId && o.OrderNumber == assigned, ct);

        if (string.IsNullOrWhiteSpace(assigned) || duplicateExists)
        {
            assigned = $"{prefix}{nextSeq:0000}";
        }

        var usedSeq = nextSeq;
        if (assigned.StartsWith(prefix, StringComparison.Ordinal) &&
            int.TryParse(assigned[prefix.Length..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var candidateSeq))
        {
            usedSeq = Math.Max(counter?.LastSequence ?? 0, Math.Max(nextSeq - 1, candidateSeq));
        }
        else
        {
            usedSeq = Math.Max(counter?.LastSequence ?? 0, nextSeq);
        }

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
        SavePrintOrderRequestDto request,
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
                throw new AppException(StatusCodes.Status400BadRequest, "PUBLISHER_REQUIRED", "Publisher is required.");
            if (string.IsNullOrWhiteSpace(request.PublicationId))
                throw new AppException(StatusCodes.Status400BadRequest, "PUBLICATION_REQUIRED", "Publication is required.");
            if (string.IsNullOrWhiteSpace(request.ExecutiveId))
                throw new AppException(StatusCodes.Status400BadRequest, "EXECUTIVE_REQUIRED", "Executive is required.");
        }

        return (companyId, branchId, financialYearId, orderDate);
    }

    private sealed record CalculatedEntry(
        string? Id,
        DateOnly PublishDate,
        string PublicationId,
        string? EditionId,
        string? PositionId,
        string? LanguageId,
        string? Material,
        decimal Width,
        decimal Height,
        decimal ClientRate,
        decimal ExtraPercentage,
        decimal DesignCharges,
        decimal ClientValue,
        decimal PublisherColumnCm,
        decimal PublisherRate,
        decimal SupplierValue);

    private static List<CalculatedEntry> BuildAndValidateEntries(
        IReadOnlyList<SavePrintOrderEntryRequestDto>? rawEntries,
        string? headerPublicationId,
        bool strict)
    {
        var list = rawEntries ?? [];
        if (strict && list.Count == 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ENTRIES_REQUIRED",
                "Add at least one Publication Entry before saving a confirmed Print Order.");
        }

        var result = new List<CalculatedEntry>(list.Count);
        foreach (var raw in list)
        {
            var pubId = !string.IsNullOrWhiteSpace(raw.PublicationId)
                ? raw.PublicationId.Trim()
                : headerPublicationId?.Trim() ?? string.Empty;

            if (!DateOnly.TryParseExact(raw.PublishDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var publishDate))
            {
                if (strict)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_PUBLISH_DATE", "Publish Date is required in YYYY-MM-DD format.");
                publishDate = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
            }

            if (strict)
            {
                if (string.IsNullOrWhiteSpace(pubId))
                    throw new AppException(StatusCodes.Status400BadRequest, "ENTRY_PUBLICATION_REQUIRED", "Publication is required for each entry.");
                if (string.IsNullOrWhiteSpace(raw.EditionId))
                    throw new AppException(StatusCodes.Status400BadRequest, "ENTRY_EDITION_REQUIRED", "Edition is required for each entry.");
                if (string.IsNullOrWhiteSpace(raw.PositionId))
                    throw new AppException(StatusCodes.Status400BadRequest, "ENTRY_POSITION_REQUIRED", "Position is required for each entry.");
                if (string.IsNullOrWhiteSpace(raw.LanguageId))
                    throw new AppException(StatusCodes.Status400BadRequest, "ENTRY_LANGUAGE_REQUIRED", "Language is required for each entry.");
                if (raw.Width <= 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_WIDTH", "Size Width (Cols) must be greater than 0.");
                if (raw.Height <= 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_HEIGHT", "Size Height (CM) must be greater than 0.");
                if (raw.ClientRate < 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_CLIENT_RATE", "Rate per Column CM must be 0 or greater.");
                if (raw.ExtraPercentage < 0 || raw.ExtraPercentage > 500)
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_EXTRA_PCT", "Extra % must be between 0 and 500.");
                if (raw.DesignCharges < 0 || raw.PublisherColumnCM < 0 || raw.PublisherRate < 0)
                    throw new AppException(StatusCodes.Status400BadRequest, "NEGATIVE_AMOUNT", "Design Charges, Publisher Column CM, and Publisher Rate cannot be negative.");
            }

            var width = Math.Max(0m, raw.Width);
            var height = Math.Max(0m, raw.Height);
            var clientRate = Math.Max(0m, raw.ClientRate);
            var extraPct = Math.Clamp(raw.ExtraPercentage, 0m, 500m);
            var designCharges = Math.Max(0m, raw.DesignCharges);
            var pubColCm = Math.Max(0m, raw.PublisherColumnCM);
            var pubRate = Math.Max(0m, raw.PublisherRate);

            var totalColCm = RoundCurrency(width * height);
            var baseValue = RoundCurrency(totalColCm * clientRate);
            var extraAmount = RoundCurrency((baseValue * extraPct) / 100m);
            var clientValue = RoundCurrency(baseValue + extraAmount + designCharges);
            var supplierValue = RoundCurrency(pubColCm * pubRate);

            result.Add(new CalculatedEntry(
                NullIfBlank(raw.Id),
                publishDate,
                pubId,
                NullIfBlank(raw.EditionId),
                NullIfBlank(raw.PositionId),
                NullIfBlank(raw.LanguageId),
                NullIfBlank(raw.Material),
                width,
                height,
                clientRate,
                extraPct,
                designCharges,
                clientValue,
                pubColCm,
                pubRate,
                supplierValue));
        }

        return result;
    }

    private sealed record MasterSnapshots(
        string ClientName,
        string SupplierName,
        string PublicationName,
        string ExecutiveName,
        Dictionary<string, string> PublicationNames,
        Dictionary<string, string> EditionNames,
        Dictionary<string, string> PositionNames,
        Dictionary<string, string> LanguageNames);

    private async Task<MasterSnapshots> ResolveSnapshotsAsync(
        SavePrintOrderRequestDto request,
        IReadOnlyCollection<CalculatedEntry> entries,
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

        var pubIds = entries.Select(e => e.PublicationId).Append(request.PublicationId ?? string.Empty)
            .Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().ToList();
        var edIds = entries.Select(e => e.EditionId).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!).Distinct().ToList();
        var posIds = entries.Select(e => e.PositionId).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!).Distinct().ToList();
        var lngIds = entries.Select(e => e.LanguageId).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!).Distinct().ToList();

        var pubNames = pubIds.Count == 0
            ? new Dictionary<string, string>(StringComparer.Ordinal)
            : await _db.Publications.AsNoTracking().Where(p => pubIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        var edNames = edIds.Count == 0
            ? new Dictionary<string, string>(StringComparer.Ordinal)
            : await _db.Editions.AsNoTracking().Where(e => edIds.Contains(e.Id)).ToDictionaryAsync(e => e.Id, e => e.Name, ct);
        var posNames = posIds.Count == 0
            ? new Dictionary<string, string>(StringComparer.Ordinal)
            : await _db.Positions.AsNoTracking().Where(p => posIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        var lngNames = lngIds.Count == 0
            ? new Dictionary<string, string>(StringComparer.Ordinal)
            : await _db.Languages.AsNoTracking().Where(l => lngIds.Contains(l.Id)).ToDictionaryAsync(l => l.Id, l => l.Name, ct);

        var headerPubName = !string.IsNullOrWhiteSpace(request.PublicationId) && pubNames.TryGetValue(request.PublicationId.Trim(), out var pn)
            ? pn
            : string.Empty;

        return new MasterSnapshots(clientName, supplierName, headerPubName, execName, pubNames, edNames, posNames, lngNames);
    }

    private static List<OrderFormEntry> MapEntries(
        string orderId,
        IReadOnlyCollection<CalculatedEntry> entries,
        IReadOnlyDictionary<string, string> pubNames,
        IReadOnlyDictionary<string, string> edNames,
        IReadOnlyDictionary<string, string> posNames,
        IReadOnlyDictionary<string, string> lngNames) =>
        entries.Select(e => new OrderFormEntry
        {
            Id = !string.IsNullOrWhiteSpace(e.Id) ? e.Id! : GenerateId("OFE-P"),
            OrderFormId = orderId,
            PublishDate = e.PublishDate,
            PublicationId = e.PublicationId,
            PublicationName = pubNames.TryGetValue(e.PublicationId, out var pn) ? pn : string.Empty,
            EditionId = e.EditionId,
            EditionName = e.EditionId != null && edNames.TryGetValue(e.EditionId, out var en) ? en : null,
            PositionId = e.PositionId,
            PositionName = e.PositionId != null && posNames.TryGetValue(e.PositionId, out var posn) ? posn : null,
            LanguageId = e.LanguageId,
            LanguageName = e.LanguageId != null && lngNames.TryGetValue(e.LanguageId, out var ln) ? ln : null,
            Material = e.Material,
            Width = e.Width,
            Height = e.Height,
            ClientRate = e.ClientRate,
            ExtraPercentage = e.ExtraPercentage,
            DesignCharges = e.DesignCharges,
            ClientValue = e.ClientValue,
            PublisherColumnCm = e.PublisherColumnCm,
            PublisherRate = e.PublisherRate,
            SupplierValue = e.SupplierValue
        }).ToList();

    private static decimal RoundCurrency(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private async Task<string> ResolveBranchKeyAsync(string? companyId, string branchId, CancellationToken ct)
    {
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                (string.IsNullOrWhiteSpace(companyId) || b.CompanyId == companyId) &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);

        return branch?.Name ?? branchId;
    }

    private static PrintOrderSummaryDto ComputeSummary(IReadOnlyCollection<PrintOrderListItemDto> items) =>
        new()
        {
            Total = items.Count,
            Drafts = items.Count(o => o.Status == "Draft"),
            Confirmed = items.Count(o => o.Status is "Confirmed" or "Partially Released" or "Released"),
            TotalBookingValue = items.Where(o => o.Status != "Cancelled").Sum(o => o.TotalClientValue)
        };

    private static IEnumerable<PrintOrderListItemDto> ApplySorting(
        IEnumerable<PrintOrderListItemDto> items,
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
            "entrycount" => desc ? items.OrderByDescending(x => x.EntryCount) : items.OrderBy(x => x.EntryCount),
            "totalclientvalue" => desc ? items.OrderByDescending(x => x.TotalClientValue) : items.OrderBy(x => x.TotalClientValue),
            "totalsuppliervalue" => desc ? items.OrderByDescending(x => x.TotalSupplierValue) : items.OrderBy(x => x.TotalSupplierValue),
            "status" => desc ? items.OrderByDescending(x => x.Status) : items.OrderBy(x => x.Status),
            _ => desc
                ? items.OrderByDescending(x => x.OrderDate).ThenByDescending(x => x.OrderNumber)
                : items.OrderBy(x => x.OrderDate).ThenBy(x => x.OrderNumber)
        };
    }

    private static PrintOrderDetailDto ToDetailDto(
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
            ExecutiveId = order.ExecutiveId,
            ExecutiveName = order.ExecutiveNameSnapshot,
            Caption = order.Caption,
            Scheme = order.Scheme,
            Request = order.Request,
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
            AttachmentIds = ParseAttachmentIds(order.AttachmentIdsJson),
            Entries = order.Entries.Select(e => new PrintOrderEntryDto
            {
                Id = e.Id,
                OrderId = e.OrderFormId,
                PublishDate = e.PublishDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                PublicationId = e.PublicationId,
                PublicationName = e.PublicationName,
                EditionId = e.EditionId,
                EditionName = e.EditionName,
                PositionId = e.PositionId,
                PositionName = e.PositionName,
                LanguageId = e.LanguageId,
                LanguageName = e.LanguageName,
                Material = e.Material,
                Width = e.Width,
                Height = e.Height,
                ClientRate = e.ClientRate,
                ExtraPercentage = e.ExtraPercentage,
                DesignCharges = e.DesignCharges,
                ClientValue = e.ClientValue,
                PublisherColumnCm = e.PublisherColumnCm,
                PublisherRate = e.PublisherRate,
                SupplierValue = e.SupplierValue
            }).ToList(),
            LinkedReleaseOrders = linkedRos
        };

    private static string? SerializeAttachmentIds(IReadOnlyList<string>? ids)
    {
        var clean = ids?
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x.Trim())
            .Distinct(StringComparer.Ordinal)
            .ToList();
        return clean is { Count: > 0 } ? JsonSerializer.Serialize(clean) : null;
    }

    private static IReadOnlyList<string> ParseAttachmentIds(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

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

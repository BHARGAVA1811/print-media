using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.ReleaseOrders;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IRoDiaryService
{
    Task<DiaryListResponseDto> GetDiaryEntriesAsync(DiaryFilterQuery query, CancellationToken ct = default);
    Task<UpdateDiaryExecutionResponseDto> UpdateEntryExecutionAsync(UpdateDiaryExecutionRequestDto request, CancellationToken ct = default);
    Task<BulkMarkPublishedResponseDto> BulkMarkPublishedAsync(BulkMarkPublishedRequestDto request, CancellationToken ct = default);
    Task<ClientBillHandoffResponseDto> PrepareBillToClientHandoffAsync(DiaryHandoffRequestDto request, CancellationToken ct = default);
    Task<SupplierBillHandoffResponseDto> PrepareSupplierBillHandoffAsync(DiaryHandoffRequestDto request, CancellationToken ct = default);
}

public sealed class RoDiaryService : IRoDiaryService
{
    private readonly AppDbContext _db;

    public RoDiaryService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<DiaryListResponseDto> GetDiaryEntriesAsync(DiaryFilterQuery query, CancellationToken ct = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 200);
        var mediaType = NormalizeMediaType(query.MediaType);
        var showStatus = string.IsNullOrWhiteSpace(query.ShowStatus) ? "Pending" : query.ShowStatus.Trim();
        var (startDate, endDate) = ResolveDateRange(query.DatePreset, query.StartDate, query.EndDate);

        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.MediaType == mediaType && r.LifecycleStatus != "Draft");

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            q = q.Where(r => r.CompanyId == query.CompanyId);

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(r => r.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var branchKey = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == branchKey);
        }

        if (!string.IsNullOrWhiteSpace(query.SupplierAccountId))
            q = q.Where(r => r.SupplierId == query.SupplierAccountId);

        var ros = await q.ToListAsync(ct);

        var summaryRows = new List<DiaryEntryItemDto>();
        var filteredRows = new List<DiaryEntryItemDto>();
        var includeCancelledRos = showStatus is "Cancelled" or "All";

        foreach (var ro in ros)
        {
            var isIssuedRo = string.Equals(ro.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase);
            var isCancelledRo = string.Equals(ro.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
            if (!isIssuedRo && !isCancelledRo) continue;

            foreach (var entry in ro.Entries)
            {
                var schedDate = entry.PublishDate ?? ro.ScheduleDate;
                if (startDate.HasValue && schedDate < startDate.Value) continue;
                if (endDate.HasValue && schedDate > endDate.Value) continue;

                if (!string.IsNullOrWhiteSpace(query.PublicationId) &&
                    !string.Equals(entry.PublicationId ?? ro.PublicationId, query.PublicationId, StringComparison.Ordinal))
                {
                    continue;
                }

                var item = MapToItemDto(ro, entry);

                // KPI summary counts across active Issued RO entries + cancelled entries for this date/publisher/branch scope
                if (isIssuedRo || isCancelledRo)
                {
                    summaryRows.Add(item);
                }

                // Table list respects Draft exclusion and only shows Cancelled ROs on Cancelled / All tabs
                if (!isIssuedRo && !includeCancelledRos) continue;

                if (!MatchesShowStatus(entry, showStatus)) continue;
                filteredRows.Add(item);
            }
        }

        filteredRows = filteredRows
            .OrderByDescending(r => r.ScheduledDate, StringComparer.Ordinal)
            .ThenByDescending(r => r.RoNumber, StringComparer.Ordinal)
            .ToList();

        var summary = new DiarySummaryDto
        {
            Scheduled = summaryRows.Count,
            Pending = summaryRows.Count(e => e.ExecutionStatus == "Pending"),
            Published = summaryRows.Count(e => e.ExecutionStatus == "Published"),
            Telecast = summaryRows.Count(e => e.ExecutionStatus == "Telecast"),
            NotTelecast = summaryRows.Count(e => e.ExecutionStatus == "Not Telecast"),
            Cancelled = summaryRows.Count(e => e.ExecutionStatus == "Cancelled"),
            ReadyForBilling = summaryRows.Count(e =>
                (e.ExecutionStatus == "Published" || e.ExecutionStatus == "Telecast") &&
                e.BillingStatus != "Billed to Client" &&
                string.IsNullOrWhiteSpace(e.ClientBillId))
        };

        var totalCount = filteredRows.Count;
        var pagedItems = filteredRows
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToList();

        return new DiaryListResponseDto
        {
            Summary = summary,
            Items = pagedItems,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<UpdateDiaryExecutionResponseDto> UpdateEntryExecutionAsync(
        UpdateDiaryExecutionRequestDto request,
        CancellationToken ct = default)
    {
        var nextStatus = request.NextExecutionStatus?.Trim() ?? string.Empty;
        if (nextStatus is not ("Published" or "Telecast" or "Not Telecast" or "Reschedule" or "Cancelled" or "RemarksOnly"))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_EXECUTION_STATUS",
                $"Unsupported execution action '{nextStatus}'. Allowed values: Published, Telecast, Not Telecast, Reschedule, Cancelled, RemarksOnly.");
        }

        var ro = await _db.ReleaseOrders
            .Include(r => r.Entries)
            .FirstOrDefaultAsync(r => r.Id == request.RoId, ct);

        if (ro is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "RO_NOT_FOUND",
                $"Release Order '{request.RoId}' was not found.");
        }

        if (!string.Equals(ro.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "RO_NOT_ISSUED",
                "Only entries belonging to active Issued Release Orders can be updated in Diary.");
        }

        var targetIds = request.EntryIds
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .ToHashSet(StringComparer.Ordinal);

        var targets = ro.Entries.Where(e => targetIds.Contains(e.Id)).ToList();
        if (targets.Count == 0)
        {
            throw new AppException(StatusCodes.Status404NotFound, "DIARY_ENTRY_NOT_FOUND",
                "None of the specified entry IDs were found on this Release Order.");
        }

        DateOnly? parsedActualDate = null;
        if (!string.IsNullOrWhiteSpace(request.ActualExecutionDate))
        {
            if (!DateOnly.TryParseExact(request.ActualExecutionDate.Trim(), "yyyy-MM-dd",
                CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_ACTUAL_DATE",
                    "Actual execution date must use yyyy-MM-dd format.");
            }
            parsedActualDate = d;
        }

        var reason = request.Reason?.Trim() ?? string.Empty;
        var remarks = request.Remarks?.Trim();
        var recalculateOrder = false;

        foreach (var entry in targets)
        {
            if (nextStatus == "Cancelled")
            {
                if (entry.ExecutionStatus is "Published" or "Telecast" ||
                    entry.BillingStatus == "Billed to Client" ||
                    !string.IsNullOrWhiteSpace(entry.ClientBillId))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "ENTRY_CANCEL_BLOCKED",
                        "Cannot cancel an entry that has already been Published/Telecast or Billed to Client.");
                }
                if (string.IsNullOrWhiteSpace(reason))
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "CANCELLATION_REASON_REQUIRED",
                        "Cancellation reason is required to cancel an advertisement entry.");
                }

                entry.ExecutionStatus = "Cancelled";
                entry.CancellationReason = Truncate(reason, 500);
                entry.ExecutionRemarks = Truncate(!string.IsNullOrWhiteSpace(remarks) ? remarks : reason, 500);
                recalculateOrder = true;
            }
            else if (nextStatus == "Not Telecast")
            {
                if (entry.BillingStatus == "Billed to Client" || !string.IsNullOrWhiteSpace(entry.ClientBillId))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "ENTRY_BILLED",
                        "Cannot mark billed advertisement as Not Telecast.");
                }
                if (string.IsNullOrWhiteSpace(reason))
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "NOT_TELECAST_REASON_REQUIRED",
                        "Reason is required when marking a telecast as Not Telecast.");
                }

                entry.ExecutionStatus = "Not Telecast";
                entry.ExecutionRemarks = Truncate(reason, 500);
            }
            else if (nextStatus == "Reschedule")
            {
                if (entry.ExecutionStatus is not ("Pending" or "Not Telecast"))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "RESCHEDULE_NOT_ALLOWED",
                        "Only Pending or Not Telecast entries can be rescheduled.");
                }
                if (entry.BillingStatus == "Billed to Client" || !string.IsNullOrWhiteSpace(entry.ClientBillId))
                {
                    throw new AppException(StatusCodes.Status409Conflict, "ENTRY_BILLED",
                        "Cannot reschedule an already billed entry.");
                }
                if (!DateOnly.TryParseExact(request.RescheduleDate?.Trim(), "yyyy-MM-dd",
                    CultureInfo.InvariantCulture, DateTimeStyles.None, out var newDate))
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "RESCHEDULE_DATE_REQUIRED",
                        "A valid reschedule date (yyyy-MM-dd) is required.");
                }
                var newFrom = request.RescheduleTimeFrom?.Trim() ?? string.Empty;
                var newTo = request.RescheduleTimeTo?.Trim() ?? string.Empty;
                var timeErr = ValidateTelecastTimeRange(newFrom, newTo, request.RescheduleIsNextDay);
                if (timeErr is not null)
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "INVALID_TELECAST_TIME", timeErr);
                }
                if (string.IsNullOrWhiteSpace(reason))
                {
                    throw new AppException(StatusCodes.Status400BadRequest, "RESCHEDULE_REASON_REQUIRED",
                        "Provide a reschedule reason to preserve audit history.");
                }

                var history = ParseRescheduleHistory(entry.RescheduleHistoryJson);
                history.Add(new DiaryRescheduleHistoryItemDto
                {
                    PreviousDate = (entry.PublishDate ?? ro.ScheduleDate).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    PreviousTimeFrom = entry.TelecastTimeFrom,
                    PreviousTimeTo = entry.TelecastTimeTo,
                    Reason = Truncate(reason, 500) ?? string.Empty,
                    RescheduledAt = DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture)
                });

                entry.PublishDate = newDate;
                entry.TelecastTimeFrom = newFrom;
                entry.TelecastTimeTo = newTo;
                entry.IsNextDay = request.RescheduleIsNextDay;
                entry.ExecutionStatus = "Pending";
                entry.ExecutionRemarks = Truncate($"Rescheduled: {reason}", 500);
                entry.RescheduleHistoryJson = JsonSerializer.Serialize(history);
            }
            else if (nextStatus == "RemarksOnly")
            {
                entry.ExecutionRemarks = Truncate(remarks, 500);
                entry.ProofAttachmentIdsJson = MergeProofIdsJson(entry.ProofAttachmentIdsJson, request.ProofAttachmentIds);
            }
            else // Published or Telecast
            {
                if (entry.ExecutionStatus == "Cancelled")
                {
                    throw new AppException(StatusCodes.Status409Conflict, "ENTRY_CANCELLED",
                        "Cancelled entries cannot be marked as Published or Telecast.");
                }

                entry.ExecutionStatus = nextStatus;
                entry.ActualExecutionDate = parsedActualDate ?? entry.PublishDate ?? ro.ScheduleDate;
                if (nextStatus == "Telecast")
                {
                    entry.ActualExecutionTime = Truncate(
                        !string.IsNullOrWhiteSpace(request.ActualExecutionTime)
                            ? request.ActualExecutionTime
                            : (!string.IsNullOrWhiteSpace(entry.ActualExecutionTime) ? entry.ActualExecutionTime : entry.TelecastTimeFrom),
                        16);
                    entry.ActualDurationSeconds = request.ActualDurationSeconds > 0
                        ? request.ActualDurationSeconds
                        : entry.DurationSeconds;
                }
                if (!string.IsNullOrWhiteSpace(remarks))
                {
                    entry.ExecutionRemarks = Truncate(remarks, 500);
                }
                entry.ProofAttachmentIdsJson = MergeProofIdsJson(entry.ProofAttachmentIdsJson, request.ProofAttachmentIds);
            }
        }

        ro.Status = DeriveOperationalStatus(ro.MediaType, ro.LifecycleStatus, ro.Entries);
        ro.UpdatedAtUtc = DateTime.UtcNow;
        ro.RowVersion = Guid.NewGuid().ToString("N");

        await _db.SaveChangesAsync(ct);

        if (recalculateOrder && !string.IsNullOrWhiteSpace(ro.SourceOrderId))
        {
            await SyncOrderReleaseLinksAndProgressAsync(ro.SourceOrderId, ct);
        }

        return new UpdateDiaryExecutionResponseDto
        {
            RoId = ro.Id,
            RoNumber = ro.RoNumber,
            RoStatus = ro.Status,
            UpdatedCount = targets.Count,
            UpdatedEntries = targets.Select(e => MapToItemDto(ro, e)).ToList()
        };
    }

    public async Task<BulkMarkPublishedResponseDto> BulkMarkPublishedAsync(
        BulkMarkPublishedRequestDto request,
        CancellationToken ct = default)
    {
        var requestedEntryIds = new HashSet<string>(StringComparer.Ordinal);
        if (request.Entries is { Count: > 0 })
        {
            foreach (var item in request.Entries)
            {
                if (!string.IsNullOrWhiteSpace(item.EntryId))
                    requestedEntryIds.Add(item.EntryId.Trim());
            }
        }
        if (request.EntryIds is { Count: > 0 })
        {
            foreach (var id in request.EntryIds)
            {
                if (!string.IsNullOrWhiteSpace(id))
                    requestedEntryIds.Add(id.Trim());
            }
        }

        if (requestedEntryIds.Count == 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ENTRY_IDS_REQUIRED",
                "Select at least one pending advertisement entry to mark as Published.");
        }

        DateOnly? parsedActualDate = null;
        if (!string.IsNullOrWhiteSpace(request.ActualExecutionDate))
        {
            if (!DateOnly.TryParseExact(request.ActualExecutionDate.Trim(), "yyyy-MM-dd",
                CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_ACTUAL_DATE",
                    "Actual execution date must use yyyy-MM-dd format.");
            }
            parsedActualDate = d;
        }

        var remarks = request.Remarks?.Trim();
        var updatedEntryIds = new List<string>();
        var affectedRoCount = 0;

        var strategy = _db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var roIds = await _db.ReleaseOrderEntries
                .Where(e => requestedEntryIds.Contains(e.Id))
                .Select(e => e.ReleaseOrderId)
                .Distinct()
                .ToListAsync(ct);

            var ros = await _db.ReleaseOrders
                .Include(r => r.Entries)
                .Where(r => roIds.Contains(r.Id) && r.LifecycleStatus == "Issued")
                .ToListAsync(ct);

            var now = DateTime.UtcNow;
            foreach (var ro in ros)
            {
                var roChanged = false;
                foreach (var entry in ro.Entries)
                {
                    if (!requestedEntryIds.Contains(entry.Id)) continue;
                    if (entry.ExecutionStatus != "Pending") continue;

                    entry.ExecutionStatus = "Published";
                    entry.ActualExecutionDate = parsedActualDate ?? entry.PublishDate ?? ro.ScheduleDate;
                    if (!string.IsNullOrWhiteSpace(remarks))
                    {
                        entry.ExecutionRemarks = Truncate(remarks, 500);
                    }
                    entry.ProofAttachmentIdsJson = MergeProofIdsJson(entry.ProofAttachmentIdsJson, request.ProofAttachmentIds);

                    updatedEntryIds.Add(entry.Id);
                    roChanged = true;
                }

                if (roChanged)
                {
                    ro.Status = DeriveOperationalStatus(ro.MediaType, ro.LifecycleStatus, ro.Entries);
                    ro.UpdatedAtUtc = now;
                    ro.RowVersion = Guid.NewGuid().ToString("N");
                    affectedRoCount++;
                }
            }

            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });

        return new BulkMarkPublishedResponseDto
        {
            UpdatedCount = updatedEntryIds.Count,
            AffectedRoCount = affectedRoCount,
            UpdatedEntryIds = updatedEntryIds
        };
    }

    public async Task<ClientBillHandoffResponseDto> PrepareBillToClientHandoffAsync(
        DiaryHandoffRequestDto request,
        CancellationToken ct = default)
    {
        var mediaType = NormalizeMediaType(request.MediaType);
        var requiredExec = mediaType == "Electronic" ? "Telecast" : "Published";
        var candidates = await LoadHandoffCandidateEntriesAsync(request, mediaType, ct);

        var eligible = candidates
            .Where(r =>
                r.ExecutionStatus == requiredExec &&
                r.BillingStatus != "Billed to Client" &&
                string.IsNullOrWhiteSpace(r.ClientBillId))
            .ToList();

        var groups = eligible
            .GroupBy(e => $"{e.ClientId}::{e.BranchId}")
            .Select(g =>
            {
                var first = g.First();
                var list = g.ToList();
                return new ClientBillHandoffGroupDto
                {
                    Key = g.Key,
                    ClientId = first.ClientId,
                    ClientName = first.ClientName,
                    BranchId = first.BranchId,
                    TotalValue = RoundCurrency(list.Sum(x => x.ClientValue)),
                    Entries = list
                };
            })
            .ToList();

        return new ClientBillHandoffResponseDto
        {
            EligibleCount = eligible.Count,
            TotalClientValue = RoundCurrency(eligible.Sum(x => x.ClientValue)),
            Entries = eligible,
            ClientGroups = groups
        };
    }

    public async Task<SupplierBillHandoffResponseDto> PrepareSupplierBillHandoffAsync(
        DiaryHandoffRequestDto request,
        CancellationToken ct = default)
    {
        var mediaType = NormalizeMediaType(request.MediaType);
        var requiredExec = mediaType == "Electronic" ? "Telecast" : "Published";
        var candidates = await LoadHandoffCandidateEntriesAsync(request, mediaType, ct);

        var eligible = candidates
            .Where(r =>
                r.ExecutionStatus == requiredExec &&
                r.PublisherBillingStatus != "Billed" &&
                string.IsNullOrWhiteSpace(r.PublisherBillId))
            .ToList();

        var groups = eligible
            .GroupBy(e => $"{e.SupplierAccountId ?? string.Empty}::{e.BranchId}")
            .Select(g =>
            {
                var first = g.First();
                var list = g.ToList();
                var distinctClients = list
                    .Select(x => x.ClientId)
                    .Where(c => !string.IsNullOrWhiteSpace(c))
                    .Distinct(StringComparer.Ordinal)
                    .ToList();

                return new SupplierBillHandoffGroupDto
                {
                    Key = g.Key,
                    SupplierId = first.SupplierAccountId ?? string.Empty,
                    SupplierName = first.SupplierName ?? string.Empty,
                    BranchId = first.BranchId,
                    ClientId = distinctClients.Count == 1 ? distinctClients[0] : string.Empty,
                    TotalCost = RoundCurrency(list.Sum(x => x.NetSupplierCost)),
                    Entries = list
                };
            })
            .ToList();

        return new SupplierBillHandoffResponseDto
        {
            EligibleCount = eligible.Count,
            TotalSupplierCost = RoundCurrency(eligible.Sum(x => x.NetSupplierCost)),
            Entries = eligible,
            SupplierGroups = groups
        };
    }

    private async Task<List<DiaryEntryItemDto>> LoadHandoffCandidateEntriesAsync(
        DiaryHandoffRequestDto request,
        string mediaType,
        CancellationToken ct)
    {
        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.MediaType == mediaType && r.LifecycleStatus == "Issued");

        if (!string.IsNullOrWhiteSpace(request.CompanyId))
            q = q.Where(r => r.CompanyId == request.CompanyId);

        if (request.EntryIds is { Count: > 0 })
        {
            var idSet = request.EntryIds.Where(id => !string.IsNullOrWhiteSpace(id)).ToHashSet(StringComparer.Ordinal);
            var rosWithEntries = await q.Where(r => r.Entries.Any(e => idSet.Contains(e.Id))).ToListAsync(ct);

            return rosWithEntries
                .SelectMany(ro => ro.Entries.Where(e => idSet.Contains(e.Id)).Select(e => MapToItemDto(ro, e)))
                .OrderByDescending(r => r.ScheduledDate, StringComparer.Ordinal)
                .ThenByDescending(r => r.RoNumber, StringComparer.Ordinal)
                .ToList();
        }

        if (!string.IsNullOrWhiteSpace(request.FinancialYearId))
            q = q.Where(r => r.FinancialYearId == request.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(request.BranchId) && !string.Equals(request.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var branchKey = await ResolveBranchKeyAsync(request.CompanyId, request.BranchId, ct);
            q = q.Where(r => r.BranchId == request.BranchId || r.BranchId == branchKey);
        }

        if (!string.IsNullOrWhiteSpace(request.SupplierAccountId))
            q = q.Where(r => r.SupplierId == request.SupplierAccountId);

        var ros = await q.ToListAsync(ct);
        var (startDate, endDate) = ResolveDateRange(null, request.StartDate, request.EndDate);
        var showStatus = string.IsNullOrWhiteSpace(request.ShowStatus) ? "All" : request.ShowStatus.Trim();

        var items = new List<DiaryEntryItemDto>();
        foreach (var ro in ros)
        {
            foreach (var entry in ro.Entries)
            {
                var schedDate = entry.PublishDate ?? ro.ScheduleDate;
                if (startDate.HasValue && schedDate < startDate.Value) continue;
                if (endDate.HasValue && schedDate > endDate.Value) continue;
                if (!string.IsNullOrWhiteSpace(request.PublicationId) &&
                    !string.Equals(entry.PublicationId ?? ro.PublicationId, request.PublicationId, StringComparison.Ordinal))
                {
                    continue;
                }
                if (!MatchesShowStatus(entry, showStatus)) continue;
                items.Add(MapToItemDto(ro, entry));
            }
        }

        return items
            .OrderByDescending(r => r.ScheduledDate, StringComparer.Ordinal)
            .ThenByDescending(r => r.RoNumber, StringComparer.Ordinal)
            .ToList();
    }

    private async Task SyncOrderReleaseLinksAndProgressAsync(string orderId, CancellationToken ct)
    {
        var order = await _db.OrderForms
            .Include(o => o.Entries)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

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
            var firstSourceEntryId = ro.Entries
                .Where(e => e.ExecutionStatus != "Cancelled" && !string.IsNullOrWhiteSpace(e.SourceOrderEntryId))
                .Select(e => e.SourceOrderEntryId)
                .FirstOrDefault();

            _db.OrderReleaseLinks.Add(new OrderReleaseLink
            {
                OrderFormId = orderId,
                ReleaseOrderId = ro.Id,
                SourceOrderEntryId = firstSourceEntryId,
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

    private async Task<string> ResolveBranchKeyAsync(string? companyId, string branchId, CancellationToken ct)
    {
        var branch = await _db.Branches.AsNoTracking()
            .FirstOrDefaultAsync(b =>
                (string.IsNullOrWhiteSpace(companyId) || b.CompanyId == companyId) &&
                (b.Id == branchId || b.Code == branchId || b.Name == branchId), ct);

        return branch?.Name ?? branchId;
    }

    private static DiaryEntryItemDto MapToItemDto(ReleaseOrder ro, ReleaseOrderEntry e)
    {
        var publishDate = (e.PublishDate ?? ro.ScheduleDate).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var totalColCm = RoundCurrency(e.Width * e.Height);
        var supplierVal = RoundCurrency(e.SupplierValue);

        return new DiaryEntryItemDto
        {
            Id = e.Id,
            RoId = ro.Id,
            RoNumber = ro.RoNumber,
            RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            RoLifecycleStatus = ro.LifecycleStatus,
            SourceOrderId = ro.SourceOrderId,
            SourceOrderNumber = ro.SourceOrderNumber,
            BranchId = ro.BranchId,
            ClientId = ro.ClientId,
            ClientName = ro.ClientName,
            SupplierAccountId = ro.SupplierId,
            SupplierName = ro.SupplierName,
            ScheduledDate = publishDate,
            PublishDate = publishDate,
            TelecastDate = publishDate,
            TelecastTimeFrom = e.TelecastTimeFrom,
            TelecastTimeTo = e.TelecastTimeTo,
            IsNextDay = e.IsNextDay,
            PublicationId = e.PublicationId ?? ro.PublicationId,
            PublicationName = e.PublicationName ?? ro.PublicationOrChannel,
            ChannelId = e.PublicationId ?? ro.PublicationId,
            ChannelName = e.PublicationName ?? ro.PublicationOrChannel,
            ProgrammeName = string.IsNullOrWhiteSpace(ro.ProgrammeName) ? "—" : ro.ProgrammeName,
            EditionId = e.EditionId,
            EditionName = e.EditionName ?? ro.EditionOrProgramme,
            PositionId = e.PositionId,
            PositionName = e.PositionName,
            SpotId = e.PositionId,
            SpotName = string.IsNullOrWhiteSpace(e.PositionName) ? "—" : e.PositionName,
            LanguageId = e.LanguageId,
            LanguageName = e.LanguageName,
            Material = e.Material,
            Width = e.Width,
            Height = e.Height,
            DurationSeconds = e.DurationSeconds,
            TotalColumnCM = totalColCm,
            ClientRate = e.ClientRate,
            ClientValue = RoundCurrency(e.ClientValue),
            PublisherRate = e.PublisherRate,
            PublisherValue = supplierVal,
            SupplierValue = supplierVal,
            MediaCompanyValue = supplierVal,
            NetSupplierCost = supplierVal,
            ExecutionStatus = e.ExecutionStatus,
            BillingStatus = e.BillingStatus,
            PublisherBillingStatus = e.PublisherBillingStatus,
            ClientBillId = e.ClientBillId,
            PublisherBillId = e.PublisherBillId,
            ActualExecutionDate = e.ActualExecutionDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            ActualExecutionTime = e.ActualExecutionTime,
            ActualDurationSeconds = e.ActualDurationSeconds,
            ExecutionRemarks = e.ExecutionRemarks,
            CancellationReason = e.CancellationReason,
            ProofAttachmentIds = ParseProofIds(e.ProofAttachmentIdsJson),
            RescheduleHistory = ParseRescheduleHistory(e.RescheduleHistoryJson)
        };
    }

    private static bool MatchesShowStatus(ReleaseOrderEntry entry, string showStatus)
    {
        if (string.IsNullOrWhiteSpace(showStatus) || string.Equals(showStatus, "All", StringComparison.OrdinalIgnoreCase))
            return true;

        if (string.Equals(showStatus, "Bill To Client", StringComparison.OrdinalIgnoreCase))
            return string.Equals(entry.BillingStatus, "Billed to Client", StringComparison.OrdinalIgnoreCase);

        return string.Equals(entry.ExecutionStatus, showStatus, StringComparison.OrdinalIgnoreCase);
    }

    private static (DateOnly? Start, DateOnly? End) ResolveDateRange(string? preset, string? startRaw, string? endRaw)
    {
        var hasStart = DateOnly.TryParseExact(startRaw?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var start);
        var hasEnd = DateOnly.TryParseExact(endRaw?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var end);
        if (hasStart || hasEnd)
        {
            return (hasStart ? start : null, hasEnd ? end : null);
        }

        if (string.IsNullOrWhiteSpace(preset)) return (null, null);

        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        return preset.Trim().ToLowerInvariant() switch
        {
            "today" => (today, today),
            "yesterday" => (today.AddDays(-1), today.AddDays(-1)),
            "tomorrow" => (today.AddDays(1), today.AddDays(1)),
            "this_week" => (
                today.AddDays(-(((int)today.DayOfWeek + 6) % 7)),
                today.AddDays(6 - (((int)today.DayOfWeek + 6) % 7))
            ),
            "this_month" => (
                new DateOnly(today.Year, today.Month, 1),
                new DateOnly(today.Year, today.Month, DateTime.DaysInMonth(today.Year, today.Month))
            ),
            _ => (null, null)
        };
    }

    private static List<string> ParseProofIds(string? json)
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

    private static string? MergeProofIdsJson(string? existingJson, IEnumerable<string>? incomingIds)
    {
        var incoming = incomingIds?.Where(id => !string.IsNullOrWhiteSpace(id)).Select(id => id.Trim()).ToList();
        if (incoming is not { Count: > 0 }) return existingJson;

        var merged = ParseProofIds(existingJson)
            .Concat(incoming)
            .Distinct(StringComparer.Ordinal)
            .ToList();

        return JsonSerializer.Serialize(merged);
    }

    private static List<DiaryRescheduleHistoryItemDto> ParseRescheduleHistory(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try
        {
            return JsonSerializer.Deserialize<List<DiaryRescheduleHistoryItemDto>>(json) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    private static string? ValidateTelecastTimeRange(string timeFrom, string timeTo, bool isNextDay)
    {
        if (!TimeOnly.TryParseExact(timeFrom, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var from))
            return "Valid Time From (HH:mm) is required.";
        if (!TimeOnly.TryParseExact(timeTo, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var to))
            return "Valid Time To (HH:mm) is required.";
        if (!isNextDay && to <= from)
            return "Time To must be after Time From (or enable Next Day for overnight telecasts).";
        return null;
    }

    private static string DeriveOperationalStatus(string mediaType, string lifecycle, ICollection<ReleaseOrderEntry> entries)
    {
        if (lifecycle == "Cancelled") return "Cancelled";
        if (lifecycle == "Draft") return "Draft";
        if (entries.Count == 0) return "Pending";
        if (entries.All(e => e.ExecutionStatus == "Cancelled")) return "Cancelled";
        if (entries.Any(e => e.ExecutionStatus == "Pending")) return "Pending";

        if (string.Equals(mediaType, "Electronic", StringComparison.OrdinalIgnoreCase))
        {
            if (entries.Any(e => e.ExecutionStatus == "Telecast")) return "Telecast";
            if (entries.All(e => e.ExecutionStatus is "Not Telecast" or "Cancelled")) return "Not Telecast";
            return "Telecast";
        }

        if (entries.Any(e => e.BillingStatus == "Billed to Client")) return "Bill to Client";
        return "Published";
    }

    private static string NormalizeMediaType(string? mediaType) =>
        string.Equals(mediaType?.Trim(), "Electronic", StringComparison.OrdinalIgnoreCase)
            ? "Electronic"
            : "Print";

    private static decimal RoundCurrency(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }
}

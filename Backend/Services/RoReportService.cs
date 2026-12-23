using System.Globalization;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Printmedia.Data;
using Printmedia.DTOs.ReleaseOrders;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IRoReportService
{
    Task<PrintDiaryReportResponseDto> GeneratePrintDiaryReportAsync(PrintDiaryReportFilterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportPrintDiaryReportCsvAsync(PrintDiaryReportFilterQuery query, CancellationToken ct = default);
    Task<ElectronicDiaryReportResponseDto> GenerateElectronicDiaryReportAsync(ElectronicDiaryReportFilterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportElectronicDiaryReportCsvAsync(ElectronicDiaryReportFilterQuery query, CancellationToken ct = default);
    Task<ElectronicRoRegisterResponseDto> GenerateElectronicRoRegisterAsync(ElectronicRoRegisterFilterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportElectronicRoRegisterCsvAsync(ElectronicRoRegisterFilterQuery query, CancellationToken ct = default);
}

public sealed class RoReportService : IRoReportService
{
    private const string PrintMediaType = "Print";
    private const string ElectronicMediaType = "Electronic";
    private readonly AppDbContext _db;

    public RoReportService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PrintDiaryReportResponseDto> GeneratePrintDiaryReportAsync(
        PrintDiaryReportFilterQuery query,
        CancellationToken ct = default)
    {
        var entries = await LoadPrintDiaryEntriesAsync(query, ct);

        var nonCancelled = entries.Where(e => e.ExecutionStatus != "Cancelled").ToList();
        var summary = new PrintDiaryReportSummaryDto
        {
            TotalEntries = entries.Count,
            PendingCount = entries.Count(e => e.ExecutionStatus == "Pending"),
            PublishedCount = entries.Count(e => e.ExecutionStatus == "Published"),
            CancelledCount = entries.Count(e => e.ExecutionStatus == "Cancelled"),
            TotalClientValue = RoundCurrency(nonCancelled.Sum(e => e.ClientValue)),
            TotalPublisherValue = RoundCurrency(nonCancelled.Sum(e => e.PublisherValue))
        };

        var groupedByDate = entries
            .GroupBy(e => string.IsNullOrWhiteSpace(e.PublishDate) ? "Unscheduled" : e.PublishDate)
            .OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new DiaryReportDateGroupDto
            {
                Date = g.Key,
                Items = g.OrderBy(x => x.RoNumber, StringComparer.Ordinal).ToList()
            })
            .ToList();

        return new PrintDiaryReportResponseDto
        {
            GeneratedAt = DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture),
            Entries = entries,
            GroupedByDate = groupedByDate,
            Summary = summary
        };
    }

    public async Task<byte[]> ExportPrintDiaryReportCsvAsync(
        PrintDiaryReportFilterQuery query,
        CancellationToken ct = default)
    {
        var entries = await LoadPrintDiaryEntriesAsync(query, ct);

        var sb = new StringBuilder();
        sb.AppendLine("Publish Date,RO Number,Client,Publisher,Publication,Edition,Position,Total Col CM,Client Value,Publisher Value,Status");

        foreach (var e in entries)
        {
            sb.Append(EscapeCsv(FormatDdMmYyyy(e.PublishDate))).Append(',')
              .Append(EscapeCsv(e.RoNumber)).Append(',')
              .Append(EscapeCsv(e.ClientName)).Append(',')
              .Append(EscapeCsv(e.SupplierName)).Append(',')
              .Append(EscapeCsv(e.PublicationName)).Append(',')
              .Append(EscapeCsv(e.EditionName)).Append(',')
              .Append(EscapeCsv(e.PositionName)).Append(',')
              .Append(e.TotalColumnCM.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(e.ClientValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(e.PublisherValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(e.ExecutionStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<ElectronicDiaryReportResponseDto> GenerateElectronicDiaryReportAsync(
        ElectronicDiaryReportFilterQuery query,
        CancellationToken ct = default)
    {
        var entries = await LoadElectronicDiaryEntriesAsync(query, ct);

        var nonCancelled = entries.Where(e => e.ExecutionStatus != "Cancelled").ToList();
        var summary = new ElectronicDiaryReportSummaryDto
        {
            TotalEntries = entries.Count,
            PendingCount = entries.Count(e => e.ExecutionStatus == "Pending"),
            TelecastCount = entries.Count(e => e.ExecutionStatus == "Telecast"),
            NotTelecastCount = entries.Count(e => e.ExecutionStatus == "Not Telecast"),
            CancelledCount = entries.Count(e => e.ExecutionStatus == "Cancelled"),
            TotalClientValue = RoundCurrency(nonCancelled.Sum(e => e.ClientValue)),
            TotalMediaCompanyValue = RoundCurrency(nonCancelled.Sum(e => e.MediaCompanyValue))
        };

        var groupedByDate = entries
            .GroupBy(e => string.IsNullOrWhiteSpace(e.TelecastDate) ? "Unscheduled" : e.TelecastDate)
            .OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new DiaryReportDateGroupDto
            {
                Date = g.Key,
                Items = g.OrderBy(x => x.TelecastTimeFrom ?? string.Empty, StringComparer.Ordinal)
                         .ThenBy(x => x.RoNumber, StringComparer.Ordinal)
                         .ToList()
            })
            .ToList();

        return new ElectronicDiaryReportResponseDto
        {
            GeneratedAt = DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture),
            Entries = entries,
            GroupedByDate = groupedByDate,
            Summary = summary
        };
    }

    public async Task<byte[]> ExportElectronicDiaryReportCsvAsync(
        ElectronicDiaryReportFilterQuery query,
        CancellationToken ct = default)
    {
        var entries = await LoadElectronicDiaryEntriesAsync(query, ct);

        var sb = new StringBuilder();
        sb.AppendLine("Telecast Date,Time From,Time To,RO Number,Client,Media Company,Channel,Programme,Spot,Duration (s),Client Value,Media Co. Value,Status");

        foreach (var e in entries)
        {
            sb.Append(EscapeCsv(FormatDdMmYyyy(e.TelecastDate))).Append(',')
              .Append(EscapeCsv(e.TelecastTimeFrom)).Append(',')
              .Append(EscapeCsv(e.TelecastTimeTo)).Append(',')
              .Append(EscapeCsv(e.RoNumber)).Append(',')
              .Append(EscapeCsv(e.ClientName)).Append(',')
              .Append(EscapeCsv(e.SupplierName)).Append(',')
              .Append(EscapeCsv(e.ChannelName)).Append(',')
              .Append(EscapeCsv(e.ProgrammeName)).Append(',')
              .Append(EscapeCsv(e.SpotName)).Append(',')
              .Append(e.DurationSeconds.ToString("0.##", CultureInfo.InvariantCulture)).Append(',')
              .Append(e.ClientValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(e.MediaCompanyValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(e.ExecutionStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    private async Task<List<DiaryEntryItemDto>> LoadElectronicDiaryEntriesAsync(
        ElectronicDiaryReportFilterQuery query,
        CancellationToken ct)
    {
        var execStatus = string.IsNullOrWhiteSpace(query.ExecutionStatus) ? "All" : query.ExecutionStatus.Trim();
        var includeCancelledRos = string.Equals(execStatus, "Cancelled", StringComparison.OrdinalIgnoreCase)
            || string.Equals(execStatus, "All", StringComparison.OrdinalIgnoreCase);

        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.MediaType == ElectronicMediaType && r.LifecycleStatus != "Draft");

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

        if (!string.IsNullOrWhiteSpace(query.ProgrammeId))
            q = q.Where(r => r.ProgrammeId == query.ProgrammeId);

        var ros = await q.ToListAsync(ct);
        var (startDate, endDate) = ResolveDateRange(query.DatePreset, query.StartDate, query.EndDate);

        var items = new List<DiaryEntryItemDto>();
        foreach (var ro in ros)
        {
            var isIssued = string.Equals(ro.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase);
            var isCancelled = string.Equals(ro.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
            if (!isIssued && !(isCancelled && includeCancelledRos)) continue;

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

                if (!string.Equals(execStatus, "All", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(entry.ExecutionStatus, execStatus, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                items.Add(MapToItemDto(ro, entry));
            }
        }

        return items
            .OrderByDescending(x => x.TelecastDate, StringComparer.Ordinal)
            .ThenBy(x => x.RoNumber, StringComparer.Ordinal)
            .ToList();
    }

    public async Task<ElectronicRoRegisterResponseDto> GenerateElectronicRoRegisterAsync(
        ElectronicRoRegisterFilterQuery query,
        CancellationToken ct = default)
    {
        var rows = await LoadElectronicRoRegisterRowsAsync(query, ct);

        // Summarize strictly at header level across non-Cancelled ROs (no double counting)
        var active = rows.Where(r => !string.Equals(r.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase)).ToList();
        var summary = new ElectronicRoRegisterSummaryDto
        {
            TotalROs = rows.Count,
            IssuedROs = rows.Count(r => string.Equals(r.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase)),
            DraftROs = rows.Count(r => string.Equals(r.LifecycleStatus, "Draft", StringComparison.OrdinalIgnoreCase)),
            CancelledROs = rows.Count(r => string.Equals(r.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase)),
            TotalEntries = rows.Sum(r => r.EntryCount),
            TotalClientValue = RoundCurrency(active.Sum(r => r.TotalClientValue)),
            TotalMediaCompanyValue = RoundCurrency(active.Sum(r => r.TotalSupplierValue)),
            TotalEstimatedMargin = RoundCurrency(active.Sum(r => r.EstimatedMargin))
        };

        return new ElectronicRoRegisterResponseDto
        {
            GeneratedAt = DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture),
            Rows = rows,
            Summary = summary
        };
    }

    public async Task<byte[]> ExportElectronicRoRegisterCsvAsync(
        ElectronicRoRegisterFilterQuery query,
        CancellationToken ct = default)
    {
        var rows = await LoadElectronicRoRegisterRowsAsync(query, ct);

        var sb = new StringBuilder();
        sb.AppendLine("RO Number,RO Date,Order Form Number,Branch,Client,Media Company,Programme,Telecast Entries,Client Value,Media Co. Value,Estimated Margin,RO Status");

        foreach (var r in rows)
        {
            sb.Append(EscapeCsv(r.RoNumber)).Append(',')
              .Append(EscapeCsv(FormatDdMmYyyy(r.RoDate))).Append(',')
              .Append(EscapeCsv(r.SourceOrderNumber ?? "Direct RO")).Append(',')
              .Append(EscapeCsv(r.BranchId)).Append(',')
              .Append(EscapeCsv(r.ClientName)).Append(',')
              .Append(EscapeCsv(r.SupplierName)).Append(',')
              .Append(EscapeCsv(r.ProgrammeName)).Append(',')
              .Append(r.EntryCount.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(r.TotalClientValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.TotalSupplierValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.EstimatedMargin.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(r.LifecycleStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    private async Task<List<ElectronicRoRegisterRowDto>> LoadElectronicRoRegisterRowsAsync(
        ElectronicRoRegisterFilterQuery query,
        CancellationToken ct)
    {
        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.MediaType == ElectronicMediaType);

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            q = q.Where(r => r.CompanyId == query.CompanyId);

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(r => r.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var branchKey = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == branchKey);
        }

        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(r => r.ClientId == query.ClientId);

        if (!string.IsNullOrWhiteSpace(query.SupplierAccountId))
            q = q.Where(r => r.SupplierId == query.SupplierAccountId);

        if (!string.IsNullOrWhiteSpace(query.PublicationId))
        {
            var channelId = query.PublicationId;
            q = q.Where(r => r.PublicationId == channelId || r.Entries.Any(e => e.PublicationId == channelId));
        }

        if (!string.IsNullOrWhiteSpace(query.ExecutiveId))
            q = q.Where(r => r.ExecutiveId == query.ExecutiveId);

        if (!string.IsNullOrWhiteSpace(query.LifecycleStatus) &&
            !string.Equals(query.LifecycleStatus, "all", StringComparison.OrdinalIgnoreCase))
        {
            q = q.Where(r => r.LifecycleStatus == query.LifecycleStatus);
        }

        var (startDate, endDate) = ResolveDateRange(query.DatePreset, query.RoStartDate, query.RoEndDate);
        if (startDate.HasValue)
            q = q.Where(r => r.TransactionDate >= startDate.Value);
        if (endDate.HasValue)
            q = q.Where(r => r.TransactionDate <= endDate.Value);

        if (!string.IsNullOrWhiteSpace(query.RoNumberSearch))
        {
            var term = query.RoNumberSearch.Trim().ToLowerInvariant();
            q = q.Where(r => r.RoNumber.ToLower().Contains(term));
        }

        var ros = await q
            .OrderByDescending(r => r.TransactionDate)
            .ThenByDescending(r => r.RoNumber)
            .ToListAsync(ct);

        return ros.Select(ro =>
        {
            var entries = ro.Entries
                .OrderBy(e => e.PublishDate ?? ro.ScheduleDate)
                .ThenBy(e => e.TelecastTimeFrom ?? string.Empty, StringComparer.Ordinal)
                .Select(e => MapToItemDto(ro, e))
                .ToList();

            var totalClient = RoundCurrency(ro.Amount > 0 ? ro.Amount : entries.Sum(x => x.ClientValue));
            var totalSupplier = RoundCurrency(ro.TotalSupplierValue > 0 ? ro.TotalSupplierValue : entries.Sum(x => x.SupplierValue));
            var margin = RoundCurrency(totalClient - totalSupplier);

            return new ElectronicRoRegisterRowDto
            {
                Id = ro.Id,
                RoNumber = ro.RoNumber,
                RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                SourceOrderId = ro.SourceOrderId,
                SourceOrderNumber = ro.SourceOrderNumber,
                BranchId = ro.BranchId,
                ClientId = ro.ClientId,
                ClientName = ro.ClientName,
                SupplierAccountId = ro.SupplierId,
                SupplierName = ro.SupplierName,
                PublicationId = ro.PublicationId,
                PublicationName = ro.PublicationOrChannel,
                ProgrammeId = ro.ProgrammeId,
                ProgrammeName = string.IsNullOrWhiteSpace(ro.ProgrammeName) ? "—" : ro.ProgrammeName,
                ExecutiveId = ro.ExecutiveId,
                ExecutiveName = ro.ExecutiveName,
                EntryCount = entries.Count,
                TotalClientValue = totalClient,
                TotalSupplierValue = totalSupplier,
                EstimatedMargin = margin,
                LifecycleStatus = ro.LifecycleStatus,
                Status = ro.Status,
                Entries = entries
            };
        }).ToList();
    }

    private async Task<List<DiaryEntryItemDto>> LoadPrintDiaryEntriesAsync(
        PrintDiaryReportFilterQuery query,
        CancellationToken ct)
    {
        var execStatus = string.IsNullOrWhiteSpace(query.ExecutionStatus) ? "All" : query.ExecutionStatus.Trim();
        var includeCancelledRos = string.Equals(execStatus, "Cancelled", StringComparison.OrdinalIgnoreCase)
            || string.Equals(execStatus, "All", StringComparison.OrdinalIgnoreCase);

        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.MediaType == PrintMediaType && r.LifecycleStatus != "Draft");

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
        var (startDate, endDate) = ResolveDateRange(query.DatePreset, query.StartDate, query.EndDate);

        var items = new List<DiaryEntryItemDto>();
        foreach (var ro in ros)
        {
            var isIssued = string.Equals(ro.LifecycleStatus, "Issued", StringComparison.OrdinalIgnoreCase);
            var isCancelled = string.Equals(ro.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
            if (!isIssued && !(isCancelled && includeCancelledRos)) continue;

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

                if (!string.Equals(execStatus, "All", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(entry.ExecutionStatus, execStatus, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                items.Add(MapToItemDto(ro, entry));
            }
        }

        return items
            .OrderByDescending(x => x.PublishDate, StringComparer.Ordinal)
            .ThenBy(x => x.RoNumber, StringComparer.Ordinal)
            .ToList();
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
            TotalColumnCM = RoundCurrency(e.Width * e.Height),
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
            ExecutionRemarks = e.ExecutionRemarks,
            CancellationReason = e.CancellationReason,
            ProofAttachmentIds = ParseProofIds(e.ProofAttachmentIdsJson)
        };
    }

    private static (DateOnly? Start, DateOnly? End) ResolveDateRange(string? preset, string? startRaw, string? endRaw)
    {
        var hasStart = DateOnly.TryParseExact(startRaw?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var start);
        var hasEnd = DateOnly.TryParseExact(endRaw?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var end);
        if (hasStart || hasEnd)
            return (hasStart ? start : null, hasEnd ? end : null);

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

    private static decimal RoundCurrency(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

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

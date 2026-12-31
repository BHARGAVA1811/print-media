using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Printmedia.Data;
using Printmedia.DTOs.ClientBills;

namespace Printmedia.Services;

public interface IClientBillReportService
{
    Task<BillsForClientReportResponseDto> GetBillsForClientReportAsync(
        BillsForClientReportQuery query,
        CancellationToken ct = default);

    Task<byte[]> ExportBillsForClientCsvAsync(
        BillsForClientReportQuery query,
        CancellationToken ct = default);

    Task<PendingPrintBillsReportResponseDto> GetPendingPrintBillsReportAsync(
        PendingPrintBillsReportQuery query,
        CancellationToken ct = default);

    Task<byte[]> ExportPendingPrintBillsCsvAsync(
        PendingPrintBillsReportQuery query,
        CancellationToken ct = default);

    Task<PendingElectronicBillsReportResponseDto> GetPendingElectronicBillsReportAsync(
        PendingElectronicBillsReportQuery query,
        CancellationToken ct = default);

    Task<byte[]> ExportPendingElectronicBillsCsvAsync(
        PendingElectronicBillsReportQuery query,
        CancellationToken ct = default);
}

public sealed class ClientBillReportService : IClientBillReportService
{
    private readonly AppDbContext _db;

    public ClientBillReportService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<BillsForClientReportResponseDto> GetBillsForClientReportAsync(
        BillsForClientReportQuery query,
        CancellationToken ct = default)
    {
        var all = await LoadBillsForClientAsync(query, ct);

        var summary = new BillsForClientSummaryDto
        {
            Count = all.Count,
            TotalBilled = RoundCurrency(all.Sum(b => b.GrandTotal)),
            TotalOutstanding = RoundCurrency(all.Sum(b => b.OutstandingAmount))
        };

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 25 : query.PageSize, 1, 200);
        var paged = all.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new BillsForClientReportResponseDto
        {
            Rows = paged,
            Summary = summary,
            TotalCount = all.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<byte[]> ExportBillsForClientCsvAsync(
        BillsForClientReportQuery query,
        CancellationToken ct = default)
    {
        var rows = await LoadBillsForClientAsync(query, ct);

        var sb = new StringBuilder();
        sb.AppendLine("Bill Number,Bill Date,Client,Branch,Media Type,Due Date,Total Amount,Outstanding Amount,Bill Status,Payment Status");

        foreach (var r in rows)
        {
            sb.Append(EscapeCsv(r.BillNumber)).Append(',')
              .Append(EscapeCsv(r.BillDate)).Append(',')
              .Append(EscapeCsv(r.ClientName)).Append(',')
              .Append(EscapeCsv(r.BranchId)).Append(',')
              .Append(EscapeCsv(r.MediaType)).Append(',')
              .Append(EscapeCsv(r.DueDate)).Append(',')
              .Append(r.GrandTotal.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.OutstandingAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(r.LifecycleStatus)).Append(',')
              .Append(EscapeCsv(r.PaymentStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<PendingPrintBillsReportResponseDto> GetPendingPrintBillsReportAsync(
        PendingPrintBillsReportQuery query,
        CancellationToken ct = default)
    {
        var all = await LoadPendingPrintBillsAsync(query, ct);

        var summary = new PendingPrintBillsSummaryDto
        {
            UnbilledEntries = all.Count,
            ClientsPending = all.Select(r => r.ClientId).Where(id => !string.IsNullOrWhiteSpace(id)).Distinct(StringComparer.Ordinal).Count(),
            EstimatedUnbilledValue = RoundCurrency(all.Sum(r => r.ClientValue))
        };

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 25 : query.PageSize, 1, 200);
        var paged = all.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new PendingPrintBillsReportResponseDto
        {
            Rows = paged,
            Summary = summary,
            TotalCount = all.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<byte[]> ExportPendingPrintBillsCsvAsync(
        PendingPrintBillsReportQuery query,
        CancellationToken ct = default)
    {
        var rows = await LoadPendingPrintBillsAsync(query, ct);

        var sb = new StringBuilder();
        sb.AppendLine("Client,RO Number,Branch,Publish Date,Publisher,Publication,Edition,Advertisement Size,Client Value,Execution Status,Billing Status");

        foreach (var r in rows)
        {
            sb.Append(EscapeCsv(r.ClientName)).Append(',')
              .Append(EscapeCsv(r.RoNumber)).Append(',')
              .Append(EscapeCsv(r.BranchId)).Append(',')
              .Append(EscapeCsv(r.PublishDate)).Append(',')
              .Append(EscapeCsv(r.SupplierName)).Append(',')
              .Append(EscapeCsv(r.PublicationName)).Append(',')
              .Append(EscapeCsv(r.EditionName)).Append(',')
              .Append(EscapeCsv(r.AdvertisementSize)).Append(',')
              .Append(r.ClientValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(r.ExecutionStatus)).Append(',')
              .Append(EscapeCsv(r.BillingStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<PendingElectronicBillsReportResponseDto> GetPendingElectronicBillsReportAsync(
        PendingElectronicBillsReportQuery query,
        CancellationToken ct = default)
    {
        var effectiveAsOn = TryParseDate(query.AsOnDate) ?? GetIstToday();
        var asOnStr = effectiveAsOn.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var all = await LoadPendingElectronicBillsAsync(query, effectiveAsOn, ct);

        var summary = new PendingElectronicBillsSummaryDto
        {
            UnbilledEntries = all.Count,
            ClientsPending = all.Select(r => r.ClientId).Where(id => !string.IsNullOrWhiteSpace(id)).Distinct(StringComparer.Ordinal).Count(),
            EstimatedUnbilledValue = RoundCurrency(all.Sum(r => r.ClientValue)),
            IsHistoricalSnapshotLimited = true,
            SnapshotNote = $"Current unbilled Telecast snapshot filtered by telecast date ≤ {asOnStr} (historical point-in-time invoice ledger reconstruction requires backend event audit logs)."
        };

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 25 : query.PageSize, 1, 200);
        var paged = all.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new PendingElectronicBillsReportResponseDto
        {
            Rows = paged,
            Summary = summary,
            AsOnDate = asOnStr,
            TotalCount = all.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<byte[]> ExportPendingElectronicBillsCsvAsync(
        PendingElectronicBillsReportQuery query,
        CancellationToken ct = default)
    {
        var effectiveAsOn = TryParseDate(query.AsOnDate) ?? GetIstToday();
        var rows = await LoadPendingElectronicBillsAsync(query, effectiveAsOn, ct);

        var sb = new StringBuilder();
        sb.AppendLine("Client,RO Number,Branch,Telecast Date,Channel,Programme,Spot,Duration (s),Client Value,Billing Status");

        foreach (var r in rows)
        {
            sb.Append(EscapeCsv(r.ClientName)).Append(',')
              .Append(EscapeCsv(r.RoNumber)).Append(',')
              .Append(EscapeCsv(r.BranchId)).Append(',')
              .Append(EscapeCsv(r.TelecastDate)).Append(',')
              .Append(EscapeCsv(r.ChannelName)).Append(',')
              .Append(EscapeCsv(r.ProgrammeName)).Append(',')
              .Append(EscapeCsv(r.SpotName)).Append(',')
              .Append(r.DurationSeconds.ToString("0.##", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.ClientValue.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(r.BillingStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    private async Task<List<PendingElectronicBillRowDto>> LoadPendingElectronicBillsAsync(
        PendingElectronicBillsReportQuery query,
        DateOnly asOnDate,
        CancellationToken ct)
    {
        var activeBilledIds = (await _db.ClientBillEntries.AsNoTracking()
            .Where(e => e.ClientBill.LifecycleStatus == "Issued")
            .Select(e => e.ReleaseOrderEntryId)
            .ToListAsync(ct))
            .ToHashSet(StringComparer.Ordinal);

        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.MediaType == "Electronic" && r.LifecycleStatus == "Issued");

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            q = q.Where(r => r.CompanyId == query.CompanyId);

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(r => r.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) &&
            !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == bk);
        }

        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(r => r.ClientId == query.ClientId);

        if (!string.IsNullOrWhiteSpace(query.SupplierAccountId))
            q = q.Where(r => r.SupplierId == query.SupplierAccountId);

        if (!string.IsNullOrWhiteSpace(query.ProgrammeId))
            q = q.Where(r => r.ProgrammeId == query.ProgrammeId);

        if (!string.IsNullOrWhiteSpace(query.RoNumber))
        {
            var roTerm = query.RoNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.RoNumber.ToLower().Contains(roTerm));
        }

        var ros = await q.ToListAsync(ct);

        var rows = new List<PendingElectronicBillRowDto>();
        foreach (var ro in ros)
        {
            foreach (var entry in ro.Entries)
            {
                if (!string.Equals(entry.ExecutionStatus, "Telecast", StringComparison.OrdinalIgnoreCase))
                    continue;
                if (activeBilledIds.Contains(entry.Id) ||
                    string.Equals(entry.BillingStatus, "Billed to Client", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var telecastDate = entry.PublishDate ?? ro.ScheduleDate;
                if (telecastDate > asOnDate) continue;

                var channelId = entry.PublicationId ?? ro.PublicationId;
                if (!string.IsNullOrWhiteSpace(query.PublicationId) &&
                    !string.Equals(channelId, query.PublicationId, StringComparison.Ordinal))
                {
                    continue;
                }

                var programmeName = !string.IsNullOrWhiteSpace(ro.ProgrammeName) && ro.ProgrammeName != "—"
                    ? ro.ProgrammeName
                    : (entry.Category ?? "—");

                rows.Add(new PendingElectronicBillRowDto
                {
                    Id = entry.Id,
                    ReleaseOrderEntryId = entry.Id,
                    RoId = ro.Id,
                    RoNumber = ro.RoNumber,
                    RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    BranchId = ro.BranchId,
                    ClientId = ro.ClientId,
                    ClientName = ro.ClientName,
                    SupplierAccountId = ro.SupplierId,
                    SupplierName = ro.SupplierName,
                    ChannelId = channelId,
                    ChannelName = entry.PublicationName ?? ro.PublicationOrChannel,
                    ProgrammeName = programmeName,
                    SpotName = entry.PositionName ?? "—",
                    TelecastDate = telecastDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    DurationSeconds = entry.DurationSeconds,
                    ClientValue = RoundCurrency(entry.ClientValue),
                    ExecutionStatus = entry.ExecutionStatus,
                    BillingStatus = string.IsNullOrWhiteSpace(entry.BillingStatus) ? "Not Billed" : entry.BillingStatus
                });
            }
        }

        return rows
            .OrderByDescending(r => r.TelecastDate, StringComparer.Ordinal)
            .ThenByDescending(r => r.RoNumber, StringComparer.Ordinal)
            .ToList();
    }

    private async Task<List<ClientBillDetailDto>> LoadBillsForClientAsync(
        BillsForClientReportQuery query,
        CancellationToken ct)
    {
        var q = _db.ClientBills.AsNoTracking()
            .Include(b => b.Entries)
            .Include(b => b.ReceiptAllocations)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            q = q.Where(b => b.CompanyId == query.CompanyId);

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(b => b.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) &&
            !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(b => b.BranchId == query.BranchId || b.BranchId == bk);
        }

        if (!string.IsNullOrWhiteSpace(query.MediaType) &&
            !string.Equals(query.MediaType, "All", StringComparison.OrdinalIgnoreCase))
        {
            var media = string.Equals(query.MediaType.Trim(), "Electronic", StringComparison.OrdinalIgnoreCase)
                ? "Electronic"
                : "Print";
            q = q.Where(b => b.MediaType == media);
        }

        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(b => b.ClientId == query.ClientId);

        if (!string.IsNullOrWhiteSpace(query.LifecycleStatus) &&
            !string.Equals(query.LifecycleStatus, "all", StringComparison.OrdinalIgnoreCase))
        {
            q = q.Where(b => b.LifecycleStatus == query.LifecycleStatus);
        }

        var startDate = TryParseDate(query.StartDate);
        var endDate = TryParseDate(query.EndDate);
        if (startDate.HasValue) q = q.Where(b => b.TransactionDate >= startDate.Value);
        if (endDate.HasValue) q = q.Where(b => b.TransactionDate <= endDate.Value);

        if (!string.IsNullOrWhiteSpace(query.BillNumber))
        {
            var term = query.BillNumber.Trim().ToLowerInvariant();
            q = q.Where(b => b.BillNumber.ToLower().Contains(term));
        }

        var bills = await q.ToListAsync(ct);
        var today = GetIstToday();
        var mapped = bills.Select(b => ClientBillService.MapDetailDto(b, today)).ToList();

        if (!string.IsNullOrWhiteSpace(query.PaymentStatus) &&
            !string.Equals(query.PaymentStatus, "all", StringComparison.OrdinalIgnoreCase))
        {
            var payFilter = query.PaymentStatus.Trim();
            mapped = string.Equals(payFilter, "Overdue", StringComparison.OrdinalIgnoreCase)
                ? mapped.Where(b => b.IsOverdue).ToList()
                : mapped.Where(b => string.Equals(b.PaymentStatus, payFilter, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        return mapped
            .OrderByDescending(b => b.BillDate, StringComparer.Ordinal)
            .ThenByDescending(b => b.BillNumber, StringComparer.Ordinal)
            .ToList();
    }

    private async Task<List<PendingPrintBillRowDto>> LoadPendingPrintBillsAsync(
        PendingPrintBillsReportQuery query,
        CancellationToken ct)
    {
        var activeBilledIds = (await _db.ClientBillEntries.AsNoTracking()
            .Where(e => e.ClientBill.LifecycleStatus == "Issued")
            .Select(e => e.ReleaseOrderEntryId)
            .ToListAsync(ct))
            .ToHashSet(StringComparer.Ordinal);

        var q = _db.ReleaseOrders.AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.MediaType == "Print" && r.LifecycleStatus == "Issued");

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            q = q.Where(r => r.CompanyId == query.CompanyId);

        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(r => r.FinancialYearId == query.FinancialYearId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) &&
            !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == bk);
        }

        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(r => r.ClientId == query.ClientId);

        if (!string.IsNullOrWhiteSpace(query.SupplierAccountId))
            q = q.Where(r => r.SupplierId == query.SupplierAccountId);

        if (!string.IsNullOrWhiteSpace(query.RoNumber))
        {
            var roTerm = query.RoNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.RoNumber.ToLower().Contains(roTerm));
        }

        var startDate = TryParseDate(query.StartDate);
        var endDate = TryParseDate(query.EndDate);
        var ros = await q.ToListAsync(ct);

        var rows = new List<PendingPrintBillRowDto>();
        foreach (var ro in ros)
        {
            foreach (var entry in ro.Entries)
            {
                if (!string.Equals(entry.ExecutionStatus, "Published", StringComparison.OrdinalIgnoreCase))
                    continue;
                if (activeBilledIds.Contains(entry.Id) ||
                    string.Equals(entry.BillingStatus, "Billed to Client", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var pubId = entry.PublicationId ?? ro.PublicationId;
                if (!string.IsNullOrWhiteSpace(query.PublicationId) &&
                    !string.Equals(pubId, query.PublicationId, StringComparison.Ordinal))
                {
                    continue;
                }

                if (!string.IsNullOrWhiteSpace(query.EditionId) &&
                    !string.Equals(entry.EditionId, query.EditionId, StringComparison.Ordinal))
                {
                    continue;
                }

                var pubDate = entry.PublishDate ?? ro.ScheduleDate;
                if (startDate.HasValue && pubDate < startDate.Value) continue;
                if (endDate.HasValue && pubDate > endDate.Value) continue;

                var totalColCm = RoundCurrency(entry.Width * entry.Height);

                rows.Add(new PendingPrintBillRowDto
                {
                    Id = entry.Id,
                    ReleaseOrderEntryId = entry.Id,
                    RoId = ro.Id,
                    RoNumber = ro.RoNumber,
                    RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    BranchId = ro.BranchId,
                    ClientId = ro.ClientId,
                    ClientName = ro.ClientName,
                    SupplierAccountId = ro.SupplierId,
                    SupplierName = ro.SupplierName,
                    PublicationId = pubId,
                    PublicationName = entry.PublicationName ?? ro.PublicationOrChannel,
                    EditionId = entry.EditionId,
                    EditionName = entry.EditionName ?? ro.EditionOrProgramme,
                    PositionName = entry.PositionName ?? "—",
                    PublishDate = pubDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    AdvertisementSize = $"{entry.Width:0.##} Col × {entry.Height:0.##} CM ({totalColCm:0.##} sq.cm)",
                    ClientValue = RoundCurrency(entry.ClientValue),
                    ExecutionStatus = entry.ExecutionStatus,
                    BillingStatus = string.IsNullOrWhiteSpace(entry.BillingStatus) ? "Not Billed" : entry.BillingStatus
                });
            }
        }

        return rows
            .OrderByDescending(r => r.PublishDate, StringComparer.Ordinal)
            .ThenByDescending(r => r.RoNumber, StringComparer.Ordinal)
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

    private static DateOnly GetIstToday() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
    private static DateOnly? TryParseDate(string? raw) =>
        DateOnly.TryParseExact(raw?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) ? d : null;
    private static decimal RoundCurrency(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string EscapeCsv(string? value)
    {
        var s = value ?? string.Empty;
        if (s.Length > 0 && s[0] is '=' or '+' or '-' or '@' or '\t' or '\r') s = "'" + s;
        return s.Contains('"') || s.Contains(',') || s.Contains('\n') || s.Contains('\r')
            ? $"\"{s.Replace("\"", "\"\"")}\""
            : s;
    }
}

using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Printmedia.Data;
using Printmedia.DTOs.SupplierBills;

namespace Printmedia.Services;

public interface ISupplierBillReportService
{
    Task<PublisherBillsPendingResponseDto> GetPublisherBillsPendingAsync(PublisherBillsPendingQuery query, CancellationToken ct = default);
    Task<byte[]> ExportPublisherBillsPendingCsvAsync(PublisherBillsPendingQuery query, CancellationToken ct = default);

    Task<ChannelBillsPendingResponseDto> GetChannelBillsPendingAsync(ChannelBillsPendingQuery query, CancellationToken ct = default);
    Task<byte[]> ExportChannelBillsPendingCsvAsync(ChannelBillsPendingQuery query, CancellationToken ct = default);

    Task<SupplierBillRegisterResponseDto> GetRegisterAsync(string mediaType, SupplierBillRegisterQuery query, CancellationToken ct = default);
    Task<byte[]> ExportRegisterCsvAsync(string mediaType, SupplierBillRegisterQuery query, CancellationToken ct = default);
}

public sealed class SupplierBillReportService : ISupplierBillReportService
{
    private readonly AppDbContext _db;

    public SupplierBillReportService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PublisherBillsPendingResponseDto> GetPublisherBillsPendingAsync(
        PublisherBillsPendingQuery query,
        CancellationToken ct = default)
    {
        var all = await LoadPublisherBillsPendingAsync(query, ct);
        var summary = new PublisherBillsPendingSummaryDto
        {
            PendingEntries = all.Count,
            SuppliersPending = all.Select(r => r.SupplierId).Where(id => !string.IsNullOrWhiteSpace(id)).Distinct(StringComparer.Ordinal).Count(),
            EstimatedUnrecordedCost = RoundCurrency(all.Sum(r => r.ExpectedSupplierCost))
        };

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 25 : query.PageSize, 1, 200);
        return new PublisherBillsPendingResponseDto
        {
            Rows = all.Skip((page - 1) * pageSize).Take(pageSize).ToList(),
            Summary = summary,
            TotalCount = all.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<byte[]> ExportPublisherBillsPendingCsvAsync(
        PublisherBillsPendingQuery query,
        CancellationToken ct = default)
    {
        var rows = await LoadPublisherBillsPendingAsync(query, ct);
        var sb = new StringBuilder();
        sb.AppendLine("Publisher,Client,RO Number,Branch,Publication,Edition,Publish Date,Advertisement Size,Expected Publisher Cost,Execution Status,Publisher Billing Status");

        foreach (var r in rows)
        {
            sb.Append(EscapeCsv(r.SupplierName)).Append(',')
              .Append(EscapeCsv(r.ClientName)).Append(',')
              .Append(EscapeCsv(r.RoNumber)).Append(',')
              .Append(EscapeCsv(r.BranchId)).Append(',')
              .Append(EscapeCsv(r.PublicationName)).Append(',')
              .Append(EscapeCsv(r.EditionName)).Append(',')
              .Append(EscapeCsv(r.PublishDate)).Append(',')
              .Append(EscapeCsv(r.AdvertisementSize)).Append(',')
              .Append(r.ExpectedSupplierCost.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(r.ExecutionStatus)).Append(',')
              .Append(EscapeCsv(r.PublisherBillingStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<ChannelBillsPendingResponseDto> GetChannelBillsPendingAsync(
        ChannelBillsPendingQuery query,
        CancellationToken ct = default)
    {
        var effectiveAsOn = TryParseDate(query.AsOnDate) ?? GetIstToday();
        var asOnStr = effectiveAsOn.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var all = await LoadChannelBillsPendingAsync(query, effectiveAsOn, ct);

        var summary = new ChannelBillsPendingSummaryDto
        {
            PendingEntries = all.Count,
            SuppliersPending = all.Select(r => r.SupplierId).Where(id => !string.IsNullOrWhiteSpace(id)).Distinct(StringComparer.Ordinal).Count(),
            EstimatedUnrecordedCost = RoundCurrency(all.Sum(r => r.ExpectedSupplierCost)),
            SnapshotNote = $"Current unrecorded Telecast snapshot filtered by telecast date ≤ {asOnStr} (historical supplier invoice replay requires backend audit timestamps)."
        };

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 25 : query.PageSize, 1, 200);
        return new ChannelBillsPendingResponseDto
        {
            Rows = all.Skip((page - 1) * pageSize).Take(pageSize).ToList(),
            Summary = summary,
            AsOnDate = asOnStr,
            TotalCount = all.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<byte[]> ExportChannelBillsPendingCsvAsync(
        ChannelBillsPendingQuery query,
        CancellationToken ct = default)
    {
        var effectiveAsOn = TryParseDate(query.AsOnDate) ?? GetIstToday();
        var rows = await LoadChannelBillsPendingAsync(query, effectiveAsOn, ct);

        var sb = new StringBuilder();
        sb.AppendLine("Media Company,Channel,Client,RO Number,Programme,Telecast Date,Spot,Duration (s),Expected Media Cost,Billing Status");

        foreach (var r in rows)
        {
            sb.Append(EscapeCsv(r.SupplierName)).Append(',')
              .Append(EscapeCsv(r.ChannelName)).Append(',')
              .Append(EscapeCsv(r.ClientName)).Append(',')
              .Append(EscapeCsv(r.RoNumber)).Append(',')
              .Append(EscapeCsv(r.ProgrammeName)).Append(',')
              .Append(EscapeCsv(r.TelecastDate)).Append(',')
              .Append(EscapeCsv(r.SpotName)).Append(',')
              .Append(r.DurationSeconds.ToString("0.##", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.ExpectedSupplierCost.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
              .Append(EscapeCsv(r.PublisherBillingStatus))
              .AppendLine();
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    public async Task<SupplierBillRegisterResponseDto> GetRegisterAsync(
        string mediaType,
        SupplierBillRegisterQuery query,
        CancellationToken ct = default)
    {
        var normMedia = NormalizeMediaType(mediaType);
        var all = await LoadRegisterAsync(normMedia, query, ct);
        var active = all.Where(r => string.Equals(r.LifecycleStatus, "Recorded", StringComparison.OrdinalIgnoreCase)).ToList();

        var summary = new SupplierBillRegisterSummaryDto
        {
            Count = active.Count,
            GrossAmount = RoundCurrency(active.Sum(r => r.ActualGrossAmount)),
            TotalDiscounts = RoundCurrency(active.Sum(r => r.DiscountAmount)),
            TotalTax = RoundCurrency(active.Sum(r => r.TaxAmount)),
            NetPayable = RoundCurrency(active.Sum(r => r.NetPayable)),
            PaidAmount = RoundCurrency(active.Sum(r => r.PaidAmount)),
            OutstandingPayable = RoundCurrency(active.Sum(r => r.OutstandingPayable))
        };

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize <= 0 ? 25 : query.PageSize, 1, 200);
        return new SupplierBillRegisterResponseDto
        {
            Rows = all.Skip((page - 1) * pageSize).Take(pageSize).ToList(),
            Summary = summary,
            TotalCount = all.Count,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<byte[]> ExportRegisterCsvAsync(
        string mediaType,
        SupplierBillRegisterQuery query,
        CancellationToken ct = default)
    {
        var normMedia = NormalizeMediaType(mediaType);
        var isElectronic = normMedia == "Electronic";
        var rows = await LoadRegisterAsync(normMedia, query, ct);

        var sb = new StringBuilder();
        if (isElectronic)
        {
            sb.AppendLine("Sr No,Bill Date,Supplier Bill Number,Reference Number,Media Company,Client,Branch,Gross Amount,Discount,Misc Charges,Tax Amount,Legacy Cess,Net Amount,Paid Amount,Outstanding Amount,Status");
            for (var i = 0; i < rows.Count; i++)
            {
                var r = rows[i];
                var status = string.Equals(r.LifecycleStatus, "Recorded", StringComparison.OrdinalIgnoreCase) ? r.PaymentStatus : r.LifecycleStatus;
                sb.Append(i + 1).Append(',')
                  .Append(EscapeCsv(r.BillDate)).Append(',')
                  .Append(EscapeCsv(r.SupplierBillNumber)).Append(',')
                  .Append(EscapeCsv(r.InternalReferenceNumber)).Append(',')
                  .Append(EscapeCsv(r.SupplierName)).Append(',')
                  .Append(EscapeCsv(r.ClientName)).Append(',')
                  .Append(EscapeCsv(r.BranchId)).Append(',')
                  .Append(r.ActualGrossAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.DiscountAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.MiscellaneousCharges.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.TaxAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.LegacyCessAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.NetPayable.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.PaidAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.OutstandingPayable.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(EscapeCsv(status))
                  .AppendLine();
            }
        }
        else
        {
            sb.AppendLine("Sr No,Bill Date,Supplier Bill Number,Reference Number,Publisher,Client,Branch,Gross Amount,Trade Discount,Additional Discount,Box & Postage,Tax Amount,Net Amount,Paid Amount,Outstanding Payable,Status");
            for (var i = 0; i < rows.Count; i++)
            {
                var r = rows[i];
                var status = string.Equals(r.LifecycleStatus, "Recorded", StringComparison.OrdinalIgnoreCase) ? r.PaymentStatus : r.LifecycleStatus;
                sb.Append(i + 1).Append(',')
                  .Append(EscapeCsv(r.BillDate)).Append(',')
                  .Append(EscapeCsv(r.SupplierBillNumber)).Append(',')
                  .Append(EscapeCsv(r.InternalReferenceNumber)).Append(',')
                  .Append(EscapeCsv(r.SupplierName)).Append(',')
                  .Append(EscapeCsv(r.ClientName)).Append(',')
                  .Append(EscapeCsv(r.BranchId)).Append(',')
                  .Append(r.ActualGrossAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.TradeDiscountAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.AdditionalDiscountAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.BoxAndPostage.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.TaxAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.NetPayable.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.PaidAmount.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(r.OutstandingPayable.ToString("0.00", CultureInfo.InvariantCulture)).Append(',')
                  .Append(EscapeCsv(status))
                  .AppendLine();
            }
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    private async Task<List<PublisherBillPendingRowDto>> LoadPublisherBillsPendingAsync(
        PublisherBillsPendingQuery query,
        CancellationToken ct)
    {
        var activeBilledIds = (await _db.SupplierBillEntries.AsNoTracking()
            .Where(e => e.SupplierBill.LifecycleStatus == "Recorded" && e.SupplierBill.MediaType == "Print")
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
        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == bk);
        }
        if (!string.IsNullOrWhiteSpace(query.SupplierId))
            q = q.Where(r => r.SupplierId == query.SupplierId);
        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(r => r.ClientId == query.ClientId);
        if (!string.IsNullOrWhiteSpace(query.RoNumber))
        {
            var term = query.RoNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.RoNumber.ToLower().Contains(term));
        }

        var startDate = TryParseDate(query.StartDate);
        var endDate = TryParseDate(query.EndDate);
        var ros = await q.ToListAsync(ct);

        var rows = new List<PublisherBillPendingRowDto>();
        foreach (var ro in ros)
        {
            foreach (var entry in ro.Entries)
            {
                if (!string.Equals(entry.ExecutionStatus, "Published", StringComparison.OrdinalIgnoreCase)) continue;
                if (activeBilledIds.Contains(entry.Id) ||
                    string.Equals(entry.PublisherBillingStatus, "Billed", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var pubId = entry.PublicationId ?? ro.PublicationId;
                if (!string.IsNullOrWhiteSpace(query.PublicationId) && !string.Equals(pubId, query.PublicationId, StringComparison.Ordinal))
                    continue;
                if (!string.IsNullOrWhiteSpace(query.EditionId) && !string.Equals(entry.EditionId, query.EditionId, StringComparison.Ordinal))
                    continue;

                var pubDate = entry.PublishDate ?? ro.ScheduleDate;
                if (startDate.HasValue && pubDate < startDate.Value) continue;
                if (endDate.HasValue && pubDate > endDate.Value) continue;

                var pubW = entry.PublisherWidth > 0 ? entry.PublisherWidth : entry.Width;
                var pubH = entry.PublisherHeight > 0 ? entry.PublisherHeight : entry.Height;
                var pubColCm = entry.PublisherColumnCm > 0 ? entry.PublisherColumnCm : RoundCurrency(pubW * pubH);

                rows.Add(new PublisherBillPendingRowDto
                {
                    Id = entry.Id,
                    ReleaseOrderEntryId = entry.Id,
                    RoId = ro.Id,
                    RoNumber = ro.RoNumber,
                    RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    BranchId = ro.BranchId,
                    SupplierId = ro.SupplierId ?? string.Empty,
                    SupplierName = ro.SupplierName ?? ro.SupplierId ?? "—",
                    ClientId = ro.ClientId,
                    ClientName = ro.ClientName,
                    PublicationId = pubId,
                    PublicationName = entry.PublicationName ?? ro.PublicationOrChannel,
                    EditionId = entry.EditionId,
                    EditionName = entry.EditionName ?? ro.EditionOrProgramme,
                    PublishDate = pubDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    AdvertisementSize = $"{pubW:0.##} Col × {pubH:0.##} CM ({pubColCm:0.##} sq.cm)",
                    ExpectedSupplierCost = RoundCurrency(entry.SupplierValue),
                    ExecutionStatus = entry.ExecutionStatus,
                    PublisherBillingStatus = string.IsNullOrWhiteSpace(entry.PublisherBillingStatus) ? "Not Billed" : entry.PublisherBillingStatus
                });
            }
        }

        return rows
            .OrderByDescending(r => r.PublishDate, StringComparer.Ordinal)
            .ThenByDescending(r => r.RoNumber, StringComparer.Ordinal)
            .ToList();
    }

    private async Task<List<ChannelBillPendingRowDto>> LoadChannelBillsPendingAsync(
        ChannelBillsPendingQuery query,
        DateOnly asOnDate,
        CancellationToken ct)
    {
        var activeBilledIds = (await _db.SupplierBillEntries.AsNoTracking()
            .Where(e => e.SupplierBill.LifecycleStatus == "Recorded" && e.SupplierBill.MediaType == "Electronic")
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
        if (!string.IsNullOrWhiteSpace(query.BranchId) && !string.Equals(query.BranchId, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var bk = await ResolveBranchKeyAsync(query.CompanyId, query.BranchId, ct);
            q = q.Where(r => r.BranchId == query.BranchId || r.BranchId == bk);
        }
        if (!string.IsNullOrWhiteSpace(query.SupplierId))
            q = q.Where(r => r.SupplierId == query.SupplierId);
        if (!string.IsNullOrWhiteSpace(query.ClientId))
            q = q.Where(r => r.ClientId == query.ClientId);
        if (!string.IsNullOrWhiteSpace(query.ProgrammeId))
            q = q.Where(r => r.ProgrammeId == query.ProgrammeId);
        if (!string.IsNullOrWhiteSpace(query.RoNumber))
        {
            var term = query.RoNumber.Trim().ToLowerInvariant();
            q = q.Where(r => r.RoNumber.ToLower().Contains(term));
        }

        var ros = await q.ToListAsync(ct);

        var rows = new List<ChannelBillPendingRowDto>();
        foreach (var ro in ros)
        {
            foreach (var entry in ro.Entries)
            {
                if (!string.Equals(entry.ExecutionStatus, "Telecast", StringComparison.OrdinalIgnoreCase)) continue;
                if (activeBilledIds.Contains(entry.Id) ||
                    string.Equals(entry.PublisherBillingStatus, "Billed", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var telecastDate = entry.PublishDate ?? ro.ScheduleDate;
                if (telecastDate > asOnDate) continue;

                var channelId = entry.PublicationId ?? ro.PublicationId;
                if (!string.IsNullOrWhiteSpace(query.ChannelId) && !string.Equals(channelId, query.ChannelId, StringComparison.Ordinal))
                    continue;

                var programmeName = !string.IsNullOrWhiteSpace(ro.ProgrammeName) && ro.ProgrammeName != "—"
                    ? ro.ProgrammeName
                    : (entry.Category ?? "—");

                rows.Add(new ChannelBillPendingRowDto
                {
                    Id = entry.Id,
                    ReleaseOrderEntryId = entry.Id,
                    RoId = ro.Id,
                    RoNumber = ro.RoNumber,
                    RoDate = ro.TransactionDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    BranchId = ro.BranchId,
                    SupplierId = ro.SupplierId ?? string.Empty,
                    SupplierName = ro.SupplierName ?? ro.SupplierId ?? "—",
                    ChannelId = channelId,
                    ChannelName = entry.PublicationName ?? ro.PublicationOrChannel,
                    ClientId = ro.ClientId,
                    ClientName = ro.ClientName,
                    ProgrammeName = programmeName,
                    TelecastDate = telecastDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    SpotName = entry.PositionName ?? "—",
                    DurationSeconds = entry.MediaCompanyDurationSeconds > 0 ? entry.MediaCompanyDurationSeconds : entry.DurationSeconds,
                    ExpectedSupplierCost = RoundCurrency(entry.SupplierValue),
                    PublisherBillingStatus = string.IsNullOrWhiteSpace(entry.PublisherBillingStatus) ? "Not Billed" : entry.PublisherBillingStatus
                });
            }
        }

        return rows
            .OrderByDescending(r => r.TelecastDate, StringComparer.Ordinal)
            .ThenByDescending(r => r.RoNumber, StringComparer.Ordinal)
            .ToList();
    }

    private async Task<List<SupplierBillDetailDto>> LoadRegisterAsync(
        string mediaType,
        SupplierBillRegisterQuery query,
        CancellationToken ct)
    {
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
        if (!string.IsNullOrWhiteSpace(query.State))
            q = q.Where(b => b.SupplierState == query.State || b.StateCode == query.State);
        if (!string.IsNullOrWhiteSpace(query.SupplierId))
            q = q.Where(b => b.SupplierId == query.SupplierId);
        if (!string.IsNullOrWhiteSpace(query.LifecycleStatus) && !string.Equals(query.LifecycleStatus, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(b => b.LifecycleStatus == query.LifecycleStatus);

        var startDate = TryParseDate(query.StartDate);
        var endDate = TryParseDate(query.EndDate);
        if (startDate.HasValue) q = q.Where(b => b.TransactionDate >= startDate.Value);
        if (endDate.HasValue) q = q.Where(b => b.TransactionDate <= endDate.Value);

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
        var mapped = bills.Select(b => SupplierBillService.MapDetailDto(b, today)).ToList();

        if (!string.IsNullOrWhiteSpace(query.PaymentStatus) && !string.Equals(query.PaymentStatus, "all", StringComparison.OrdinalIgnoreCase))
        {
            var pay = query.PaymentStatus.Trim();
            mapped = string.Equals(pay, "Overdue", StringComparison.OrdinalIgnoreCase)
                ? mapped.Where(b => b.IsOverdue).ToList()
                : mapped.Where(b => string.Equals(b.PaymentStatus, pay, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        return mapped
            .OrderByDescending(b => b.BillDate, StringComparer.Ordinal)
            .ThenByDescending(b => b.InternalReferenceNumber, StringComparer.Ordinal)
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
    private static string NormalizeMediaType(string? mediaType) =>
        string.Equals(mediaType?.Trim(), "Electronic", StringComparison.OrdinalIgnoreCase) ? "Electronic" : "Print";

    private static string EscapeCsv(string? value)
    {
        var s = value ?? string.Empty;
        if (s.Length > 0 && s[0] is '=' or '+' or '-' or '@' or '\t' or '\r') s = "'" + s;
        return s.Contains('"') || s.Contains(',') || s.Contains('\n') || s.Contains('\r')
            ? $"\"{s.Replace("\"", "\"\"")}\""
            : s;
    }
}

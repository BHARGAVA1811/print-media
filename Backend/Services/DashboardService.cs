using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Dashboard;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IDashboardService
{
    Task<DashboardOverviewResponseDto> GetOverviewAsync(DashboardFilterQuery query, CancellationToken ct = default);
    Task<IReadOnlyList<DashboardKpiDto>> GetKpisAsync(DashboardFilterQuery query, CancellationToken ct = default);
    Task<BillingVsCollectionsResponseDto> GetBillingVsCollectionsAsync(DashboardFilterQuery query, CancellationToken ct = default);
    Task<MediaDistributionDto> GetMediaDistributionAsync(DashboardFilterQuery query, CancellationToken ct = default);
    Task<OutstandingAgingDto> GetOutstandingAgingAsync(DashboardFilterQuery query, CancellationToken ct = default);
    Task<PublisherExpensesDto> GetPublisherExpensesAsync(DashboardFilterQuery query, CancellationToken ct = default);
    Task<IReadOnlyList<RecentReleaseOrderDto>> GetRecentReleaseOrdersAsync(DashboardFilterQuery query, string? mediaType, int limit, CancellationToken ct = default);
    Task<IReadOnlyList<RecentClientBillDto>> GetRecentClientBillsAsync(DashboardFilterQuery query, int limit, CancellationToken ct = default);
    Task<IReadOnlyList<UpcomingScheduleItemDto>> GetUpcomingScheduleAsync(DashboardFilterQuery query, string? mediaType, int limit, CancellationToken ct = default);
    Task<IReadOnlyList<PendingTaskDto>> GetPendingTasksAsync(DashboardFilterQuery query, CancellationToken ct = default);
    Task<DashboardFiltersResponseDto> GetFiltersAsync(string? companyId, CancellationToken ct = default);
}

public sealed class DashboardService : IDashboardService
{
    private static readonly (int Month, string Label)[] IndianFyMonths =
    [
        (4, "Apr"), (5, "May"), (6, "Jun"),
        (7, "Jul"), (8, "Aug"), (9, "Sep"),
        (10, "Oct"), (11, "Nov"), (12, "Dec"),
        (1, "Jan"), (2, "Feb"), (3, "Mar")
    ];

    private static readonly (string Key, string Label, string Tone)[] AgingBuckets =
    [
        ("not_due", "Not Yet Due", "info"),
        ("0_30", "0–30 Days Overdue", "success"),
        ("31_60", "31–60 Days Overdue", "warning"),
        ("61_90", "61–90 Days Overdue", "warning"),
        ("above_90", "Above 90 Days Overdue", "danger")
    ];

    private static readonly HashSet<string> ValidPresets = new(StringComparer.OrdinalIgnoreCase)
    {
        "today", "yesterday", "this_week", "this_month", "last_month", "this_quarter", "this_fy", "custom"
    };

    private static readonly DateRangePresetOptionDto[] DateRangePresets =
    [
        new() { Value = "today", Label = "Today" },
        new() { Value = "yesterday", Label = "Yesterday" },
        new() { Value = "this_week", Label = "This Week" },
        new() { Value = "this_month", Label = "This Month" },
        new() { Value = "last_month", Label = "Last Month" },
        new() { Value = "this_quarter", Label = "This Quarter" },
        new() { Value = "this_fy", Label = "This Financial Year" },
        new() { Value = "custom", Label = "Custom Date Range" }
    ];

    private static readonly CultureInfo InCulture = CultureInfo.GetCultureInfo("en-IN");

    private readonly AppDbContext _db;

    public DashboardService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<DashboardOverviewResponseDto> GetOverviewAsync(
        DashboardFilterQuery query,
        CancellationToken ct = default)
    {
        var snapshot = await LoadSnapshotAsync(query, ct);

        return new DashboardOverviewResponseDto
        {
            Range = snapshot.RangeDto,
            LastUpdated = DateTime.UtcNow.ToString("O"),
            Kpis = BuildKpis(snapshot),
            BillingVsCollections = BuildBillingCollectionsSeries(snapshot.ClientBills, snapshot.CashReceipts, snapshot.Range),
            MediaDistribution = BuildMediaDistribution(snapshot.PeriodClientBills),
            OutstandingAging = BuildOutstandingAging(snapshot),
            PublisherExpenses = BuildPublisherExpenses(snapshot),
            RecentReleaseOrders = BuildRecentReleaseOrders(snapshot, "All", 8),
            RecentClientBills = BuildRecentClientBills(snapshot, 5),
            UpcomingSchedule = BuildUpcomingSchedule(snapshot, "All", 12),
            PendingTasks = BuildPendingTasks(snapshot)
        };
    }

    public async Task<IReadOnlyList<DashboardKpiDto>> GetKpisAsync(
        DashboardFilterQuery query,
        CancellationToken ct = default)
    {
        var snapshot = await LoadSnapshotAsync(query, ct);
        return BuildKpis(snapshot);
    }

    public async Task<BillingVsCollectionsResponseDto> GetBillingVsCollectionsAsync(
        DashboardFilterQuery query,
        CancellationToken ct = default)
    {
        var snapshot = await LoadSnapshotAsync(query, ct);
        var series = BuildBillingCollectionsSeries(snapshot.ClientBills, snapshot.CashReceipts, snapshot.Range);

        return new BillingVsCollectionsResponseDto
        {
            Range = snapshot.RangeDto,
            TotalBilling = series.Sum(x => x.Billing),
            TotalCollections = series.Sum(x => x.Collections),
            Series = series
        };
    }

    public async Task<MediaDistributionDto> GetMediaDistributionAsync(
        DashboardFilterQuery query,
        CancellationToken ct = default)
    {
        var snapshot = await LoadSnapshotAsync(query, ct);
        return BuildMediaDistribution(snapshot.PeriodClientBills);
    }

    public async Task<OutstandingAgingDto> GetOutstandingAgingAsync(
        DashboardFilterQuery query,
        CancellationToken ct = default)
    {
        var snapshot = await LoadSnapshotAsync(query, ct);
        return BuildOutstandingAging(snapshot);
    }

    public async Task<PublisherExpensesDto> GetPublisherExpensesAsync(
        DashboardFilterQuery query,
        CancellationToken ct = default)
    {
        var snapshot = await LoadSnapshotAsync(query, ct);
        return BuildPublisherExpenses(snapshot);
    }

    public async Task<IReadOnlyList<RecentReleaseOrderDto>> GetRecentReleaseOrdersAsync(
        DashboardFilterQuery query,
        string? mediaType,
        int limit,
        CancellationToken ct = default)
    {
        var normalizedMedia = NormalizeMediaTypeFilter(mediaType);
        ValidateLimit(limit);
        var snapshot = await LoadSnapshotAsync(query, ct);
        return BuildRecentReleaseOrders(snapshot, normalizedMedia, limit);
    }

    public async Task<IReadOnlyList<RecentClientBillDto>> GetRecentClientBillsAsync(
        DashboardFilterQuery query,
        int limit,
        CancellationToken ct = default)
    {
        ValidateLimit(limit);
        var snapshot = await LoadSnapshotAsync(query, ct);
        return BuildRecentClientBills(snapshot, limit);
    }

    public async Task<IReadOnlyList<UpcomingScheduleItemDto>> GetUpcomingScheduleAsync(
        DashboardFilterQuery query,
        string? mediaType,
        int limit,
        CancellationToken ct = default)
    {
        var normalizedMedia = NormalizeMediaTypeFilter(mediaType);
        ValidateLimit(limit);
        var snapshot = await LoadSnapshotAsync(query, ct);
        return BuildUpcomingSchedule(snapshot, normalizedMedia, limit);
    }

    public async Task<IReadOnlyList<PendingTaskDto>> GetPendingTasksAsync(
        DashboardFilterQuery query,
        CancellationToken ct = default)
    {
        var snapshot = await LoadSnapshotAsync(query, ct);
        return BuildPendingTasks(snapshot);
    }

    public async Task<DashboardFiltersResponseDto> GetFiltersAsync(
        string? companyId,
        CancellationToken ct = default)
    {
        var companies = await _db.Companies
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Code)
            .Select(c => new DashboardCompanyOptionDto
            {
                Id = c.Id,
                Code = c.Code,
                Name = c.Name,
                ShortName = c.ShortName,
                Initials = c.Initials,
                DefaultFinancialYearId = c.DefaultFinancialYearId,
                DefaultBranch = c.DefaultBranch
            })
            .ToListAsync(ct);

        var branchQuery = _db.Branches.AsNoTracking().Where(b => b.IsActive);
        if (!string.IsNullOrWhiteSpace(companyId))
        {
            var trimmedCompany = companyId.Trim();
            branchQuery = branchQuery.Where(b => b.CompanyId == trimmedCompany);
        }

        var branches = await branchQuery
            .OrderBy(b => b.CompanyId)
            .ThenBy(b => b.Name)
            .Select(b => new DashboardBranchOptionDto
            {
                Id = b.Id,
                CompanyId = b.CompanyId,
                Code = b.Code,
                Name = b.Name
            })
            .ToListAsync(ct);

        var financialYears = await _db.FinancialYears
            .AsNoTracking()
            .Where(f => f.IsActive)
            .OrderBy(f => f.StartDate)
            .Select(f => new DashboardFinancialYearOptionDto
            {
                Id = f.Id,
                Code = f.Code,
                YearRange = f.YearRange,
                Label = f.Label,
                ShortLabel = f.ShortLabel,
                StartDate = f.StartDate.ToString("yyyy-MM-dd"),
                EndDate = f.EndDate.ToString("yyyy-MM-dd")
            })
            .ToListAsync(ct);

        return new DashboardFiltersResponseDto
        {
            Companies = companies,
            Branches = branches,
            FinancialYears = financialYears,
            DateRangePresets = DateRangePresets
        };
    }

    private async Task<DashboardSnapshot> LoadSnapshotAsync(DashboardFilterQuery query, CancellationToken ct)
    {
        var companyId = TrimOrNull(query.CompanyId);
        var branchId = TrimOrNull(query.BranchId);
        var fyId = TrimOrNull(query.FinancialYearId);

        if (string.Equals(branchId, "all", StringComparison.OrdinalIgnoreCase))
        {
            branchId = null;
        }

        var fy = fyId is not null
            ? await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == fyId, ct)
            : await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == "2026-2027", ct);

        var range = ResolveDateRange(query, fy);

        var roQuery = _db.ReleaseOrders
            .AsNoTracking()
            .Include(r => r.Entries)
            .Where(r => r.LifecycleStatus == "Issued" && r.Status != "Cancelled");

        var cbQuery = _db.ClientBills
            .AsNoTracking()
            .Include(b => b.ReceiptAllocations)
            .Where(b => b.LifecycleStatus == "Issued" && b.Status != "Cancelled");

        var sbQuery = _db.SupplierBills
            .AsNoTracking()
            .Include(b => b.PaymentAllocations)
            .Where(b => b.LifecycleStatus == "Recorded" && b.Status != "Cancelled");

        var crQuery = _db.CashReceipts
            .AsNoTracking()
            .Where(r => r.Status == "Posted");

        var fuQuery = _db.CollectionFollowUps
            .AsNoTracking()
            .Where(f => f.Status != "Completed" && f.Status != "Cancelled");

        var leaveQuery = _db.LeaveApplications
            .AsNoTracking()
            .Where(l => l.Status == "Pending Approval");

        var ohQuery = _db.OptionalHolidayApplications
            .AsNoTracking()
            .Where(o => o.Status == "Pending Approval");

        if (companyId is not null)
        {
            roQuery = roQuery.Where(x => x.CompanyId == companyId);
            cbQuery = cbQuery.Where(x => x.CompanyId == companyId);
            sbQuery = sbQuery.Where(x => x.CompanyId == companyId);
            crQuery = crQuery.Where(x => x.CompanyId == companyId);
            fuQuery = fuQuery.Where(x => x.CompanyId == companyId);
            leaveQuery = leaveQuery.Where(x => x.CompanyId == companyId);
            ohQuery = ohQuery.Where(x => x.CompanyId == companyId);
        }

        if (branchId is not null)
        {
            roQuery = roQuery.Where(x => x.BranchId == branchId);
            cbQuery = cbQuery.Where(x => x.BranchId == branchId);
            sbQuery = sbQuery.Where(x => x.BranchId == branchId);
            crQuery = crQuery.Where(x => x.BranchId == branchId);
            fuQuery = fuQuery.Where(x => x.BranchId == branchId);
            leaveQuery = leaveQuery.Where(x => x.BranchId == branchId);
            ohQuery = ohQuery.Where(x => x.BranchId == branchId);
        }

        if (fyId is not null)
        {
            roQuery = roQuery.Where(x => x.FinancialYearId == fyId);
            cbQuery = cbQuery.Where(x => x.FinancialYearId == fyId);
            sbQuery = sbQuery.Where(x => x.FinancialYearId == fyId);
            crQuery = crQuery.Where(x => x.FinancialYearId == fyId);
            fuQuery = fuQuery.Where(x => x.FinancialYearId == null || x.FinancialYearId == fyId);
        }

        var releaseOrders = await roQuery.ToListAsync(ct);
        var clientBills = await cbQuery.ToListAsync(ct);
        var supplierBills = await sbQuery.ToListAsync(ct);
        var cashReceipts = await crQuery.ToListAsync(ct);
        var followUps = await fuQuery.ToListAsync(ct);
        var pendingLeavesCount = await leaveQuery.CountAsync(ct);
        var pendingOptionalHolidaysCount = await ohQuery.CountAsync(ct);

        var periodClientBills = clientBills
            .Where(b => IsWithin(b.TransactionDate, range.StartDate, range.EndDate))
            .ToList();
        var prevClientBills = clientBills
            .Where(b => IsWithin(b.TransactionDate, range.PrevStartDate, range.PrevEndDate))
            .ToList();

        var periodReceipts = cashReceipts
            .Where(r => IsWithin(r.TransactionDate, range.StartDate, range.EndDate))
            .ToList();
        var prevReceipts = cashReceipts
            .Where(r => IsWithin(r.TransactionDate, range.PrevStartDate, range.PrevEndDate))
            .ToList();

        var enrichedBills = clientBills
            .Where(b => b.TransactionDate <= range.CutoffDate)
            .Select(bill =>
            {
                var allocated = bill.ReceiptAllocations
                    .Where(a => a.AllocationDate <= range.CutoffDate)
                    .Sum(a => a.Amount);
                var received = Math.Min(bill.TotalAmount, Math.Max(0m, allocated));
                var outstanding = Math.Max(0m, bill.TotalAmount - received);
                var status = ResolveInvoicePaymentStatus(bill.TotalAmount, received, bill.DueDate, range.CutoffDate);
                return new EnrichedClientBill(bill, received, outstanding, status);
            })
            .ToList();

        var openReceivables = enrichedBills.Where(b => b.OutstandingAmount > 0m).ToList();

        var supplierBillsUpToCutoff = supplierBills
            .Where(b => b.TransactionDate <= range.CutoffDate)
            .ToList();

        decimal publisherPayables = 0m;
        decimal overduePayables = 0m;
        int openPayableCount = 0;

        foreach (var sb in supplierBillsUpToCutoff)
        {
            var paid = Math.Min(sb.NetPayable, sb.PaymentAllocations
                .Where(a => a.AllocationDate <= range.CutoffDate)
                .Sum(a => a.Amount));
            var balance = Math.Max(0m, sb.NetPayable - paid);
            if (balance > 0m)
            {
                openPayableCount++;
                publisherPayables += balance;
                if (sb.DueDate < range.CutoffDate)
                {
                    overduePayables += balance;
                }
            }
        }

        var clientBillsPendingRos = releaseOrders
            .Where(ro => ro.TransactionDate <= range.CutoffDate && HasUnbilledClientEntry(ro))
            .ToList();

        var publisherBillsPendingRos = releaseOrders
            .Where(ro => ro.TransactionDate <= range.CutoffDate && HasUnbilledSupplierEntry(ro))
            .ToList();

        var todayIst = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var followUpsDueToday = followUps.Count(f => f.FollowUpDate == todayIst);
        var followUpsOverdue = followUps.Count(f => f.FollowUpDate < todayIst);
        var followUpsUpcoming = followUps.Count(f => f.FollowUpDate > todayIst);

        return new DashboardSnapshot
        {
            Range = range,
            RangeDto = ToRangeDto(range),
            ReleaseOrders = releaseOrders,
            ClientBills = clientBills,
            PeriodClientBills = periodClientBills,
            PrevClientBills = prevClientBills,
            SupplierBills = supplierBills,
            SupplierBillsUpToCutoff = supplierBillsUpToCutoff,
            CashReceipts = cashReceipts,
            PeriodReceipts = periodReceipts,
            PrevReceipts = prevReceipts,
            EnrichedBills = enrichedBills,
            OpenReceivableBills = openReceivables,
            PublisherPayables = publisherPayables,
            OverduePayables = overduePayables,
            OpenPayableBillsCount = openPayableCount,
            ClientBillsPendingRos = clientBillsPendingRos,
            PublisherBillsPendingRos = publisherBillsPendingRos,
            FollowUpsDueToday = followUpsDueToday,
            FollowUpsOverdue = followUpsOverdue,
            FollowUpsUpcoming = followUpsUpcoming,
            PendingLeavesCount = pendingLeavesCount,
            PendingOptionalHolidaysCount = pendingOptionalHolidaysCount,
            TodayIst = todayIst
        };
    }

    private static List<DashboardKpiDto> BuildKpis(DashboardSnapshot s)
    {
        var totalClientBilling = s.PeriodClientBills.Sum(b => b.TotalAmount);
        var prevClientBilling = s.PrevClientBills.Sum(b => b.TotalAmount);

        var totalCollections = s.PeriodReceipts.Sum(r => r.Amount);
        var prevCollections = s.PrevReceipts.Sum(r => r.Amount);

        var outstandingReceivables = s.OpenReceivableBills.Sum(b => b.OutstandingAmount);
        var overdueReceivables = s.OpenReceivableBills
            .Where(b => b.PaymentStatus == "Overdue")
            .Sum(b => b.OutstandingAmount);

        var periodRos = s.ReleaseOrders
            .Where(ro => IsWithin(ro.TransactionDate, s.Range.StartDate, s.Range.EndDate))
            .ToList();
        var prevPeriodRosCount = s.ReleaseOrders
            .Count(ro => IsWithin(ro.TransactionDate, s.Range.PrevStartDate, s.Range.PrevEndDate));

        var pendingRosCount = s.ReleaseOrders
            .Count(ro => ro.Status == "Pending" && ro.TransactionDate <= s.Range.CutoffDate);

        var unbilledAdValue = s.ClientBillsPendingRos
            .SelectMany(ro => ro.Entries.Where(IsEntryUnbilledToClient))
            .Sum(e => e.ClientValue);

        var unrecordedPrintCost = s.PublisherBillsPendingRos
            .Where(ro => ro.MediaType == "Print")
            .SelectMany(ro => ro.Entries.Where(e => e.ExecutionStatus == "Published" && IsEntryUnbilledToSupplier(e)))
            .Sum(e => e.SupplierValue);

        var unrecordedChannelCost = s.PublisherBillsPendingRos
            .Where(ro => ro.MediaType == "Electronic")
            .SelectMany(ro => ro.Entries.Where(e => e.ExecutionStatus == "Telecast" && IsEntryUnbilledToSupplier(e)))
            .Sum(e => e.SupplierValue);

        return
        [
            new()
            {
                Id = "total-client-billing",
                Title = "Total Client Billing",
                Value = RoundMoney(totalClientBilling),
                IsCurrency = true,
                ChangePct = ComputePercentChange(totalClientBilling, prevClientBilling),
                Description = $"{s.PeriodClientBills.Count} client invoice(s) in period",
                StatusTone = "info",
                Icon = "Receipt",
                To = "/billing/client-bills"
            },
            new()
            {
                Id = "total-collections",
                Title = "Total Collections",
                Value = RoundMoney(totalCollections),
                IsCurrency = true,
                ChangePct = ComputePercentChange(totalCollections, prevCollections),
                Description = $"{s.PeriodReceipts.Count} cash receipt voucher(s)",
                StatusTone = "success",
                Icon = "Wallet",
                To = "/accounts/vouchers/cash-receipts"
            },
            new()
            {
                Id = "outstanding-receivables",
                Title = "Outstanding Receivables",
                Value = RoundMoney(outstandingReceivables),
                IsCurrency = true,
                ChangePct = null,
                Description = $"{s.OpenReceivableBills.Count} open · Overdue: ₹{FormatInrWhole(overdueReceivables)}",
                StatusTone = outstandingReceivables > 0m ? "warning" : "success",
                Icon = "Clock",
                To = "/billing/recovery"
            },
            new()
            {
                Id = "publisher-payables",
                Title = "Publisher Payables",
                Value = RoundMoney(s.PublisherPayables),
                IsCurrency = true,
                ChangePct = null,
                Description = $"{s.OpenPayableBillsCount} open ({s.SupplierBillsUpToCutoff.Count} recorded) · Overdue: ₹{FormatInrWhole(s.OverduePayables)}",
                StatusTone = s.OverduePayables > 0m ? "warning" : "neutral",
                Icon = "Landmark",
                To = "/billing/publisher-bills"
            },
            new()
            {
                Id = "total-release-orders",
                Title = "Total Release Orders",
                Value = periodRos.Count,
                IsCurrency = false,
                ChangePct = ComputePercentChange(periodRos.Count, prevPeriodRosCount),
                Description = $"{periodRos.Count(r => r.MediaType == "Print")} Print · {periodRos.Count(r => r.MediaType == "Electronic")} Electronic",
                StatusTone = "info",
                Icon = "FileSpreadsheet",
                To = "/billing/release-orders"
            },
            new()
            {
                Id = "pending-release-orders",
                Title = "Pending Release Orders",
                Value = pendingRosCount,
                IsCurrency = false,
                ChangePct = null,
                Description = "Awaiting publication or telecast",
                StatusTone = pendingRosCount > 0 ? "warning" : "success",
                Icon = "Hourglass",
                To = "/billing/release-orders/diary-print"
            },
            new()
            {
                Id = "client-bills-pending",
                Title = "Client Bills Pending",
                Value = s.ClientBillsPendingRos.Count,
                IsCurrency = false,
                ChangePct = null,
                Description = $"Unbilled Ad Value: ₹{FormatInrWhole(unbilledAdValue)}",
                StatusTone = s.ClientBillsPendingRos.Count > 0 ? "warning" : "success",
                Icon = "FileWarning",
                To = "/billing/client-bills/print-pending"
            },
            new()
            {
                Id = "publisher-bills-pending",
                Title = "Publisher Bills Pending",
                Value = s.PublisherBillsPendingRos.Count,
                IsCurrency = false,
                ChangePct = null,
                Description = $"Unrecorded Print: ₹{FormatInrWhole(unrecordedPrintCost)} · Channel: ₹{FormatInrWhole(unrecordedChannelCost)}",
                StatusTone = s.PublisherBillsPendingRos.Count > 0 ? "danger" : "success",
                Icon = "Building",
                To = "/billing/publisher-bills/print-pending"
            }
        ];
    }

    private static List<BillingCollectionPointDto> BuildBillingCollectionsSeries(
        IReadOnlyList<ClientBill> clientBills,
        IReadOnlyList<CashReceipt> cashReceipts,
        ResolvedDateRange range)
    {
        if (range.Preset == "this_fy")
        {
            return IndianFyMonths.Select(m => new BillingCollectionPointDto
            {
                Period = m.Label,
                Billing = RoundMoney(clientBills
                    .Where(b => b.TransactionDate.Month == m.Month && IsWithin(b.TransactionDate, range.StartDate, range.EndDate))
                    .Sum(b => b.TotalAmount)),
                Collections = RoundMoney(cashReceipts
                    .Where(r => r.TransactionDate.Month == m.Month && IsWithin(r.TransactionDate, range.StartDate, range.EndDate))
                    .Sum(r => r.Amount))
            }).ToList();
        }

        var useDaily = range.SpanDays <= 35;
        var buckets = new Dictionary<string, (DateOnly SortKey, decimal Billing, decimal Collections)>();

        foreach (var bill in clientBills.Where(b => IsWithin(b.TransactionDate, range.StartDate, range.EndDate)))
        {
            var key = FormatBucketKey(bill.TransactionDate, useDaily);
            var cur = buckets.TryGetValue(key, out var existing) ? existing : (SortKey: bill.TransactionDate, Billing: 0m, Collections: 0m);
            buckets[key] = (cur.SortKey < bill.TransactionDate ? cur.SortKey : bill.TransactionDate, cur.Billing + bill.TotalAmount, cur.Collections);
        }

        foreach (var receipt in cashReceipts.Where(r => IsWithin(r.TransactionDate, range.StartDate, range.EndDate)))
        {
            var key = FormatBucketKey(receipt.TransactionDate, useDaily);
            var cur = buckets.TryGetValue(key, out var existing) ? existing : (SortKey: receipt.TransactionDate, Billing: 0m, Collections: 0m);
            buckets[key] = (cur.SortKey < receipt.TransactionDate ? cur.SortKey : receipt.TransactionDate, cur.Billing, cur.Collections + receipt.Amount);
        }

        return buckets
            .OrderBy(kv => kv.Value.SortKey)
            .Select(kv => new BillingCollectionPointDto
            {
                Period = kv.Key,
                Billing = RoundMoney(kv.Value.Billing),
                Collections = RoundMoney(kv.Value.Collections)
            })
            .ToList();
    }

    private static MediaDistributionDto BuildMediaDistribution(IReadOnlyList<ClientBill> periodClientBills)
    {
        var printTotal = periodClientBills.Where(b => b.MediaType == "Print").Sum(b => b.TotalAmount);
        var electronicTotal = periodClientBills.Where(b => b.MediaType == "Electronic").Sum(b => b.TotalAmount);
        var total = printTotal + electronicTotal;

        if (total <= 0m)
        {
            return new MediaDistributionDto { Total = 0m, Items = [] };
        }

        return new MediaDistributionDto
        {
            Total = RoundMoney(total),
            Items =
            [
                new()
                {
                    Name = "Print Media",
                    Value = RoundMoney(printTotal),
                    Percentage = Math.Round((printTotal / total) * 100m, 1, MidpointRounding.AwayFromZero),
                    Color = "#7C3AED"
                },
                new()
                {
                    Name = "Electronic Media",
                    Value = RoundMoney(electronicTotal),
                    Percentage = Math.Round((electronicTotal / total) * 100m, 1, MidpointRounding.AwayFromZero),
                    Color = "#B794F6"
                }
            ]
        };
    }

    private static OutstandingAgingDto BuildOutstandingAging(DashboardSnapshot s)
    {
        var totalOutstanding = s.OpenReceivableBills.Sum(b => b.OutstandingAmount);
        var buckets = AgingBuckets.Select(bucket =>
        {
            var matched = s.OpenReceivableBills
                .Where(b => ClassifyAgingBucket(b.Bill.DueDate, s.Range.CutoffDate) == bucket.Key)
                .ToList();
            var amount = matched.Sum(b => b.OutstandingAmount);
            var pct = totalOutstanding > 0m
                ? Math.Round((amount / totalOutstanding) * 100m, 1, MidpointRounding.AwayFromZero)
                : 0m;

            return new AgingBucketDto
            {
                Key = bucket.Key,
                Label = bucket.Label,
                Tone = bucket.Tone,
                Amount = RoundMoney(amount),
                Percentage = pct,
                InvoiceCount = matched.Count
            };
        }).ToList();

        return new OutstandingAgingDto
        {
            TotalOutstanding = RoundMoney(totalOutstanding),
            CutoffDate = s.Range.CutoffDate.ToString("yyyy-MM-dd"),
            Buckets = buckets
        };
    }

    private static PublisherExpensesDto BuildPublisherExpenses(DashboardSnapshot s)
    {
        var periodBills = s.SupplierBills
            .Where(b => IsWithin(b.TransactionDate, s.Range.StartDate, s.Range.EndDate))
            .ToList();

        var printTotal = periodBills.Where(b => b.MediaType == "Print").Sum(b => b.NetPayable);
        var electronicTotal = periodBills.Where(b => b.MediaType == "Electronic").Sum(b => b.NetPayable);

        List<PublisherExpensePointDto> series;
        if (s.Range.Preset == "this_fy")
        {
            series = IndianFyMonths.Select(m => new PublisherExpensePointDto
            {
                Period = m.Label,
                PrintExpense = RoundMoney(s.SupplierBills
                    .Where(b => b.MediaType == "Print" && b.TransactionDate.Month == m.Month && IsWithin(b.TransactionDate, s.Range.StartDate, s.Range.EndDate))
                    .Sum(b => b.NetPayable)),
                ElectronicExpense = RoundMoney(s.SupplierBills
                    .Where(b => b.MediaType == "Electronic" && b.TransactionDate.Month == m.Month && IsWithin(b.TransactionDate, s.Range.StartDate, s.Range.EndDate))
                    .Sum(b => b.NetPayable))
            }).ToList();
        }
        else
        {
            var useDaily = s.Range.SpanDays <= 35;
            var buckets = new Dictionary<string, (DateOnly SortKey, decimal Print, decimal Electronic)>();

            foreach (var bill in periodBills)
            {
                var key = FormatBucketKey(bill.TransactionDate, useDaily);
                var cur = buckets.TryGetValue(key, out var existing) ? existing : (SortKey: bill.TransactionDate, Print: 0m, Electronic: 0m);
                var nextSort = cur.SortKey < bill.TransactionDate ? cur.SortKey : bill.TransactionDate;
                buckets[key] = bill.MediaType == "Print"
                    ? (nextSort, cur.Print + bill.NetPayable, cur.Electronic)
                    : (nextSort, cur.Print, cur.Electronic + bill.NetPayable);
            }

            series = buckets
                .OrderBy(kv => kv.Value.SortKey)
                .Select(kv => new PublisherExpensePointDto
                {
                    Period = kv.Key,
                    PrintExpense = RoundMoney(kv.Value.Print),
                    ElectronicExpense = RoundMoney(kv.Value.Electronic)
                })
                .ToList();
        }

        return new PublisherExpensesDto
        {
            PrintTotal = RoundMoney(printTotal),
            ElectronicTotal = RoundMoney(electronicTotal),
            CombinedTotal = RoundMoney(printTotal + electronicTotal),
            Series = series
        };
    }

    private static List<RecentReleaseOrderDto> BuildRecentReleaseOrders(
        DashboardSnapshot s,
        string mediaType,
        int limit)
    {
        return s.ReleaseOrders
            .Where(ro => IsWithin(ro.TransactionDate, s.Range.StartDate, s.Range.EndDate))
            .Where(ro => mediaType == "All" || string.Equals(ro.MediaType, mediaType, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(ro => ro.TransactionDate)
            .ThenByDescending(ro => ro.RoNumber)
            .Take(limit)
            .Select(ro => new RecentReleaseOrderDto
            {
                Id = ro.Id,
                RoNumber = ro.RoNumber,
                TransactionDate = ro.TransactionDate.ToString("yyyy-MM-dd"),
                ClientId = ro.ClientId,
                ClientName = ro.ClientName,
                MediaType = ro.MediaType,
                PublicationOrChannel = ro.PublicationOrChannel,
                EditionOrProgramme = ro.EditionOrProgramme,
                ScheduleDate = ro.ScheduleDate.ToString("yyyy-MM-dd"),
                TelecastTime = ro.TelecastTime,
                Amount = RoundMoney(ro.Amount),
                Status = ro.Status,
                BilledToClient = ro.BilledToClient,
                PublisherBillLogged = ro.PublisherBillLogged
            })
            .ToList();
    }

    private static List<RecentClientBillDto> BuildRecentClientBills(DashboardSnapshot s, int limit)
    {
        return s.EnrichedBills
            .Where(b => IsWithin(b.Bill.TransactionDate, s.Range.StartDate, s.Range.EndDate))
            .OrderByDescending(b => b.Bill.TransactionDate)
            .ThenByDescending(b => b.Bill.BillNumber)
            .Take(limit)
            .Select(x => new RecentClientBillDto
            {
                Id = x.Bill.Id,
                BillNumber = x.Bill.BillNumber,
                ClientId = x.Bill.ClientId,
                ClientName = x.Bill.ClientName,
                TransactionDate = x.Bill.TransactionDate.ToString("yyyy-MM-dd"),
                DueDate = x.Bill.DueDate.ToString("yyyy-MM-dd"),
                MediaType = x.Bill.MediaType,
                TotalAmount = RoundMoney(x.Bill.TotalAmount),
                ReceivedAmount = RoundMoney(x.ReceivedAmount),
                OutstandingAmount = RoundMoney(x.OutstandingAmount),
                PaymentStatus = x.PaymentStatus
            })
            .ToList();
    }

    private static List<UpcomingScheduleItemDto> BuildUpcomingSchedule(
        DashboardSnapshot s,
        string mediaType,
        int limit)
    {
        return s.ReleaseOrders
            .Where(ro => ro.ScheduleDate >= s.TodayIst || ro.Status == "Pending")
            .Where(ro => mediaType == "All" || string.Equals(ro.MediaType, mediaType, StringComparison.OrdinalIgnoreCase))
            .OrderBy(ro => ro.ScheduleDate)
            .ThenBy(ro => ro.TelecastTime ?? string.Empty)
            .Take(limit)
            .Select(ro => new UpcomingScheduleItemDto
            {
                Id = ro.Id,
                RoNumber = ro.RoNumber,
                ClientName = ro.ClientName,
                MediaType = ro.MediaType,
                PublicationOrChannel = ro.PublicationOrChannel,
                EditionOrProgramme = ro.EditionOrProgramme,
                ScheduleDate = ro.ScheduleDate.ToString("yyyy-MM-dd"),
                TelecastTime = ro.TelecastTime,
                Status = ro.Status
            })
            .ToList();
    }

    private static List<PendingTaskDto> BuildPendingTasks(DashboardSnapshot s)
    {
        var awaitingPrintPub = s.ReleaseOrders.Count(ro => ro.MediaType == "Print" && ro.Status == "Pending");
        var awaitingTelecast = s.ReleaseOrders.Count(ro => ro.MediaType == "Electronic" && ro.Status == "Pending");
        var publishedUnbilled = s.ReleaseOrders.Count(ro =>
            ro.MediaType == "Print" &&
            (ro.Status == "Published" || ro.Status == "Bill to Client") &&
            !ro.BilledToClient);
        var telecastUnbilled = s.ReleaseOrders.Count(ro =>
            ro.MediaType == "Electronic" &&
            ro.Status == "Telecast" &&
            !ro.BilledToClient);
        var overdueInvoices = s.OpenReceivableBills.Count(b => b.PaymentStatus == "Overdue");
        var totalFollowUps = s.FollowUpsDueToday + s.FollowUpsOverdue + s.FollowUpsUpcoming;
        var totalLeaveApprovals = s.PendingLeavesCount + s.PendingOptionalHolidaysCount;

        return
        [
            new()
            {
                Id = "task-awaiting-pub",
                Label = "Release orders awaiting publication",
                Count = awaitingPrintPub,
                Tone = awaitingPrintPub > 0 ? "warning" : "success",
                To = "/billing/release-orders/diary-print",
                Rule = "Print ROs with status = Pending"
            },
            new()
            {
                Id = "task-awaiting-telecast",
                Label = "Release orders awaiting telecast",
                Count = awaitingTelecast,
                Tone = awaitingTelecast > 0 ? "warning" : "success",
                To = "/billing/release-orders/diary-electronic",
                Rule = "Electronic ROs with status = Pending"
            },
            new()
            {
                Id = "task-print-unbilled",
                Label = "Published ads awaiting client billing",
                Count = publishedUnbilled,
                Tone = publishedUnbilled > 0 ? "warning" : "success",
                To = "/billing/client-bills/print-pending",
                Rule = "Print ROs Published / Bill to Client without Client Bill"
            },
            new()
            {
                Id = "task-elec-unbilled",
                Label = "Telecast ads awaiting client billing",
                Count = telecastUnbilled,
                Tone = telecastUnbilled > 0 ? "warning" : "success",
                To = "/billing/client-bills/electronic-pending",
                Rule = "Electronic ROs Telecast without Client Bill"
            },
            new()
            {
                Id = "task-pub-bills-pending",
                Label = "Pending publisher bills",
                Count = s.PublisherBillsPendingRos.Count,
                Tone = s.PublisherBillsPendingRos.Count > 0 ? "warning" : "success",
                To = "/billing/publisher-bills/print-pending",
                Rule = "Published/Telecast ROs without logged Publisher/Channel Bill"
            },
            new()
            {
                Id = "task-overdue-invoices",
                Label = "Overdue client invoices",
                Count = overdueInvoices,
                Tone = overdueInvoices > 0 ? "danger" : "success",
                To = "/billing/recovery/ageing-report",
                Rule = "Client bills with balance > 0 and Due Date < Cutoff Date"
            },
            new()
            {
                Id = "task-pending-followups",
                Label = "Pending collection follow-ups",
                Count = totalFollowUps,
                Tone = s.FollowUpsOverdue > 0 ? "danger" : s.FollowUpsDueToday > 0 ? "warning" : "success",
                To = "/billing/recovery/follow-ups",
                Rule = $"{s.FollowUpsDueToday} due today · {s.FollowUpsOverdue} overdue"
            },
            new()
            {
                Id = "task-pending-leaves",
                Label = "Pending leave & optional holiday approvals",
                Count = totalLeaveApprovals,
                Tone = totalLeaveApprovals > 0 ? "warning" : "success",
                To = "/payroll/leave/approvals",
                Rule = $"{s.PendingLeavesCount} leaves · {s.PendingOptionalHolidaysCount} optional holidays"
            }
        ];
    }

    private static ResolvedDateRange ResolveDateRange(DashboardFilterQuery query, FinancialYear? fy)
    {
        var preset = string.IsNullOrWhiteSpace(query.DatePreset)
            ? "this_fy"
            : query.DatePreset.Trim().ToLowerInvariant();

        if (!ValidPresets.Contains(preset))
        {
            throw new AppException(
                StatusCodes.Status400BadRequest,
                "INVALID_DATE_PRESET",
                $"Unsupported datePreset '{query.DatePreset}'. Allowed values: {string.Join(", ", ValidPresets.Order())}.");
        }

        var fyStart = fy?.StartDate ?? new DateOnly(2026, 4, 1);
        var fyEnd = fy?.EndDate ?? new DateOnly(2027, 3, 31);

        var anchor = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        if (anchor < fyStart || anchor > fyEnd)
        {
            anchor = fyEnd;
        }

        DateOnly startDate = fyStart;
        DateOnly endDate = fyEnd;

        switch (preset)
        {
            case "today":
                startDate = anchor;
                endDate = anchor;
                break;
            case "yesterday":
                var yesterday = anchor.AddDays(-1);
                startDate = yesterday;
                endDate = yesterday;
                break;
            case "this_week":
                var dayOfWeek = (int)anchor.DayOfWeek;
                var diffToMonday = dayOfWeek == 0 ? -6 : 1 - dayOfWeek;
                startDate = anchor.AddDays(diffToMonday);
                endDate = startDate.AddDays(6);
                break;
            case "this_month":
                startDate = new DateOnly(anchor.Year, anchor.Month, 1);
                endDate = startDate.AddMonths(1).AddDays(-1);
                break;
            case "last_month":
                var prevMonthStart = new DateOnly(anchor.Year, anchor.Month, 1).AddMonths(-1);
                startDate = prevMonthStart;
                endDate = prevMonthStart.AddMonths(1).AddDays(-1);
                break;
            case "this_quarter":
                var qStartMonth = ((anchor.Month - 1) / 3) * 3 + 1;
                startDate = new DateOnly(anchor.Year, qStartMonth, 1);
                endDate = startDate.AddMonths(3).AddDays(-1);
                break;
            case "custom":
                if (string.IsNullOrWhiteSpace(query.CustomStart) || string.IsNullOrWhiteSpace(query.CustomEnd))
                {
                    throw new AppException(
                        StatusCodes.Status400BadRequest,
                        "INVALID_DATE_RANGE",
                        "Both customStart and customEnd (YYYY-MM-DD) are required when datePreset is 'custom'.");
                }
                if (!DateOnly.TryParseExact(query.CustomStart.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out startDate) ||
                    !DateOnly.TryParseExact(query.CustomEnd.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out endDate))
                {
                    throw new AppException(
                        StatusCodes.Status400BadRequest,
                        "INVALID_DATE_RANGE",
                        "customStart and customEnd must be valid calendar dates in YYYY-MM-DD format.");
                }
                if (startDate > endDate)
                {
                    throw new AppException(
                        StatusCodes.Status400BadRequest,
                        "INVALID_DATE_RANGE",
                        "customStart cannot be later than customEnd.");
                }
                break;
        }

        var spanDays = Math.Max(1, endDate.DayNumber - startDate.DayNumber + 1);
        var prevEndDate = startDate.AddDays(-1);
        var prevStartDate = prevEndDate.AddDays(-(spanDays - 1));

        return new ResolvedDateRange(preset, startDate, endDate, prevStartDate, prevEndDate, endDate, spanDays);
    }

    private static string NormalizeMediaTypeFilter(string? mediaType)
    {
        if (string.IsNullOrWhiteSpace(mediaType) || string.Equals(mediaType.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            return "All";
        }
        if (string.Equals(mediaType.Trim(), "Print", StringComparison.OrdinalIgnoreCase))
        {
            return "Print";
        }
        if (string.Equals(mediaType.Trim(), "Electronic", StringComparison.OrdinalIgnoreCase))
        {
            return "Electronic";
        }
        throw new AppException(
            StatusCodes.Status400BadRequest,
            "INVALID_MEDIA_TYPE",
            $"Unsupported mediaType '{mediaType}'. Allowed values: All, Print, Electronic.");
    }

    private static void ValidateLimit(int limit)
    {
        if (limit is < 1 or > 50)
        {
            throw new AppException(
                StatusCodes.Status400BadRequest,
                "INVALID_LIMIT",
                "limit must be between 1 and 50.");
        }
    }

    private static bool IsWithin(DateOnly date, DateOnly start, DateOnly end) =>
        date >= start && date <= end;

    private static bool IsEntryUnbilledToClient(ReleaseOrderEntry e) =>
        (e.ExecutionStatus == "Published" || e.ExecutionStatus == "Telecast") &&
        e.BillingStatus != "Billed to Client" &&
        string.IsNullOrEmpty(e.ClientBillId);

    private static bool HasUnbilledClientEntry(ReleaseOrder ro) =>
        ro.Entries.Any(IsEntryUnbilledToClient);

    private static bool IsEntryUnbilledToSupplier(ReleaseOrderEntry e) =>
        string.IsNullOrEmpty(e.PublisherBillId) &&
        e.PublisherBillingStatus != "Billed";

    private static bool HasUnbilledSupplierEntry(ReleaseOrder ro) =>
        ro.Entries.Any(e => (e.ExecutionStatus == "Published" || e.ExecutionStatus == "Telecast") && IsEntryUnbilledToSupplier(e));

    private static decimal? ComputePercentChange(decimal current, decimal previous)
    {
        if (previous == 0m) return null;
        return Math.Round(((current - previous) / Math.Abs(previous)) * 100m, 1, MidpointRounding.AwayFromZero);
    }

    private static string ResolveInvoicePaymentStatus(decimal total, decimal received, DateOnly dueDate, DateOnly cutoffDate)
    {
        var clampedReceived = Math.Min(total, received);
        var outstanding = Math.Max(0m, total - clampedReceived);

        if (outstanding <= 0m && total > 0m) return "Paid";
        if (dueDate < cutoffDate && outstanding > 0m) return "Overdue";
        if (clampedReceived > 0m && outstanding > 0m) return "Partially Paid";
        return "Unpaid";
    }

    private static string ClassifyAgingBucket(DateOnly dueDate, DateOnly cutoffDate)
    {
        var overdueDays = cutoffDate.DayNumber - dueDate.DayNumber;
        if (overdueDays <= 0) return "not_due";
        if (overdueDays <= 30) return "0_30";
        if (overdueDays <= 60) return "31_60";
        if (overdueDays <= 90) return "61_90";
        return "above_90";
    }

    private static string FormatBucketKey(DateOnly date, bool useDaily) =>
        useDaily
            ? date.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)
            : date.ToString("MMM yy", InCulture);

    private static decimal RoundMoney(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string FormatInrWhole(decimal value) =>
        Math.Round(value, 0, MidpointRounding.AwayFromZero).ToString("N0", InCulture);

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static DashboardRangeDto ToRangeDto(ResolvedDateRange r) =>
        new()
        {
            Preset = r.Preset,
            StartDate = r.StartDate.ToString("yyyy-MM-dd"),
            EndDate = r.EndDate.ToString("yyyy-MM-dd"),
            PrevStartDate = r.PrevStartDate.ToString("yyyy-MM-dd"),
            PrevEndDate = r.PrevEndDate.ToString("yyyy-MM-dd"),
            CutoffDate = r.CutoffDate.ToString("yyyy-MM-dd"),
            SpanDays = r.SpanDays
        };

    private sealed record ResolvedDateRange(
        string Preset,
        DateOnly StartDate,
        DateOnly EndDate,
        DateOnly PrevStartDate,
        DateOnly PrevEndDate,
        DateOnly CutoffDate,
        int SpanDays);

    private sealed record EnrichedClientBill(
        ClientBill Bill,
        decimal ReceivedAmount,
        decimal OutstandingAmount,
        string PaymentStatus);

    private sealed class DashboardSnapshot
    {
        public ResolvedDateRange Range { get; init; } = null!;
        public DashboardRangeDto RangeDto { get; init; } = null!;
        public IReadOnlyList<ReleaseOrder> ReleaseOrders { get; init; } = [];
        public IReadOnlyList<ClientBill> ClientBills { get; init; } = [];
        public IReadOnlyList<ClientBill> PeriodClientBills { get; init; } = [];
        public IReadOnlyList<ClientBill> PrevClientBills { get; init; } = [];
        public IReadOnlyList<SupplierBill> SupplierBills { get; init; } = [];
        public IReadOnlyList<SupplierBill> SupplierBillsUpToCutoff { get; init; } = [];
        public IReadOnlyList<CashReceipt> CashReceipts { get; init; } = [];
        public IReadOnlyList<CashReceipt> PeriodReceipts { get; init; } = [];
        public IReadOnlyList<CashReceipt> PrevReceipts { get; init; } = [];
        public IReadOnlyList<EnrichedClientBill> EnrichedBills { get; init; } = [];
        public IReadOnlyList<EnrichedClientBill> OpenReceivableBills { get; init; } = [];
        public decimal PublisherPayables { get; init; }
        public decimal OverduePayables { get; init; }
        public int OpenPayableBillsCount { get; init; }
        public IReadOnlyList<ReleaseOrder> ClientBillsPendingRos { get; init; } = [];
        public IReadOnlyList<ReleaseOrder> PublisherBillsPendingRos { get; init; } = [];
        public int FollowUpsDueToday { get; init; }
        public int FollowUpsOverdue { get; init; }
        public int FollowUpsUpcoming { get; init; }
        public int PendingLeavesCount { get; init; }
        public int PendingOptionalHolidaysCount { get; init; }
        public DateOnly TodayIst { get; init; }
    }
}

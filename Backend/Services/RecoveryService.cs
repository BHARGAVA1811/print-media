using System.Globalization;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Recovery;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IRecoveryService
{
    Task<RecoveryDashboardResponseDto> GetDashboardAsync(RecoveryDashboardQuery query, CancellationToken ct = default);
    Task<List<MonthlyCollectionItemDto>> GetMonthlyCollectionsAsync(MonthlyCollectionsQuery query, CancellationToken ct = default);
    Task<OutstandingStatementResponseDto> GetOutstandingStatementAsync(OutstandingStatementQuery query, CancellationToken ct = default);
    Task<byte[]> ExportOutstandingStatementCsvAsync(OutstandingStatementQuery query, CancellationToken ct = default);
    Task<List<RecoveryClientSummaryDto>> GetClientOutstandingListAsync(ClientOutstandingListQuery query, CancellationToken ct = default);
    Task<List<RecoveryInvoiceRowDto>> GetClientInvoicesAsync(string clientId, string? companyId, string? branchId, string? asOnDate, bool includeSettled, CancellationToken ct = default);
    Task<ClientOutstandingDetailsResponseDto> GetClientOutstandingDetailsAsync(string clientId, ClientOutstandingDetailsQuery query, CancellationToken ct = default);
    Task<AgeingReportResponseDto> GetAgeingReportAsync(AgeingReportQuery query, CancellationToken ct = default);
    Task<byte[]> ExportAgeingReportCsvAsync(AgeingReportQuery query, string mode, CancellationToken ct = default);
    Task<FollowUpListResponseDto> GetFollowUpsAsync(FollowUpListQuery query, CancellationToken ct = default);
    Task<CollectionFollowUpDto> GetFollowUpByIdAsync(string id, string? companyId, string? referenceDate, CancellationToken ct = default);
    Task<CollectionFollowUpDto> CreateFollowUpAsync(SaveCollectionFollowUpRequestDto request, string actor, string? actorId, string? actorFullName, CancellationToken ct = default);
    Task<CollectionFollowUpDto> UpdateFollowUpAsync(string id, SaveCollectionFollowUpRequestDto request, string actor, CancellationToken ct = default);
    Task<CollectionFollowUpDto> RescheduleFollowUpAsync(string id, RescheduleFollowUpRequestDto request, string actor, CancellationToken ct = default);
    Task<CollectionFollowUpDto> CompleteFollowUpAsync(string id, CompleteFollowUpRequestDto request, string actor, CancellationToken ct = default);
    Task<CollectionFollowUpDto> CancelFollowUpAsync(string id, CancelFollowUpRequestDto request, string actor, CancellationToken ct = default);
    Task<CollectionFollowUpDto> AddFollowUpActivityAsync(string id, AddFollowUpActivityRequestDto request, string actor, CancellationToken ct = default);
    Task<CollectionHistoryResponseDto> GetCollectionHistoryAsync(CollectionHistoryQuery query, CancellationToken ct = default);
    Task<byte[]> ExportCollectionHistoryCsvAsync(CollectionHistoryQuery query, CancellationToken ct = default);
    Task<List<RecoveryExecutorDto>> GetAuthorizedExecutorsAsync(string? companyId, string? currentUserId, string? currentUserName, CancellationToken ct = default);
    Task<RecoveryLookupsResponseDto> GetReferenceLookupsAsync(string? companyId, CancellationToken ct = default);
}

public sealed class RecoveryService : IRecoveryService
{
    private static readonly string[] ValidFollowUpMethods = ["Phone Call", "Email", "WhatsApp", "In-person Meeting", "Other"];
    private static readonly string[] ValidFollowUpPriorities = ["Low", "Medium", "High"];
    private static readonly string[] ValidFollowUpStatuses = ["Scheduled", "Contacted", "Payment Promised", "Rescheduled", "Completed", "Cancelled"];

    private readonly AppDbContext _db;

    public RecoveryService(AppDbContext db)
    {
        _db = db;
    }

    // --- Public API Methods ---

    public async Task<RecoveryDashboardResponseDto> GetDashboardAsync(RecoveryDashboardQuery query, CancellationToken ct = default)
    {
        var asOnDate = ParseDateOrToday(query.AsOnDate);
        var ctx = await BuildScopedContextAsync(query.CompanyId, query.BranchId, query.FinancialYearId, asOnDate, "Due Date", null, ct);

        var outstandingInvoices = ctx.EvaluatedInvoices
            .Where(i => i.IsActiveReceivable && i.OutstandingAmount > 0)
            .ToList();

        long totalOutstandingPaise = 0;
        long totalOverduePaise = 0;
        var distinctClients = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var inv in outstandingInvoices)
        {
            var p = ToPaise(inv.OutstandingAmount);
            totalOutstandingPaise += p;
            if (inv.IsOverdue) totalOverduePaise += p;
            if (!string.IsNullOrEmpty(inv.ClientId)) distinctClients.Add(inv.ClientId);
        }

        var targetYm = asOnDate.ToString("yyyy-MM", CultureInfo.InvariantCulture);
        long collectedThisMonthPaise = 0;
        int receiptsThisMonthCount = 0;
        foreach (var r in ctx.Receipts)
        {
            if (!IsReceiptValidOnDate(r, asOnDate)) continue;
            if (r.TransactionDate.ToString("yyyy-MM", CultureInfo.InvariantCulture) == targetYm)
            {
                collectedThisMonthPaise += Math.Max(0, ToPaise(r.Amount));
                receiptsThisMonthCount++;
            }
        }

        int dueToday = 0, overdue = 0, upcoming = 0, completed = 0;
        foreach (var fu in ctx.FollowUps)
        {
            var state = DeriveFollowUpDisplayState(fu, asOnDate);
            switch (state.Category)
            {
                case "Due Today": dueToday++; break;
                case "Overdue": overdue++; break;
                case "Upcoming": upcoming++; break;
                case "Completed": completed++; break;
            }
        }

        var ageingDistribution = CalculateAgeingBuckets(outstandingInvoices, null);
        ageingDistribution.AsOnDate = FormatIso(asOnDate);

        var clientSummaryRows = BuildClientSummaryRows(ctx, includeSettled: false)
            .Where(c => c.OutstandingAmount > 0)
            .OrderByDescending(c => c.OverdueAmount)
            .ThenByDescending(c => c.OutstandingAmount)
            .ToList();

        // Branch-wise always evaluates all branches when requested from Dashboard
        var branchCtx = IsAllBranches(query.BranchId)
            ? ctx
            : await BuildScopedContextAsync(query.CompanyId, "ALL", query.FinancialYearId, asOnDate, "Due Date", null, ct);

        var branchWise = BuildBranchWiseOutstanding(branchCtx.EvaluatedInvoices, includeClientCount: false);
        var monthlyCollections = BuildMonthlyCollections(ctx.Receipts, asOnDate, 6);

        return new RecoveryDashboardResponseDto
        {
            AsOnDate = FormatIso(asOnDate),
            IsHistoricalDate = asOnDate < DateOnly.FromDateTime(DateTime.Today),
            Kpis = new RecoveryDashboardKpisDto
            {
                TotalOutstanding = FromPaise(totalOutstandingPaise),
                TotalOverdue = FromPaise(totalOverduePaise),
                CollectedThisMonth = FromPaise(collectedThisMonthPaise),
                ReceiptsThisMonthCount = receiptsThisMonthCount,
                ClientsWithOutstanding = distinctClients.Count,
                OutstandingInvoices = outstandingInvoices.Count,
                FollowUpsDueToday = dueToday,
                FollowUpsOverdue = overdue
            },
            AgeingDistribution = ageingDistribution,
            MonthlyCollections = monthlyCollections,
            BranchWiseOutstanding = branchWise,
            TopClients = clientSummaryRows.Take(8).ToList(),
            FollowUpSummary =
            [
                new FollowUpSummaryTileDto { Key = "dueToday", Label = "Due Today", Count = dueToday, Color = "#7C3AED" },
                new FollowUpSummaryTileDto { Key = "overdue", Label = "Overdue", Count = overdue, Color = "#DC2626" },
                new FollowUpSummaryTileDto { Key = "upcoming", Label = "Upcoming", Count = upcoming, Color = "#D97706" },
                new FollowUpSummaryTileDto { Key = "completed", Label = "Completed", Count = completed, Color = "#047857" }
            ],
            OutstandingClients = clientSummaryRows,
            LastUpdated = DateTime.UtcNow.ToString("O")
        };
    }

    public async Task<List<MonthlyCollectionItemDto>> GetMonthlyCollectionsAsync(MonthlyCollectionsQuery query, CancellationToken ct = default)
    {
        var asOnDate = ParseDateOrToday(query.AsOnDate);
        var months = Math.Clamp(query.Months <= 0 ? 6 : query.Months, 1, 24);
        var receiptsQuery = _db.CashReceipts.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            receiptsQuery = receiptsQuery.Where(r => r.CompanyId == query.CompanyId);
        if (!IsAllBranches(query.BranchId))
            receiptsQuery = receiptsQuery.Where(r => r.BranchId == query.BranchId);

        var receipts = await receiptsQuery.ToListAsync(ct);
        return BuildMonthlyCollections(receipts, asOnDate, months);
    }

    public async Task<OutstandingStatementResponseDto> GetOutstandingStatementAsync(OutstandingStatementQuery query, CancellationToken ct = default)
    {
        var asOnDate = ParseDateOrToday(query.AsOnDate);
        var ctx = await BuildScopedContextAsync(query.CompanyId, query.BranchId, query.FinancialYearId, asOnDate, "Due Date", null, ct);

        var invFrom = TryParseDate(query.InvoiceDateFrom);
        var invTo = TryParseDate(query.InvoiceDateTo);
        var dueFrom = TryParseDate(query.DueDateFrom);
        var dueTo = TryParseDate(query.DueDateTo);

        var filteredInvoices = ctx.EvaluatedInvoices.Where(inv =>
        {
            if (!inv.IsActiveReceivable) return false;
            if (!query.IncludeSettled && inv.OutstandingAmount <= 0) return false;
            if (!string.IsNullOrWhiteSpace(query.ClientId) && !string.Equals(inv.ClientId, query.ClientId, StringComparison.OrdinalIgnoreCase)) return false;
            if (!string.IsNullOrWhiteSpace(query.StateId) && !MatchesState(inv.StateId, inv.StateName, query.StateId)) return false;
            if (!string.IsNullOrWhiteSpace(query.CityId) && !MatchesCity(inv.CityId, inv.CityName, query.CityId)) return false;
            if (!string.IsNullOrWhiteSpace(query.MediaType) && !string.Equals(query.MediaType, "All", StringComparison.OrdinalIgnoreCase) && !string.Equals(inv.MediaType, query.MediaType, StringComparison.OrdinalIgnoreCase)) return false;
            if (invFrom.HasValue && TryParseDate(inv.BillDate) < invFrom.Value) return false;
            if (invTo.HasValue && TryParseDate(inv.BillDate) > invTo.Value) return false;
            if (dueFrom.HasValue)
            {
                var d = TryParseDate(inv.DueDate);
                if (!d.HasValue || d.Value < dueFrom.Value) return false;
            }
            if (dueTo.HasValue)
            {
                var d = TryParseDate(inv.DueDate);
                if (!d.HasValue || d.Value > dueTo.Value) return false;
            }
            if (query.MinOutstanding.HasValue && inv.OutstandingAmount < query.MinOutstanding.Value) return false;
            if (query.MaxOutstanding.HasValue && inv.OutstandingAmount > query.MaxOutstanding.Value) return false;
            if (!string.IsNullOrWhiteSpace(query.AgeingRange) && !string.Equals(query.AgeingRange, "all", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(query.AgeingRange, "overdue", StringComparison.OrdinalIgnoreCase))
                {
                    if (!inv.IsOverdue) return false;
                }
                else if (!string.Equals(inv.AgeingBucket, query.AgeingRange, StringComparison.OrdinalIgnoreCase))
                {
                    return false;
                }
            }
            if (!string.IsNullOrWhiteSpace(query.PaymentStatus) && !string.Equals(query.PaymentStatus, "all", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(query.PaymentStatus, "Overdue", StringComparison.OrdinalIgnoreCase))
                {
                    if (!inv.IsOverdue) return false;
                }
                else if (!string.Equals(inv.PaymentStatus, query.PaymentStatus, StringComparison.OrdinalIgnoreCase))
                {
                    return false;
                }
            }
            if (!string.IsNullOrWhiteSpace(query.ClientCategory) && !string.Equals(query.ClientCategory, "all", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(inv.ClientCategory, query.ClientCategory, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }
            return true;
        }).ToList();

        var filteredCtx = ctx.WithEvaluatedInvoices(filteredInvoices);
        var clientRows = BuildClientSummaryRows(filteredCtx, includeSettled: false)
            .OrderByDescending(c => c.OutstandingAmount)
            .ToList();

        var invoiceRows = filteredInvoices
            .OrderBy(i => string.IsNullOrEmpty(i.DueDate) ? "9999-99-99" : i.DueDate, StringComparer.Ordinal)
            .ThenBy(i => i.BillNumber, StringComparer.OrdinalIgnoreCase)
            .ToList();

        long totalBilledP = 0, totalReceivedP = 0, totalCreditsP = 0, totalOutstandingP = 0, totalOverdueP = 0, totalOverpaymentP = 0;
        foreach (var inv in filteredInvoices)
        {
            totalBilledP += ToPaise(inv.InvoiceAmount);
            totalReceivedP += ToPaise(inv.ReceivedAmount);
            totalCreditsP += ToPaise(inv.CreditAdjustments);
            totalOutstandingP += ToPaise(inv.OutstandingAmount);
            if (inv.IsOverdue) totalOverdueP += ToPaise(inv.OutstandingAmount);
            totalOverpaymentP += ToPaise(inv.OverpaymentCredit);
        }

        // Unapplied advances tracked separately (never silently offset against invoices)
        var relevantClientIds = new HashSet<string>(filteredInvoices.Select(i => i.ClientId), StringComparer.OrdinalIgnoreCase);
        var fullClients = BuildClientSummaryRows(ctx, includeSettled: true);
        long totalUnappliedAdvanceP = 0;
        var unappliedAdvanceClients = new List<UnappliedAdvanceClientDto>();
        foreach (var c in fullClients)
        {
            if (!string.IsNullOrWhiteSpace(query.ClientId) && !string.Equals(c.ClientId, query.ClientId, StringComparison.OrdinalIgnoreCase)) continue;
            if (string.IsNullOrWhiteSpace(query.ClientId) && relevantClientIds.Count > 0 && !relevantClientIds.Contains(c.ClientId)) continue;
            if (c.UnappliedAdvance > 0)
            {
                totalUnappliedAdvanceP += ToPaise(c.UnappliedAdvance);
                unappliedAdvanceClients.Add(new UnappliedAdvanceClientDto
                {
                    ClientId = c.ClientId,
                    ClientName = c.ClientName,
                    UnappliedAdvance = c.UnappliedAdvance
                });
            }
        }

        var ageingSummary = CalculateAgeingBuckets(filteredInvoices, null);

        return new OutstandingStatementResponseDto
        {
            AsOnDate = FormatIso(asOnDate),
            IsHistoricalDate = asOnDate < DateOnly.FromDateTime(DateTime.Today),
            PopulationLabel = query.IncludeSettled
                ? "All Active Issued Invoices (Outstanding + Settled) matching filters"
                : "Open Outstanding Invoices Only (Balance > ₹0) matching filters",
            ClientRows = clientRows,
            InvoiceRows = invoiceRows,
            AgeingSummary = ageingSummary,
            UnappliedAdvanceClients = unappliedAdvanceClients,
            Summary = new OutstandingStatementSummaryDto
            {
                TotalBilled = FromPaise(totalBilledP),
                TotalReceived = FromPaise(totalReceivedP),
                TotalCreditAdjustments = FromPaise(totalCreditsP),
                TotalOutstanding = FromPaise(totalOutstandingP),
                TotalOverdue = FromPaise(totalOverdueP),
                TotalOverpaymentCredit = FromPaise(totalOverpaymentP),
                TotalUnappliedAdvance = FromPaise(totalUnappliedAdvanceP),
                OutstandingClientsCount = filteredInvoices.Where(i => i.OutstandingAmount > 0).Select(i => i.ClientId).Distinct(StringComparer.OrdinalIgnoreCase).Count(),
                InvoiceCount = filteredInvoices.Count
            }
        };
    }

    public async Task<byte[]> ExportOutstandingStatementCsvAsync(OutstandingStatementQuery query, CancellationToken ct = default)
    {
        var report = await GetOutstandingStatementAsync(query, ct);
        var mode = string.Equals(query.ReportMode, "invoice", StringComparison.OrdinalIgnoreCase) ? "invoice" : "client";
        var sb = new StringBuilder();

        if (mode == "invoice")
        {
            sb.AppendLine("Client Name,Invoice Number,Invoice Date,Due Date,Branch,Media Type,Invoice Amount,Received Amount,Credit Adjustments,Outstanding Amount,Overdue Days,Ageing Bucket,Payment Status");
            foreach (var inv in report.InvoiceRows)
            {
                sb.Append(Esc(inv.ClientName)).Append(',')
                  .Append(Esc(inv.BillNumber)).Append(',')
                  .Append(Esc(FormatDmy(inv.BillDate))).Append(',')
                  .Append(Esc(string.IsNullOrEmpty(inv.DueDate) ? "Not Available" : FormatDmy(inv.DueDate))).Append(',')
                  .Append(Esc(inv.BranchId)).Append(',')
                  .Append(Esc(inv.MediaType)).Append(',')
                  .Append(FmtAmt(inv.InvoiceAmount)).Append(',')
                  .Append(FmtAmt(inv.ReceivedAmount)).Append(',')
                  .Append(FmtAmt(inv.CreditAdjustments)).Append(',')
                  .Append(FmtAmt(inv.OutstandingAmount)).Append(',')
                  .Append(inv.OverdueDays.ToString(CultureInfo.InvariantCulture)).Append(',')
                  .Append(Esc(inv.AgeingBucket)).Append(',')
                  .Append(Esc(inv.IsOverdue ? $"{inv.PaymentStatus} (Overdue)" : inv.PaymentStatus))
                  .AppendLine();
            }
        }
        else
        {
            sb.AppendLine("Client Code,Client Name,Branch,State,Open Invoices,Total Billed,Total Received,Credit Adjustments,Outstanding Amount,Overdue Amount,Unapplied Advance,Last Payment Date,Next Follow-up");
            foreach (var c in report.ClientRows)
            {
                sb.Append(Esc(c.ClientCode)).Append(',')
                  .Append(Esc(c.ClientName)).Append(',')
                  .Append(Esc(c.BranchId)).Append(',')
                  .Append(Esc(c.StateName)).Append(',')
                  .Append(c.OutstandingInvoiceCount.ToString(CultureInfo.InvariantCulture)).Append(',')
                  .Append(FmtAmt(c.TotalBilled)).Append(',')
                  .Append(FmtAmt(c.TotalReceived)).Append(',')
                  .Append(FmtAmt(c.TotalCreditAdjustments)).Append(',')
                  .Append(FmtAmt(c.OutstandingAmount)).Append(',')
                  .Append(FmtAmt(c.OverdueAmount)).Append(',')
                  .Append(FmtAmt(c.UnappliedAdvance)).Append(',')
                  .Append(Esc(FormatDmy(c.LastPaymentDate))).Append(',')
                  .Append(Esc(FormatDmy(c.NextFollowUpDate)))
                  .AppendLine();
            }
        }

        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    public async Task<List<RecoveryClientSummaryDto>> GetClientOutstandingListAsync(ClientOutstandingListQuery query, CancellationToken ct = default)
    {
        var asOnDate = ParseDateOrToday(query.AsOnDate);
        var ctx = await BuildScopedContextAsync(query.CompanyId, query.BranchId, query.FinancialYearId, asOnDate, "Due Date", null, ct);
        var q = query.Search?.Trim().ToLowerInvariant() ?? string.Empty;

        return BuildClientSummaryRows(ctx, query.IncludeZeroBalance)
            .Where(c => query.IncludeZeroBalance || c.OutstandingAmount > 0)
            .Where(c => string.IsNullOrWhiteSpace(query.StateId) || MatchesState(c.StateId, c.StateName, query.StateId))
            .Where(c => !query.MinOutstanding.HasValue || c.OutstandingAmount >= query.MinOutstanding.Value)
            .Where(c =>
            {
                if (string.IsNullOrWhiteSpace(query.AgeingRange) || string.Equals(query.AgeingRange, "all", StringComparison.OrdinalIgnoreCase)) return true;
                if (string.Equals(query.AgeingRange, "overdue", StringComparison.OrdinalIgnoreCase)) return c.OverdueAmount > 0;
                return c.Buckets.TryGetValue(query.AgeingRange, out var amt) && amt > 0;
            })
            .Where(c =>
            {
                if (string.IsNullOrWhiteSpace(query.PaymentStatus) || string.Equals(query.PaymentStatus, "all", StringComparison.OrdinalIgnoreCase)) return true;
                if (string.Equals(query.PaymentStatus, "Overdue", StringComparison.OrdinalIgnoreCase)) return c.OverdueAmount > 0;
                if (string.Equals(query.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase)) return c.OutstandingAmount == 0 && c.TotalBilled > 0;
                if (string.Equals(query.PaymentStatus, "Partially Paid", StringComparison.OrdinalIgnoreCase)) return c.TotalReceived > 0 && c.OutstandingAmount > 0;
                if (string.Equals(query.PaymentStatus, "Unpaid", StringComparison.OrdinalIgnoreCase)) return c.TotalReceived == 0 && c.OutstandingAmount > 0;
                return true;
            })
            .Where(c =>
            {
                if (string.IsNullOrEmpty(q)) return true;
                return c.ClientName.ToLowerInvariant().Contains(q)
                    || c.ClientCode.ToLowerInvariant().Contains(q)
                    || c.MobileNumber.ToLowerInvariant().Contains(q);
            })
            .OrderByDescending(c => c.OutstandingAmount)
            .ToList();
    }

    public async Task<List<RecoveryInvoiceRowDto>> GetClientInvoicesAsync(
        string clientId, string? companyId, string? branchId, string? asOnDate, bool includeSettled, CancellationToken ct = default)
    {
        var date = ParseDateOrToday(asOnDate);
        var ctx = await BuildScopedContextAsync(companyId, branchId, null, date, "Due Date", null, ct);
        return ctx.EvaluatedInvoices
            .Where(i => string.Equals(i.ClientId, clientId, StringComparison.OrdinalIgnoreCase) && i.IsActiveReceivable)
            .Where(i => includeSettled || i.OutstandingAmount > 0)
            .OrderBy(i => i.BillDate, StringComparer.Ordinal)
            .ToList();
    }

    public async Task<ClientOutstandingDetailsResponseDto> GetClientOutstandingDetailsAsync(
        string clientId, ClientOutstandingDetailsQuery query, CancellationToken ct = default)
    {
        var asOnDate = ParseDateOrToday(query.AsOnDate);
        var ctx = await BuildScopedContextAsync(query.CompanyId, query.BranchId, query.FinancialYearId, asOnDate, "Due Date", null, ct);

        if (!ctx.ClientLookup.TryGetValue(clientId, out var clientProfile))
        {
            throw new AppException(StatusCodes.Status404NotFound, "CLIENT_NOT_FOUND", $"Client '{clientId}' was not found.");
        }

        var summaryRows = BuildClientSummaryRows(ctx, includeSettled: true);
        var summaryRow = summaryRows.FirstOrDefault(r => string.Equals(r.ClientId, clientId, StringComparison.OrdinalIgnoreCase))
            ?? new RecoveryClientSummaryDto
            {
                ClientId = clientId,
                ClientCode = clientProfile.Code,
                ClientName = clientProfile.Name,
                Buckets = EmptyBuckets()
            };

        var allInvoices = ctx.EvaluatedInvoices
            .Where(i => string.Equals(i.ClientId, clientId, StringComparison.OrdinalIgnoreCase) && i.IsActiveReceivable)
            .OrderByDescending(i => i.BillDate, StringComparer.Ordinal)
            .ToList();
        var outstandingInvoices = allInvoices.Where(i => i.OutstandingAmount > 0).ToList();

        var ledgerOpeningBalancesQuery = _db.AccountOpeningBalances.AsNoTracking()
            .Where(ob => ob.AccountId == clientId);
        if (!string.IsNullOrWhiteSpace(query.CompanyId))
            ledgerOpeningBalancesQuery = ledgerOpeningBalancesQuery.Where(ob => ob.CompanyId == query.CompanyId);
        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            ledgerOpeningBalancesQuery = ledgerOpeningBalancesQuery.Where(ob => ob.FinancialYearId == query.FinancialYearId);

        var openingBalances = (await ledgerOpeningBalancesQuery.ToListAsync(ct))
            .Select(ob => new LedgerOpeningBalanceInfoDto
            {
                Id = ob.Id,
                BranchId = ob.BranchId,
                FinancialYearId = ob.FinancialYearId,
                OpeningBalance = ob.OpeningBalance,
                DrCr = ob.DrCr,
                EffectiveDate = FormatIso(ob.EffectiveDate)
            }).ToList();

        var billMap = allInvoices.ToDictionary(i => i.Id, StringComparer.OrdinalIgnoreCase);
        var receipts = ctx.Receipts
            .Where(r => string.Equals(r.ClientId, clientId, StringComparison.OrdinalIgnoreCase))
            .Select(r => MapReceiptRow(r, ctx.Allocations, billMap, ctx.ClientLookup))
            .OrderByDescending(r => r.ReceiptDate, StringComparer.Ordinal)
            .ToList();

        var followUps = ctx.FollowUps
            .Where(fu => string.Equals(fu.ClientId, clientId, StringComparison.OrdinalIgnoreCase))
            .Select(fu => MapFollowUpDto(fu, ctx, asOnDate, includeDetails: false))
            .OrderByDescending(fu => fu.FollowUpDate, StringComparer.Ordinal)
            .ToList();

        return new ClientOutstandingDetailsResponseDto
        {
            AsOnDate = FormatIso(asOnDate),
            Client = clientProfile,
            Summary = summaryRow,
            OutstandingInvoices = outstandingInvoices,
            AllInvoices = allInvoices,
            Receipts = receipts,
            FollowUps = followUps,
            AgeingDistribution = CalculateAgeingBuckets(outstandingInvoices, null),
            LedgerOpeningBalances = openingBalances
        };
    }

    public async Task<AgeingReportResponseDto> GetAgeingReportAsync(AgeingReportQuery query, CancellationToken ct = default)
    {
        var asOnDate = ParseDateOrToday(query.AsOnDate);
        var basis = string.Equals(query.AgeingBasis, "Invoice Date", StringComparison.OrdinalIgnoreCase) ? "Invoice Date" : "Due Date";
        AgeingRanges? customRanges = null;
        if (query.D1End.HasValue || query.D2End.HasValue || query.D3End.HasValue)
        {
            var d1 = query.D1End ?? 30;
            var d2 = query.D2End ?? 60;
            var d3 = query.D3End ?? 90;
            if (d1 != 30 || d2 != 60 || d3 != 90)
            {
                customRanges = new AgeingRanges(Math.Max(1, d1), Math.Max(d1 + 1, d2), Math.Max(d2 + 1, d3));
            }
        }

        var ctx = await BuildScopedContextAsync(query.CompanyId, query.BranchId, query.FinancialYearId, asOnDate, basis, customRanges, ct);

        var filteredInvoices = ctx.EvaluatedInvoices.Where(inv =>
        {
            if (!inv.IsActiveReceivable || inv.OutstandingAmount <= 0) return false;
            if (!string.IsNullOrWhiteSpace(query.ClientId) && !string.Equals(inv.ClientId, query.ClientId, StringComparison.OrdinalIgnoreCase)) return false;
            if (!string.IsNullOrWhiteSpace(query.MediaType) && !string.Equals(query.MediaType, "All", StringComparison.OrdinalIgnoreCase) && !string.Equals(inv.MediaType, query.MediaType, StringComparison.OrdinalIgnoreCase)) return false;
            if (!string.IsNullOrWhiteSpace(query.StateId) && !MatchesState(inv.StateId, inv.StateName, query.StateId)) return false;
            if (query.MinOutstanding.HasValue && inv.OutstandingAmount < query.MinOutstanding.Value) return false;
            if (!string.IsNullOrWhiteSpace(query.AgeingRange) && !string.Equals(query.AgeingRange, "all", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(query.AgeingRange, "overdue", StringComparison.OrdinalIgnoreCase))
                {
                    if (!inv.IsOverdue) return false;
                }
                else if (!string.Equals(inv.AgeingBucket, query.AgeingRange, StringComparison.OrdinalIgnoreCase))
                {
                    return false;
                }
            }
            return true;
        }).ToList();

        var filteredCtx = ctx.WithEvaluatedInvoices(filteredInvoices);
        var clientRows = BuildClientSummaryRows(filteredCtx, includeSettled: false)
            .OrderByDescending(c => c.OutstandingAmount)
            .ToList();

        var ageingSummary = CalculateAgeingBuckets(filteredInvoices, customRanges);
        long totalOverdueP = filteredInvoices.Where(i => i.IsOverdue).Sum(i => ToPaise(i.OutstandingAmount));

        return new AgeingReportResponseDto
        {
            AsOnDate = FormatIso(asOnDate),
            AgeingBasis = basis,
            IsHistoricalDate = asOnDate < DateOnly.FromDateTime(DateTime.Today),
            ClientRows = clientRows,
            InvoiceRows = filteredInvoices.OrderByDescending(i => i.OverdueDays).ToList(),
            AgeingSummary = ageingSummary,
            Totals = new AgeingReportTotalsDto
            {
                TotalOutstanding = ageingSummary.TotalOutstanding,
                TotalOverdue = FromPaise(totalOverdueP),
                ClientCount = clientRows.Count,
                InvoiceCount = filteredInvoices.Count,
                Buckets = ageingSummary.Buckets.ToDictionary(b => b.Key, b => b.Amount)
            }
        };
    }

    public async Task<byte[]> ExportAgeingReportCsvAsync(AgeingReportQuery query, string mode, CancellationToken ct = default)
    {
        var report = await GetAgeingReportAsync(query, ct);
        var sb = new StringBuilder();
        var isInvoice = string.Equals(mode, "invoice", StringComparison.OrdinalIgnoreCase);

        if (isInvoice)
        {
            var daysCol = string.Equals(report.AgeingBasis, "Invoice Date", StringComparison.OrdinalIgnoreCase)
                ? "Invoice Age (Days)" : "Overdue Days";
            sb.AppendLine($"Client Name,Invoice Number,Invoice Date,Due Date,Branch,Media,Outstanding Amount,{daysCol},Ageing Bucket");
            foreach (var inv in report.InvoiceRows)
            {
                sb.Append(Esc(inv.ClientName)).Append(',')
                  .Append(Esc(inv.BillNumber)).Append(',')
                  .Append(Esc(FormatDmy(inv.BillDate))).Append(',')
                  .Append(Esc(string.IsNullOrEmpty(inv.DueDate) ? "Not Available" : FormatDmy(inv.DueDate))).Append(',')
                  .Append(Esc(inv.BranchId)).Append(',')
                  .Append(Esc(inv.MediaType)).Append(',')
                  .Append(FmtAmt(inv.OutstandingAmount)).Append(',')
                  .Append(inv.OverdueDays.ToString(CultureInfo.InvariantCulture)).Append(',')
                  .Append(Esc(inv.AgeingBucket))
                  .AppendLine();
            }
        }
        else
        {
            sb.AppendLine("Client Code,Client Name,Branch,Not Due / Due Today,1-30 Days,31-60 Days,61-90 Days,Above 90 Days,Unknown Due Date,Total Outstanding,Total Overdue");
            foreach (var c in report.ClientRows)
            {
                sb.Append(Esc(c.ClientCode)).Append(',')
                  .Append(Esc(c.ClientName)).Append(',')
                  .Append(Esc(c.BranchId)).Append(',')
                  .Append(FmtAmt(c.Buckets.GetValueOrDefault("not_due"))).Append(',')
                  .Append(FmtAmt(c.Buckets.GetValueOrDefault("1_30"))).Append(',')
                  .Append(FmtAmt(c.Buckets.GetValueOrDefault("31_60"))).Append(',')
                  .Append(FmtAmt(c.Buckets.GetValueOrDefault("61_90"))).Append(',')
                  .Append(FmtAmt(c.Buckets.GetValueOrDefault("above_90"))).Append(',')
                  .Append(FmtAmt(c.Buckets.GetValueOrDefault("unknown"))).Append(',')
                  .Append(FmtAmt(c.OutstandingAmount)).Append(',')
                  .Append(FmtAmt(c.OverdueAmount))
                  .AppendLine();
            }
        }

        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    public async Task<FollowUpListResponseDto> GetFollowUpsAsync(FollowUpListQuery query, CancellationToken ct = default)
    {
        var refDate = ParseDateOrToday(query.ReferenceDate);
        var ctx = await BuildScopedContextAsync(query.CompanyId, query.BranchId, query.FinancialYearId, refDate, "Due Date", null, ct);

        var dateFrom = TryParseDate(query.DateFrom);
        var dateTo = TryParseDate(query.DateTo);
        var q = query.Search?.Trim().ToLowerInvariant() ?? string.Empty;

        var rows = ctx.FollowUps
            .Where(fu => string.IsNullOrWhiteSpace(query.ClientId) || string.Equals(fu.ClientId, query.ClientId, StringComparison.OrdinalIgnoreCase))
            .Where(fu => string.IsNullOrWhiteSpace(query.AssignedUserId) || string.Equals(fu.AssignedUserId, query.AssignedUserId, StringComparison.OrdinalIgnoreCase))
            .Where(fu => string.IsNullOrWhiteSpace(query.Priority) || string.Equals(query.Priority, "all", StringComparison.OrdinalIgnoreCase) || string.Equals(fu.Priority, query.Priority, StringComparison.OrdinalIgnoreCase))
            .Where(fu => !dateFrom.HasValue || fu.FollowUpDate >= dateFrom.Value)
            .Where(fu => !dateTo.HasValue || fu.FollowUpDate <= dateTo.Value)
            .Select(fu => MapFollowUpDto(fu, ctx, refDate, includeDetails: false))
            .Where(fu =>
            {
                if (string.IsNullOrWhiteSpace(query.Status) || string.Equals(query.Status, "all", StringComparison.OrdinalIgnoreCase)) return true;
                if (string.Equals(query.Status, "Overdue", StringComparison.OrdinalIgnoreCase)) return fu.DisplayState.IsOverdue;
                if (string.Equals(query.Status, "Due Today", StringComparison.OrdinalIgnoreCase)) return fu.DisplayState.IsDueToday;
                if (string.Equals(query.Status, "Upcoming", StringComparison.OrdinalIgnoreCase)) return string.Equals(fu.DisplayState.Category, "Upcoming", StringComparison.OrdinalIgnoreCase);
                return string.Equals(fu.Status, query.Status, StringComparison.OrdinalIgnoreCase);
            })
            .Where(fu =>
            {
                if (string.IsNullOrEmpty(q)) return true;
                return fu.Id.ToLowerInvariant().Contains(q)
                    || fu.ClientName.ToLowerInvariant().Contains(q)
                    || fu.ClientCode.ToLowerInvariant().Contains(q)
                    || fu.ContactPersonSnapshot.ToLowerInvariant().Contains(q)
                    || fu.DiscussionNotes.ToLowerInvariant().Contains(q);
            })
            .OrderBy(fu => fu.FollowUpDate, StringComparer.Ordinal)
            .ToList();

        int dueToday = 0, overdue = 0, upcoming = 0, completed = 0;
        long promisedPaise = 0;
        foreach (var fu in rows)
        {
            switch (fu.DisplayState.Category)
            {
                case "Due Today": dueToday++; break;
                case "Overdue": overdue++; break;
                case "Upcoming": upcoming++; break;
                case "Completed": completed++; break;
            }
            if (!string.Equals(fu.Status, "Completed", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(fu.Status, "Cancelled", StringComparison.OrdinalIgnoreCase) &&
                fu.PromisedPaymentAmount > 0)
            {
                promisedPaise += ToPaise(fu.PromisedPaymentAmount);
            }
        }

        return new FollowUpListResponseDto
        {
            Rows = rows,
            Summary = new FollowUpListSummaryDto
            {
                DueToday = dueToday,
                Overdue = overdue,
                Upcoming = upcoming,
                Completed = completed,
                PromisedPaymentAmount = FromPaise(promisedPaise),
                Total = rows.Count
            }
        };
    }

    public async Task<CollectionFollowUpDto> GetFollowUpByIdAsync(string id, string? companyId, string? referenceDate, CancellationToken ct = default)
    {
        var query = _db.CollectionFollowUps
            .AsNoTracking()
            .Include(f => f.Activities)
            .Where(f => f.Id == id);
        if (!string.IsNullOrWhiteSpace(companyId))
            query = query.Where(f => f.CompanyId == companyId);

        var entity = await query.FirstOrDefaultAsync(ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "FOLLOW_UP_NOT_FOUND", $"Follow-up '{id}' was not found.");

        var refDate = ParseDateOrToday(referenceDate);
        var ctx = await BuildScopedContextAsync(entity.CompanyId, "ALL", null, refDate, "Due Date", null, ct);
        return MapFollowUpDto(entity, ctx, refDate, includeDetails: true);
    }

    public async Task<CollectionFollowUpDto> CreateFollowUpAsync(
        SaveCollectionFollowUpRequestDto request, string actor, string? actorId, string? actorFullName, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.CompanyId))
            throw new AppException(StatusCodes.Status400BadRequest, "COMPANY_REQUIRED", "Company ID is required.");

        var ctx = await BuildScopedContextAsync(request.CompanyId, "ALL", request.FinancialYearId, DateOnly.FromDateTime(DateTime.Today), "Due Date", null, ct);
        if (!ctx.ClientLookup.TryGetValue(request.ClientId, out var client))
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_CLIENT", "Selected client is invalid or belongs to another company.");

        var followUpDate = TryParseDate(request.FollowUpDate)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE", "Follow-up Date is required.");

        var promised = request.PromisedPaymentAmount ?? 0m;
        if (promised < 0)
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_AMOUNT", "Promised Payment Amount cannot be negative.");

        DateOnly? promisedDate = TryParseDate(request.PromisedPaymentDate);
        if (promised > 0 && !promisedDate.HasValue)
            throw new AppException(StatusCodes.Status400BadRequest, "PROMISED_DATE_REQUIRED", "Promised Payment Date is required when entering a promised payment amount.");

        var invoiceIds = (request.InvoiceIds ?? []).Where(x => !string.IsNullOrWhiteSpace(x)).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var invLookup = ctx.EvaluatedInvoices.ToDictionary(i => i.Id, StringComparer.OrdinalIgnoreCase);
        foreach (var invId in invoiceIds)
        {
            if (!invLookup.TryGetValue(invId, out var inv) || !string.Equals(inv.ClientId, request.ClientId, StringComparison.OrdinalIgnoreCase))
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_INVOICE", "All linked invoices must belong to the selected client in the active company.");
        }

        var executors = await GetAuthorizedExecutorsAsync(request.CompanyId, actorId, actorFullName ?? actor, ct);
        var assigneeName = !string.IsNullOrWhiteSpace(request.AssignedUserName)
            ? request.AssignedUserName.Trim()
            : executors.FirstOrDefault(e => string.Equals(e.Id, request.AssignedUserId, StringComparison.OrdinalIgnoreCase))?.Name ?? actor;

        var defaultBranch = await _db.Branches.AsNoTracking()
            .Where(b => b.CompanyId == request.CompanyId && b.IsActive)
            .OrderByDescending(b => b.IsDefault)
            .FirstOrDefaultAsync(ct);

        var branchId = !string.IsNullOrWhiteSpace(request.BranchId) && !IsAllBranches(request.BranchId)
            ? request.BranchId.Trim()
            : !string.IsNullOrWhiteSpace(client.BranchId)
                ? client.BranchId
                : defaultBranch?.LegacyBranchKey ?? defaultBranch?.Code ?? defaultBranch?.Id ?? "HO";

        var method = NormalizeOption(request.FollowUpMethod, ValidFollowUpMethods, "Phone Call");
        var priority = NormalizeOption(request.Priority, ValidFollowUpPriorities, "Medium");
        var status = NormalizeOption(request.Status, ValidFollowUpStatuses, "Scheduled");
        var nowUtc = DateTime.UtcNow;

        var entity = new CollectionFollowUp
        {
            Id = GenerateId("FU"),
            CompanyId = request.CompanyId,
            BranchId = branchId,
            FinancialYearId = request.FinancialYearId,
            ClientId = request.ClientId,
            InvoiceIdsJson = JsonSerializer.Serialize(invoiceIds),
            AssignedUserId = request.AssignedUserId.Trim(),
            AssignedUserName = assigneeName,
            FollowUpDate = followUpDate,
            FollowUpTime = string.IsNullOrWhiteSpace(request.FollowUpTime) ? "11:00" : request.FollowUpTime.Trim(),
            FollowUpMethod = method,
            Priority = priority,
            Status = status,
            ContactPersonSnapshot = (request.ContactPersonSnapshot ?? client.PersonName ?? string.Empty).Trim(),
            ContactNumberSnapshot = (request.ContactNumberSnapshot ?? client.Mobile ?? client.Phone ?? string.Empty).Trim(),
            DiscussionNotes = (request.DiscussionNotes ?? string.Empty).Trim(),
            PromisedPaymentAmount = RoundCurrency(promised),
            PromisedPaymentDate = promisedDate,
            NextFollowUpDate = TryParseDate(request.NextFollowUpDate),
            NextFollowUpDateRaw = string.IsNullOrWhiteSpace(request.NextFollowUpDate) ? null : request.NextFollowUpDate.Trim(),
            PreviousScheduledDatesJson = "[]",
            Remarks = (request.Remarks ?? string.Empty).Trim(),
            CreatedBy = actor,
            CreatedAtUtc = nowUtc,
            UpdatedBy = actor,
            UpdatedAtUtc = nowUtc,
            CompletedBy = status == "Completed" ? actor : null,
            CompletedAtUtc = status == "Completed" ? nowUtc : null
        };

        var activityType = status switch
        {
            "Payment Promised" => "Payment Promised",
            "Contacted" => "Client Contacted",
            _ => "Follow-up Created"
        };

        entity.Activities.Add(new FollowUpActivity
        {
            Id = GenerateId("FUA"),
            FollowUpId = entity.Id,
            ActivityType = activityType,
            PreviousStatus = string.Empty,
            NewStatus = status,
            NewFollowUpDate = followUpDate,
            Notes = string.IsNullOrWhiteSpace(entity.DiscussionNotes)
                ? $"Scheduled {method} follow-up with {(string.IsNullOrEmpty(entity.ContactPersonSnapshot) ? client.Name : entity.ContactPersonSnapshot)}."
                : entity.DiscussionNotes,
            PerformedBy = actor,
            PerformedAtUtc = nowUtc
        });

        _db.CollectionFollowUps.Add(entity);
        await _db.SaveChangesAsync(ct);

        return await GetFollowUpByIdAsync(entity.Id, entity.CompanyId, null, ct);
    }

    public async Task<CollectionFollowUpDto> UpdateFollowUpAsync(string id, SaveCollectionFollowUpRequestDto request, string actor, CancellationToken ct = default)
    {
        var entity = await _db.CollectionFollowUps
            .Include(f => f.Activities)
            .FirstOrDefaultAsync(f => f.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "FOLLOW_UP_NOT_FOUND", $"Follow-up '{id}' was not found.");

        if (string.Equals(entity.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
            throw new AppException(StatusCodes.Status409Conflict, "FOLLOW_UP_CANCELLED", "Cancelled follow-ups cannot be edited.");

        var ctx = await BuildScopedContextAsync(entity.CompanyId, "ALL", entity.FinancialYearId, DateOnly.FromDateTime(DateTime.Today), "Due Date", null, ct);
        var nextClientId = string.IsNullOrWhiteSpace(request.ClientId) ? entity.ClientId : request.ClientId.Trim();
        var invoiceIds = request.InvoiceIds != null
            ? request.InvoiceIds.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct(StringComparer.OrdinalIgnoreCase).ToList()
            : ParseStringList(entity.InvoiceIdsJson);

        var invLookup = ctx.EvaluatedInvoices.ToDictionary(i => i.Id, StringComparer.OrdinalIgnoreCase);
        foreach (var invId in invoiceIds)
        {
            if (!invLookup.TryGetValue(invId, out var inv) || !string.Equals(inv.ClientId, nextClientId, StringComparison.OrdinalIgnoreCase))
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_INVOICE", "Linked invoices must belong strictly to the selected client.");
        }

        var promised = request.PromisedPaymentAmount ?? entity.PromisedPaymentAmount;
        if (promised < 0)
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_AMOUNT", "Promised Payment Amount cannot be negative.");

        var promisedDate = !string.IsNullOrWhiteSpace(request.PromisedPaymentDate)
            ? TryParseDate(request.PromisedPaymentDate)
            : entity.PromisedPaymentDate;

        if (promised > 0 && !promisedDate.HasValue)
            throw new AppException(StatusCodes.Status400BadRequest, "PROMISED_DATE_REQUIRED", "Promised Payment Date is required when entering a promised payment amount.");

        var prevStatus = entity.Status;
        var prevDate = entity.FollowUpDate;
        var nextStatus = !string.IsNullOrWhiteSpace(request.Status)
            ? NormalizeOption(request.Status, ValidFollowUpStatuses, entity.Status)
            : entity.Status;
        var nowUtc = DateTime.UtcNow;

        entity.ClientId = nextClientId;
        if (!string.IsNullOrWhiteSpace(request.BranchId) && !IsAllBranches(request.BranchId))
            entity.BranchId = request.BranchId.Trim();
        entity.InvoiceIdsJson = JsonSerializer.Serialize(invoiceIds);
        if (!string.IsNullOrWhiteSpace(request.AssignedUserId))
            entity.AssignedUserId = request.AssignedUserId.Trim();
        if (!string.IsNullOrWhiteSpace(request.AssignedUserName))
            entity.AssignedUserName = request.AssignedUserName.Trim();
        if (TryParseDate(request.FollowUpDate) is DateOnly parsedFollowUpDate)
            entity.FollowUpDate = parsedFollowUpDate;
        if (!string.IsNullOrWhiteSpace(request.FollowUpTime))
            entity.FollowUpTime = request.FollowUpTime.Trim();
        if (!string.IsNullOrWhiteSpace(request.FollowUpMethod))
            entity.FollowUpMethod = NormalizeOption(request.FollowUpMethod, ValidFollowUpMethods, entity.FollowUpMethod ?? "Phone Call");
        if (!string.IsNullOrWhiteSpace(request.Priority))
            entity.Priority = NormalizeOption(request.Priority, ValidFollowUpPriorities, entity.Priority);
        if (request.ContactPersonSnapshot != null)
            entity.ContactPersonSnapshot = request.ContactPersonSnapshot.Trim();
        if (request.ContactNumberSnapshot != null)
            entity.ContactNumberSnapshot = request.ContactNumberSnapshot.Trim();
        if (request.DiscussionNotes != null)
            entity.DiscussionNotes = request.DiscussionNotes.Trim();
        if (request.Remarks != null)
            entity.Remarks = request.Remarks.Trim();

        entity.PromisedPaymentAmount = RoundCurrency(promised);
        entity.PromisedPaymentDate = promisedDate;
        if (request.NextFollowUpDate != null)
        {
            entity.NextFollowUpDate = TryParseDate(request.NextFollowUpDate);
            entity.NextFollowUpDateRaw = string.IsNullOrWhiteSpace(request.NextFollowUpDate) ? null : request.NextFollowUpDate.Trim();
        }
        entity.Status = nextStatus;
        entity.UpdatedBy = actor;
        entity.UpdatedAtUtc = nowUtc;
        if (nextStatus == "Completed")
        {
            entity.CompletedBy ??= actor;
            entity.CompletedAtUtc ??= nowUtc;
        }

        var activityType = nextStatus != prevStatus
            ? nextStatus switch
            {
                "Payment Promised" => "Payment Promised",
                "Contacted" => "Client Contacted",
                "Completed" => "Follow-up Completed",
                _ => "Note Added"
            }
            : "Note Added";

        _db.FollowUpActivities.Add(new FollowUpActivity
        {
            Id = GenerateId("FUA"),
            FollowUpId = entity.Id,
            ActivityType = activityType,
            PreviousStatus = prevStatus,
            NewStatus = nextStatus,
            PreviousFollowUpDate = prevDate,
            NewFollowUpDate = entity.FollowUpDate,
            Notes = !string.IsNullOrWhiteSpace(request.ActivityNote)
                ? request.ActivityNote.Trim()
                : !string.IsNullOrWhiteSpace(request.DiscussionNotes)
                    ? request.DiscussionNotes.Trim()
                    : "Follow-up record updated.",
            PerformedBy = actor,
            PerformedAtUtc = nowUtc
        });

        await _db.SaveChangesAsync(ct);
        return await GetFollowUpByIdAsync(entity.Id, entity.CompanyId, null, ct);
    }

    public async Task<CollectionFollowUpDto> RescheduleFollowUpAsync(string id, RescheduleFollowUpRequestDto request, string actor, CancellationToken ct = default)
    {
        var nextDate = TryParseDate(request.NextFollowUpDate)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DATE", "Please choose a valid Follow-up Date to reschedule.");

        var entity = await _db.CollectionFollowUps.FirstOrDefaultAsync(f => f.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "FOLLOW_UP_NOT_FOUND", $"Follow-up '{id}' was not found.");

        if (entity.Status is "Completed" or "Cancelled")
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_STATE", $"Cannot reschedule a {entity.Status} follow-up.");

        var prevDates = ParseStringList(entity.PreviousScheduledDatesJson);
        prevDates.Add(FormatIso(entity.FollowUpDate));
        var prevDate = entity.FollowUpDate;
        var prevStatus = entity.Status;
        var nowUtc = DateTime.UtcNow;

        entity.FollowUpDate = nextDate;
        if (!string.IsNullOrWhiteSpace(request.NextFollowUpTime))
            entity.FollowUpTime = request.NextFollowUpTime.Trim();
        entity.Status = "Rescheduled";
        entity.PreviousScheduledDatesJson = JsonSerializer.Serialize(prevDates);
        entity.UpdatedBy = actor;
        entity.UpdatedAtUtc = nowUtc;

        _db.FollowUpActivities.Add(new FollowUpActivity
        {
            Id = GenerateId("FUA"),
            FollowUpId = entity.Id,
            ActivityType = "Follow-up Rescheduled",
            PreviousStatus = prevStatus,
            NewStatus = "Rescheduled",
            PreviousFollowUpDate = prevDate,
            NewFollowUpDate = nextDate,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? $"Rescheduled from {FormatIso(prevDate)} to {FormatIso(nextDate)}."
                : request.Notes.Trim(),
            PerformedBy = actor,
            PerformedAtUtc = nowUtc
        });

        await _db.SaveChangesAsync(ct);
        return await GetFollowUpByIdAsync(entity.Id, entity.CompanyId, null, ct);
    }

    public async Task<CollectionFollowUpDto> CompleteFollowUpAsync(string id, CompleteFollowUpRequestDto request, string actor, CancellationToken ct = default)
    {
        var entity = await _db.CollectionFollowUps.FirstOrDefaultAsync(f => f.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "FOLLOW_UP_NOT_FOUND", $"Follow-up '{id}' was not found.");

        if (string.Equals(entity.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_STATE", "Cannot complete a cancelled follow-up.");

        var prevStatus = entity.Status;
        var nowUtc = DateTime.UtcNow;
        entity.Status = "Completed";
        entity.CompletedBy = actor;
        entity.CompletedAtUtc = nowUtc;
        entity.UpdatedBy = actor;
        entity.UpdatedAtUtc = nowUtc;

        _db.FollowUpActivities.Add(new FollowUpActivity
        {
            Id = GenerateId("FUA"),
            FollowUpId = entity.Id,
            ActivityType = "Follow-up Completed",
            PreviousStatus = prevStatus,
            NewStatus = "Completed",
            PreviousFollowUpDate = entity.FollowUpDate,
            NewFollowUpDate = entity.FollowUpDate,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? "Follow-up marked as completed." : request.Notes.Trim(),
            PerformedBy = actor,
            PerformedAtUtc = nowUtc
        });

        await _db.SaveChangesAsync(ct);
        return await GetFollowUpByIdAsync(entity.Id, entity.CompanyId, null, ct);
    }

    public async Task<CollectionFollowUpDto> CancelFollowUpAsync(string id, CancelFollowUpRequestDto request, string actor, CancellationToken ct = default)
    {
        var entity = await _db.CollectionFollowUps.FirstOrDefaultAsync(f => f.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "FOLLOW_UP_NOT_FOUND", $"Follow-up '{id}' was not found.");

        if (string.Equals(entity.Status, "Completed", StringComparison.OrdinalIgnoreCase))
            throw new AppException(StatusCodes.Status409Conflict, "INVALID_STATE", "Cannot cancel a completed follow-up.");

        var prevStatus = entity.Status;
        var reason = string.IsNullOrWhiteSpace(request.Reason) ? "Cancelled by user." : request.Reason.Trim();
        var nowUtc = DateTime.UtcNow;
        entity.Status = "Cancelled";
        entity.CancelledAtUtc = nowUtc;
        entity.CancellationReason = reason;
        entity.UpdatedBy = actor;
        entity.UpdatedAtUtc = nowUtc;

        _db.FollowUpActivities.Add(new FollowUpActivity
        {
            Id = GenerateId("FUA"),
            FollowUpId = entity.Id,
            ActivityType = "Follow-up Cancelled",
            PreviousStatus = prevStatus,
            NewStatus = "Cancelled",
            PreviousFollowUpDate = entity.FollowUpDate,
            NewFollowUpDate = entity.FollowUpDate,
            Notes = reason,
            PerformedBy = actor,
            PerformedAtUtc = nowUtc
        });

        await _db.SaveChangesAsync(ct);
        return await GetFollowUpByIdAsync(entity.Id, entity.CompanyId, null, ct);
    }

    public async Task<CollectionFollowUpDto> AddFollowUpActivityAsync(string id, AddFollowUpActivityRequestDto request, string actor, CancellationToken ct = default)
    {
        var entity = await _db.CollectionFollowUps.FirstOrDefaultAsync(f => f.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "FOLLOW_UP_NOT_FOUND", $"Follow-up '{id}' was not found.");

        var prevStatus = entity.Status;
        var nextStatus = !string.IsNullOrWhiteSpace(request.NewStatus) && ValidFollowUpStatuses.Contains(request.NewStatus, StringComparer.OrdinalIgnoreCase)
            ? NormalizeOption(request.NewStatus, ValidFollowUpStatuses, entity.Status)
            : entity.Status;
        var nowUtc = DateTime.UtcNow;

        if (!string.Equals(nextStatus, prevStatus, StringComparison.OrdinalIgnoreCase))
        {
            entity.Status = nextStatus;
            if (nextStatus == "Completed")
            {
                entity.CompletedBy ??= actor;
                entity.CompletedAtUtc ??= nowUtc;
            }
        }
        entity.UpdatedBy = actor;
        entity.UpdatedAtUtc = nowUtc;

        _db.FollowUpActivities.Add(new FollowUpActivity
        {
            Id = GenerateId("FUA"),
            FollowUpId = entity.Id,
            ActivityType = string.IsNullOrWhiteSpace(request.ActivityType) ? "Note Added" : request.ActivityType.Trim(),
            PreviousStatus = prevStatus,
            NewStatus = nextStatus,
            PreviousFollowUpDate = entity.FollowUpDate,
            NewFollowUpDate = entity.FollowUpDate,
            Notes = (request.Notes ?? string.Empty).Trim(),
            PerformedBy = actor,
            PerformedAtUtc = nowUtc
        });

        await _db.SaveChangesAsync(ct);
        return await GetFollowUpByIdAsync(entity.Id, entity.CompanyId, null, ct);
    }

    public async Task<CollectionHistoryResponseDto> GetCollectionHistoryAsync(CollectionHistoryQuery query, CancellationToken ct = default)
    {
        var ctx = await BuildScopedContextAsync(query.CompanyId, query.BranchId, null, DateOnly.FromDateTime(DateTime.Today), "Due Date", null, ct);
        var billMap = ctx.EvaluatedInvoices.ToDictionary(i => i.Id, StringComparer.OrdinalIgnoreCase);

        var dateFrom = TryParseDate(query.DateFrom);
        var dateTo = TryParseDate(query.DateTo);
        var receiptSearch = query.ReceiptNumber?.Trim().ToLowerInvariant() ?? string.Empty;
        var invoiceSearch = query.InvoiceNumber?.Trim().ToLowerInvariant() ?? string.Empty;

        var rows = ctx.Receipts
            .Where(r => string.IsNullOrWhiteSpace(query.ClientId) || string.Equals(r.ClientId, query.ClientId, StringComparison.OrdinalIgnoreCase))
            .Select(r => MapReceiptRow(r, ctx.Allocations, billMap, ctx.ClientLookup))
            .Where(r => !dateFrom.HasValue || TryParseDate(r.ReceiptDate) >= dateFrom.Value)
            .Where(r => !dateTo.HasValue || TryParseDate(r.ReceiptDate) <= dateTo.Value)
            .Where(r => string.IsNullOrEmpty(receiptSearch) || r.ReceiptNumber.ToLowerInvariant().Contains(receiptSearch))
            .Where(r => string.IsNullOrEmpty(invoiceSearch) || r.InvoiceNumbersLabel.ToLowerInvariant().Contains(invoiceSearch))
            .Where(r => string.IsNullOrWhiteSpace(query.PaymentMethod) || string.Equals(query.PaymentMethod, "all", StringComparison.OrdinalIgnoreCase) || string.Equals(r.PaymentMethod, query.PaymentMethod, StringComparison.OrdinalIgnoreCase))
            .Where(r => string.IsNullOrWhiteSpace(query.Status) || string.Equals(query.Status, "all", StringComparison.OrdinalIgnoreCase) || string.Equals(r.Status, query.Status, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(r => r.ReceiptDate, StringComparer.Ordinal)
            .ToList();

        long totalCollectedP = 0, allocatedP = 0, unallocatedP = 0, reversedP = 0;
        foreach (var r in rows)
        {
            if (r.Status is not ("Draft" or "Cancelled" or "Reversed"))
            {
                totalCollectedP += ToPaise(r.ReceiptAmount);
                allocatedP += ToPaise(r.AllocatedAmount);
                unallocatedP += ToPaise(r.UnallocatedAmount);
            }
            else if (string.Equals(r.Status, "Reversed", StringComparison.OrdinalIgnoreCase))
            {
                reversedP += ToPaise(r.ReceiptAmount);
            }
        }

        return new CollectionHistoryResponseDto
        {
            Rows = rows,
            Summary = new CollectionHistorySummaryDto
            {
                TotalCollections = FromPaise(totalCollectedP),
                ReceiptCount = rows.Count,
                AllocatedAmount = FromPaise(allocatedP),
                UnallocatedAmount = FromPaise(unallocatedP),
                ReversedAmount = FromPaise(reversedP)
            }
        };
    }

    public async Task<byte[]> ExportCollectionHistoryCsvAsync(CollectionHistoryQuery query, CancellationToken ct = default)
    {
        var history = await GetCollectionHistoryAsync(query, ct);
        var sb = new StringBuilder();
        sb.AppendLine("Receipt Number,Receipt Date,Client Code,Client Name,Branch,Payment Method,Transaction Ref,Receipt Amount,Allocated Amount,Unallocated Amount,Linked Invoices,Status");
        foreach (var r in history.Rows)
        {
            sb.Append(Esc(r.ReceiptNumber)).Append(',')
              .Append(Esc(FormatDmy(r.ReceiptDate))).Append(',')
              .Append(Esc(r.ClientCode)).Append(',')
              .Append(Esc(r.ClientName)).Append(',')
              .Append(Esc(r.BranchId)).Append(',')
              .Append(Esc(r.PaymentMethod)).Append(',')
              .Append(Esc(r.TransactionReference)).Append(',')
              .Append(FmtAmt(r.ReceiptAmount)).Append(',')
              .Append(FmtAmt(r.AllocatedAmount)).Append(',')
              .Append(FmtAmt(r.UnallocatedAmount)).Append(',')
              .Append(Esc(r.InvoiceNumbersLabel)).Append(',')
              .Append(Esc(r.Status))
              .AppendLine();
        }
        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    public async Task<List<RecoveryExecutorDto>> GetAuthorizedExecutorsAsync(
        string? companyId, string? currentUserId, string? currentUserName, CancellationToken ct = default)
    {
        var execQuery = _db.Executives.AsNoTracking().Where(e => e.IsActive);
        if (!string.IsNullOrWhiteSpace(companyId))
            execQuery = execQuery.Where(e => e.CompanyId == companyId);

        var list = (await execQuery.OrderBy(e => e.Name).ToListAsync(ct))
            .Select(e => new RecoveryExecutorDto
            {
                Id = e.Id,
                Name = e.Name,
                Role = "Media Executive",
                BranchId = e.BranchId
            })
            .ToList();

        if (!string.IsNullOrWhiteSpace(currentUserId) && !list.Any(e => string.Equals(e.Id, currentUserId, StringComparison.OrdinalIgnoreCase)))
        {
            list.Insert(0, new RecoveryExecutorDto
            {
                Id = currentUserId,
                Name = string.IsNullOrWhiteSpace(currentUserName) ? "Administrator" : currentUserName,
                Role = "Billing Administrator",
                BranchId = string.Empty
            });
        }
        return list;
    }

    public async Task<RecoveryLookupsResponseDto> GetReferenceLookupsAsync(string? companyId, CancellationToken ct = default)
    {
        var clientsMap = await BuildClientLookupAsync(companyId, ct);
        var states = await _db.States.AsNoTracking()
            .Where(s => s.IsActive)
            .OrderBy(s => s.Name)
            .Select(s => new RecoveryLookupItemDto { Id = s.Id, Code = s.Code, Name = s.Name })
            .ToListAsync(ct);

        var cities = await _db.Cities.AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Name)
            .Select(c => new RecoveryLookupItemDto { Id = c.Id, Code = c.Code, Name = c.Name, StateId = c.StateId })
            .ToListAsync(ct);

        var branchesQuery = _db.Branches.AsNoTracking().Where(b => b.IsActive);
        if (!string.IsNullOrWhiteSpace(companyId))
            branchesQuery = branchesQuery.Where(b => b.CompanyId == companyId);

        var branches = await branchesQuery
            .OrderByDescending(b => b.IsHeadOffice)
            .ThenBy(b => b.Name)
            .Select(b => new RecoveryBranchLookupDto { Id = b.Id, Code = b.Code, Name = b.Name, LegacyBranchKey = b.LegacyBranchKey })
            .ToListAsync(ct);

        return new RecoveryLookupsResponseDto
        {
            Clients = clientsMap.Values.OrderBy(c => c.Name, StringComparer.OrdinalIgnoreCase).ToList(),
            States = states,
            Cities = cities,
            Branches = branches
        };
    }

    // --- Internal Scoped Calculation Engine ---

    private async Task<ScopedRecoveryContext> BuildScopedContextAsync(
        string? companyId,
        string? branchId,
        string? financialYearId,
        DateOnly asOnDate,
        string ageingBasis,
        AgeingRanges? ageingRanges,
        CancellationToken ct)
    {
        var clientLookup = await BuildClientLookupAsync(companyId, ct);
        var states = await _db.States.AsNoTracking().ToListAsync(ct);
        var cities = await _db.Cities.AsNoTracking().ToListAsync(ct);
        var stateByName = states.GroupBy(s => s.Name, StringComparer.OrdinalIgnoreCase).ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);
        var cityByName = cities.GroupBy(c => c.Name, StringComparer.OrdinalIgnoreCase).ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

        // Intentionally do NOT filter bills by financialYearId so unpaid prior-FY receivables remain visible!
        var billsQuery = _db.ClientBills.AsNoTracking().AsQueryable();
        var receiptsQuery = _db.CashReceipts.AsNoTracking().AsQueryable();
        var followUpsQuery = _db.CollectionFollowUps.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(companyId))
        {
            billsQuery = billsQuery.Where(b => b.CompanyId == companyId);
            receiptsQuery = receiptsQuery.Where(r => r.CompanyId == companyId);
            followUpsQuery = followUpsQuery.Where(f => f.CompanyId == companyId);
        }

        if (!IsAllBranches(branchId))
        {
            billsQuery = billsQuery.Where(b => b.BranchId == branchId);
            receiptsQuery = receiptsQuery.Where(r => r.BranchId == branchId);
            followUpsQuery = followUpsQuery.Where(f => f.BranchId == branchId);
        }

        var bills = await billsQuery.ToListAsync(ct);
        var billIds = bills.Select(b => b.Id).ToList();
        var receipts = await receiptsQuery.ToListAsync(ct);
        var allocations = billIds.Count > 0
            ? await _db.ReceiptAllocations.AsNoTracking().Where(a => billIds.Contains(a.ClientBillId)).ToListAsync(ct)
            : [];
        var followUps = await followUpsQuery.ToListAsync(ct);

        var allocIndex = BuildEffectiveAllocationIndex(allocations, receipts, asOnDate);

        var evaluatedInvoices = bills.Select(bill =>
        {
            clientLookup.TryGetValue(bill.ClientId, out var client);
            var stateName = !string.IsNullOrWhiteSpace(bill.BillingState) ? bill.BillingState : client?.StateName ?? string.Empty;
            var cityName = !string.IsNullOrWhiteSpace(bill.City) ? bill.City : client?.CityName ?? string.Empty;
            var stateId = !string.IsNullOrWhiteSpace(client?.StateId)
                ? client!.StateId!
                : stateByName.TryGetValue(stateName, out var st) ? st.Id : string.Empty;
            var cityId = !string.IsNullOrWhiteSpace(client?.CityId)
                ? client!.CityId!
                : cityByName.TryGetValue(cityName, out var ctItem) ? ctItem.Id : string.Empty;

            return EvaluateInvoice(bill, client, stateId, stateName, cityId, cityName, financialYearId, asOnDate, ageingBasis, ageingRanges, allocIndex);
        }).ToList();

        return new ScopedRecoveryContext(
            asOnDate,
            clientLookup,
            receipts,
            allocations,
            allocIndex,
            evaluatedInvoices,
            followUps);
    }

    private async Task<Dictionary<string, RecoveryClientProfileDto>> BuildClientLookupAsync(string? companyId, CancellationToken ct)
    {
        var lookup = new Dictionary<string, RecoveryClientProfileDto>(StringComparer.OrdinalIgnoreCase);

        var states = await _db.States.AsNoTracking().ToListAsync(ct);
        var cities = await _db.Cities.AsNoTracking().ToListAsync(ct);
        var stateByName = states.GroupBy(s => s.Name, StringComparer.OrdinalIgnoreCase).ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);
        var cityByName = cities.GroupBy(c => c.Name, StringComparer.OrdinalIgnoreCase).ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

        var legacyClientsQuery = _db.Clients.AsNoTracking().AsQueryable();
        var accountsQuery = _db.AccountMasters.AsNoTracking().Where(a => a.AccountCategory == "Client");
        if (!string.IsNullOrWhiteSpace(companyId))
        {
            legacyClientsQuery = legacyClientsQuery.Where(c => c.CompanyId == companyId);
            accountsQuery = accountsQuery.Where(a => a.CompanyId == companyId);
        }

        foreach (var c in await legacyClientsQuery.ToListAsync(ct))
        {
            var cityName = c.City ?? string.Empty;
            lookup[c.Id] = new RecoveryClientProfileDto
            {
                Id = c.Id,
                Code = c.Id,
                Name = c.Name,
                BranchId = c.BranchId,
                CityName = cityName,
                CityId = cityByName.TryGetValue(cityName, out var ci) ? ci.Id : null,
                Gstin = c.Gstin,
                ClientCategory = "Client"
            };
        }

        foreach (var a in await accountsQuery.ToListAsync(ct))
        {
            var stateName = a.StateName ?? (lookup.TryGetValue(a.Id, out var prev) ? prev.StateName : null) ?? string.Empty;
            var cityName = a.CityName ?? (lookup.TryGetValue(a.Id, out var prev2) ? prev2.CityName : null) ?? string.Empty;
            lookup[a.Id] = new RecoveryClientProfileDto
            {
                Id = a.Id,
                Code = string.IsNullOrWhiteSpace(a.Code) ? a.Id : a.Code,
                Name = a.Name,
                BranchId = lookup.TryGetValue(a.Id, out var existing) ? existing.BranchId : null,
                Gstin = a.Gstin ?? (lookup.TryGetValue(a.Id, out var existing2) ? existing2.Gstin : null),
                StateName = stateName,
                StateId = stateByName.TryGetValue(stateName, out var st) ? st.Id : null,
                CityName = cityName,
                CityId = cityByName.TryGetValue(cityName, out var ci) ? ci.Id : null,
                ClientCategory = a.AccountCategory
            };
        }

        return lookup;
    }

    private static EffectiveAllocationIndex BuildEffectiveAllocationIndex(
        List<ReceiptAllocation> allocations,
        List<CashReceipt> receipts,
        DateOnly asOnDate)
    {
        var receiptMap = receipts.ToDictionary(r => r.Id, StringComparer.OrdinalIgnoreCase);
        var seenAllocIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var billReceiptPaise = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
        var receiptAllocatedPaise = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
        var billAllocRows = new Dictionary<string, List<RecoveryAllocationRowDto>>(StringComparer.OrdinalIgnoreCase);

        foreach (var alloc in allocations)
        {
            if (string.IsNullOrEmpty(alloc.ClientBillId)) continue;
            if (!string.IsNullOrEmpty(alloc.Id) && !seenAllocIds.Add(alloc.Id)) continue;

            if (alloc.IsReversed && (!alloc.ReversedAtUtc.HasValue || DateOnly.FromDateTime(alloc.ReversedAtUtc.Value) <= asOnDate))
                continue;

            CashReceipt? parentReceipt = null;
            if (!string.IsNullOrEmpty(alloc.ReceiptId) && receiptMap.TryGetValue(alloc.ReceiptId, out parentReceipt))
            {
                if (!IsReceiptValidOnDate(parentReceipt, asOnDate)) continue;
            }

            var effectiveDate = alloc.AllocationDate != default
                ? alloc.AllocationDate
                : parentReceipt?.TransactionDate ?? default;
            if (effectiveDate != default && effectiveDate > asOnDate) continue;

            var amtPaise = Math.Max(0, ToPaise(alloc.Amount));
            if (amtPaise == 0) continue;

            billReceiptPaise[alloc.ClientBillId] = billReceiptPaise.GetValueOrDefault(alloc.ClientBillId) + amtPaise;
            if (!string.IsNullOrEmpty(alloc.ReceiptId))
                receiptAllocatedPaise[alloc.ReceiptId] = receiptAllocatedPaise.GetValueOrDefault(alloc.ReceiptId) + amtPaise;

            if (!billAllocRows.TryGetValue(alloc.ClientBillId, out var list))
            {
                list = [];
                billAllocRows[alloc.ClientBillId] = list;
            }

            list.Add(new RecoveryAllocationRowDto
            {
                Id = alloc.Id,
                ReceiptId = alloc.ReceiptId,
                ClientBillId = alloc.ClientBillId,
                AllocationDate = FormatIso(alloc.AllocationDate),
                EffectiveDate = effectiveDate != default ? FormatIso(effectiveDate) : null,
                Amount = FromPaise(amtPaise),
                VoucherNo = parentReceipt?.VoucherNo ?? alloc.ReceiptId,
                PaymentMethod = parentReceipt?.PaymentMethod ?? "Cash / Bank",
                ReceiptStatus = parentReceipt?.Status ?? "Posted",
                IsReversed = alloc.IsReversed
            });
        }

        return new EffectiveAllocationIndex(billReceiptPaise, receiptAllocatedPaise, billAllocRows);
    }

    private static RecoveryInvoiceRowDto EvaluateInvoice(
        ClientBill bill,
        RecoveryClientProfileDto? client,
        string stateId,
        string stateName,
        string cityId,
        string cityName,
        string? financialYearId,
        DateOnly asOnDate,
        string ageingBasis,
        AgeingRanges? ageingRanges,
        EffectiveAllocationIndex allocIndex)
    {
        var grossTotal = bill.GrandTotal > 0 ? bill.GrandTotal : bill.TotalAmount;
        var netPaise = Math.Max(0, ToPaise(grossTotal));
        var netAmount = FromPaise(netPaise);
        var isActive = IsInvoiceActiveOnDate(bill, asOnDate);
        var billDateIso = FormatIso(bill.TransactionDate);
        var dueDateIso = bill.DueDate != default ? FormatIso(bill.DueDate) : null;
        var hasDueDate = bill.DueDate != default;

        var dto = new RecoveryInvoiceRowDto
        {
            Id = bill.Id,
            CompanyId = bill.CompanyId,
            BranchId = bill.BranchId,
            FinancialYearId = bill.FinancialYearId,
            ClientId = bill.ClientId,
            ClientName = !string.IsNullOrWhiteSpace(bill.BillToClient)
                ? bill.BillToClient
                : !string.IsNullOrWhiteSpace(client?.Name)
                    ? client!.Name
                    : !string.IsNullOrWhiteSpace(bill.ClientName)
                        ? bill.ClientName
                        : bill.ClientId,
            ClientCode = !string.IsNullOrWhiteSpace(client?.Code) ? client!.Code : bill.ClientId,
            ClientCategory = client?.ClientCategory ?? "Client",
            StateId = stateId,
            StateName = stateName,
            CityId = cityId,
            CityName = cityName,
            BillNumber = bill.BillNumber,
            MediaType = bill.MediaType,
            BillDate = billDateIso,
            TransactionDate = billDateIso,
            DueDate = dueDateIso,
            GrandTotal = netAmount,
            TotalAmount = netAmount,
            IsActiveReceivable = isActive,
            LifecycleStatus = isActive ? "Issued" : bill.LifecycleStatus,
            InvoiceAmount = netAmount,
            HasDueDate = hasDueDate,
            IsPriorFY = !string.IsNullOrWhiteSpace(financialYearId) &&
                        !string.IsNullOrWhiteSpace(bill.FinancialYearId) &&
                        !string.Equals(bill.FinancialYearId, financialYearId, StringComparison.OrdinalIgnoreCase)
        };

        if (!isActive)
        {
            dto.PaymentStatus = string.Equals(bill.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase) ? "Cancelled" : "Draft";
            dto.AgeingBucket = "not_due";
            return dto;
        }

        var receivedPaise = allocIndex.BillReceiptPaise.GetValueOrDefault(bill.Id);
        var rawBalancePaise = netPaise - receivedPaise;
        var reportablePaise = Math.Max(0, rawBalancePaise);
        var overpaymentPaise = rawBalancePaise < 0 ? Math.Abs(rawBalancePaise) : 0;

        var paymentStatus = "Unpaid";
        if (reportablePaise == 0 && netPaise > 0) paymentStatus = "Paid";
        else if (receivedPaise > 0 && reportablePaise > 0) paymentStatus = "Partially Paid";

        int? rawOverdue = string.Equals(ageingBasis, "Invoice Date", StringComparison.OrdinalIgnoreCase)
            ? Math.Max(0, asOnDate.DayNumber - bill.TransactionDate.DayNumber)
            : hasDueDate ? Math.Max(0, asOnDate.DayNumber - bill.DueDate.DayNumber) : null;

        int? dueDateOverdue = string.Equals(ageingBasis, "Due Date", StringComparison.OrdinalIgnoreCase)
            ? rawOverdue
            : hasDueDate ? Math.Max(0, asOnDate.DayNumber - bill.DueDate.DayNumber) : null;

        var isOverdue = reportablePaise > 0 && dueDateOverdue.HasValue && dueDateOverdue.Value > 0;
        var bucket = reportablePaise > 0
            ? ClassifyAgeingBucket(rawOverdue ?? 0, string.Equals(ageingBasis, "Due Date", StringComparison.OrdinalIgnoreCase) ? hasDueDate : true, ageingBasis, ageingRanges)
            : "not_due";

        var allocRows = allocIndex.BillAllocRows.GetValueOrDefault(bill.Id) ?? [];
        var lastReceiptDate = allocRows
            .Select(a => a.EffectiveDate)
            .Where(d => !string.IsNullOrEmpty(d))
            .OrderBy(d => d, StringComparer.Ordinal)
            .LastOrDefault();

        dto.ReceivedAmount = FromPaise(receivedPaise);
        dto.CreditAdjustments = 0m;
        dto.RawBalance = FromPaise(rawBalancePaise);
        dto.OutstandingAmount = FromPaise(reportablePaise);
        dto.OverpaymentCredit = FromPaise(overpaymentPaise);
        dto.PaymentStatus = paymentStatus;
        dto.IsOverdue = isOverdue;
        dto.OverdueDays = rawOverdue ?? 0;
        dto.DueDateOverdueDays = dueDateOverdue ?? 0;
        dto.AgeingBucket = bucket;
        dto.LastReceiptDate = lastReceiptDate;
        dto.Allocations = allocRows;

        return dto;
    }

    private static List<RecoveryClientSummaryDto> BuildClientSummaryRows(ScopedRecoveryContext ctx, bool includeSettled)
    {
        var clientInvsMap = ctx.EvaluatedInvoices
            .Where(i => i.IsActiveReceivable && (includeSettled || i.OutstandingAmount > 0))
            .GroupBy(i => i.ClientId, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.ToList(), StringComparer.OrdinalIgnoreCase);

        var allActiveByClient = ctx.EvaluatedInvoices
            .Where(i => i.IsActiveReceivable)
            .GroupBy(i => i.ClientId, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.ToList(), StringComparer.OrdinalIgnoreCase);

        var receiptsByClient = ctx.Receipts
            .Where(r => !string.IsNullOrEmpty(r.ClientId))
            .GroupBy(r => r.ClientId, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.ToList(), StringComparer.OrdinalIgnoreCase);

        var nextFollowUpMap = new Dictionary<string, CollectionFollowUp>(StringComparer.OrdinalIgnoreCase);
        foreach (var fu in ctx.FollowUps)
        {
            if (fu.Status is "Completed" or "Cancelled") continue;
            if (!nextFollowUpMap.TryGetValue(fu.ClientId, out var cur) || fu.FollowUpDate < cur.FollowUpDate)
                nextFollowUpMap[fu.ClientId] = fu;
        }

        var clientIds = new HashSet<string>(clientInvsMap.Keys, StringComparer.OrdinalIgnoreCase);
        if (includeSettled)
        {
            foreach (var key in ctx.ClientLookup.Keys) clientIds.Add(key);
        }

        var rows = new List<RecoveryClientSummaryDto>();
        foreach (var clientId in clientIds)
        {
            var invs = clientInvsMap.GetValueOrDefault(clientId) ?? [];
            var allActive = allActiveByClient.GetValueOrDefault(clientId) ?? [];
            var clientReceipts = receiptsByClient.GetValueOrDefault(clientId) ?? [];
            ctx.ClientLookup.TryGetValue(clientId, out var client);

            var metricsInvs = includeSettled ? allActive : invs;
            long totalBilledP = 0, totalReceivedP = 0, outstandingP = 0, overdueP = 0, overpaymentP = 0;
            int outCount = 0;
            var bucketPaise = new Dictionary<string, long>(StringComparer.Ordinal)
            {
                ["not_due"] = 0, ["1_30"] = 0, ["31_60"] = 0, ["61_90"] = 0, ["above_90"] = 0, ["unknown"] = 0
            };
            RecoveryInvoiceRowDto? oldestUnpaid = null;
            string? lastPaymentDate = null;

            foreach (var inv in metricsInvs)
            {
                totalBilledP += ToPaise(inv.InvoiceAmount);
                totalReceivedP += ToPaise(inv.ReceivedAmount);
                overpaymentP += ToPaise(inv.OverpaymentCredit);
                if (!string.IsNullOrEmpty(inv.LastReceiptDate) &&
                    (lastPaymentDate == null || string.Compare(inv.LastReceiptDate, lastPaymentDate, StringComparison.Ordinal) > 0))
                {
                    lastPaymentDate = inv.LastReceiptDate;
                }

                var outP = ToPaise(inv.OutstandingAmount);
                if (outP > 0)
                {
                    outCount++;
                    outstandingP += outP;
                    if (inv.IsOverdue) overdueP += outP;
                    var bKey = bucketPaise.ContainsKey(inv.AgeingBucket) ? inv.AgeingBucket : "unknown";
                    bucketPaise[bKey] += outP;

                    if (oldestUnpaid == null || string.Compare(inv.BillDate, oldestUnpaid.BillDate, StringComparison.Ordinal) < 0)
                        oldestUnpaid = inv;
                }
            }

            if (!includeSettled && outstandingP <= 0) continue;

            long unappliedAdvanceP = 0;
            foreach (var rcpt in clientReceipts)
            {
                if (!IsReceiptValidOnDate(rcpt, ctx.AsOnDate)) continue;
                var txIso = FormatIso(rcpt.TransactionDate);
                if (lastPaymentDate == null || string.Compare(txIso, lastPaymentDate, StringComparison.Ordinal) > 0)
                    lastPaymentDate = txIso;

                var rcptP = Math.Max(0, ToPaise(rcpt.Amount));
                var allocP = ctx.AllocIndex.ReceiptAllocatedPaise.GetValueOrDefault(rcpt.Id);
                unappliedAdvanceP += Math.Max(0, rcptP - allocP);
            }

            var branchSource = invs.Count > 0 ? invs : allActive;
            var branches = branchSource.Select(i => i.BranchId).Where(b => !string.IsNullOrEmpty(b)).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            var primaryBranch = branches.FirstOrDefault() ?? client?.BranchId ?? "—";
            nextFollowUpMap.TryGetValue(clientId, out var nextFu);

            rows.Add(new RecoveryClientSummaryDto
            {
                ClientId = clientId,
                ClientCode = client?.Code ?? clientId,
                ClientName = client?.Name ?? invs.FirstOrDefault()?.ClientName ?? clientId,
                ContactPerson = client?.PersonName ?? "—",
                MobileNumber = client?.Mobile ?? client?.Phone ?? string.Empty,
                Email = client?.Email ?? string.Empty,
                Gstin = client?.Gstin ?? string.Empty,
                StateId = client?.StateId ?? invs.FirstOrDefault()?.StateId ?? string.Empty,
                StateName = client?.StateName ?? invs.FirstOrDefault()?.StateName ?? string.Empty,
                CityId = client?.CityId ?? invs.FirstOrDefault()?.CityId ?? string.Empty,
                CityName = client?.CityName ?? invs.FirstOrDefault()?.CityName ?? string.Empty,
                ClientCategory = client?.ClientCategory ?? "Client",
                BranchId = branches.Count > 1 ? "Multiple" : primaryBranch,
                Branches = branches,
                TotalInvoices = allActive.Count,
                OutstandingInvoiceCount = outCount,
                TotalBilled = FromPaise(totalBilledP),
                TotalReceived = FromPaise(totalReceivedP),
                TotalCreditAdjustments = 0m,
                OutstandingAmount = FromPaise(outstandingP),
                OverdueAmount = FromPaise(overdueP),
                OverpaymentCredit = FromPaise(overpaymentP),
                UnappliedAdvance = FromPaise(unappliedAdvanceP),
                OldestUnpaidInvoice = oldestUnpaid,
                LastPaymentDate = lastPaymentDate,
                NextFollowUpDate = nextFu != null ? FormatIso(nextFu.FollowUpDate) : null,
                NextFollowUpId = nextFu?.Id,
                Buckets = bucketPaise.ToDictionary(kv => kv.Key, kv => FromPaise(kv.Value)),
                Invoices = invs.OrderBy(i => i.BillDate, StringComparer.Ordinal).ToList()
            });
        }

        return rows;
    }

    private static CollectionHistoryRowDto MapReceiptRow(
        CashReceipt r,
        List<ReceiptAllocation> allAllocations,
        Dictionary<string, RecoveryInvoiceRowDto> billMap,
        Dictionary<string, RecoveryClientProfileDto> clientLookup)
    {
        clientLookup.TryGetValue(r.ClientId, out var client);
        var receiptNumber = !string.IsNullOrWhiteSpace(r.VoucherNo) ? r.VoucherNo : r.Id;
        var method = !string.IsNullOrWhiteSpace(r.PaymentMethod)
            ? r.PaymentMethod
            : receiptNumber.Contains("/CR/", StringComparison.OrdinalIgnoreCase) ? "Cash / Cheque" : "Bank / Cash";

        var allocRows = allAllocations
            .Where(a => string.Equals(a.ReceiptId, r.Id, StringComparison.OrdinalIgnoreCase))
            .Select(a =>
            {
                billMap.TryGetValue(a.ClientBillId, out var bill);
                return new RecoveryAllocationRowDto
                {
                    Id = a.Id,
                    ReceiptId = a.ReceiptId,
                    ClientBillId = a.ClientBillId,
                    AllocationDate = FormatIso(a.AllocationDate),
                    EffectiveDate = FormatIso(a.AllocationDate),
                    Amount = a.Amount,
                    VoucherNo = receiptNumber,
                    PaymentMethod = method,
                    ReceiptStatus = r.Status,
                    IsReversed = a.IsReversed,
                    BillNumber = bill?.BillNumber ?? a.ClientBillId,
                    BillDate = bill?.BillDate,
                    BillTotal = bill?.GrandTotal
                };
            })
            .ToList();

        long activeAllocPaise = allocRows.Where(a => !a.IsReversed).Sum(a => Math.Max(0, ToPaise(a.Amount)));
        long receiptPaise = Math.Max(0, ToPaise(r.Amount));
        bool isReversed = r.Status is "Reversed" or "Cancelled";

        return new CollectionHistoryRowDto
        {
            Id = r.Id,
            CompanyId = r.CompanyId,
            BranchId = r.BranchId,
            FinancialYearId = r.FinancialYearId,
            ClientId = r.ClientId,
            ClientName = client?.Name ?? r.ClientId,
            ClientCode = client?.Code ?? r.ClientId,
            VoucherNo = r.VoucherNo,
            ReceiptNumber = receiptNumber,
            TransactionDate = FormatIso(r.TransactionDate),
            ReceiptDate = FormatIso(r.TransactionDate),
            PaymentMethod = method,
            TransactionReference = string.IsNullOrWhiteSpace(r.TransactionReference) ? "—" : r.TransactionReference,
            Amount = FromPaise(receiptPaise),
            ReceiptAmount = FromPaise(receiptPaise),
            AllocatedAmount = isReversed ? 0m : Math.Min(FromPaise(receiptPaise), FromPaise(activeAllocPaise)),
            UnallocatedAmount = isReversed ? 0m : Math.Max(0m, FromPaise(receiptPaise - activeAllocPaise)),
            Status = r.Status,
            InvoiceNumbersLabel = allocRows.Count > 0 ? string.Join(", ", allocRows.Select(a => a.BillNumber)) : "Unallocated",
            ReversedAt = r.ReversedAtUtc?.ToString("O"),
            Allocations = allocRows
        };
    }

    private static CollectionFollowUpDto MapFollowUpDto(
        CollectionFollowUp fu,
        ScopedRecoveryContext ctx,
        DateOnly referenceDate,
        bool includeDetails)
    {
        ctx.ClientLookup.TryGetValue(fu.ClientId, out var client);
        var invoiceIds = ParseStringList(fu.InvoiceIdsJson);
        var invMap = ctx.EvaluatedInvoices.ToDictionary(i => i.Id, StringComparer.OrdinalIgnoreCase);
        var linkedInvoices = invoiceIds.Where(invMap.ContainsKey).Select(id => invMap[id]).ToList();
        var linkedOutstanding = FromPaise(linkedInvoices.Sum(i => ToPaise(i.OutstandingAmount)));
        var clientOutstanding = FromPaise(ctx.EvaluatedInvoices
            .Where(i => string.Equals(i.ClientId, fu.ClientId, StringComparison.OrdinalIgnoreCase) && i.IsActiveReceivable)
            .Sum(i => ToPaise(i.OutstandingAmount)));

        return new CollectionFollowUpDto
        {
            Id = fu.Id,
            CompanyId = fu.CompanyId,
            BranchId = fu.BranchId,
            FinancialYearId = fu.FinancialYearId,
            ClientId = fu.ClientId,
            ClientName = client?.Name ?? fu.ClientId,
            ClientCode = client?.Code ?? fu.ClientId,
            InvoiceIds = invoiceIds,
            AssignedUserId = fu.AssignedUserId ?? string.Empty,
            AssignedUserName = fu.AssignedUserName ?? fu.AssignedUserId ?? "—",
            FollowUpDate = FormatIso(fu.FollowUpDate),
            FollowUpTime = fu.FollowUpTime ?? "11:00",
            FollowUpMethod = fu.FollowUpMethod ?? "Phone Call",
            Priority = fu.Priority,
            Status = fu.Status,
            ContactPersonSnapshot = fu.ContactPersonSnapshot ?? string.Empty,
            ContactNumberSnapshot = fu.ContactNumberSnapshot ?? string.Empty,
            DiscussionNotes = fu.DiscussionNotes ?? string.Empty,
            PromisedPaymentAmount = fu.PromisedPaymentAmount,
            PromisedPaymentDate = fu.PromisedPaymentDate.HasValue ? FormatIso(fu.PromisedPaymentDate.Value) : string.Empty,
            NextFollowUpDate = fu.NextFollowUpDate.HasValue ? FormatIso(fu.NextFollowUpDate.Value) : fu.NextFollowUpDateRaw ?? string.Empty,
            PreviousScheduledDates = ParseStringList(fu.PreviousScheduledDatesJson),
            Remarks = fu.Remarks ?? string.Empty,
            CreatedBy = fu.CreatedBy ?? string.Empty,
            CreatedAt = fu.CreatedAtUtc?.ToString("O"),
            UpdatedBy = fu.UpdatedBy ?? string.Empty,
            UpdatedAt = fu.UpdatedAtUtc?.ToString("O"),
            CompletedBy = fu.CompletedBy ?? string.Empty,
            CompletedAt = fu.CompletedAtUtc?.ToString("O"),
            CancelledAt = fu.CancelledAtUtc?.ToString("O"),
            CancellationReason = fu.CancellationReason ?? string.Empty,
            LinkedInvoices = linkedInvoices,
            LinkedOutstanding = linkedOutstanding,
            ClientCurrentOutstanding = clientOutstanding,
            DisplayState = DeriveFollowUpDisplayState(fu, referenceDate),
            Client = includeDetails ? client : null,
            Activities = includeDetails
                ? fu.Activities
                    .OrderByDescending(a => a.PerformedAtUtc)
                    .Select(a => new FollowUpActivityDto
                    {
                        Id = a.Id,
                        FollowUpId = a.FollowUpId,
                        ActivityType = a.ActivityType,
                        PreviousStatus = a.PreviousStatus ?? string.Empty,
                        NewStatus = a.NewStatus ?? string.Empty,
                        PreviousFollowUpDate = a.PreviousFollowUpDate.HasValue ? FormatIso(a.PreviousFollowUpDate.Value) : string.Empty,
                        NewFollowUpDate = a.NewFollowUpDate.HasValue ? FormatIso(a.NewFollowUpDate.Value) : string.Empty,
                        Notes = a.Notes ?? string.Empty,
                        PerformedBy = a.PerformedBy ?? string.Empty,
                        PerformedAt = a.PerformedAtUtc.ToString("O")
                    }).ToList()
                : null
        };
    }

    private static List<BranchOutstandingItemDto> BuildBranchWiseOutstanding(List<RecoveryInvoiceRowDto> evaluatedInvoices, bool includeClientCount)
    {
        var map = new Dictionary<string, (long OutP, long OverP, int Count, HashSet<string> Clients)>(StringComparer.OrdinalIgnoreCase);
        foreach (var inv in evaluatedInvoices)
        {
            if (!inv.IsActiveReceivable || inv.OutstandingAmount <= 0) continue;
            var key = string.IsNullOrWhiteSpace(inv.BranchId) ? "UNASSIGNED" : inv.BranchId;
            if (!map.TryGetValue(key, out var cur))
                cur = (0, 0, 0, new HashSet<string>(StringComparer.OrdinalIgnoreCase));

            var outP = ToPaise(inv.OutstandingAmount);
            cur.OutP += outP;
            if (inv.IsOverdue) cur.OverP += outP;
            cur.Count++;
            if (!string.IsNullOrEmpty(inv.ClientId)) cur.Clients.Add(inv.ClientId);
            map[key] = cur;
        }

        return map.Select(kv => new BranchOutstandingItemDto
        {
            BranchId = kv.Key,
            OutstandingAmount = FromPaise(kv.Value.OutP),
            OverdueAmount = FromPaise(kv.Value.OverP),
            NotDueAmount = FromPaise(Math.Max(0, kv.Value.OutP - kv.Value.OverP)),
            InvoiceCount = kv.Value.Count,
            ClientCount = includeClientCount ? kv.Value.Clients.Count : null
        })
        .OrderByDescending(b => b.OutstandingAmount)
        .ToList();
    }

    private static List<MonthlyCollectionItemDto> BuildMonthlyCollections(List<CashReceipt> receipts, DateOnly asOnDate, int months)
    {
        var validReceipts = receipts.Where(r => IsReceiptValidOnDate(r, asOnDate)).ToList();
        var list = new List<MonthlyCollectionItemDto>(months);

        for (int i = months - 1; i >= 0; i--)
        {
            var d = new DateOnly(asOnDate.Year, asOnDate.Month, 1).AddMonths(-i);
            var ym = d.ToString("yyyy-MM", CultureInfo.InvariantCulture);
            var label = d.ToDateTime(TimeOnly.MinValue).ToString("MMM yy", new CultureInfo("en-IN"));
            long amtPaise = 0;
            int count = 0;
            foreach (var r in validReceipts)
            {
                if (r.TransactionDate.Year == d.Year && r.TransactionDate.Month == d.Month)
                {
                    amtPaise += Math.Max(0, ToPaise(r.Amount));
                    count++;
                }
            }
            list.Add(new MonthlyCollectionItemDto
            {
                MonthKey = ym,
                Period = label,
                CollectedAmount = FromPaise(amtPaise),
                ReceiptCount = count
            });
        }
        return list;
    }

    private static AgeingDistributionDto CalculateAgeingBuckets(List<RecoveryInvoiceRowDto> invoices, AgeingRanges? ranges)
    {
        var meta = ranges == null
            ? new[]
            {
                ("not_due", "Not Due / Due Today", "Not Due", "#047857", "success"),
                ("1_30", "1–30 Days", "1–30d", "#7C3AED", "info"),
                ("31_60", "31–60 Days", "31–60d", "#D97706", "warning"),
                ("61_90", "61–90 Days", "61–90d", "#EA580C", "orange"),
                ("above_90", "Above 90 Days", "90+d", "#DC2626", "danger"),
                ("unknown", "Due Date Not Available", "No Due Date", "#64748B", "neutral")
            }
            : new[]
            {
                ("not_due", "Not Due / Due Today", "Not Due", "#047857", "success"),
                ("1_30", $"1–{ranges.D1End} Days", $"1–{ranges.D1End}d", "#7C3AED", "info"),
                ("31_60", $"{ranges.D1End + 1}–{ranges.D2End} Days", $"{ranges.D1End + 1}–{ranges.D2End}d", "#D97706", "warning"),
                ("61_90", $"{ranges.D2End + 1}–{ranges.D3End} Days", $"{ranges.D2End + 1}–{ranges.D3End}d", "#EA580C", "orange"),
                ("above_90", $"Above {ranges.D3End} Days", $"{ranges.D3End}+d", "#DC2626", "danger"),
                ("unknown", "Due Date Not Available", "No Due Date", "#64748B", "neutral")
            };

        var accum = meta.ToDictionary(m => m.Item1, _ => (AmountPaise: 0L, Count: 0), StringComparer.Ordinal);
        long totalPaise = 0;

        foreach (var inv in invoices)
        {
            var outP = Math.Max(0, ToPaise(inv.OutstandingAmount));
            if (outP == 0) continue;
            totalPaise += outP;
            var key = accum.ContainsKey(inv.AgeingBucket) ? inv.AgeingBucket : "unknown";
            var cur = accum[key];
            accum[key] = (cur.AmountPaise + outP, cur.Count + 1);
        }

        return new AgeingDistributionDto
        {
            TotalOutstanding = FromPaise(totalPaise),
            Buckets = meta.Select(m =>
            {
                var (amtP, count) = accum[m.Item1];
                return new AgeingBucketItemDto
                {
                    Key = m.Item1,
                    Label = m.Item2,
                    ShortLabel = m.Item3,
                    Color = m.Item4,
                    Tone = m.Item5,
                    Amount = FromPaise(amtP),
                    InvoiceCount = count,
                    Percentage = totalPaise > 0 ? Math.Round((decimal)amtP / totalPaise * 100m, 1, MidpointRounding.AwayFromZero) : 0m
                };
            }).ToList()
        };
    }

    private static string ClassifyAgeingBucket(int overdueDays, bool hasDueDate, string basis, AgeingRanges? ranges)
    {
        if (string.Equals(basis, "Due Date", StringComparison.OrdinalIgnoreCase) && !hasDueDate) return "unknown";
        if (overdueDays <= 0) return "not_due";
        var d1 = ranges?.D1End ?? 30;
        var d2 = ranges?.D2End ?? 60;
        var d3 = ranges?.D3End ?? 90;
        if (overdueDays <= d1) return "1_30";
        if (overdueDays <= d2) return "31_60";
        if (overdueDays <= d3) return "61_90";
        return "above_90";
    }

    private static bool IsInvoiceActiveOnDate(ClientBill bill, DateOnly asOnDate)
    {
        if (bill.TransactionDate > asOnDate) return false;
        if (string.Equals(bill.LifecycleStatus, "Draft", StringComparison.OrdinalIgnoreCase)) return false;
        if (string.Equals(bill.LifecycleStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return bill.CancelledAtUtc.HasValue && DateOnly.FromDateTime(bill.CancelledAtUtc.Value) > asOnDate;
        }
        return true;
    }

    private static bool IsReceiptValidOnDate(CashReceipt receipt, DateOnly asOnDate)
    {
        if (receipt.Status is "Draft" or "Cancelled") return false;
        if (string.Equals(receipt.Status, "Reversed", StringComparison.OrdinalIgnoreCase))
        {
            return receipt.ReversedAtUtc.HasValue
                && receipt.TransactionDate <= asOnDate
                && DateOnly.FromDateTime(receipt.ReversedAtUtc.Value) > asOnDate;
        }
        return receipt.TransactionDate <= asOnDate;
    }

    private static FollowUpDisplayStateDto DeriveFollowUpDisplayState(CollectionFollowUp fu, DateOnly referenceDate)
    {
        if (string.Equals(fu.Status, "Completed", StringComparison.OrdinalIgnoreCase))
            return new FollowUpDisplayStateDto { Category = "Completed", BadgeStatus = "Completed" };
        if (string.Equals(fu.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
            return new FollowUpDisplayStateDto { Category = "Cancelled", BadgeStatus = "Cancelled" };
        if (fu.FollowUpDate < referenceDate)
            return new FollowUpDisplayStateDto { Category = "Overdue", IsOverdue = true, BadgeStatus = fu.Status };
        if (fu.FollowUpDate == referenceDate)
            return new FollowUpDisplayStateDto { Category = "Due Today", IsDueToday = true, BadgeStatus = fu.Status };
        return new FollowUpDisplayStateDto { Category = "Upcoming", BadgeStatus = fu.Status };
    }

    // --- Pure Helpers ---

    private static long ToPaise(decimal amount) => (long)Math.Round(amount * 100m, 0, MidpointRounding.AwayFromZero);
    private static decimal FromPaise(long paise) => Math.Round(paise / 100m, 2, MidpointRounding.AwayFromZero);
    private static decimal RoundCurrency(decimal val) => Math.Round(val, 2, MidpointRounding.AwayFromZero);
    private static bool IsAllBranches(string? branchId) => string.IsNullOrWhiteSpace(branchId) || string.Equals(branchId, "ALL", StringComparison.OrdinalIgnoreCase);
    private static DateOnly ParseDateOrToday(string? value) => TryParseDate(value) ?? DateOnly.FromDateTime(DateTime.Today);
    private static DateOnly? TryParseDate(string? value) => DateOnly.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) ? d : null;
    private static string FormatIso(DateOnly d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
    private static string FormatDmy(string? iso) => TryParseDate(iso) is DateOnly d ? d.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture) : "—";
    private static string FmtAmt(decimal v) => v.ToString("0.00", CultureInfo.InvariantCulture);
    private static string GenerateId(string prefix) => $"{prefix}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}-{Guid.NewGuid().ToString("N")[..4].ToUpperInvariant()}";

    private static string NormalizeOption(string? input, string[] allowed, string fallback)
    {
        if (string.IsNullOrWhiteSpace(input)) return fallback;
        return allowed.FirstOrDefault(a => string.Equals(a, input.Trim(), StringComparison.OrdinalIgnoreCase)) ?? fallback;
    }

    private static bool MatchesState(string stateId, string stateName, string filter)
        => string.Equals(stateId, filter, StringComparison.OrdinalIgnoreCase) || string.Equals(stateName, filter, StringComparison.OrdinalIgnoreCase);

    private static bool MatchesCity(string cityId, string cityName, string filter)
        => string.Equals(cityId, filter, StringComparison.OrdinalIgnoreCase) || string.Equals(cityName, filter, StringComparison.OrdinalIgnoreCase);

    private static List<string> ParseStringList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; }
        catch { return []; }
    }

    private static Dictionary<string, decimal> EmptyBuckets() => new(StringComparer.Ordinal)
    {
        ["not_due"] = 0m, ["1_30"] = 0m, ["31_60"] = 0m, ["61_90"] = 0m, ["above_90"] = 0m, ["unknown"] = 0m
    };

    private static string Esc(string? value)
    {
        var s = value ?? string.Empty;
        if (s.Contains('"') || s.Contains(',') || s.Contains('\n') || s.Contains('\r'))
            return $"\"{s.Replace("\"", "\"\"")}\"";
        return s;
    }

    private sealed record AgeingRanges(int D1End, int D2End, int D3End);

    private sealed record EffectiveAllocationIndex(
        Dictionary<string, long> BillReceiptPaise,
        Dictionary<string, long> ReceiptAllocatedPaise,
        Dictionary<string, List<RecoveryAllocationRowDto>> BillAllocRows);

    private sealed record ScopedRecoveryContext(
        DateOnly AsOnDate,
        Dictionary<string, RecoveryClientProfileDto> ClientLookup,
        List<CashReceipt> Receipts,
        List<ReceiptAllocation> Allocations,
        EffectiveAllocationIndex AllocIndex,
        List<RecoveryInvoiceRowDto> EvaluatedInvoices,
        List<CollectionFollowUp> FollowUps)
    {
        public ScopedRecoveryContext WithEvaluatedInvoices(List<RecoveryInvoiceRowDto> filtered) =>
            this with { EvaluatedInvoices = filtered };
    }
}

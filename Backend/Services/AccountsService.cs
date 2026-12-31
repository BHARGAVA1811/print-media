using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Accounts;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IAccountsService
{
    Task<AccountsDashboardResponseDto> GetDashboardAsync(AccountsScopeQueryDto query, CancellationToken ct = default);
    Task<AccountBalancesResponseDto> GetBalancesAsync(AccountsScopeQueryDto query, CancellationToken ct = default);
    Task<IReadOnlyList<AccountGroupDto>> GetAccountGroupsAsync(string companyId, CancellationToken ct = default);
    Task<IReadOnlyList<AccountMasterDto>> GetAccountsAsync(string companyId, string? accountGroupId, string? accountCategory, string? status, CancellationToken ct = default);
    Task<AccountMasterDto> GetAccountByIdAsync(string id, CancellationToken ct = default);
    Task<AccountingMappingDto?> GetMappingsAsync(string companyId, CancellationToken ct = default);
    Task<IReadOnlyList<JournalEntryLineDto>> GetJournalEntriesAsync(AccountsScopeQueryDto query, string? accountId, CancellationToken ct = default);
    Task<PostingReviewResponseDto> GetPostingReviewAsync(AccountsScopeQueryDto query, CancellationToken ct = default);
    Task<PostBillingDocumentsResultDto> PostUnpostedBillingDocumentsAsync(string userId, AccountsScopeQueryDto query, CancellationToken ct = default);
    Task<IReadOnlyList<VoucherDto>> GetVouchersAsync(VoucherQueryDto query, CancellationToken ct = default);
    Task<VoucherDto> GetVoucherByIdAsync(string id, CancellationToken ct = default);
    Task<NextVoucherNumberResponseDto> PreviewNextVoucherNumberAsync(string companyId, string branchId, string financialYearId, string voucherType, bool isDraft, CancellationToken ct = default);
    Task<VoucherDto> CreateVoucherAsync(string userId, UpsertVoucherRequestDto request, CancellationToken ct = default);
    Task<VoucherDto> UpdateVoucherAsync(string userId, string id, UpsertVoucherRequestDto request, string? ifMatch, CancellationToken ct = default);
    Task<VoucherDto> PostVoucherAsync(string userId, string id, CancellationToken ct = default);
    Task<VoucherDto> ReverseVoucherAsync(string userId, string id, ReverseVoucherRequestDto request, CancellationToken ct = default);
    Task DeleteDraftVoucherAsync(string userId, string id, CancellationToken ct = default);

    Task<BankBookResponseDto> GetBankBookAsync(BankBookQueryDto query, CancellationToken ct = default);
    Task<CashBookResponseDto> GetCashBookAsync(CashBookQueryDto query, CancellationToken ct = default);
    Task<DayBookResponseDto> GetDayBookAsync(DayBookQueryDto query, CancellationToken ct = default);
    Task<TrialBalanceResponseDto> GetTrialBalanceAsync(TrialBalanceQueryDto query, CancellationToken ct = default);

    Task<AccountsLedgerResponseDto> GetAccountsLedgerAsync(AccountsLedgerQueryDto query, CancellationToken ct = default);
    Task<GroupLedgerResponseDto> GetGroupAccountsLedgerAsync(GroupLedgerQueryDto query, CancellationToken ct = default);
    Task<GstRegisterResponseDto> GetGstRegisterAsync(string mediaType, GstRegisterQueryDto query, CancellationToken ct = default);

    Task<AccountGroupDto> CreateAccountGroupAsync(UpsertAccountGroupRequestDto request, CancellationToken ct = default);
    Task<AccountGroupDto> UpdateAccountGroupAsync(string id, UpsertAccountGroupRequestDto request, CancellationToken ct = default);
    Task<AccountGroupDto> UpdateAccountGroupStatusAsync(string id, string status, CancellationToken ct = default);
    Task DeleteAccountGroupAsync(string id, CancellationToken ct = default);

    Task<AccountMasterDto> CreateAccountAsync(UpsertAccountMasterRequestDto request, CancellationToken ct = default);
    Task<AccountMasterDto> UpdateAccountAsync(string id, UpsertAccountMasterRequestDto request, CancellationToken ct = default);
    Task<AccountMasterDto> UpdateAccountStatusAsync(string id, string status, CancellationToken ct = default);
    Task DeleteAccountAsync(string id, CancellationToken ct = default);

    Task<GstinUpdateResultDto> UpdateAccountGstinAsync(string userId, UpdateAccountGstinRequestDto request, CancellationToken ct = default);
    Task<IReadOnlyList<GstinUpdateHistoryDto>> GetGstinUpdateHistoryAsync(string? companyId, string? branchId, string? entityType, string? fromDate, string? toDate, string? search, CancellationToken ct = default);
}

public sealed partial class AccountsService : IAccountsService
{
    private static readonly (int Month, string Label)[] IndianFyMonths =
    [
        (4, "Apr"), (5, "May"), (6, "Jun"),
        (7, "Jul"), (8, "Aug"), (9, "Sep"),
        (10, "Oct"), (11, "Nov"), (12, "Dec"),
        (1, "Jan"), (2, "Feb"), (3, "Mar")
    ];

    private static readonly Dictionary<string, string> VoucherTypePrefixes = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Cash Receipt"] = "CR",
        ["Bank Deposit"] = "BD",
        ["Cash Payment"] = "CP",
        ["Bank Payment"] = "BP"
    };

    private readonly AppDbContext _db;

    public AccountsService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<AccountsDashboardResponseDto> GetDashboardAsync(
        AccountsScopeQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(query, ct);

        var balances = await GetBalancesAsync(new AccountsScopeQueryDto
        {
            CompanyId = companyId,
            BranchId = branchId,
            FinancialYearId = fyId,
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd")
        }, ct);

        var vouchersQuery = _db.AccountingVouchers
            .AsNoTracking()
            .Include(v => v.Rows)
            .Where(v => v.CompanyId == companyId && v.FinancialYearId == fyId);

        if (!IsAllBranches(branchId))
        {
            vouchersQuery = vouchersQuery.Where(v => v.BranchId == branchId);
        }

        var allVouchers = await vouchersQuery
            .OrderByDescending(v => v.TransactionDate)
            .ThenByDescending(v => v.CreatedAtUtc)
            .ToListAsync(ct);

        var periodVouchers = allVouchers
            .Where(v => v.TransactionDate >= fromDate && v.TransactionDate <= toDate)
            .ToList();

        var postedVouchers = periodVouchers.Where(v => v.Status == "Posted").ToList();
        var draftVouchers = periodVouchers.Where(v => v.Status == "Draft").ToList();

        var totalReceipts = postedVouchers
            .Where(v => string.Equals(v.VoucherType, "Cash Receipt", StringComparison.OrdinalIgnoreCase))
            .Sum(v => v.GrandTotal);

        var totalPayments = postedVouchers
            .Where(v =>
                string.Equals(v.VoucherType, "Cash Payment", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(v.VoucherType, "Bank Payment", StringComparison.OrdinalIgnoreCase))
            .Sum(v => v.GrandTotal);

        var outstandingClientDocs = await LoadOutstandingClientBillsAsync(companyId, branchId, ct);
        var outstandingSupplierDocs = await LoadOutstandingSupplierBillsAsync(companyId, branchId, ct);

        var clientReceivables = outstandingClientDocs.Sum(x => x.OutstandingAmount);
        var publisherPayables = outstandingSupplierDocs.Sum(x => x.OutstandingAmount);

        var monthlySeries = IndianFyMonths.Select(m =>
        {
            var rec = postedVouchers
                .Where(v => v.TransactionDate.Month == m.Month && string.Equals(v.VoucherType, "Cash Receipt", StringComparison.OrdinalIgnoreCase))
                .Sum(v => v.GrandTotal);
            var pay = postedVouchers
                .Where(v => v.TransactionDate.Month == m.Month &&
                            (string.Equals(v.VoucherType, "Cash Payment", StringComparison.OrdinalIgnoreCase) ||
                             string.Equals(v.VoucherType, "Bank Payment", StringComparison.OrdinalIgnoreCase)))
                .Sum(v => v.GrandTotal);
            return new MonthlyCashFlowPointDto
            {
                Month = m.Label,
                Receipts = rec,
                Payments = pay,
                NetCashFlow = rec - pay
            };
        }).ToList();

        var branchSummary = postedVouchers
            .GroupBy(v => string.IsNullOrWhiteSpace(v.BranchId) ? "Main" : v.BranchId)
            .Select(g => new BranchFinancialSummaryDto
            {
                Branch = g.Key,
                Receipts = g.Where(v => v.VoucherType == "Cash Receipt").Sum(v => v.GrandTotal),
                Deposits = g.Where(v => v.VoucherType == "Bank Deposit").Sum(v => v.GrandTotal),
                Payments = g.Where(v => v.VoucherType is "Cash Payment" or "Bank Payment").Sum(v => v.GrandTotal)
            })
            .ToList();

        var expenseDist = balances.Rows
            .Where(r => r.AccountCategory == "Expense" && r.ClosingSigned > 0)
            .Select(r => new NameValueDto { Name = r.AccountName, Value = r.ClosingSigned })
            .ToList();

        var warnings = await EvaluateWarningsAsync(companyId, ct);

        var recentBankTx = postedVouchers
            .Where(v => v.VoucherType is "Bank Payment" or "Bank Deposit")
            .Take(6)
            .Select(v => MapVoucherDto(v, []))
            .ToList();

        return new AccountsDashboardResponseDto
        {
            Kpis = new AccountsDashboardKpisDto
            {
                TotalCashBalance = balances.TotalCashBalance,
                TotalBankBalance = balances.TotalBankBalance,
                ClientReceivables = clientReceivables,
                PublisherPayables = publisherPayables,
                TotalReceipts = totalReceipts,
                TotalPayments = totalPayments,
                DraftVouchersCount = draftVouchers.Count,
                PostedVouchersCount = postedVouchers.Count
            },
            MonthlySeries = monthlySeries,
            ReceivablesVsPayables =
            [
                new NameAmountDto { Name = "Client Receivables", Amount = clientReceivables },
                new NameAmountDto { Name = "Supplier Payables", Amount = publisherPayables }
            ],
            BranchSummary = branchSummary,
            ExpenseDistribution = expenseDist,
            RecentVouchers = allVouchers.Take(8).Select(v => MapVoucherDto(v, [])).ToList(),
            PendingDraftVouchers = draftVouchers.Take(6).Select(v => MapVoucherDto(v, [])).ToList(),
            RecentBankTransactions = recentBankTx,
            OutstandingClientInvoices = outstandingClientDocs.Take(8).ToList(),
            OutstandingSupplierBills = outstandingSupplierDocs.Take(8).ToList(),
            Warnings = warnings
        };
    }

    public async Task<AccountBalancesResponseDto> GetBalancesAsync(
        AccountsScopeQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, _, toDate) = await ResolveScopeAsync(query, ct);

        var groups = await _db.AccountGroups
            .AsNoTracking()
            .Where(g => g.CompanyId == companyId)
            .ToDictionaryAsync(g => g.Id, ct);

        var accounts = await _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId && a.IsActive)
            .OrderBy(a => a.Code)
            .ToListAsync(ct);

        var obQuery = _db.AccountOpeningBalances
            .AsNoTracking()
            .Where(ob => ob.CompanyId == companyId && ob.FinancialYearId == fyId);
        if (!IsAllBranches(branchId)) obQuery = obQuery.Where(ob => ob.BranchId == branchId);
        var openings = await obQuery.ToListAsync(ct);

        var jeQuery = _db.JournalEntries
            .AsNoTracking()
            .Where(je =>
                je.CompanyId == companyId &&
                je.FinancialYearId == fyId &&
                je.PostingStatus == "Posted" &&
                je.TransactionDate <= toDate);
        if (!IsAllBranches(branchId)) jeQuery = jeQuery.Where(je => je.BranchId == branchId);
        var entries = await jeQuery.ToListAsync(ct);

        var openingByAcc = openings
            .GroupBy(ob => ob.AccountId)
            .ToDictionary(
                g => g.Key,
                g => g.Sum(x => string.Equals(x.DrCr, "Cr", StringComparison.OrdinalIgnoreCase) ? -x.OpeningBalance : x.OpeningBalance));

        var jeByAcc = entries
            .GroupBy(je => je.AccountId)
            .ToDictionary(
                g => g.Key,
                g => (
                    Debit: g.Where(x => string.Equals(x.DrCr, "DR", StringComparison.OrdinalIgnoreCase)).Sum(x => x.Amount),
                    Credit: g.Where(x => string.Equals(x.DrCr, "CR", StringComparison.OrdinalIgnoreCase)).Sum(x => x.Amount)
                ));

        var rows = new List<AccountBalanceRowDto>();
        decimal cashTotal = 0m;
        decimal bankTotal = 0m;

        foreach (var acc in accounts)
        {
            var grp = groups.GetValueOrDefault(acc.AccountGroupId);
            var opening = openingByAcc.GetValueOrDefault(acc.Id, 0m);
            var (dr, cr) = jeByAcc.GetValueOrDefault(acc.Id, (0m, 0m));
            var closing = opening + dr - cr;

            if (string.Equals(acc.AccountCategory, "Cash", StringComparison.OrdinalIgnoreCase)) cashTotal += closing;
            else if (string.Equals(acc.AccountCategory, "Bank", StringComparison.OrdinalIgnoreCase)) bankTotal += closing;

            rows.Add(new AccountBalanceRowDto
            {
                AccountId = acc.Id,
                AccountCode = acc.Code,
                AccountName = acc.Name,
                AccountCategory = acc.AccountCategory,
                GroupName = grp?.Name ?? "—",
                Nature = grp?.Nature ?? "Asset",
                OpeningSigned = opening,
                PeriodDebit = dr,
                PeriodCredit = cr,
                ClosingSigned = closing,
                ClosingDrCr = closing >= 0 ? "Dr" : "Cr"
            });
        }

        return new AccountBalancesResponseDto
        {
            Rows = rows,
            TotalCashBalance = cashTotal,
            TotalBankBalance = bankTotal
        };
    }

    public async Task<IReadOnlyList<AccountGroupDto>> GetAccountGroupsAsync(string companyId, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var list = await _db.AccountGroups
            .AsNoTracking()
            .Where(g => g.CompanyId == compId)
            .OrderBy(g => g.AccountOrder)
            .ThenBy(g => g.Code)
            .ToListAsync(ct);

        var nameMap = list.ToDictionary(g => g.Id, g => g.Name);
        var counts = await _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == compId)
            .GroupBy(a => a.AccountGroupId)
            .Select(g => new { GroupId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.GroupId, x => x.Count, ct);

        return list.Select(g => new AccountGroupDto
        {
            Id = g.Id,
            CompanyId = g.CompanyId,
            Code = g.Code,
            Name = g.Name,
            ParentGroupId = g.ParentGroupId ?? string.Empty,
            ParentName = !string.IsNullOrWhiteSpace(g.ParentGroupId) && nameMap.TryGetValue(g.ParentGroupId, out var pn) ? pn : "Primary (Root)",
            Nature = g.Nature,
            AccountOrder = g.AccountOrder,
            AccountCount = counts.GetValueOrDefault(g.Id, 0),
            IsSystem = g.IsSystem,
            Status = g.IsActive ? "Active" : "Inactive",
            IsActive = g.IsActive
        }).ToList();
    }

    public async Task<IReadOnlyList<AccountMasterDto>> GetAccountsAsync(
        string companyId,
        string? accountGroupId,
        string? accountCategory,
        string? status,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var groups = await _db.AccountGroups
            .AsNoTracking()
            .Where(g => g.CompanyId == compId)
            .ToDictionaryAsync(g => g.Id, g => g.Name, ct);

        var query = _db.AccountMasters.AsNoTracking().Where(a => a.CompanyId == compId);
        if (!string.IsNullOrWhiteSpace(accountGroupId))
            query = query.Where(a => a.AccountGroupId == accountGroupId.Trim());
        if (!string.IsNullOrWhiteSpace(accountCategory))
            query = query.Where(a => a.AccountCategory == accountCategory.Trim());

        var statusNorm = (status ?? "all").Trim().ToLowerInvariant();
        if (statusNorm == "active") query = query.Where(a => a.IsActive);
        else if (statusNorm == "inactive") query = query.Where(a => !a.IsActive);

        var list = await query.OrderBy(a => a.Code).ToListAsync(ct);
        return list.Select(a => MapAccountDto(a, groups.GetValueOrDefault(a.AccountGroupId, "—"))).ToList();
    }

    public async Task<AccountMasterDto> GetAccountByIdAsync(string id, CancellationToken ct = default)
    {
        var acc = await _db.AccountMasters.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "ACCOUNT_NOT_FOUND", $"Account '{id}' was not found.");

        var grpName = await _db.AccountGroups
            .AsNoTracking()
            .Where(g => g.Id == acc.AccountGroupId)
            .Select(g => g.Name)
            .FirstOrDefaultAsync(ct) ?? "—";

        return MapAccountDto(acc, grpName);
    }

    public async Task<AccountingMappingDto?> GetMappingsAsync(string companyId, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var m = await _db.AccountingMappings.AsNoTracking().FirstOrDefaultAsync(x => x.CompanyId == compId, ct);
        if (m is null) return null;

        return new AccountingMappingDto
        {
            Id = m.Id,
            CompanyId = m.CompanyId,
            DefaultCashAccountId = m.DefaultCashAccountId ?? string.Empty,
            DefaultBankAccountId = m.DefaultBankAccountId ?? string.Empty,
            AdvertisingRevenueAccountId = m.AdvertisingRevenueAccountId ?? string.Empty,
            ElectronicRevenueAccountId = m.ElectronicRevenueAccountId ?? string.Empty,
            PublisherExpenseAccountId = m.PublisherExpenseAccountId ?? string.Empty,
            ChannelExpenseAccountId = m.ChannelExpenseAccountId ?? string.Empty,
            AdminExpenseAccountId = m.AdminExpenseAccountId ?? string.Empty,
            OutputGstAccountId = m.OutputGstAccountId ?? string.Empty,
            InputGstAccountId = m.InputGstAccountId ?? string.Empty,
            CapitalAccountId = m.CapitalAccountId ?? string.Empty,
            UpdatedAt = m.UpdatedAtUtc.ToString("O")
        };
    }

    public async Task<IReadOnlyList<JournalEntryLineDto>> GetJournalEntriesAsync(
        AccountsScopeQueryDto query,
        string? accountId,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(query, ct);

        var q = _db.JournalEntries
            .AsNoTracking()
            .Where(je =>
                je.CompanyId == companyId &&
                je.FinancialYearId == fyId &&
                je.TransactionDate >= fromDate &&
                je.TransactionDate <= toDate);

        if (!IsAllBranches(branchId)) q = q.Where(je => je.BranchId == branchId);
        if (!string.IsNullOrWhiteSpace(accountId)) q = q.Where(je => je.AccountId == accountId.Trim());

        var rows = await q
            .OrderByDescending(je => je.TransactionDate)
            .ThenByDescending(je => je.CreatedAtUtc)
            .ToListAsync(ct);

        return rows.Select(MapJournalDto).ToList();
    }

    public async Task<PostingReviewResponseDto> GetPostingReviewAsync(
        AccountsScopeQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, _, _) = await ResolveScopeAsync(query, ct);

        var postedDocIdList = await _db.JournalEntries
            .AsNoTracking()
            .Where(je => je.CompanyId == companyId && je.PostingStatus == "Posted")
            .Select(je => je.SourceDocumentId)
            .Distinct()
            .ToListAsync(ct);
        var postedDocIds = postedDocIdList.ToHashSet(StringComparer.OrdinalIgnoreCase);

        var clientBillsQuery = _db.ClientBills
            .AsNoTracking()
            .Where(b => b.CompanyId == companyId && b.FinancialYearId == fyId && b.LifecycleStatus == "Issued" && b.Status != "Cancelled");
        if (!IsAllBranches(branchId)) clientBillsQuery = clientBillsQuery.Where(b => b.BranchId == branchId);
        var clientBills = await clientBillsQuery.ToListAsync(ct);

        var supplierBillsQuery = _db.SupplierBills
            .AsNoTracking()
            .Where(b => b.CompanyId == companyId && b.FinancialYearId == fyId && b.LifecycleStatus == "Recorded" && b.Status != "Cancelled");
        if (!IsAllBranches(branchId)) supplierBillsQuery = supplierBillsQuery.Where(b => b.BranchId == branchId);
        var supplierBills = await supplierBillsQuery.ToListAsync(ct);

        var unpostedClient = clientBills.Where(b => !postedDocIds.Contains(b.Id)).ToList();
        var unpostedSupplier = supplierBills.Where(b => !postedDocIds.Contains(b.Id)).ToList();
        var postedCount = clientBills.Count(b => postedDocIds.Contains(b.Id)) +
                          supplierBills.Count(b => postedDocIds.Contains(b.Id));

        var supplierNames = await _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId)
            .ToDictionaryAsync(a => a.Id, a => a.Name, ct);

        return new PostingReviewResponseDto
        {
            UnpostedClientBillsCount = unpostedClient.Count,
            UnpostedSupplierBillsCount = unpostedSupplier.Count,
            AlreadyPostedBillingDocsCount = postedCount,
            UnpostedClientBills = unpostedClient.Select(b => new OutstandingDocumentSummaryDto
            {
                Id = b.Id,
                DocumentNumber = b.BillNumber,
                PartyId = b.ClientId,
                PartyName = b.ClientName,
                TransactionDate = b.TransactionDate.ToString("yyyy-MM-dd"),
                DueDate = b.DueDate.ToString("yyyy-MM-dd"),
                TotalAmount = b.TotalAmount,
                PaidAmount = 0m,
                OutstandingAmount = b.TotalAmount,
                MediaType = b.MediaType
            }).ToList(),
            UnpostedSupplierBills = unpostedSupplier.Select(b => new OutstandingDocumentSummaryDto
            {
                Id = b.Id,
                DocumentNumber = b.BillNumber,
                PartyId = b.SupplierId ?? string.Empty,
                PartyName = !string.IsNullOrEmpty(b.SupplierId) ? supplierNames.GetValueOrDefault(b.SupplierId, b.SupplierId) : "Supplier",
                TransactionDate = b.TransactionDate.ToString("yyyy-MM-dd"),
                DueDate = b.DueDate.ToString("yyyy-MM-dd"),
                TotalAmount = b.NetPayable,
                PaidAmount = 0m,
                OutstandingAmount = b.NetPayable,
                MediaType = b.MediaType
            }).ToList()
        };
    }

    public async Task<PostBillingDocumentsResultDto> PostUnpostedBillingDocumentsAsync(
        string userId,
        AccountsScopeQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, _, _) = await ResolveScopeAsync(query, ct);

        var mapping = await _db.AccountingMappings.AsNoTracking().FirstOrDefaultAsync(m => m.CompanyId == companyId, ct);
        if (mapping is null ||
            string.IsNullOrWhiteSpace(mapping.AdvertisingRevenueAccountId) ||
            string.IsNullOrWhiteSpace(mapping.PublisherExpenseAccountId))
        {
            throw new AppException(StatusCodes.Status422UnprocessableEntity, "MISSING_ACCOUNT_MAPPINGS",
                "Cannot post billing documents: Company Account Mappings (Revenue / Expense accounts) are not configured.");
        }

        var accounts = await _db.AccountMasters.AsNoTracking().Where(a => a.CompanyId == companyId).ToDictionaryAsync(a => a.Id, ct);
        var postedDocIdList = await _db.JournalEntries
            .AsNoTracking()
            .Where(je => je.CompanyId == companyId && je.PostingStatus == "Posted")
            .Select(je => je.SourceDocumentId)
            .Distinct()
            .ToListAsync(ct);
        var postedDocIds = postedDocIdList.ToHashSet(StringComparer.OrdinalIgnoreCase);

        var clientBillsQuery = _db.ClientBills
            .AsNoTracking()
            .Where(b => b.CompanyId == companyId && b.FinancialYearId == fyId && b.LifecycleStatus == "Issued" && b.Status != "Cancelled");
        if (!IsAllBranches(branchId)) clientBillsQuery = clientBillsQuery.Where(b => b.BranchId == branchId);
        var clientBills = await clientBillsQuery.ToListAsync(ct);

        var supplierBillsQuery = _db.SupplierBills
            .AsNoTracking()
            .Where(b => b.CompanyId == companyId && b.FinancialYearId == fyId && b.LifecycleStatus == "Recorded" && b.Status != "Cancelled");
        if (!IsAllBranches(branchId)) supplierBillsQuery = supplierBillsQuery.Where(b => b.BranchId == branchId);
        var supplierBills = await supplierBillsQuery.ToListAsync(ct);

        var now = DateTime.UtcNow;
        var newLines = new List<JournalEntryLine>();
        var postedInvoices = 0;
        var postedSupplierCount = 0;

        foreach (var bill in clientBills.Where(b => !postedDocIds.Contains(b.Id) && b.TotalAmount > 0))
        {
            var revAccId = string.Equals(bill.MediaType, "Electronic", StringComparison.OrdinalIgnoreCase)
                ? (mapping.ElectronicRevenueAccountId ?? mapping.AdvertisingRevenueAccountId!)
                : mapping.AdvertisingRevenueAccountId!;
            var revAccName = accounts.GetValueOrDefault(revAccId)?.Name ?? "Advertising Revenue";

            newLines.Add(new JournalEntryLine
            {
                Id = $"JE-{Guid.NewGuid():N}"[..24],
                CompanyId = companyId,
                BranchId = bill.BranchId,
                FinancialYearId = bill.FinancialYearId,
                SourceDocumentType = "ClientBill",
                SourceDocumentId = bill.Id,
                SourceDocumentNumber = bill.BillNumber,
                TransactionDate = bill.TransactionDate,
                AccountId = bill.ClientId,
                AccountName = bill.ClientName,
                AccountCategory = "Client",
                DrCr = "DR",
                Amount = bill.TotalAmount,
                Narration = $"Client invoice {bill.BillNumber} ({bill.MediaType})",
                PostingStatus = "Posted",
                CreatedAtUtc = now,
                CreatedBy = userId
            });

            newLines.Add(new JournalEntryLine
            {
                Id = $"JE-{Guid.NewGuid():N}"[..24],
                CompanyId = companyId,
                BranchId = bill.BranchId,
                FinancialYearId = bill.FinancialYearId,
                SourceDocumentType = "ClientBill",
                SourceDocumentId = bill.Id,
                SourceDocumentNumber = bill.BillNumber,
                TransactionDate = bill.TransactionDate,
                AccountId = revAccId,
                AccountName = revAccName,
                AccountCategory = "Income",
                DrCr = "CR",
                Amount = bill.TotalAmount,
                Narration = $"Revenue recognized for {bill.BillNumber}",
                PostingStatus = "Posted",
                CreatedAtUtc = now,
                CreatedBy = userId
            });

            postedDocIds.Add(bill.Id);
            postedInvoices++;
        }

        foreach (var sBill in supplierBills.Where(b => !postedDocIds.Contains(b.Id) && b.NetPayable > 0))
        {
            var expAccId = string.Equals(sBill.MediaType, "Electronic", StringComparison.OrdinalIgnoreCase)
                ? (mapping.ChannelExpenseAccountId ?? mapping.PublisherExpenseAccountId!)
                : mapping.PublisherExpenseAccountId!;
            var expAccName = accounts.GetValueOrDefault(expAccId)?.Name ?? "Media Space Purchase";
            var supAccId = sBill.SupplierId ?? expAccId;
            var supAccName = !string.IsNullOrEmpty(sBill.SupplierId) && accounts.TryGetValue(sBill.SupplierId, out var supAcc)
                ? supAcc.Name
                : (sBill.SupplierId ?? "Supplier");

            newLines.Add(new JournalEntryLine
            {
                Id = $"JE-{Guid.NewGuid():N}"[..24],
                CompanyId = companyId,
                BranchId = sBill.BranchId,
                FinancialYearId = sBill.FinancialYearId,
                SourceDocumentType = "SupplierBill",
                SourceDocumentId = sBill.Id,
                SourceDocumentNumber = sBill.BillNumber,
                TransactionDate = sBill.TransactionDate,
                AccountId = expAccId,
                AccountName = expAccName,
                AccountCategory = "Expense",
                DrCr = "DR",
                Amount = sBill.NetPayable,
                Narration = $"Supplier bill {sBill.BillNumber} ({sBill.MediaType})",
                PostingStatus = "Posted",
                CreatedAtUtc = now,
                CreatedBy = userId
            });

            newLines.Add(new JournalEntryLine
            {
                Id = $"JE-{Guid.NewGuid():N}"[..24],
                CompanyId = companyId,
                BranchId = sBill.BranchId,
                FinancialYearId = sBill.FinancialYearId,
                SourceDocumentType = "SupplierBill",
                SourceDocumentId = sBill.Id,
                SourceDocumentNumber = sBill.BillNumber,
                TransactionDate = sBill.TransactionDate,
                AccountId = supAccId,
                AccountName = supAccName,
                AccountCategory = "Publisher",
                DrCr = "CR",
                Amount = sBill.NetPayable,
                Narration = $"Payable recorded for {sBill.BillNumber}",
                PostingStatus = "Posted",
                CreatedAtUtc = now,
                CreatedBy = userId
            });

            postedDocIds.Add(sBill.Id);
            postedSupplierCount++;
        }

        if (newLines.Count > 0)
        {
            _db.JournalEntries.AddRange(newLines);
            await _db.SaveChangesAsync(ct);
        }

        return new PostBillingDocumentsResultDto
        {
            PostedInvoices = postedInvoices,
            PostedSupplierBills = postedSupplierCount,
            TotalJournalLinesCreated = newLines.Count
        };
    }

    public async Task<IReadOnlyList<VoucherDto>> GetVouchersAsync(
        VoucherQueryDto query,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(query.CompanyId, ct);
        var q = _db.AccountingVouchers
            .AsNoTracking()
            .Include(v => v.Rows)
            .Where(v => v.CompanyId == compId);

        if (!string.IsNullOrWhiteSpace(query.BranchId) && !IsAllBranches(query.BranchId))
            q = q.Where(v => v.BranchId == query.BranchId.Trim());
        if (!string.IsNullOrWhiteSpace(query.FinancialYearId))
            q = q.Where(v => v.FinancialYearId == query.FinancialYearId.Trim());
        if (!string.IsNullOrWhiteSpace(query.VoucherType) && !string.Equals(query.VoucherType, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(v => v.VoucherType == query.VoucherType.Trim());
        if (!string.IsNullOrWhiteSpace(query.Status) && !string.Equals(query.Status, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(v => v.Status == query.Status.Trim());
        if (!string.IsNullOrWhiteSpace(query.PaymentMode) && !string.Equals(query.PaymentMode, "all", StringComparison.OrdinalIgnoreCase))
            q = q.Where(v => v.PaymentMode == query.PaymentMode.Trim());
        if (DateOnly.TryParseExact(query.FromDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fd))
            q = q.Where(v => v.TransactionDate >= fd);
        if (DateOnly.TryParseExact(query.ToDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var td))
            q = q.Where(v => v.TransactionDate <= td);
        if (query.MinAmount.HasValue)
            q = q.Where(v => v.GrandTotal >= query.MinAmount.Value);
        if (query.MaxAmount.HasValue)
            q = q.Where(v => v.GrandTotal <= query.MaxAmount.Value);

        var list = await q
            .OrderByDescending(v => v.TransactionDate)
            .ThenByDescending(v => v.CreatedAtUtc)
            .ToListAsync(ct);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            list = list.Where(v =>
                ContainsIgnoreCase(v.VoucherNumber, s) ||
                ContainsIgnoreCase(v.PartyName, s) ||
                ContainsIgnoreCase(v.PrimaryAccountName, s) ||
                ContainsIgnoreCase(v.ReferenceNumber, s) ||
                ContainsIgnoreCase(v.Narration, s) ||
                v.Rows.Any(r => ContainsIgnoreCase(r.AccountName, s) || ContainsIgnoreCase(r.Particulars, s)))
                .ToList();
        }

        return list.Select(v => MapVoucherDto(v, [])).ToList();
    }

    public async Task<VoucherDto> GetVoucherByIdAsync(string id, CancellationToken ct = default)
    {
        var voucher = await _db.AccountingVouchers
            .AsNoTracking()
            .Include(v => v.Rows)
            .FirstOrDefaultAsync(v => v.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "VOUCHER_NOT_FOUND", $"Voucher '{id}' was not found.");

        var jes = await _db.JournalEntries
            .AsNoTracking()
            .Where(j => j.VoucherId == voucher.Id || j.SourceDocumentId == voucher.Id)
            .OrderBy(j => j.Id)
            .ToListAsync(ct);

        return MapVoucherDto(voucher, jes);
    }

    public async Task<NextVoucherNumberResponseDto> PreviewNextVoucherNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string voucherType,
        bool isDraft,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var prefix = VoucherTypePrefixes.GetValueOrDefault(voucherType.Trim(), "VCH");

        if (isDraft)
        {
            var draftNum = await AllocateDraftNumberAsync(compId, prefix, ct);
            return new NextVoucherNumberResponseDto { VoucherNumber = draftNum, IsDraft = true };
        }

        var postedNum = await AllocatePostedNumberAsync(compId, branchId, financialYearId, prefix, ct);
        return new NextVoucherNumberResponseDto { VoucherNumber = postedNum, IsDraft = false };
    }

    public async Task<VoucherDto> CreateVoucherAsync(
        string userId,
        UpsertVoucherRequestDto request,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId) = await ResolveWriteScopeAsync(request.CompanyId, request.BranchId, request.FinancialYearId, ct);
        var validated = await ValidateVoucherRequestAsync(companyId, request, ct);

        var prefix = VoucherTypePrefixes[validated.VoucherType];
        var voucherNumber = request.PostImmediately
            ? await AllocatePostedNumberAsync(companyId, branchId, fyId, prefix, ct)
            : await AllocateDraftNumberAsync(companyId, prefix, ct);

        var now = DateTime.UtcNow;
        var voucherId = $"VCH-{prefix}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";

        var voucher = new AccountingVoucher
        {
            Id = voucherId,
            CompanyId = companyId,
            BranchId = branchId,
            FinancialYearId = fyId,
            VoucherNumber = voucherNumber,
            VoucherType = validated.VoucherType,
            TransactionDate = validated.TransactionDate,
            PrimaryAccountId = validated.PrimaryAccount.Id,
            PrimaryAccountName = validated.PrimaryAccount.Name,
            PaymentMode = validated.PaymentMode,
            DepositType = validated.DepositType,
            ReferenceNumber = NullIfEmpty(request.ReferenceNumber?.Trim()),
            ChequeDate = validated.ChequeDate,
            BankName = NullIfEmpty(request.BankName?.Trim()),
            ExecutiveId = NullIfEmpty(request.ExecutiveId?.Trim()),
            ExecutiveName = NullIfEmpty(request.ExecutiveName?.Trim()),
            PartyName = validated.PartyName,
            GrandTotal = validated.GrandTotal,
            Narration = NullIfEmpty(request.Narration?.Trim()),
            Status = request.PostImmediately ? "Posted" : "Draft",
            PostedAtUtc = request.PostImmediately ? now : null,
            PostedBy = request.PostImmediately ? userId : null,
            CreatedAtUtc = now,
            CreatedBy = userId,
            RowVersion = Guid.NewGuid().ToString("N"),
            Rows = validated.Rows.Select((r, idx) => new AccountingVoucherRow
            {
                Id = $"VCHR-{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}",
                LineNo = idx + 1,
                AccountId = r.Account.Id,
                AccountName = r.Account.Name,
                AccountCategory = r.Account.AccountCategory,
                Particulars = NullIfEmpty(r.Particulars),
                Amount = r.Amount,
                LinkedDocId = NullIfEmpty(r.LinkedDocId),
                LinkedDocNumber = NullIfEmpty(r.LinkedDocNumber)
            }).ToList()
        };

        var jes = new List<JournalEntryLine>();
        if (request.PostImmediately)
        {
            await EnsureSufficientCashForPaymentAsync(voucher, ct);
            jes = BuildVoucherJournalLines(voucher, userId, now);
            _db.JournalEntries.AddRange(jes);
        }

        _db.AccountingVouchers.Add(voucher);
        await _db.SaveChangesAsync(ct);

        return MapVoucherDto(voucher, jes);
    }

    public async Task<VoucherDto> UpdateVoucherAsync(
        string userId,
        string id,
        UpsertVoucherRequestDto request,
        string? ifMatch,
        CancellationToken ct = default)
    {
        var voucher = await _db.AccountingVouchers
            .Include(v => v.Rows)
            .FirstOrDefaultAsync(v => v.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "VOUCHER_NOT_FOUND", $"Voucher '{id}' was not found.");

        if (!string.Equals(voucher.Status, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "VOUCHER_LOCKED",
                "Only Draft vouchers can be edited. Posted vouchers must be reversed.");
        }

        var expectedVersion = !string.IsNullOrWhiteSpace(ifMatch) ? ifMatch.Trim().Trim('"') : request.RowVersion?.Trim();
        if (!string.IsNullOrWhiteSpace(expectedVersion) && !string.Equals(voucher.RowVersion, expectedVersion, StringComparison.Ordinal))
        {
            throw new AppException(StatusCodes.Status412PreconditionFailed, "CONCURRENCY_CONFLICT",
                "This voucher was modified by another request. Please refresh and try again.");
        }

        var validated = await ValidateVoucherRequestAsync(voucher.CompanyId, request, ct);
        var now = DateTime.UtcNow;

        voucher.VoucherType = validated.VoucherType;
        voucher.TransactionDate = validated.TransactionDate;
        voucher.PrimaryAccountId = validated.PrimaryAccount.Id;
        voucher.PrimaryAccountName = validated.PrimaryAccount.Name;
        voucher.PaymentMode = validated.PaymentMode;
        voucher.DepositType = validated.DepositType;
        voucher.ReferenceNumber = NullIfEmpty(request.ReferenceNumber?.Trim());
        voucher.ChequeDate = validated.ChequeDate;
        voucher.BankName = NullIfEmpty(request.BankName?.Trim());
        voucher.ExecutiveId = NullIfEmpty(request.ExecutiveId?.Trim());
        voucher.ExecutiveName = NullIfEmpty(request.ExecutiveName?.Trim());
        voucher.PartyName = validated.PartyName;
        voucher.GrandTotal = validated.GrandTotal;
        voucher.Narration = NullIfEmpty(request.Narration?.Trim());
        voucher.UpdatedAtUtc = now;
        voucher.UpdatedBy = userId;
        voucher.RowVersion = Guid.NewGuid().ToString("N");

        _db.AccountingVoucherRows.RemoveRange(voucher.Rows);
        voucher.Rows.Clear();
        foreach (var (r, idx) in validated.Rows.Select((x, i) => (x, i)))
        {
            voucher.Rows.Add(new AccountingVoucherRow
            {
                Id = $"VCHR-{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}",
                VoucherId = voucher.Id,
                LineNo = idx + 1,
                AccountId = r.Account.Id,
                AccountName = r.Account.Name,
                AccountCategory = r.Account.AccountCategory,
                Particulars = NullIfEmpty(r.Particulars),
                Amount = r.Amount,
                LinkedDocId = NullIfEmpty(r.LinkedDocId),
                LinkedDocNumber = NullIfEmpty(r.LinkedDocNumber)
            });
        }

        var jes = new List<JournalEntryLine>();
        if (request.PostImmediately)
        {
            await EnsureSufficientCashForPaymentAsync(voucher, ct);
            var prefix = VoucherTypePrefixes[voucher.VoucherType];
            voucher.VoucherNumber = await AllocatePostedNumberAsync(voucher.CompanyId, voucher.BranchId, voucher.FinancialYearId, prefix, ct);
            voucher.Status = "Posted";
            voucher.PostedAtUtc = now;
            voucher.PostedBy = userId;
            jes = BuildVoucherJournalLines(voucher, userId, now);
            _db.JournalEntries.AddRange(jes);
        }

        await _db.SaveChangesAsync(ct);
        return MapVoucherDto(voucher, jes);
    }

    public async Task<VoucherDto> PostVoucherAsync(string userId, string id, CancellationToken ct = default)
    {
        var voucher = await _db.AccountingVouchers
            .Include(v => v.Rows)
            .FirstOrDefaultAsync(v => v.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "VOUCHER_NOT_FOUND", $"Voucher '{id}' was not found.");

        if (!string.Equals(voucher.Status, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "VOUCHER_ALREADY_POSTED",
                $"Voucher '{voucher.VoucherNumber}' is already {voucher.Status}.");
        }

        if (voucher.GrandTotal <= 0 || voucher.Rows.Count == 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ZERO_AMOUNT_VOUCHER",
                "Cannot generate accounting entries for a zero-amount voucher.");
        }

        await EnsureSufficientCashForPaymentAsync(voucher, ct);

        var now = DateTime.UtcNow;
        var prefix = VoucherTypePrefixes.GetValueOrDefault(voucher.VoucherType, "VCH");
        if (voucher.VoucherNumber.StartsWith("DRAFT-", StringComparison.OrdinalIgnoreCase))
        {
            voucher.VoucherNumber = await AllocatePostedNumberAsync(voucher.CompanyId, voucher.BranchId, voucher.FinancialYearId, prefix, ct);
        }

        voucher.Status = "Posted";
        voucher.PostedAtUtc = now;
        voucher.PostedBy = userId;
        voucher.UpdatedAtUtc = now;
        voucher.UpdatedBy = userId;
        voucher.RowVersion = Guid.NewGuid().ToString("N");

        var jes = BuildVoucherJournalLines(voucher, userId, now);
        _db.JournalEntries.AddRange(jes);
        await _db.SaveChangesAsync(ct);

        return MapVoucherDto(voucher, jes);
    }

    public async Task<VoucherDto> ReverseVoucherAsync(
        string userId,
        string id,
        ReverseVoucherRequestDto request,
        CancellationToken ct = default)
    {
        var voucher = await _db.AccountingVouchers
            .Include(v => v.Rows)
            .FirstOrDefaultAsync(v => v.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "VOUCHER_NOT_FOUND", $"Voucher '{id}' was not found.");

        if (!string.Equals(voucher.Status, "Posted", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "VOUCHER_NOT_POSTED",
                "Only Posted vouchers can be reversed.");
        }

        var now = DateTime.UtcNow;
        var originalEntries = await _db.JournalEntries
            .Where(j => j.VoucherId == voucher.Id && j.PostingStatus == "Posted")
            .ToListAsync(ct);

        var reversalEntries = new List<JournalEntryLine>();
        foreach (var orig in originalEntries)
        {
            orig.PostingStatus = "Reversed";
            reversalEntries.Add(new JournalEntryLine
            {
                Id = $"JE-{Guid.NewGuid():N}"[..24],
                CompanyId = orig.CompanyId,
                BranchId = orig.BranchId,
                FinancialYearId = orig.FinancialYearId,
                VoucherId = orig.VoucherId,
                SourceDocumentType = orig.SourceDocumentType,
                SourceDocumentId = orig.SourceDocumentId,
                SourceDocumentNumber = orig.SourceDocumentNumber,
                TransactionDate = orig.TransactionDate,
                AccountId = orig.AccountId,
                AccountName = orig.AccountName,
                AccountCategory = orig.AccountCategory,
                DrCr = string.Equals(orig.DrCr, "DR", StringComparison.OrdinalIgnoreCase) ? "CR" : "DR",
                Amount = orig.Amount,
                Narration = $"Reversal of {voucher.VoucherNumber}: {request.Reason ?? "Reversed"}",
                PostingStatus = "Reversed",
                CreatedAtUtc = now,
                CreatedBy = userId
            });
        }

        voucher.Status = "Reversed";
        voucher.ReversedAtUtc = now;
        voucher.ReversedBy = userId;
        voucher.ReversalReason = NullIfEmpty(request.Reason?.Trim()) ?? "Reversed by user";
        voucher.UpdatedAtUtc = now;
        voucher.UpdatedBy = userId;
        voucher.RowVersion = Guid.NewGuid().ToString("N");

        _db.JournalEntries.AddRange(reversalEntries);
        await _db.SaveChangesAsync(ct);

        return MapVoucherDto(voucher, originalEntries.Concat(reversalEntries).ToList());
    }

    public async Task DeleteDraftVoucherAsync(string userId, string id, CancellationToken ct = default)
    {
        var voucher = await _db.AccountingVouchers
            .FirstOrDefaultAsync(v => v.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "VOUCHER_NOT_FOUND", $"Voucher '{id}' was not found.");

        if (!string.Equals(voucher.Status, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status409Conflict, "VOUCHER_LOCKED",
                "Only Draft vouchers can be deleted.");
        }

        _db.AccountingVouchers.Remove(voucher);
        await _db.SaveChangesAsync(ct);
    }

    // ---------------- FINANCIAL REPORTS (Bank Book, Cash Book, Day Book, Trial Balance) ----------------

    public async Task<BankBookResponseDto> GetBankBookAsync(
        BankBookQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(new AccountsScopeQueryDto
        {
            CompanyId = query.CompanyId,
            BranchId = query.BranchId,
            FinancialYearId = query.FinancialYearId,
            FromDate = query.FromDate,
            ToDate = query.ToDate
        }, ct);

        var bankAccountsQuery = _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId && a.AccountCategory == "Bank" && a.IsActive);
        if (!string.IsNullOrWhiteSpace(query.BankAccountId))
            bankAccountsQuery = bankAccountsQuery.Where(a => a.Id == query.BankAccountId.Trim());
        var bankAccounts = await bankAccountsQuery.OrderBy(a => a.Code).ToListAsync(ct);

        var obQuery = _db.AccountOpeningBalances
            .AsNoTracking()
            .Where(ob => ob.CompanyId == companyId && ob.FinancialYearId == fyId);
        if (!IsAllBranches(branchId)) obQuery = obQuery.Where(ob => ob.BranchId == branchId);
        var openings = await obQuery.ToListAsync(ct);

        var jeQuery = _db.JournalEntries
            .AsNoTracking()
            .Where(je =>
                je.CompanyId == companyId &&
                je.FinancialYearId == fyId &&
                je.PostingStatus == "Posted" &&
                je.TransactionDate <= toDate);
        if (!IsAllBranches(branchId)) jeQuery = jeQuery.Where(je => je.BranchId == branchId);
        var allEntries = await jeQuery.OrderBy(je => je.TransactionDate).ThenBy(je => je.CreatedAtUtc).ToListAsync(ct);

        var vouchers = await _db.AccountingVouchers
            .AsNoTracking()
            .Where(v => v.CompanyId == companyId && v.FinancialYearId == fyId)
            .ToDictionaryAsync(v => v.Id, ct);

        var refSearch = (query.ReferenceSearch ?? string.Empty).Trim();
        var txFilter = (query.TransactionType ?? "all").Trim();
        var modeFilter = (query.PaymentMode ?? "all").Trim();

        var sections = new List<BankBookSectionDto>();
        decimal grandOpen = 0m, grandDep = 0m, grandWd = 0m, grandClose = 0m;

        foreach (var acc in bankAccounts)
        {
            var baseOpening = openings
                .Where(ob => ob.AccountId == acc.Id)
                .Sum(x => string.Equals(x.DrCr, "Cr", StringComparison.OrdinalIgnoreCase) ? -x.OpeningBalance : x.OpeningBalance);

            var accEntries = allEntries.Where(e => e.AccountId == acc.Id).ToList();
            var priorDelta = accEntries
                .Where(e => e.TransactionDate < fromDate)
                .Sum(e => string.Equals(e.DrCr, "DR", StringComparison.OrdinalIgnoreCase) ? e.Amount : -e.Amount);

            var opening = baseOpening + priorDelta;
            var running = opening;
            decimal dep = 0m, wd = 0m;
            var rows = new List<BankBookRowDto>();

            foreach (var e in accEntries.Where(e => e.TransactionDate >= fromDate && e.TransactionDate <= toDate))
            {
                vouchers.TryGetValue(e.VoucherId ?? string.Empty, out var v);
                if (!string.Equals(txFilter, "all", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(v?.VoucherType ?? e.SourceDocumentType, txFilter, StringComparison.OrdinalIgnoreCase))
                    continue;
                if (!string.Equals(modeFilter, "all", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(v?.PaymentMode ?? string.Empty, modeFilter, StringComparison.OrdinalIgnoreCase))
                    continue;
                if (!string.IsNullOrEmpty(refSearch) &&
                    !ContainsIgnoreCase(e.SourceDocumentNumber, refSearch) &&
                    !ContainsIgnoreCase(v?.ReferenceNumber, refSearch) &&
                    !ContainsIgnoreCase(e.Narration, refSearch) &&
                    !ContainsIgnoreCase(v?.PartyName, refSearch))
                    continue;

                var isDr = string.Equals(e.DrCr, "DR", StringComparison.OrdinalIgnoreCase);
                var depAmt = isDr ? e.Amount : 0m;
                var wdAmt = isDr ? 0m : e.Amount;
                dep += depAmt;
                wd += wdAmt;
                running += depAmt - wdAmt;

                rows.Add(new BankBookRowDto
                {
                    Id = e.Id,
                    VoucherId = e.VoucherId ?? string.Empty,
                    TransactionDate = e.TransactionDate.ToString("yyyy-MM-dd"),
                    VoucherNumber = e.SourceDocumentNumber,
                    TransactionType = v?.VoucherType ?? e.SourceDocumentType,
                    PaymentMode = v?.PaymentMode ?? "—",
                    ReferenceNumber = v?.ReferenceNumber ?? string.Empty,
                    Particulars = e.Narration ?? "—",
                    Counterparty = v?.PartyName ?? "—",
                    DepositAmount = depAmt,
                    WithdrawalAmount = wdAmt,
                    RunningBalance = Math.Abs(running),
                    RunningDrCr = running >= 0 ? "Dr" : "Cr"
                });
            }

            grandOpen += opening;
            grandDep += dep;
            grandWd += wd;
            grandClose += running;

            sections.Add(new BankBookSectionDto
            {
                AccountId = acc.Id,
                AccountCode = acc.Code,
                AccountName = acc.Name,
                MaskedAccountRef = acc.MaskedAccountRef ?? string.Empty,
                OpeningBalance = Math.Abs(opening),
                OpeningDrCr = opening >= 0 ? "Dr" : "Cr",
                TotalDeposits = dep,
                TotalWithdrawals = wd,
                ClosingBalance = Math.Abs(running),
                ClosingDrCr = running >= 0 ? "Dr" : "Cr",
                Rows = rows
            });
        }

        return new BankBookResponseDto
        {
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd"),
            Sections = sections,
            Summary = new BankBookSummaryDto
            {
                OpeningBalance = grandOpen,
                TotalDeposits = grandDep,
                TotalWithdrawals = grandWd,
                ClosingBalance = grandClose
            }
        };
    }

    public async Task<CashBookResponseDto> GetCashBookAsync(
        CashBookQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(new AccountsScopeQueryDto
        {
            CompanyId = query.CompanyId,
            BranchId = query.BranchId,
            FinancialYearId = query.FinancialYearId,
            FromDate = query.FromDate,
            ToDate = query.ToDate
        }, ct);

        var cashAccountsQuery = _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId && a.AccountCategory == "Cash" && a.IsActive);
        if (!string.IsNullOrWhiteSpace(query.CashAccountId))
            cashAccountsQuery = cashAccountsQuery.Where(a => a.Id == query.CashAccountId.Trim());
        var cashAccounts = await cashAccountsQuery.OrderBy(a => a.Code).ToListAsync(ct);

        var obQuery = _db.AccountOpeningBalances
            .AsNoTracking()
            .Where(ob => ob.CompanyId == companyId && ob.FinancialYearId == fyId);
        if (!IsAllBranches(branchId)) obQuery = obQuery.Where(ob => ob.BranchId == branchId);
        var openings = await obQuery.ToListAsync(ct);

        var jeQuery = _db.JournalEntries
            .AsNoTracking()
            .Where(je =>
                je.CompanyId == companyId &&
                je.FinancialYearId == fyId &&
                je.PostingStatus == "Posted" &&
                je.TransactionDate <= toDate);
        if (!IsAllBranches(branchId)) jeQuery = jeQuery.Where(je => je.BranchId == branchId);
        var allEntries = await jeQuery.OrderBy(je => je.TransactionDate).ThenBy(je => je.CreatedAtUtc).ToListAsync(ct);

        var vouchers = await _db.AccountingVouchers
            .AsNoTracking()
            .Where(v => v.CompanyId == companyId && v.FinancialYearId == fyId)
            .ToDictionaryAsync(v => v.Id, ct);

        var sections = new List<CashBookSectionDto>();
        decimal grandOpen = 0m, grandRec = 0m, grandPay = 0m, grandClose = 0m;

        foreach (var acc in cashAccounts)
        {
            var baseOpening = openings
                .Where(ob => ob.AccountId == acc.Id)
                .Sum(x => string.Equals(x.DrCr, "Cr", StringComparison.OrdinalIgnoreCase) ? -x.OpeningBalance : x.OpeningBalance);

            var accEntries = allEntries.Where(e => e.AccountId == acc.Id).ToList();
            var priorDelta = accEntries
                .Where(e => e.TransactionDate < fromDate)
                .Sum(e => string.Equals(e.DrCr, "DR", StringComparison.OrdinalIgnoreCase) ? e.Amount : -e.Amount);

            var opening = baseOpening + priorDelta;
            var running = opening;
            decimal rec = 0m, pay = 0m;
            var rows = new List<CashBookRowDto>();

            foreach (var e in accEntries.Where(e => e.TransactionDate >= fromDate && e.TransactionDate <= toDate))
            {
                vouchers.TryGetValue(e.VoucherId ?? string.Empty, out var v);
                var isDr = string.Equals(e.DrCr, "DR", StringComparison.OrdinalIgnoreCase);
                var recAmt = isDr ? e.Amount : 0m;
                var payAmt = isDr ? 0m : e.Amount;
                rec += recAmt;
                pay += payAmt;
                running += recAmt - payAmt;

                rows.Add(new CashBookRowDto
                {
                    Id = e.Id,
                    VoucherId = e.VoucherId ?? string.Empty,
                    TransactionDate = e.TransactionDate.ToString("yyyy-MM-dd"),
                    VoucherNumber = e.SourceDocumentNumber,
                    TransactionType = v?.VoucherType ?? e.SourceDocumentType,
                    Particulars = e.Narration ?? "—",
                    Counterparty = v?.PartyName ?? "—",
                    ReceiptAmount = recAmt,
                    PaymentAmount = payAmt,
                    RunningBalance = Math.Abs(running),
                    RunningDrCr = running >= 0 ? "Dr" : "Cr"
                });
            }

            grandOpen += opening;
            grandRec += rec;
            grandPay += pay;
            grandClose += running;

            sections.Add(new CashBookSectionDto
            {
                AccountId = acc.Id,
                AccountCode = acc.Code,
                AccountName = acc.Name,
                OpeningBalance = Math.Abs(opening),
                OpeningDrCr = opening >= 0 ? "Dr" : "Cr",
                TotalReceipts = rec,
                TotalPayments = pay,
                ClosingBalance = Math.Abs(running),
                ClosingDrCr = running >= 0 ? "Dr" : "Cr",
                Rows = rows
            });
        }

        return new CashBookResponseDto
        {
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd"),
            Sections = sections,
            Summary = new CashBookSummaryDto
            {
                OpeningBalance = grandOpen,
                TotalReceipts = grandRec,
                TotalPayments = grandPay,
                ClosingBalance = grandClose
            }
        };
    }

    public async Task<DayBookResponseDto> GetDayBookAsync(
        DayBookQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(new AccountsScopeQueryDto
        {
            CompanyId = query.CompanyId,
            BranchId = query.BranchId,
            FinancialYearId = query.FinancialYearId,
            FromDate = query.FromDate,
            ToDate = query.ToDate
        }, ct);

        var jeQuery = _db.JournalEntries
            .AsNoTracking()
            .Where(je =>
                je.CompanyId == companyId &&
                je.FinancialYearId == fyId &&
                je.PostingStatus == "Posted" &&
                je.TransactionDate >= fromDate &&
                je.TransactionDate <= toDate);

        if (!IsAllBranches(branchId)) jeQuery = jeQuery.Where(je => je.BranchId == branchId);
        if (!string.IsNullOrWhiteSpace(query.AccountId)) jeQuery = jeQuery.Where(je => je.AccountId == query.AccountId.Trim());

        var entries = await jeQuery
            .OrderByDescending(je => je.TransactionDate)
            .ThenByDescending(je => je.CreatedAtUtc)
            .ToListAsync(ct);

        var vouchers = await _db.AccountingVouchers
            .AsNoTracking()
            .Where(v => v.CompanyId == companyId && v.FinancialYearId == fyId)
            .ToDictionaryAsync(v => v.Id, ct);

        var filtered = entries.Where(e =>
        {
            vouchers.TryGetValue(e.VoucherId ?? string.Empty, out var v);
            var txType = v?.VoucherType ?? e.SourceDocumentType;
            var mod = e.SourceDocumentType == "Voucher" ? "Accounts" : "Billing";
            if (!string.IsNullOrWhiteSpace(query.VoucherType) &&
                !string.Equals(query.VoucherType, "all", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(txType, query.VoucherType.Trim(), StringComparison.OrdinalIgnoreCase))
                return false;
            if (!string.IsNullOrWhiteSpace(query.SourceModule) &&
                !string.Equals(query.SourceModule, "all", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(mod, query.SourceModule.Trim(), StringComparison.OrdinalIgnoreCase))
                return false;
            return true;
        }).ToList();

        var txGroups = filtered
            .GroupBy(e => !string.IsNullOrWhiteSpace(e.VoucherId) ? e.VoucherId! : $"{e.SourceDocumentType}::{e.SourceDocumentId}")
            .Select(g =>
            {
                var first = g.First();
                vouchers.TryGetValue(first.VoucherId ?? string.Empty, out var v);
                var dr = g.Where(x => string.Equals(x.DrCr, "DR", StringComparison.OrdinalIgnoreCase)).Sum(x => x.Amount);
                var cr = g.Where(x => string.Equals(x.DrCr, "CR", StringComparison.OrdinalIgnoreCase)).Sum(x => x.Amount);
                return new DayBookTransactionDto
                {
                    TxKey = g.Key,
                    VoucherId = first.VoucherId ?? string.Empty,
                    SourceDocumentId = first.SourceDocumentId,
                    SourceModule = first.SourceDocumentType == "Voucher" ? "Accounts" : "Billing",
                    PostingDate = first.TransactionDate.ToString("yyyy-MM-dd"),
                    VoucherNumber = first.SourceDocumentNumber,
                    TransactionType = v?.VoucherType ?? first.SourceDocumentType,
                    DebitAmount = dr,
                    CreditAmount = cr,
                    Lines = g.Select(MapJournalDto).ToList()
                };
            })
            .ToList();

        var totalDr = filtered.Where(x => string.Equals(x.DrCr, "DR", StringComparison.OrdinalIgnoreCase)).Sum(x => x.Amount);
        var totalCr = filtered.Where(x => string.Equals(x.DrCr, "CR", StringComparison.OrdinalIgnoreCase)).Sum(x => x.Amount);

        return new DayBookResponseDto
        {
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd"),
            Transactions = txGroups,
            Rows = filtered.Select(MapJournalDto).ToList(),
            Summary = new DayBookSummaryDto
            {
                TransactionCount = txGroups.Count,
                LineCount = filtered.Count,
                TotalDebit = totalDr,
                TotalCredit = totalCr,
                IsBalanced = totalDr == totalCr
            }
        };
    }

    public async Task<TrialBalanceResponseDto> GetTrialBalanceAsync(
        TrialBalanceQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(new AccountsScopeQueryDto
        {
            CompanyId = query.CompanyId,
            BranchId = query.BranchId,
            FinancialYearId = query.FinancialYearId,
            FromDate = query.FromDate,
            ToDate = query.ToDate
        }, ct);

        var groups = await _db.AccountGroups
            .AsNoTracking()
            .Where(g => g.CompanyId == companyId)
            .ToDictionaryAsync(g => g.Id, ct);

        var accountsQuery = _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId && a.IsActive);
        if (!string.IsNullOrWhiteSpace(query.AccountGroupId))
            accountsQuery = accountsQuery.Where(a => a.AccountGroupId == query.AccountGroupId.Trim());
        var accounts = await accountsQuery.OrderBy(a => a.Code).ToListAsync(ct);

        var obQuery = _db.AccountOpeningBalances
            .AsNoTracking()
            .Where(ob => ob.CompanyId == companyId && ob.FinancialYearId == fyId);
        if (!IsAllBranches(branchId)) obQuery = obQuery.Where(ob => ob.BranchId == branchId);
        var openings = await obQuery.ToListAsync(ct);

        var jeQuery = _db.JournalEntries
            .AsNoTracking()
            .Where(je =>
                je.CompanyId == companyId &&
                je.FinancialYearId == fyId &&
                je.PostingStatus == "Posted" &&
                je.TransactionDate <= toDate);
        if (!IsAllBranches(branchId)) jeQuery = jeQuery.Where(je => je.BranchId == branchId);
        var entries = await jeQuery.ToListAsync(ct);

        var rows = new List<TrialBalanceRowDto>();
        decimal totOpDr = 0m, totOpCr = 0m, totPerDr = 0m, totPerCr = 0m, totClDr = 0m, totClCr = 0m;

        foreach (var acc in accounts)
        {
            var grp = groups.GetValueOrDefault(acc.AccountGroupId);
            var baseOpen = openings
                .Where(ob => ob.AccountId == acc.Id)
                .Sum(x => string.Equals(x.DrCr, "Cr", StringComparison.OrdinalIgnoreCase) ? -x.OpeningBalance : x.OpeningBalance);

            var accEntries = entries.Where(e => e.AccountId == acc.Id).ToList();
            var priorDelta = accEntries
                .Where(e => e.TransactionDate < fromDate)
                .Sum(e => string.Equals(e.DrCr, "DR", StringComparison.OrdinalIgnoreCase) ? e.Amount : -e.Amount);

            var openSigned = baseOpen + priorDelta;
            var openDr = openSigned > 0 ? openSigned : 0m;
            var openCr = openSigned < 0 ? -openSigned : 0m;

            var perDr = accEntries
                .Where(e => e.TransactionDate >= fromDate && e.TransactionDate <= toDate && string.Equals(e.DrCr, "DR", StringComparison.OrdinalIgnoreCase))
                .Sum(e => e.Amount);
            var perCr = accEntries
                .Where(e => e.TransactionDate >= fromDate && e.TransactionDate <= toDate && string.Equals(e.DrCr, "CR", StringComparison.OrdinalIgnoreCase))
                .Sum(e => e.Amount);

            var closeSigned = openSigned + perDr - perCr;
            var closeDr = closeSigned > 0 ? closeSigned : 0m;
            var closeCr = closeSigned < 0 ? -closeSigned : 0m;

            var hasActivity = openDr > 0 || openCr > 0 || perDr > 0 || perCr > 0 || closeDr > 0 || closeCr > 0;
            if (!query.IncludeZeroBalances && !hasActivity) continue;

            totOpDr += openDr;
            totOpCr += openCr;
            totPerDr += perDr;
            totPerCr += perCr;
            totClDr += closeDr;
            totClCr += closeCr;

            rows.Add(new TrialBalanceRowDto
            {
                AccountId = acc.Id,
                AccountCode = acc.Code,
                AccountName = acc.Name,
                AccountGroupId = acc.AccountGroupId,
                GroupName = grp?.Name ?? "—",
                Nature = grp?.Nature ?? "Asset",
                OpeningDebit = openDr,
                OpeningCredit = openCr,
                PeriodDebit = perDr,
                PeriodCredit = perCr,
                ClosingDebit = closeDr,
                ClosingCredit = closeCr
            });
        }

        var warnings = await EvaluateWarningsAsync(companyId, ct);

        return new TrialBalanceResponseDto
        {
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd"),
            Rows = rows,
            Totals = new TrialBalanceTotalsDto
            {
                OpeningDebit = totOpDr,
                OpeningCredit = totOpCr,
                PeriodDebit = totPerDr,
                PeriodCredit = totPerCr,
                ClosingDebit = totClDr,
                ClosingCredit = totClCr,
                Difference = Math.Abs(totClDr - totClCr),
                IsBalanced = totClDr == totClCr
            },
            Warnings = warnings,
            BranchScopeIncomplete = !IsAllBranches(branchId) && totClDr != totClCr
        };
    }

    // ---------------- LEDGERS (Accounts Ledger & Group Accounts Ledger) ----------------

    public async Task<AccountsLedgerResponseDto> GetAccountsLedgerAsync(
        AccountsLedgerQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(new AccountsScopeQueryDto
        {
            CompanyId = query.CompanyId,
            BranchId = query.BranchId,
            FinancialYearId = query.FinancialYearId,
            FromDate = query.FromDate,
            ToDate = query.ToDate
        }, ct);

        var groups = await GetAccountGroupsAsync(companyId, ct);
        var groupNames = groups.ToDictionary(g => g.Id, g => g.Name);

        var accountsQuery = _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId && a.IsActive);

        if (!string.IsNullOrWhiteSpace(query.AccountGroupId))
            accountsQuery = accountsQuery.Where(a => a.AccountGroupId == query.AccountGroupId.Trim());

        var targetIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (!string.IsNullOrWhiteSpace(query.AccountId) && !string.Equals(query.AccountId, "all", StringComparison.OrdinalIgnoreCase))
            targetIds.Add(query.AccountId.Trim());
        if (!string.IsNullOrWhiteSpace(query.AccountIds))
        {
            foreach (var part in query.AccountIds.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                if (!string.Equals(part, "ALL", StringComparison.OrdinalIgnoreCase)) targetIds.Add(part);
            }
        }

        var accounts = await accountsQuery.OrderBy(a => a.Code).ToListAsync(ct);
        if (targetIds.Count > 0)
            accounts = accounts.Where(a => targetIds.Contains(a.Id)).ToList();

        var obQuery = _db.AccountOpeningBalances
            .AsNoTracking()
            .Where(ob => ob.CompanyId == companyId && ob.FinancialYearId == fyId);
        if (!IsAllBranches(branchId)) obQuery = obQuery.Where(ob => ob.BranchId == branchId);
        var openings = await obQuery.ToListAsync(ct);

        var jeQuery = _db.JournalEntries
            .AsNoTracking()
            .Where(je =>
                je.CompanyId == companyId &&
                je.FinancialYearId == fyId &&
                je.PostingStatus == "Posted" &&
                je.TransactionDate <= toDate);
        if (!IsAllBranches(branchId)) jeQuery = jeQuery.Where(je => je.BranchId == branchId);
        var allEntries = await jeQuery.OrderBy(je => je.TransactionDate).ThenBy(je => je.CreatedAtUtc).ToListAsync(ct);

        var vouchers = await _db.AccountingVouchers
            .AsNoTracking()
            .Where(v => v.CompanyId == companyId && v.FinancialYearId == fyId)
            .ToDictionaryAsync(v => v.Id, ct);

        var sections = new List<AccountLedgerSectionDto>();

        foreach (var acc in accounts)
        {
            var baseOpening = openings
                .Where(ob => ob.AccountId == acc.Id)
                .Sum(x => string.Equals(x.DrCr, "Cr", StringComparison.OrdinalIgnoreCase) ? -x.OpeningBalance : x.OpeningBalance);

            var accEntries = allEntries.Where(e => e.AccountId == acc.Id).ToList();
            var priorDelta = accEntries
                .Where(e => e.TransactionDate < fromDate)
                .Sum(e => string.Equals(e.DrCr, "DR", StringComparison.OrdinalIgnoreCase) ? e.Amount : -e.Amount);

            var opening = baseOpening + priorDelta;
            var running = opening;
            decimal totalDr = 0m, totalCr = 0m;
            var rows = new List<LedgerTransactionRowDto>();

            foreach (var e in accEntries.Where(e => e.TransactionDate >= fromDate && e.TransactionDate <= toDate))
            {
                vouchers.TryGetValue(e.VoucherId ?? string.Empty, out var v);
                var txType = v?.VoucherType ?? e.SourceDocumentType;
                var mod = e.SourceDocumentType == "Voucher" ? "Accounts" : "Billing";

                if (!string.IsNullOrWhiteSpace(query.VoucherType) &&
                    !string.Equals(query.VoucherType, "all", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(txType, query.VoucherType.Trim(), StringComparison.OrdinalIgnoreCase))
                    continue;
                if (!string.IsNullOrWhiteSpace(query.SourceModule) &&
                    !string.Equals(query.SourceModule, "all", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(mod, query.SourceModule.Trim(), StringComparison.OrdinalIgnoreCase))
                    continue;

                var isDr = string.Equals(e.DrCr, "DR", StringComparison.OrdinalIgnoreCase);
                var drAmt = isDr ? e.Amount : 0m;
                var crAmt = isDr ? 0m : e.Amount;
                totalDr += drAmt;
                totalCr += crAmt;
                running += drAmt - crAmt;

                rows.Add(new LedgerTransactionRowDto
                {
                    Id = e.Id,
                    VoucherId = e.VoucherId ?? string.Empty,
                    SourceDocumentId = e.SourceDocumentId,
                    SourceModule = mod,
                    PostingDate = e.TransactionDate.ToString("yyyy-MM-dd"),
                    VoucherNumber = e.SourceDocumentNumber,
                    VoucherType = txType,
                    Particulars = e.Narration ?? "—",
                    Reference = v?.ReferenceNumber ?? "—",
                    DebitAmount = drAmt,
                    CreditAmount = crAmt,
                    RunningBalance = Math.Abs(running),
                    RunningDrCr = running >= 0 ? "Dr" : "Cr"
                });
            }

            sections.Add(new AccountLedgerSectionDto
            {
                AccountId = acc.Id,
                AccountCode = acc.Code,
                AccountName = acc.Name,
                AccountGroupName = groupNames.GetValueOrDefault(acc.AccountGroupId, "—"),
                OpeningBalance = Math.Abs(opening),
                OpeningDrCr = opening >= 0 ? "Dr" : "Cr",
                TotalDebit = totalDr,
                TotalCredit = totalCr,
                ClosingBalance = Math.Abs(running),
                ClosingDrCr = running >= 0 ? "Dr" : "Cr",
                Rows = rows
            });
        }

        return new AccountsLedgerResponseDto
        {
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd"),
            Sections = sections,
            Groups = groups
        };
    }

    public async Task<GroupLedgerResponseDto> GetGroupAccountsLedgerAsync(
        GroupLedgerQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(new AccountsScopeQueryDto
        {
            CompanyId = query.CompanyId,
            BranchId = query.BranchId,
            FinancialYearId = query.FinancialYearId,
            FromDate = query.FromDate,
            ToDate = query.ToDate
        }, ct);

        var allGroups = await _db.AccountGroups
            .AsNoTracking()
            .Where(g => g.CompanyId == companyId)
            .ToListAsync(ct);

        var groupIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (!string.IsNullOrWhiteSpace(query.AccountGroupId) &&
            !string.Equals(query.AccountGroupId, "all", StringComparison.OrdinalIgnoreCase))
        {
            var root = query.AccountGroupId.Trim();
            groupIds.Add(root);
            if (query.IncludeSubgroups)
            {
                var changed = true;
                while (changed)
                {
                    changed = false;
                    foreach (var g in allGroups)
                    {
                        if (!string.IsNullOrWhiteSpace(g.ParentGroupId) &&
                            groupIds.Contains(g.ParentGroupId) &&
                            groupIds.Add(g.Id))
                        {
                            changed = true;
                        }
                    }
                }
            }
        }
        else
        {
            foreach (var g in allGroups) groupIds.Add(g.Id);
        }

        var matchingAccountIds = await _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId && a.IsActive && groupIds.Contains(a.AccountGroupId))
            .Select(a => a.Id)
            .Distinct()
            .ToListAsync(ct);

        var ledger = await GetAccountsLedgerAsync(new AccountsLedgerQueryDto
        {
            CompanyId = companyId,
            BranchId = branchId,
            FinancialYearId = fyId,
            AccountIds = matchingAccountIds.Count > 0 ? string.Join(",", matchingAccountIds) : "__NONE__",
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd")
        }, ct);

        var sections = query.IncludeZeroBalances
            ? ledger.Sections.ToList()
            : ledger.Sections.Where(s => s.OpeningBalance > 0 || s.TotalDebit > 0 || s.TotalCredit > 0 || s.ClosingBalance > 0).ToList();

        var signedOpen = sections.Sum(s => s.OpeningDrCr == "Cr" ? -s.OpeningBalance : s.OpeningBalance);
        var totalDr = sections.Sum(s => s.TotalDebit);
        var totalCr = sections.Sum(s => s.TotalCredit);
        var signedClose = signedOpen + totalDr - totalCr;

        return new GroupLedgerResponseDto
        {
            FromDate = ledger.FromDate,
            ToDate = ledger.ToDate,
            AccountsMatched = sections.Count,
            GroupOpening = Math.Abs(signedOpen),
            GroupOpeningDrCr = signedOpen >= 0 ? "Dr" : "Cr",
            TotalDebit = totalDr,
            TotalCredit = totalCr,
            GroupClosing = Math.Abs(signedClose),
            GroupClosingDrCr = signedClose >= 0 ? "Dr" : "Cr",
            Sections = sections
        };
    }

    // ---------------- GST REGISTERS (Print Media & Electronic Media) ----------------

    public async Task<GstRegisterResponseDto> GetGstRegisterAsync(
        string mediaType,
        GstRegisterQueryDto query,
        CancellationToken ct = default)
    {
        var (companyId, branchId, fyId, fromDate, toDate) = await ResolveScopeAsync(new AccountsScopeQueryDto
        {
            CompanyId = query.CompanyId,
            BranchId = query.BranchId,
            FinancialYearId = query.FinancialYearId,
            FromDate = query.FromDate,
            ToDate = query.ToDate
        }, ct);

        var normalizedMedia = string.Equals(mediaType, "Electronic", StringComparison.OrdinalIgnoreCase)
            ? "Electronic"
            : "Print";

        var company = await _db.Companies.AsNoTracking().FirstOrDefaultAsync(c => c.Id == companyId, ct);
        var companyStateCode = company?.StateCode ?? "37";

        var clients = await _db.Clients.AsNoTracking().Where(c => c.CompanyId == companyId).ToDictionaryAsync(c => c.Id, ct);
        var states = await _db.States.AsNoTracking().ToDictionaryAsync(s => s.Id, ct);

        var billsQuery = _db.ClientBills
            .AsNoTracking()
            .Where(b =>
                b.CompanyId == companyId &&
                b.FinancialYearId == fyId &&
                b.MediaType == normalizedMedia &&
                b.LifecycleStatus == "Issued" &&
                b.Status != "Cancelled" &&
                b.TransactionDate >= fromDate &&
                b.TransactionDate <= toDate);

        if (!IsAllBranches(branchId)) billsQuery = billsQuery.Where(b => b.BranchId == branchId);
        if (!string.IsNullOrWhiteSpace(query.ClientId)) billsQuery = billsQuery.Where(b => b.ClientId == query.ClientId.Trim());

        var bills = await billsQuery.OrderBy(b => b.TransactionDate).ThenBy(b => b.BillNumber).ToListAsync(ct);

        var hsnSac = normalizedMedia == "Electronic" ? "998366" : "998363";
        var gstRate = normalizedMedia == "Electronic" ? 18m : 5m;

        var rows = new List<GstRegisterRowDto>();
        foreach (var b in bills)
        {
            clients.TryGetValue(b.ClientId, out var client);
            var gstin = client?.Gstin ?? string.Empty;
            var isRegistered = !string.IsNullOrWhiteSpace(gstin);

            if (!string.IsNullOrWhiteSpace(query.RegistrationType) &&
                !string.Equals(query.RegistrationType, "all", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(query.RegistrationType, "Registered", StringComparison.OrdinalIgnoreCase) && !isRegistered) continue;
                if (string.Equals(query.RegistrationType, "Unregistered", StringComparison.OrdinalIgnoreCase) && isRegistered) continue;
            }

            if (!string.IsNullOrWhiteSpace(query.GstinQuery) &&
                !ContainsIgnoreCase(gstin, query.GstinQuery.Trim()))
                continue;

            var clientStateCode = isRegistered && gstin.Length >= 2 ? gstin[..2] : companyStateCode;
            if (!string.IsNullOrWhiteSpace(query.StateId) &&
                !string.Equals(query.StateId, "all", StringComparison.OrdinalIgnoreCase))
            {
                if (states.TryGetValue(query.StateId.Trim(), out var st) &&
                    !string.Equals(st.GstStateCode, clientStateCode, StringComparison.OrdinalIgnoreCase))
                    continue;
            }

            var taxable = Math.Round(b.TotalAmount / (1m + gstRate / 100m), 2, MidpointRounding.AwayFromZero);
            var totalGst = b.TotalAmount - taxable;
            var isInterState = !string.Equals(clientStateCode, companyStateCode, StringComparison.OrdinalIgnoreCase);
            var cgst = isInterState ? 0m : Math.Round(totalGst / 2m, 2, MidpointRounding.AwayFromZero);
            var sgst = isInterState ? 0m : totalGst - cgst;
            var igst = isInterState ? totalGst : 0m;

            var stateName = states.Values.FirstOrDefault(s => s.GstStateCode == clientStateCode)?.Name ?? client?.City ?? "Andhra Pradesh";

            rows.Add(new GstRegisterRowDto
            {
                Id = b.Id,
                BillNumber = b.BillNumber,
                BillDate = b.TransactionDate.ToString("yyyy-MM-dd"),
                DocumentType = "Invoice",
                ClientId = b.ClientId,
                ClientName = b.ClientName,
                Gstin = gstin,
                PlaceOfSupply = $"{clientStateCode}-{stateName}",
                BranchId = b.BranchId,
                MediaReference = b.ReleaseOrderId ?? "—",
                HsnSac = hsnSac,
                TaxableValue = taxable,
                GstRate = gstRate,
                Cgst = cgst,
                Sgst = sgst,
                Igst = igst,
                Cess = 0m,
                TotalGst = totalGst,
                InvoiceTotal = b.TotalAmount,
                Status = b.Status
            });
        }

        return new GstRegisterResponseDto
        {
            MediaType = normalizedMedia,
            FromDate = fromDate.ToString("yyyy-MM-dd"),
            ToDate = toDate.ToString("yyyy-MM-dd"),
            Rows = rows,
            Summary = new GstRegisterSummaryDto
            {
                DocumentCount = rows.Count,
                TaxableValue = rows.Sum(r => r.TaxableValue),
                Cgst = rows.Sum(r => r.Cgst),
                Sgst = rows.Sum(r => r.Sgst),
                Igst = rows.Sum(r => r.Igst),
                TotalGst = rows.Sum(r => r.TotalGst),
                InvoiceTotal = rows.Sum(r => r.InvoiceTotal)
            }
        };
    }

    // ---------------- ACCOUNT GROUPS & ACCOUNTS MASTER CRUD + GSTIN UPDATION ----------------

    public async Task<AccountGroupDto> CreateAccountGroupAsync(UpsertAccountGroupRequestDto request, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(request.CompanyId, ct);
        var name = request.Name.Trim();
        var parentId = NullIfEmpty(request.ParentGroupId ?? request.ParentId);

        if (await _db.AccountGroups.AnyAsync(g => g.CompanyId == compId && g.ParentGroupId == parentId && g.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_GROUP", $"Account group '{name}' already exists under this parent.");

        var code = string.IsNullOrWhiteSpace(request.Code)
            ? $"GRP-{(await _db.AccountGroups.CountAsync(g => g.CompanyId == compId, ct) + 1):D2}"
            : request.Code.Trim().ToUpperInvariant();

        if (await _db.AccountGroups.AnyAsync(g => g.CompanyId == compId && g.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_GROUP_CODE", $"Account group code '{code}' already exists.");

        var entity = new AccountGroup
        {
            Id = $"{compId}-GRP-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
            CompanyId = compId,
            Code = code,
            Name = name,
            ParentGroupId = parentId,
            Nature = NullIfEmpty(request.Nature ?? request.Category) ?? "Asset",
            AccountOrder = request.AccountOrder,
            IsSystem = false,
            IsActive = !string.Equals((request.Status ?? "Active").Trim(), "Inactive", StringComparison.OrdinalIgnoreCase)
        };
        _db.AccountGroups.Add(entity);
        await _db.SaveChangesAsync(ct);

        var list = await GetAccountGroupsAsync(compId, ct);
        return list.First(g => g.Id == entity.Id);
    }

    public async Task<AccountGroupDto> UpdateAccountGroupAsync(string id, UpsertAccountGroupRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.AccountGroups.FirstOrDefaultAsync(g => g.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "GROUP_NOT_FOUND", $"Account group '{id}' not found.");

        var parentId = NullIfEmpty(request.ParentGroupId ?? request.ParentId);
        if (string.Equals(parentId, entity.Id, StringComparison.OrdinalIgnoreCase))
            throw new AppException(StatusCodes.Status400BadRequest, "GROUP_CYCLE", "An account group cannot be its own parent.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code) ? entity.Code : request.Code.Trim().ToUpperInvariant();

        if (await _db.AccountGroups.AnyAsync(g => g.CompanyId == entity.CompanyId && g.Id != entity.Id && g.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_GROUP_CODE", $"Account group code '{code}' already exists.");

        entity.Name = name;
        entity.Code = code;
        entity.ParentGroupId = parentId;
        entity.Nature = NullIfEmpty(request.Nature ?? request.Category) ?? entity.Nature;
        entity.AccountOrder = request.AccountOrder;
        if (!string.IsNullOrWhiteSpace(request.Status))
            entity.IsActive = !string.Equals(request.Status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);

        await _db.SaveChangesAsync(ct);
        var list = await GetAccountGroupsAsync(entity.CompanyId, ct);
        return list.First(g => g.Id == entity.Id);
    }

    public async Task<AccountGroupDto> UpdateAccountGroupStatusAsync(string id, string status, CancellationToken ct = default)
    {
        var entity = await _db.AccountGroups.FirstOrDefaultAsync(g => g.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "GROUP_NOT_FOUND", $"Account group '{id}' not found.");

        entity.IsActive = !string.Equals(status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);
        await _db.SaveChangesAsync(ct);
        var list = await GetAccountGroupsAsync(entity.CompanyId, ct);
        return list.First(g => g.Id == entity.Id);
    }

    public async Task DeleteAccountGroupAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.AccountGroups.FirstOrDefaultAsync(g => g.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "GROUP_NOT_FOUND", $"Account group '{id}' not found.");

        if (entity.IsSystem)
            throw new AppException(StatusCodes.Status409Conflict, "SYSTEM_GROUP_LOCKED", "System account groups cannot be deleted.");

        var childCount = await _db.AccountGroups.CountAsync(g => g.ParentGroupId == entity.Id, ct);
        var accCount = await _db.AccountMasters.CountAsync(a => a.AccountGroupId == entity.Id, ct);
        if (childCount > 0 || accCount > 0)
            throw new AppException(StatusCodes.Status409Conflict, "GROUP_IN_USE",
                $"Cannot delete account group: referenced by {childCount} subgroup(s) and {accCount} account(s).");

        _db.AccountGroups.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<AccountMasterDto> CreateAccountAsync(UpsertAccountMasterRequestDto request, CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(request.CompanyId, ct);
        var group = await _db.AccountGroups.AsNoTracking().FirstOrDefaultAsync(g => g.Id == request.AccountGroupId.Trim() && g.CompanyId == compId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_GROUP", $"Account group '{request.AccountGroupId}' not found.");

        var code = string.IsNullOrWhiteSpace(request.Code)
            ? $"ACC-{(await _db.AccountMasters.CountAsync(a => a.CompanyId == compId, ct) + 1):D3}"
            : request.Code.Trim().ToUpperInvariant();

        if (await _db.AccountMasters.AnyAsync(a => a.CompanyId == compId && a.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_ACCOUNT_CODE", $"Account code '{code}' already exists.");

        var entity = new AccountMaster
        {
            Id = $"ACC-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
            CompanyId = compId,
            Code = code,
            Name = request.Name.Trim(),
            AccountGroupId = group.Id,
            AccountCategory = request.AccountCategory.Trim(),
            MediaType = NullIfEmpty(request.MediaType?.Trim()),
            TaxType = NullIfEmpty(request.TaxType?.Trim()) ?? "Exempt",
            PermissionMode = NullIfEmpty(request.PermissionMode?.Trim()) ?? "All",
            Gstin = NullIfEmpty(request.Gstin?.Trim().ToUpperInvariant()),
            Pan = NullIfEmpty(request.Pan?.Trim().ToUpperInvariant()),
            HsnSac = NullIfEmpty(request.HsnSac?.Trim()),
            MaskedAccountRef = NullIfEmpty(request.MaskedAccountRef?.Trim()),
            CityName = NullIfEmpty(request.City?.Trim()),
            StateName = NullIfEmpty(request.State?.Trim()),
            IsActive = !string.Equals((request.Status ?? "Active").Trim(), "Inactive", StringComparison.OrdinalIgnoreCase),
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.AccountMasters.Add(entity);
        await _db.SaveChangesAsync(ct);

        return MapAccountDto(entity, group.Name);
    }

    public async Task<AccountMasterDto> UpdateAccountAsync(string id, UpsertAccountMasterRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.AccountMasters.FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "ACCOUNT_NOT_FOUND", $"Account '{id}' not found.");

        var group = await _db.AccountGroups.AsNoTracking().FirstOrDefaultAsync(g => g.Id == request.AccountGroupId.Trim() && g.CompanyId == entity.CompanyId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_GROUP", $"Account group '{request.AccountGroupId}' not found.");

        var code = string.IsNullOrWhiteSpace(request.Code) ? entity.Code : request.Code.Trim().ToUpperInvariant();
        if (await _db.AccountMasters.AnyAsync(a => a.CompanyId == entity.CompanyId && a.Id != entity.Id && a.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_ACCOUNT_CODE", $"Account code '{code}' already exists.");

        entity.Code = code;
        entity.Name = request.Name.Trim();
        entity.AccountGroupId = group.Id;
        entity.AccountCategory = request.AccountCategory.Trim();
        entity.MediaType = NullIfEmpty(request.MediaType?.Trim());
        entity.TaxType = NullIfEmpty(request.TaxType?.Trim()) ?? entity.TaxType;
        entity.PermissionMode = NullIfEmpty(request.PermissionMode?.Trim()) ?? entity.PermissionMode;
        entity.Gstin = NullIfEmpty(request.Gstin?.Trim().ToUpperInvariant());
        entity.Pan = NullIfEmpty(request.Pan?.Trim().ToUpperInvariant());
        entity.HsnSac = NullIfEmpty(request.HsnSac?.Trim());
        entity.MaskedAccountRef = NullIfEmpty(request.MaskedAccountRef?.Trim());
        entity.CityName = NullIfEmpty(request.City?.Trim());
        entity.StateName = NullIfEmpty(request.State?.Trim());
        if (!string.IsNullOrWhiteSpace(request.Status))
            entity.IsActive = !string.Equals(request.Status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);

        await _db.SaveChangesAsync(ct);
        return MapAccountDto(entity, group.Name);
    }

    public async Task<AccountMasterDto> UpdateAccountStatusAsync(string id, string status, CancellationToken ct = default)
    {
        var entity = await _db.AccountMasters.FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "ACCOUNT_NOT_FOUND", $"Account '{id}' not found.");

        entity.IsActive = !string.Equals(status.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);
        await _db.SaveChangesAsync(ct);
        return await GetAccountByIdAsync(entity.Id, ct);
    }

    public async Task DeleteAccountAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.AccountMasters.FirstOrDefaultAsync(a => a.Id == id.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "ACCOUNT_NOT_FOUND", $"Account '{id}' not found.");

        var jeCount = await _db.JournalEntries.CountAsync(j => j.AccountId == entity.Id, ct);
        if (jeCount > 0)
            throw new AppException(StatusCodes.Status409Conflict, "ACCOUNT_IN_USE",
                $"Cannot delete account: referenced by {jeCount} journal entry line(s).");

        _db.AccountMasters.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<GstinUpdateResultDto> UpdateAccountGstinAsync(
        string userId,
        UpdateAccountGstinRequestDto request,
        CancellationToken ct = default)
    {
        var entity = await _db.AccountMasters.FirstOrDefaultAsync(a => a.Id == request.AccountId.Trim(), ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "ACCOUNT_NOT_FOUND", $"Account '{request.AccountId}' not found.");

        var newGstin = request.Gstin.Trim().ToUpperInvariant();
        if (!GstinRegex().IsMatch(newGstin))
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_GSTIN", "GSTIN must be a valid 15-character Indian GST number.");

        var effDate = DateOnly.TryParseExact(request.EffectiveDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed)
            ? parsed
            : DateOnly.FromDateTime(DateTime.UtcNow);

        var prevGstin = string.IsNullOrWhiteSpace(entity.Gstin) ? "—" : entity.Gstin;
        entity.Gstin = newGstin;
        entity.Pan = newGstin.Substring(2, 10);
        if (!string.IsNullOrWhiteSpace(request.HsnSac))
            entity.HsnSac = request.HsnSac.Trim();

        var now = DateTime.UtcNow;
        var hist = new GstinUpdateHistory
        {
            Id = $"GSTH-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}",
            CompanyId = entity.CompanyId,
            AccountId = entity.Id,
            EntityName = entity.Name,
            EntityType = entity.AccountCategory,
            BranchId = "ALL",
            PreviousGstin = prevGstin,
            UpdatedGstin = newGstin,
            HsnSac = entity.HsnSac,
            EffectiveDate = effDate,
            Remarks = NullIfEmpty(request.Remarks?.Trim()) ?? "Updated via GSTIN Updation",
            UpdatedBy = userId,
            UpdatedAtUtc = now
        };
        _db.GstinUpdateHistories.Add(hist);
        await _db.SaveChangesAsync(ct);

        var updatedDto = await GetAccountByIdAsync(entity.Id, ct);
        return new GstinUpdateResultDto
        {
            Updated = updatedDto,
            HistoryRecord = new GstinUpdateHistoryDto
            {
                Id = hist.Id,
                CompanyId = hist.CompanyId,
                AccountId = hist.AccountId,
                EntityName = hist.EntityName,
                EntityType = hist.EntityType,
                BranchId = hist.BranchId,
                PreviousGstin = hist.PreviousGstin,
                UpdatedGstin = hist.UpdatedGstin,
                HsnSac = hist.HsnSac ?? string.Empty,
                EffectiveDate = hist.EffectiveDate.ToString("yyyy-MM-dd"),
                Remarks = hist.Remarks ?? string.Empty,
                UpdatedBy = hist.UpdatedBy,
                UpdatedAt = hist.UpdatedAtUtc.ToString("O")
            }
        };
    }

    public async Task<IReadOnlyList<GstinUpdateHistoryDto>> GetGstinUpdateHistoryAsync(
        string? companyId,
        string? branchId,
        string? entityType,
        string? fromDate,
        string? toDate,
        string? search,
        CancellationToken ct = default)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var q = _db.GstinUpdateHistories.AsNoTracking().Where(h => h.CompanyId == compId);

        if (!string.IsNullOrWhiteSpace(branchId) && !IsAllBranches(branchId))
            q = q.Where(h => h.BranchId == "ALL" || h.BranchId == branchId.Trim());
        if (!string.IsNullOrWhiteSpace(entityType))
            q = q.Where(h => h.EntityType == entityType.Trim());
        if (DateOnly.TryParseExact(fromDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fd))
            q = q.Where(h => h.EffectiveDate >= fd);
        if (DateOnly.TryParseExact(toDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var td))
            q = q.Where(h => h.EffectiveDate <= td);

        var rows = await q.OrderByDescending(h => h.UpdatedAtUtc).ToListAsync(ct);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            rows = rows.Where(h =>
                ContainsIgnoreCase(h.EntityName, s) ||
                ContainsIgnoreCase(h.PreviousGstin, s) ||
                ContainsIgnoreCase(h.UpdatedGstin, s)).ToList();
        }

        return rows.Select(h => new GstinUpdateHistoryDto
        {
            Id = h.Id,
            CompanyId = h.CompanyId,
            AccountId = h.AccountId,
            EntityName = h.EntityName,
            EntityType = h.EntityType,
            BranchId = h.BranchId,
            PreviousGstin = h.PreviousGstin,
            UpdatedGstin = h.UpdatedGstin,
            HsnSac = h.HsnSac ?? string.Empty,
            EffectiveDate = h.EffectiveDate.ToString("yyyy-MM-dd"),
            Remarks = h.Remarks ?? string.Empty,
            UpdatedBy = h.UpdatedBy,
            UpdatedAt = h.UpdatedAtUtc.ToString("O")
        }).ToList();
    }

    // ---------------- HELPERS ----------------

    private async Task EnsureSufficientCashForPaymentAsync(AccountingVoucher voucher, CancellationToken ct)
    {
        if (!string.Equals(voucher.VoucherType, "Cash Payment", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var balances = await GetBalancesAsync(new AccountsScopeQueryDto
        {
            CompanyId = voucher.CompanyId,
            BranchId = voucher.BranchId,
            FinancialYearId = voucher.FinancialYearId
        }, ct);

        var cashRow = balances.Rows.FirstOrDefault(r => r.AccountId == voucher.PrimaryAccountId);
        if (cashRow is not null && cashRow.ClosingSigned < voucher.GrandTotal)
        {
            throw new AppException(StatusCodes.Status422UnprocessableEntity, "INSUFFICIENT_CASH_BALANCE",
                $"Insufficient cash balance in '{voucher.PrimaryAccountName}'. Available: {cashRow.ClosingSigned:N2}, Required: {voucher.GrandTotal:N2}.");
        }
    }

    private static List<JournalEntryLine> BuildVoucherJournalLines(AccountingVoucher voucher, string userId, DateTime now)
    {
        var lines = new List<JournalEntryLine>();
        var isDebitPrimary = voucher.VoucherType is "Cash Receipt" or "Bank Deposit";
        var primaryDrCr = isDebitPrimary ? "DR" : "CR";
        var rowDrCr = isDebitPrimary ? "CR" : "DR";

        var primaryCategory = voucher.VoucherType is "Bank Deposit" or "Bank Payment" ? "Bank" : "Cash";

        lines.Add(new JournalEntryLine
        {
            Id = $"JE-{Guid.NewGuid():N}"[..24],
            CompanyId = voucher.CompanyId,
            BranchId = voucher.BranchId,
            FinancialYearId = voucher.FinancialYearId,
            VoucherId = voucher.Id,
            SourceDocumentType = "Voucher",
            SourceDocumentId = voucher.Id,
            SourceDocumentNumber = voucher.VoucherNumber,
            TransactionDate = voucher.TransactionDate,
            AccountId = voucher.PrimaryAccountId,
            AccountName = voucher.PrimaryAccountName,
            AccountCategory = primaryCategory,
            DrCr = primaryDrCr,
            Amount = voucher.GrandTotal,
            Narration = voucher.Narration ?? $"{voucher.VoucherType} {voucher.VoucherNumber}",
            PostingStatus = "Posted",
            CreatedAtUtc = now,
            CreatedBy = userId
        });

        foreach (var row in voucher.Rows)
        {
            lines.Add(new JournalEntryLine
            {
                Id = $"JE-{Guid.NewGuid():N}"[..24],
                CompanyId = voucher.CompanyId,
                BranchId = voucher.BranchId,
                FinancialYearId = voucher.FinancialYearId,
                VoucherId = voucher.Id,
                SourceDocumentType = "Voucher",
                SourceDocumentId = voucher.Id,
                SourceDocumentNumber = voucher.VoucherNumber,
                TransactionDate = voucher.TransactionDate,
                AccountId = row.AccountId,
                AccountName = row.AccountName,
                AccountCategory = row.AccountCategory,
                DrCr = rowDrCr,
                Amount = row.Amount,
                Narration = row.Particulars ?? voucher.Narration ?? $"{voucher.VoucherType} {voucher.VoucherNumber}",
                PostingStatus = "Posted",
                CreatedAtUtc = now,
                CreatedBy = userId
            });
        }

        return lines;
    }

    private async Task<ValidatedVoucher> ValidateVoucherRequestAsync(
        string companyId,
        UpsertVoucherRequestDto request,
        CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();

        var voucherType = request.VoucherType.Trim();
        if (!VoucherTypePrefixes.ContainsKey(voucherType))
        {
            errors["voucherType"] = ["VoucherType must be Cash Receipt, Bank Deposit, Cash Payment, or Bank Payment."];
        }

        if (!DateOnly.TryParseExact(request.TransactionDate?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var txDate))
        {
            errors["transactionDate"] = ["TransactionDate must use YYYY-MM-DD format."];
        }

        DateOnly? chequeDate = null;
        if (!string.IsNullOrWhiteSpace(request.ChequeDate))
        {
            if (!DateOnly.TryParseExact(request.ChequeDate.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedCd))
                errors["chequeDate"] = ["ChequeDate must use YYYY-MM-DD format."];
            else
                chequeDate = parsedCd;
        }

        var primaryAccount = await _db.AccountMasters
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.CompanyId == companyId && a.Id == request.PrimaryAccountId.Trim(), ct);
        if (primaryAccount is null)
        {
            errors["primaryAccountId"] = [$"Primary account '{request.PrimaryAccountId}' was not found."];
        }

        if (request.Rows is null || request.Rows.Count == 0)
        {
            errors["rows"] = ["At least one transaction row is required."];
        }

        if (errors.Count > 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR",
                "One or more validation errors occurred.", errors);
        }

        var rowAccountIds = request.Rows!.Select(r => r.AccountId.Trim()).Distinct().ToList();
        var rowAccounts = await _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId && rowAccountIds.Contains(a.Id))
            .ToDictionaryAsync(a => a.Id, ct);

        var validatedRows = new List<ValidatedVoucherRow>();
        for (var i = 0; i < request.Rows!.Count; i++)
        {
            var r = request.Rows[i];
            if (!rowAccounts.TryGetValue(r.AccountId.Trim(), out var acc))
            {
                throw new AppException(StatusCodes.Status400BadRequest, "INVALID_ROW_ACCOUNT",
                    $"Row {i + 1} account '{r.AccountId}' was not found.");
            }

            if (string.Equals(voucherType, "Bank Deposit", StringComparison.OrdinalIgnoreCase) &&
                string.Equals(acc.Id, primaryAccount!.Id, StringComparison.OrdinalIgnoreCase))
            {
                throw new AppException(StatusCodes.Status422UnprocessableEntity, "CONTRA_SAME_ACCOUNT",
                    "Contra Rule: Destination Bank account and Source Cash/Clearing account cannot be the same.");
            }

            if (r.Amount <= 0)
            {
                throw new AppException(StatusCodes.Status400BadRequest, "ZERO_AMOUNT_VOUCHER",
                    "Cannot generate accounting entries for a zero-amount voucher.");
            }

            validatedRows.Add(new ValidatedVoucherRow(acc, r.Particulars ?? string.Empty, r.Amount, r.LinkedDocId, r.LinkedDocNumber));
        }

        var grandTotal = validatedRows.Sum(r => r.Amount);
        if (grandTotal <= 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ZERO_AMOUNT_VOUCHER",
                "Cannot generate accounting entries for a zero-amount voucher.");
        }

        var paymentMode = string.IsNullOrWhiteSpace(request.PaymentMode)
            ? (voucherType switch
            {
                "Bank Deposit" => "Cash Deposit",
                "Bank Payment" => "NEFT",
                _ => "Cash"
            })
            : request.PaymentMode.Trim();

        var partyName = validatedRows.Count == 1
            ? validatedRows[0].Account.Name
            : $"{validatedRows[0].Account.Name} (+{validatedRows.Count - 1} more)";

        return new ValidatedVoucher(
            VoucherType: voucherType,
            TransactionDate: txDate,
            PrimaryAccount: primaryAccount!,
            PaymentMode: paymentMode,
            DepositType: NullIfEmpty(request.DepositType?.Trim()),
            ChequeDate: chequeDate,
            PartyName: partyName,
            GrandTotal: grandTotal,
            Rows: validatedRows);
    }

    private async Task<string> AllocateDraftNumberAsync(string companyId, string prefix, CancellationToken ct)
    {
        var draftPrefix = $"DRAFT-{prefix}-";
        var existing = await _db.AccountingVouchers
            .AsNoTracking()
            .Where(v => v.CompanyId == companyId && v.VoucherNumber.StartsWith(draftPrefix))
            .Select(v => v.VoucherNumber)
            .ToListAsync(ct);

        var max = 0;
        foreach (var num in existing)
        {
            if (int.TryParse(num[draftPrefix.Length..], out var seq) && seq > max) max = seq;
        }
        return $"{draftPrefix}{(max + 1):D3}";
    }

    private async Task<string> AllocatePostedNumberAsync(
        string companyId,
        string branchId,
        string financialYearId,
        string prefix,
        CancellationToken ct)
    {
        var branchCode = await _db.Branches
            .AsNoTracking()
            .Where(b => b.CompanyId == companyId && (b.Name == branchId || b.Code == branchId || b.Id == branchId))
            .Select(b => b.Code)
            .FirstOrDefaultAsync(ct)
            ?? (branchId.Length >= 3 ? branchId[..3].ToUpperInvariant() : "HO");

        var fyShort = await _db.FinancialYears
            .AsNoTracking()
            .Where(f => f.Id == financialYearId)
            .Select(f => f.Code)
            .FirstOrDefaultAsync(ct)
            ?? "26-27";

        var basePrefix = $"{branchCode}/{prefix}/{fyShort}/";
        var existing = await _db.AccountingVouchers
            .AsNoTracking()
            .Where(v => v.CompanyId == companyId && v.VoucherNumber.StartsWith(basePrefix))
            .Select(v => v.VoucherNumber)
            .ToListAsync(ct);

        var max = 0;
        foreach (var num in existing)
        {
            if (int.TryParse(num[basePrefix.Length..], out var seq) && seq > max) max = seq;
        }
        return $"{basePrefix}{(max + 1):D4}";
    }

    private async Task<(string CompanyId, string BranchId, string FyId, DateOnly FromDate, DateOnly ToDate)> ResolveScopeAsync(
        AccountsScopeQueryDto query,
        CancellationToken ct)
    {
        var companyId = await ResolveCompanyIdAsync(query.CompanyId, ct);
        var branchId = string.IsNullOrWhiteSpace(query.BranchId) ? "ALL" : query.BranchId.Trim();
        var fyId = string.IsNullOrWhiteSpace(query.FinancialYearId) ? "2026-2027" : query.FinancialYearId.Trim();

        var fy = await _db.FinancialYears.AsNoTracking().FirstOrDefaultAsync(f => f.Id == fyId, ct);
        var fyStart = fy?.StartDate ?? new DateOnly(2026, 4, 1);
        var fyEnd = fy?.EndDate ?? new DateOnly(2027, 3, 31);

        var fromDate = DateOnly.TryParseExact(query.FromDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fd)
            ? fd
            : fyStart;
        var toDate = DateOnly.TryParseExact(query.ToDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var td)
            ? td
            : fyEnd;

        return (companyId, branchId, fyId, fromDate, toDate);
    }

    private async Task<(string CompanyId, string BranchId, string FyId)> ResolveWriteScopeAsync(
        string? companyId,
        string? branchId,
        string? fyId,
        CancellationToken ct)
    {
        var compId = await ResolveCompanyIdAsync(companyId, ct);
        var effBranch = string.IsNullOrWhiteSpace(branchId) || IsAllBranches(branchId)
            ? (await _db.Companies.AsNoTracking().Where(c => c.Id == compId).Select(c => c.DefaultBranch).FirstOrDefaultAsync(ct) ?? "BHIMAVARAM")
            : branchId.Trim();
        var effFy = string.IsNullOrWhiteSpace(fyId) ? "2026-2027" : fyId.Trim();
        return (compId, effBranch, effFy);
    }

    private async Task<string> ResolveCompanyIdAsync(string? companyId, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(companyId)) return companyId.Trim();
        return await _db.Companies.AsNoTracking().OrderBy(c => c.CreatedAtUtc).Select(c => c.Id).FirstOrDefaultAsync(ct)
            ?? "KCPL";
    }

    private async Task<List<OutstandingDocumentSummaryDto>> LoadOutstandingClientBillsAsync(string companyId, string branchId, CancellationToken ct)
    {
        var q = _db.ClientBills
            .AsNoTracking()
            .Include(b => b.ReceiptAllocations)
            .Where(b => b.CompanyId == companyId && b.LifecycleStatus == "Issued" && b.Status != "Cancelled");
        if (!IsAllBranches(branchId)) q = q.Where(b => b.BranchId == branchId);

        var bills = await q.OrderByDescending(b => b.TransactionDate).ToListAsync(ct);
        return bills
            .Select(b =>
            {
                var paid = b.ReceiptAllocations.Sum(a => a.Amount);
                var outstanding = Math.Max(0m, b.TotalAmount - paid);
                return new OutstandingDocumentSummaryDto
                {
                    Id = b.Id,
                    DocumentNumber = b.BillNumber,
                    PartyId = b.ClientId,
                    PartyName = b.ClientName,
                    TransactionDate = b.TransactionDate.ToString("yyyy-MM-dd"),
                    DueDate = b.DueDate.ToString("yyyy-MM-dd"),
                    TotalAmount = b.TotalAmount,
                    PaidAmount = paid,
                    OutstandingAmount = outstanding,
                    MediaType = b.MediaType
                };
            })
            .Where(x => x.OutstandingAmount > 0)
            .ToList();
    }

    private async Task<List<OutstandingDocumentSummaryDto>> LoadOutstandingSupplierBillsAsync(string companyId, string branchId, CancellationToken ct)
    {
        var q = _db.SupplierBills
            .AsNoTracking()
            .Include(b => b.PaymentAllocations)
            .Where(b => b.CompanyId == companyId && b.LifecycleStatus == "Recorded" && b.Status != "Cancelled");
        if (!IsAllBranches(branchId)) q = q.Where(b => b.BranchId == branchId);

        var supplierNames = await _db.AccountMasters
            .AsNoTracking()
            .Where(a => a.CompanyId == companyId)
            .ToDictionaryAsync(a => a.Id, a => a.Name, ct);

        var bills = await q.OrderByDescending(b => b.TransactionDate).ToListAsync(ct);
        return bills
            .Select(b =>
            {
                var paid = b.PaymentAllocations.Sum(a => a.Amount);
                var outstanding = Math.Max(0m, b.NetPayable - paid);
                return new OutstandingDocumentSummaryDto
                {
                    Id = b.Id,
                    DocumentNumber = b.BillNumber,
                    PartyId = b.SupplierId ?? string.Empty,
                    PartyName = !string.IsNullOrEmpty(b.SupplierId) ? supplierNames.GetValueOrDefault(b.SupplierId, b.SupplierId) : "Supplier",
                    TransactionDate = b.TransactionDate.ToString("yyyy-MM-dd"),
                    DueDate = b.DueDate.ToString("yyyy-MM-dd"),
                    TotalAmount = b.NetPayable,
                    PaidAmount = paid,
                    OutstandingAmount = outstanding,
                    MediaType = b.MediaType
                };
            })
            .Where(x => x.OutstandingAmount > 0)
            .ToList();
    }

    private async Task<List<string>> EvaluateWarningsAsync(string companyId, CancellationToken ct)
    {
        var warnings = new List<string>();
        var mapping = await _db.AccountingMappings.AsNoTracking().FirstOrDefaultAsync(m => m.CompanyId == companyId, ct);
        if (mapping is null)
        {
            warnings.Add("Company Account Mappings are not configured.");
        }
        else
        {
            if (string.IsNullOrWhiteSpace(mapping.DefaultCashAccountId)) warnings.Add("Default Cash account is not mapped.");
            if (string.IsNullOrWhiteSpace(mapping.DefaultBankAccountId)) warnings.Add("Default Bank account is not mapped.");
            if (string.IsNullOrWhiteSpace(mapping.AdvertisingRevenueAccountId)) warnings.Add("Advertising Revenue account is not mapped.");
        }
        return warnings;
    }

    private static VoucherDto MapVoucherDto(AccountingVoucher v, IReadOnlyList<JournalEntryLine> jes)
    {
        var rows = v.Rows.OrderBy(r => r.LineNo).Select(r => new VoucherRowDto
        {
            Id = r.Id,
            LineNo = r.LineNo,
            AccountId = r.AccountId,
            AccountName = r.AccountName,
            AccountCategory = r.AccountCategory,
            Particulars = r.Particulars ?? string.Empty,
            Amount = r.Amount,
            LinkedDocId = r.LinkedDocId ?? string.Empty,
            LinkedDocNumber = r.LinkedDocNumber ?? string.Empty
        }).ToList();

        var summary = string.Join("; ", rows.Select(r => !string.IsNullOrWhiteSpace(r.Particulars) ? r.Particulars : r.AccountName));
        if (string.IsNullOrWhiteSpace(summary)) summary = v.Narration ?? "—";

        return new VoucherDto
        {
            Id = v.Id,
            CompanyId = v.CompanyId,
            BranchId = v.BranchId,
            FinancialYearId = v.FinancialYearId,
            VoucherNumber = v.VoucherNumber,
            VoucherType = v.VoucherType,
            TransactionDate = v.TransactionDate.ToString("yyyy-MM-dd"),
            PrimaryAccountId = v.PrimaryAccountId,
            PrimaryAccountName = v.PrimaryAccountName,
            PaymentMode = v.PaymentMode,
            DepositType = v.DepositType ?? string.Empty,
            ReferenceNumber = v.ReferenceNumber ?? string.Empty,
            ChequeDate = v.ChequeDate?.ToString("yyyy-MM-dd") ?? string.Empty,
            BankName = v.BankName ?? string.Empty,
            ExecutiveId = v.ExecutiveId ?? string.Empty,
            ExecutiveName = v.ExecutiveName ?? string.Empty,
            PartyName = v.PartyName ?? string.Empty,
            GrandTotal = v.GrandTotal,
            Narration = v.Narration ?? string.Empty,
            ParticularsSummary = summary,
            Status = v.Status,
            PostedAt = v.PostedAtUtc?.ToString("O") ?? string.Empty,
            PostedBy = v.PostedBy ?? string.Empty,
            ReversedAt = v.ReversedAtUtc?.ToString("O") ?? string.Empty,
            ReversedBy = v.ReversedBy ?? string.Empty,
            ReversalReason = v.ReversalReason ?? string.Empty,
            CreatedAt = v.CreatedAtUtc.ToString("O"),
            CreatedBy = v.CreatedBy ?? string.Empty,
            RowVersion = v.RowVersion,
            Rows = rows,
            JournalEntries = jes.Select(MapJournalDto).ToList()
        };
    }

    private static AccountMasterDto MapAccountDto(AccountMaster a, string groupName) =>
        new()
        {
            Id = a.Id,
            CompanyId = a.CompanyId,
            Code = a.Code,
            Name = a.Name,
            AccountGroupId = a.AccountGroupId,
            AccountGroupName = groupName,
            AccountCategory = a.AccountCategory,
            MediaType = a.MediaType ?? string.Empty,
            TaxType = a.TaxType,
            PermissionMode = a.PermissionMode,
            Gstin = a.Gstin ?? string.Empty,
            Pan = a.Pan ?? string.Empty,
            HsnSac = a.HsnSac ?? string.Empty,
            MaskedAccountRef = a.MaskedAccountRef ?? string.Empty,
            City = a.CityName ?? string.Empty,
            State = a.StateName ?? string.Empty,
            Status = a.IsActive ? "Active" : "Inactive",
            IsActive = a.IsActive
        };

    private static JournalEntryLineDto MapJournalDto(JournalEntryLine j) =>
        new()
        {
            Id = j.Id,
            CompanyId = j.CompanyId,
            BranchId = j.BranchId,
            FinancialYearId = j.FinancialYearId,
            VoucherId = j.VoucherId ?? string.Empty,
            SourceDocumentType = j.SourceDocumentType,
            SourceDocumentId = j.SourceDocumentId,
            SourceDocumentNumber = j.SourceDocumentNumber,
            TransactionDate = j.TransactionDate.ToString("yyyy-MM-dd"),
            AccountId = j.AccountId,
            AccountName = j.AccountName,
            AccountCategory = j.AccountCategory,
            DrCr = j.DrCr,
            Amount = j.Amount,
            Narration = j.Narration ?? string.Empty,
            PostingStatus = j.PostingStatus
        };

    private static bool IsAllBranches(string? branchId) =>
        string.IsNullOrWhiteSpace(branchId) || string.Equals(branchId.Trim(), "ALL", StringComparison.OrdinalIgnoreCase);

    private static bool ContainsIgnoreCase(string? source, string search) =>
        !string.IsNullOrEmpty(source) && source.Contains(search, StringComparison.OrdinalIgnoreCase);

    private static string? NullIfEmpty(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value;

    private sealed record ValidatedVoucherRow(
        AccountMaster Account,
        string Particulars,
        decimal Amount,
        string? LinkedDocId,
        string? LinkedDocNumber);

    private sealed record ValidatedVoucher(
        string VoucherType,
        DateOnly TransactionDate,
        AccountMaster PrimaryAccount,
        string PaymentMode,
        string? DepositType,
        DateOnly? ChequeDate,
        string PartyName,
        decimal GrandTotal,
        List<ValidatedVoucherRow> Rows);

    [GeneratedRegex(@"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$", RegexOptions.None, 200)]
    private static partial Regex GstinRegex();
}

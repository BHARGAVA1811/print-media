using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.Common;
using Printmedia.DTOs.Accounts;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/accounts")]
[Produces("application/json")]
public sealed class AccountsController : ControllerBase
{
    private readonly IAccountsService _accountsService;

    public AccountsController(IAccountsService accountsService)
    {
        _accountsService = accountsService;
    }

    // ---------------- ACCOUNTS DASHBOARD & BALANCES ----------------

    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(AccountsDashboardResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AccountsDashboardResponseDto>> GetDashboard(
        [FromQuery] AccountsScopeQueryDto query,
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetDashboardAsync(ApplyHeaderDefaults(query), ct));

    [HttpGet("balances")]
    [ProducesResponseType(typeof(AccountBalancesResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AccountBalancesResponseDto>> GetBalances(
        [FromQuery] AccountsScopeQueryDto query,
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetBalancesAsync(ApplyHeaderDefaults(query), ct));

    [HttpGet("mappings")]
    [ProducesResponseType(typeof(AccountingMappingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AccountingMappingDto?>> GetMappings(
        [FromQuery] string? companyId = null,
        CancellationToken ct = default)
    {
        var effCompany = ResolveHeader(companyId, "X-Company-Id");
        return Ok(await _accountsService.GetMappingsAsync(effCompany, ct));
    }

    [HttpGet("journal-entries")]
    [ProducesResponseType(typeof(IReadOnlyList<JournalEntryLineDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<JournalEntryLineDto>>> GetJournalEntries(
        [FromQuery] AccountsScopeQueryDto query,
        [FromQuery] string? accountId = null,
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetJournalEntriesAsync(ApplyHeaderDefaults(query), accountId, ct));

    // ---------------- BILLING-TO-JOURNAL POSTING REVIEW ----------------

    [HttpGet("posting-review")]
    [ProducesResponseType(typeof(PostingReviewResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PostingReviewResponseDto>> GetPostingReview(
        [FromQuery] AccountsScopeQueryDto query,
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetPostingReviewAsync(ApplyHeaderDefaults(query), ct));

    [HttpPost("posting-review/post")]
    [ProducesResponseType(typeof(PostBillingDocumentsResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<PostBillingDocumentsResultDto>> PostUnpostedDocuments(
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        AccountsScopeQueryDto? query,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        var result = await _accountsService.PostUnpostedBillingDocumentsAsync(
            userId,
            ApplyHeaderDefaults(query ?? new AccountsScopeQueryDto()),
            ct);
        return Ok(result);
    }

    // ---------------- ACCOUNT MASTERS ----------------

    [HttpGet("masters/account-groups")]
    [ProducesResponseType(typeof(IReadOnlyList<AccountGroupDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AccountGroupDto>>> GetAccountGroups(
        [FromQuery] string? companyId = null,
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetAccountGroupsAsync(ResolveHeader(companyId, "X-Company-Id"), ct));

    [HttpGet("masters/accounts")]
    [ProducesResponseType(typeof(IReadOnlyList<AccountMasterDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AccountMasterDto>>> GetAccounts(
        [FromQuery] string? companyId = null,
        [FromQuery] string? accountGroupId = null,
        [FromQuery] string? accountCategory = null,
        [FromQuery] string? status = "all",
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetAccountsAsync(ResolveHeader(companyId, "X-Company-Id"), accountGroupId, accountCategory, status, ct));

    [HttpGet("masters/accounts/{id}")]
    [ProducesResponseType(typeof(AccountMasterDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AccountMasterDto>> GetAccountById(
        string id,
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetAccountByIdAsync(id, ct));

    // ---------------- VOUCHERS ----------------

    [HttpGet("vouchers")]
    [ProducesResponseType(typeof(IReadOnlyList<VoucherDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<VoucherDto>>> GetVouchers(
        [FromQuery] VoucherQueryDto query,
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetVouchersAsync(ApplyVoucherHeaderDefaults(query), ct));

    [HttpGet("vouchers/cash-receipts")]
    [ProducesResponseType(typeof(IReadOnlyList<VoucherDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<VoucherDto>>> GetCashReceipts(
        [FromQuery] VoucherQueryDto query,
        CancellationToken ct = default)
    {
        var scoped = ApplyVoucherHeaderDefaults(query);
        scoped.VoucherType = "Cash Receipt";
        return Ok(await _accountsService.GetVouchersAsync(scoped, ct));
    }

    [HttpGet("vouchers/bank-payments")]
    [ProducesResponseType(typeof(IReadOnlyList<VoucherDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<VoucherDto>>> GetBankPayments(
        [FromQuery] VoucherQueryDto query,
        CancellationToken ct = default)
    {
        var scoped = ApplyVoucherHeaderDefaults(query);
        scoped.VoucherType = "Bank Payment";
        return Ok(await _accountsService.GetVouchersAsync(scoped, ct));
    }

    [HttpGet("vouchers/next-number")]
    [ProducesResponseType(typeof(NextVoucherNumberResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NextVoucherNumberResponseDto>> PreviewNextVoucherNumber(
        [FromQuery] string? companyId = null,
        [FromQuery] string? branchId = null,
        [FromQuery] string? financialYearId = null,
        [FromQuery] string voucherType = "Cash Receipt",
        [FromQuery] bool isDraft = true,
        CancellationToken ct = default) =>
        Ok(await _accountsService.PreviewNextVoucherNumberAsync(
            ResolveHeader(companyId, "X-Company-Id"),
            ResolveHeader(branchId, "X-Branch-Id", "BHIMAVARAM"),
            ResolveHeader(financialYearId, "X-Financial-Year-Id", "2026-2027"),
            voucherType,
            isDraft,
            ct));

    [HttpGet("vouchers/{id}")]
    [ProducesResponseType(typeof(VoucherDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<VoucherDto>> GetVoucherById(
        string id,
        CancellationToken ct = default) =>
        Ok(await _accountsService.GetVoucherByIdAsync(id, ct));

    [HttpPost("vouchers")]
    [ProducesResponseType(typeof(VoucherDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<VoucherDto>> CreateVoucher(
        [FromBody] UpsertVoucherRequestDto request,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        request.CompanyId ??= Request.Headers["X-Company-Id"].FirstOrDefault();
        request.BranchId ??= Request.Headers["X-Branch-Id"].FirstOrDefault();
        request.FinancialYearId ??= Request.Headers["X-Financial-Year-Id"].FirstOrDefault();

        var created = await _accountsService.CreateVoucherAsync(userId, request, ct);
        Response.Headers.ETag = $"\"{created.RowVersion}\"";
        return CreatedAtAction(nameof(GetVoucherById), new { id = created.Id }, created);
    }

    [HttpPut("vouchers/{id}")]
    [ProducesResponseType(typeof(VoucherDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status412PreconditionFailed)]
    public async Task<ActionResult<VoucherDto>> UpdateVoucher(
        string id,
        [FromBody] UpsertVoucherRequestDto request,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        var ifMatch = Request.Headers.IfMatch.FirstOrDefault();
        var updated = await _accountsService.UpdateVoucherAsync(userId, id, request, ifMatch, ct);
        Response.Headers.ETag = $"\"{updated.RowVersion}\"";
        return Ok(updated);
    }

    [HttpPost("vouchers/{id}/post")]
    [ProducesResponseType(typeof(VoucherDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<VoucherDto>> PostVoucher(
        string id,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        return Ok(await _accountsService.PostVoucherAsync(userId, id, ct));
    }

    [HttpPost("vouchers/{id}/reverse")]
    [ProducesResponseType(typeof(VoucherDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<VoucherDto>> ReverseVoucher(
        string id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)]
        ReverseVoucherRequestDto? request,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        return Ok(await _accountsService.ReverseVoucherAsync(userId, id, request ?? new ReverseVoucherRequestDto(), ct));
    }

    [HttpDelete("vouchers/{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<object>> DeleteDraftVoucher(
        string id,
        CancellationToken ct = default)
    {
        var userId = RequireCurrentUserId();
        await _accountsService.DeleteDraftVoucherAsync(userId, id, ct);
        return Ok(new { deleted = true });
    }

    // ---------------- FINANCIAL REPORTS (Bank Book, Cash Book, Day Book, Trial Balance) ----------------

    [HttpGet("reports/bank-book")]
    [HttpGet("bank-book")]
    [ProducesResponseType(typeof(BankBookResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BankBookResponseDto>> GetBankBook(
        [FromQuery] BankBookQueryDto query,
        CancellationToken ct = default)
    {
        query.CompanyId = ResolveHeader(query.CompanyId, "X-Company-Id");
        query.BranchId = ResolveHeader(query.BranchId, "X-Branch-Id", "ALL");
        query.FinancialYearId = ResolveHeader(query.FinancialYearId, "X-Financial-Year-Id", "2026-2027");
        return Ok(await _accountsService.GetBankBookAsync(query, ct));
    }

    [HttpGet("reports/cash-book")]
    [HttpGet("cash-book")]
    [ProducesResponseType(typeof(CashBookResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CashBookResponseDto>> GetCashBook(
        [FromQuery] CashBookQueryDto query,
        CancellationToken ct = default)
    {
        query.CompanyId = ResolveHeader(query.CompanyId, "X-Company-Id");
        query.BranchId = ResolveHeader(query.BranchId, "X-Branch-Id", "ALL");
        query.FinancialYearId = ResolveHeader(query.FinancialYearId, "X-Financial-Year-Id", "2026-2027");
        return Ok(await _accountsService.GetCashBookAsync(query, ct));
    }

    [HttpGet("reports/day-book")]
    [HttpGet("day-book")]
    [ProducesResponseType(typeof(DayBookResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DayBookResponseDto>> GetDayBook(
        [FromQuery] DayBookQueryDto query,
        CancellationToken ct = default)
    {
        query.CompanyId = ResolveHeader(query.CompanyId, "X-Company-Id");
        query.BranchId = ResolveHeader(query.BranchId, "X-Branch-Id", "ALL");
        query.FinancialYearId = ResolveHeader(query.FinancialYearId, "X-Financial-Year-Id", "2026-2027");
        return Ok(await _accountsService.GetDayBookAsync(query, ct));
    }

    [HttpGet("reports/trial-balance")]
    [HttpGet("trial-balance")]
    [ProducesResponseType(typeof(TrialBalanceResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TrialBalanceResponseDto>> GetTrialBalance(
        [FromQuery] TrialBalanceQueryDto query,
        CancellationToken ct = default)
    {
        query.CompanyId = ResolveHeader(query.CompanyId, "X-Company-Id");
        query.BranchId = ResolveHeader(query.BranchId, "X-Branch-Id", "ALL");
        query.FinancialYearId = ResolveHeader(query.FinancialYearId, "X-Financial-Year-Id", "2026-2027");
        return Ok(await _accountsService.GetTrialBalanceAsync(query, ct));
    }

    private AccountsScopeQueryDto ApplyHeaderDefaults(AccountsScopeQueryDto q) =>
        new()
        {
            CompanyId = ResolveHeader(q.CompanyId, "X-Company-Id"),
            BranchId = ResolveHeader(q.BranchId, "X-Branch-Id", "ALL"),
            FinancialYearId = ResolveHeader(q.FinancialYearId, "X-Financial-Year-Id", "2026-2027"),
            FromDate = q.FromDate,
            ToDate = q.ToDate
        };

    private VoucherQueryDto ApplyVoucherHeaderDefaults(VoucherQueryDto q) =>
        new()
        {
            CompanyId = ResolveHeader(q.CompanyId, "X-Company-Id"),
            BranchId = ResolveHeader(q.BranchId, "X-Branch-Id", "ALL"),
            FinancialYearId = ResolveHeader(q.FinancialYearId, "X-Financial-Year-Id", "2026-2027"),
            VoucherType = q.VoucherType,
            Status = q.Status,
            PaymentMode = q.PaymentMode,
            FromDate = q.FromDate,
            ToDate = q.ToDate,
            MinAmount = q.MinAmount,
            MaxAmount = q.MaxAmount,
            Search = q.Search
        };

    private string ResolveHeader(string? explicitValue, string headerName, string fallback = "") =>
        !string.IsNullOrWhiteSpace(explicitValue)
            ? explicitValue.Trim()
            : Request.Headers[headerName].FirstOrDefault() ?? fallback;

    private string RequireCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "UNAUTHORIZED", "User identity claim is missing.");
        }
        return userId;
    }
}

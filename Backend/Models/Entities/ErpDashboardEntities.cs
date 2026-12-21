namespace Printmedia.Models.Entities;

public sealed class Company
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ShortName { get; set; } = string.Empty;
    public string Initials { get; set; } = string.Empty;
    public string? DefaultFinancialYearId { get; set; }
    public string? DefaultBranch { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<Branch> Branches { get; set; } = new List<Branch>();
}

public sealed class Branch
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public Company Company { get; set; } = null!;

    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public sealed class FinancialYear
{
    public string Id { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string YearRange { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string ShortLabel { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class ClientAccount
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? Gstin { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class ReleaseOrder
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string ClientId { get; set; } = string.Empty;
    public ClientAccount? Client { get; set; }
    public string ClientName { get; set; } = string.Empty;

    public string? SupplierId { get; set; }
    public string PublicationOrChannel { get; set; } = string.Empty;
    public string EditionOrProgramme { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print"; // Print | Electronic
    public DateOnly TransactionDate { get; set; }
    public DateOnly ScheduleDate { get; set; }
    public string? TelecastTime { get; set; }
    public decimal Amount { get; set; }
    public string LifecycleStatus { get; set; } = "Issued"; // Draft | Issued | Cancelled
    public string Status { get; set; } = "Pending"; // Pending | Published | Telecast | Bill to Client | Not Telecast | Cancelled
    public bool BilledToClient { get; set; }
    public bool PublisherBillLogged { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<ReleaseOrderEntry> Entries { get; set; } = new List<ReleaseOrderEntry>();
}

public sealed class ReleaseOrderEntry
{
    public string Id { get; set; } = string.Empty;
    public string ReleaseOrderId { get; set; } = string.Empty;
    public ReleaseOrder ReleaseOrder { get; set; } = null!;

    public string ExecutionStatus { get; set; } = "Pending"; // Pending | Published | Telecast | Not Telecast | Cancelled
    public string BillingStatus { get; set; } = "Unbilled"; // Unbilled | Billed to Client
    public string? ClientBillId { get; set; }
    public string? PublisherBillId { get; set; }
    public string PublisherBillingStatus { get; set; } = "Unbilled"; // Unbilled | Billed
    public decimal ClientValue { get; set; }
    public decimal SupplierValue { get; set; }
}

public sealed class ClientBill
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string ClientId { get; set; } = string.Empty;
    public ClientAccount? Client { get; set; }
    public string ClientName { get; set; } = string.Empty;

    public string? ReleaseOrderId { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print"; // Print | Electronic
    public DateOnly TransactionDate { get; set; }
    public DateOnly DueDate { get; set; }
    public decimal TotalAmount { get; set; }
    public string LifecycleStatus { get; set; } = "Issued"; // Draft | Issued | Cancelled
    public string Status { get; set; } = "Billed"; // Billed | Cancelled
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<ReceiptAllocation> ReceiptAllocations { get; set; } = new List<ReceiptAllocation>();
}

public sealed class ReceiptAllocation
{
    public string Id { get; set; } = string.Empty;
    public string ReceiptId { get; set; } = string.Empty;
    public string ClientBillId { get; set; } = string.Empty;
    public ClientBill ClientBill { get; set; } = null!;

    public DateOnly AllocationDate { get; set; }
    public decimal Amount { get; set; }
}

public sealed class SupplierBill
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string? SupplierId { get; set; }
    public string BillNumber { get; set; } = string.Empty;
    public string MediaType { get; set; } = "Print"; // Print | Electronic
    public DateOnly TransactionDate { get; set; }
    public DateOnly DueDate { get; set; }
    public decimal NetPayable { get; set; }
    public string LifecycleStatus { get; set; } = "Recorded"; // Draft | Recorded | Cancelled
    public string Status { get; set; } = "Approved"; // Approved | Recorded | Cancelled
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<PaymentAllocation> PaymentAllocations { get; set; } = new List<PaymentAllocation>();
}

public sealed class PaymentAllocation
{
    public string Id { get; set; } = string.Empty;
    public string PaymentId { get; set; } = string.Empty;
    public string BillType { get; set; } = "Print"; // Print | Electronic
    public string SupplierBillId { get; set; } = string.Empty;
    public SupplierBill SupplierBill { get; set; } = null!;

    public DateOnly AllocationDate { get; set; }
    public decimal Amount { get; set; }
}

public sealed class CashReceipt
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string FinancialYearId { get; set; } = string.Empty;

    public string ClientId { get; set; } = string.Empty;
    public string VoucherNo { get; set; } = string.Empty;
    public DateOnly TransactionDate { get; set; }
    public decimal Amount { get; set; }
    public string Status { get; set; } = "Posted"; // Draft | Posted | Cancelled | Reversed
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class CollectionFollowUp
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string? FinancialYearId { get; set; }

    public string ClientId { get; set; } = string.Empty;
    public DateOnly FollowUpDate { get; set; }
    public string? NextFollowUpDateRaw { get; set; }
    public string Priority { get; set; } = "Medium"; // High | Medium | Low
    public string Status { get; set; } = "Scheduled"; // Scheduled | Contacted | Payment Promised | Completed | Cancelled
    public decimal PromisedPaymentAmount { get; set; }
}

public sealed class LeaveApplication
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string LeaveType { get; set; } = string.Empty;
    public DateOnly FromDate { get; set; }
    public DateOnly ToDate { get; set; }
    public string Status { get; set; } = "Pending Approval"; // Pending Approval | Approved | Rejected | Cancelled
}

public sealed class OptionalHolidayApplication
{
    public string Id { get; set; } = string.Empty;
    public string CompanyId { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string HolidayName { get; set; } = string.Empty;
    public DateOnly HolidayDate { get; set; }
    public string Status { get; set; } = "Pending Approval"; // Pending Approval | Approved | Rejected | Cancelled
}

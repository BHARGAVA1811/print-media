using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Printmedia.DTOs.ReleaseOrders;

public sealed class DiaryFilterQuery
{
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? SupplierAccountId { get; set; }
    public string? PublicationId { get; set; }
    public string? DatePreset { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
    public string ShowStatus { get; set; } = "Pending"; // Pending | Published | Cancelled | Bill To Client | All
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
}

public sealed class DiarySummaryDto
{
    public int Scheduled { get; set; }
    public int Pending { get; set; }
    public int Published { get; set; }
    public int Telecast { get; set; }
    public int NotTelecast { get; set; }
    public int Cancelled { get; set; }
    public int ReadyForBilling { get; set; }
}

public sealed class DiaryRescheduleHistoryItemDto
{
    public string PreviousDate { get; set; } = string.Empty;
    public string? PreviousTimeFrom { get; set; }
    public string? PreviousTimeTo { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string RescheduledAt { get; set; } = string.Empty;
}

public sealed class DiaryEntryItemDto
{
    public string Id { get; set; } = string.Empty;
    public string RoId { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string RoDate { get; set; } = string.Empty;
    public string RoLifecycleStatus { get; set; } = string.Empty;
    public string? SourceOrderId { get; set; }
    public string? SourceOrderNumber { get; set; }
    public string BranchId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string? SupplierAccountId { get; set; }
    public string? SupplierName { get; set; }
    public string ScheduledDate { get; set; } = string.Empty;
    public string PublishDate { get; set; } = string.Empty;
    public string TelecastDate { get; set; } = string.Empty;
    public string? TelecastTimeFrom { get; set; }
    public string? TelecastTimeTo { get; set; }
    public bool IsNextDay { get; set; }
    public string? PublicationId { get; set; }
    public string? PublicationName { get; set; }
    public string? ChannelId { get; set; }
    public string? ChannelName { get; set; }
    public string? ProgrammeName { get; set; }
    public string? EditionId { get; set; }
    public string? EditionName { get; set; }
    public string? PositionId { get; set; }
    public string? PositionName { get; set; }
    public string? SpotId { get; set; }
    public string? SpotName { get; set; }
    public string? LanguageId { get; set; }
    public string? LanguageName { get; set; }
    public string? Material { get; set; }
    public decimal Width { get; set; }
    public decimal Height { get; set; }
    public decimal DurationSeconds { get; set; }

    [JsonPropertyName("totalColumnCM")]
    public decimal TotalColumnCM { get; set; }

    public decimal ClientRate { get; set; }
    public decimal ClientValue { get; set; }
    public decimal PublisherRate { get; set; }
    public decimal PublisherValue { get; set; }
    public decimal SupplierValue { get; set; }
    public decimal MediaCompanyValue { get; set; }
    public decimal NetSupplierCost { get; set; }
    public string ExecutionStatus { get; set; } = "Pending";
    public string BillingStatus { get; set; } = "Not Billed";
    public string PublisherBillingStatus { get; set; } = "Unbilled";
    public string? ClientBillId { get; set; }
    public string? PublisherBillId { get; set; }
    public string? ActualExecutionDate { get; set; }
    public string? ActualExecutionTime { get; set; }
    public decimal ActualDurationSeconds { get; set; }
    public string? ExecutionRemarks { get; set; }
    public string? CancellationReason { get; set; }
    public List<string> ProofAttachmentIds { get; set; } = [];
    public List<DiaryRescheduleHistoryItemDto> RescheduleHistory { get; set; } = [];
}

public sealed class DiaryListResponseDto
{
    public DiarySummaryDto Summary { get; set; } = new();
    public List<DiaryEntryItemDto> Items { get; set; } = [];
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}

public sealed class UpdateDiaryExecutionRequestDto
{
    [Required]
    public string RoId { get; set; } = string.Empty;

    [Required, MinLength(1)]
    public List<string> EntryIds { get; set; } = [];

    [Required]
    public string NextExecutionStatus { get; set; } = string.Empty; // Published | Telecast | Not Telecast | Reschedule | Cancelled | RemarksOnly

    public string? ActualExecutionDate { get; set; }
    public string? ActualExecutionTime { get; set; }
    public decimal ActualDurationSeconds { get; set; }
    public string? Remarks { get; set; }
    public string? Reason { get; set; }
    public List<string>? ProofAttachmentIds { get; set; }

    // Electronic Media Reschedule fields
    public string? RescheduleDate { get; set; }
    public string? RescheduleTimeFrom { get; set; }
    public string? RescheduleTimeTo { get; set; }
    public bool RescheduleIsNextDay { get; set; }
}

public sealed class UpdateDiaryExecutionResponseDto
{
    public string RoId { get; set; } = string.Empty;
    public string RoNumber { get; set; } = string.Empty;
    public string RoStatus { get; set; } = string.Empty;
    public int UpdatedCount { get; set; }
    public List<DiaryEntryItemDto> UpdatedEntries { get; set; } = [];
}

public sealed class BulkMarkPublishedItemDto
{
    [Required]
    public string RoId { get; set; } = string.Empty;

    [Required]
    public string EntryId { get; set; } = string.Empty;
}

public sealed class BulkMarkPublishedRequestDto
{
    public List<BulkMarkPublishedItemDto>? Entries { get; set; }
    public List<string>? EntryIds { get; set; }
    public string? ActualExecutionDate { get; set; }
    public string? Remarks { get; set; }
    public List<string>? ProofAttachmentIds { get; set; }
}

public sealed class BulkMarkPublishedResponseDto
{
    public int UpdatedCount { get; set; }
    public int AffectedRoCount { get; set; }
    public List<string> UpdatedEntryIds { get; set; } = [];
}

public sealed class DiaryHandoffRequestDto
{
    public List<string>? EntryIds { get; set; }
    public string? CompanyId { get; set; }
    public string? BranchId { get; set; }
    public string? FinancialYearId { get; set; }
    public string MediaType { get; set; } = "Print";
    public string? SupplierAccountId { get; set; }
    public string? PublicationId { get; set; }
    public string? StartDate { get; set; }
    public string? EndDate { get; set; }
    public string? ShowStatus { get; set; }
}

public sealed class ClientBillHandoffGroupDto
{
    public string Key { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public decimal TotalValue { get; set; }
    public List<DiaryEntryItemDto> Entries { get; set; } = [];
}

public sealed class ClientBillHandoffResponseDto
{
    public int EligibleCount { get; set; }
    public decimal TotalClientValue { get; set; }
    public List<DiaryEntryItemDto> Entries { get; set; } = [];
    public List<ClientBillHandoffGroupDto> ClientGroups { get; set; } = [];
}

public sealed class SupplierBillHandoffGroupDto
{
    public string Key { get; set; } = string.Empty;
    public string SupplierId { get; set; } = string.Empty;
    public string SupplierName { get; set; } = string.Empty;
    public string BranchId { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public decimal TotalCost { get; set; }
    public List<DiaryEntryItemDto> Entries { get; set; } = [];
}

public sealed class SupplierBillHandoffResponseDto
{
    public int EligibleCount { get; set; }
    public decimal TotalSupplierCost { get; set; }
    public List<DiaryEntryItemDto> Entries { get; set; } = [];
    public List<SupplierBillHandoffGroupDto> SupplierGroups { get; set; } = [];
}

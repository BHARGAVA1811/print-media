using Microsoft.EntityFrameworkCore;
using Printmedia.Models.Entities;

namespace Printmedia.Data;

public static class ReleaseOrderSchemaAndSeeder
{
    private const string CreateRoCounterTableSql = """
        CREATE TABLE IF NOT EXISTS `ro_number_counters` (
            `CounterKey` varchar(180) NOT NULL,
            `LastSequence` int NOT NULL DEFAULT 0,
            `UpdatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`CounterKey`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """;

    private static readonly (string Table, string Column, string AlterSql)[] ColumnMigrations =
    [
        ("release_orders", "SourceType", "ALTER TABLE `release_orders` ADD COLUMN `SourceType` varchar(20) NULL;"),
        ("release_orders", "SourceOrderId", "ALTER TABLE `release_orders` ADD COLUMN `SourceOrderId` varchar(64) NULL;"),
        ("release_orders", "SourceOrderNumber", "ALTER TABLE `release_orders` ADD COLUMN `SourceOrderNumber` varchar(64) NULL;"),
        ("release_orders", "PublicationId", "ALTER TABLE `release_orders` ADD COLUMN `PublicationId` varchar(64) NULL;"),
        ("release_orders", "ProgrammeId", "ALTER TABLE `release_orders` ADD COLUMN `ProgrammeId` varchar(64) NULL;"),
        ("release_orders", "ProgrammeName", "ALTER TABLE `release_orders` ADD COLUMN `ProgrammeName` varchar(200) NULL;"),
        ("release_orders", "Product", "ALTER TABLE `release_orders` ADD COLUMN `Product` varchar(150) NULL;"),
        ("release_orders", "KeyNumber", "ALTER TABLE `release_orders` ADD COLUMN `KeyNumber` varchar(100) NULL;"),
        ("release_orders", "ExecutiveId", "ALTER TABLE `release_orders` ADD COLUMN `ExecutiveId` varchar(64) NULL;"),
        ("release_orders", "ExecutiveName", "ALTER TABLE `release_orders` ADD COLUMN `ExecutiveName` varchar(150) NULL;"),
        ("release_orders", "SupplierName", "ALTER TABLE `release_orders` ADD COLUMN `SupplierName` varchar(200) NULL;"),
        ("release_orders", "Caption", "ALTER TABLE `release_orders` ADD COLUMN `Caption` varchar(300) NULL;"),
        ("release_orders", "Scheme", "ALTER TABLE `release_orders` ADD COLUMN `Scheme` varchar(150) NULL;"),
        ("release_orders", "Request", "ALTER TABLE `release_orders` ADD COLUMN `Request` varchar(200) NULL;"),
        ("release_orders", "SpecialInstructions", "ALTER TABLE `release_orders` ADD COLUMN `SpecialInstructions` varchar(1000) NULL;"),
        ("release_orders", "RoDoneBy", "ALTER TABLE `release_orders` ADD COLUMN `RoDoneBy` varchar(100) NULL;"),
        ("release_orders", "TotalSupplierValue", "ALTER TABLE `release_orders` ADD COLUMN `TotalSupplierValue` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("release_orders", "EstimatedMargin", "ALTER TABLE `release_orders` ADD COLUMN `EstimatedMargin` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("release_orders", "IssuedAtUtc", "ALTER TABLE `release_orders` ADD COLUMN `IssuedAtUtc` datetime(6) NULL;"),
        ("release_orders", "UpdatedAtUtc", "ALTER TABLE `release_orders` ADD COLUMN `UpdatedAtUtc` datetime(6) NULL;"),
        ("release_orders", "CancelledAtUtc", "ALTER TABLE `release_orders` ADD COLUMN `CancelledAtUtc` datetime(6) NULL;"),
        ("release_orders", "CancellationReason", "ALTER TABLE `release_orders` ADD COLUMN `CancellationReason` varchar(500) NULL;"),
        ("release_orders", "EditReason", "ALTER TABLE `release_orders` ADD COLUMN `EditReason` varchar(500) NULL;"),
        ("release_orders", "RowVersion", "ALTER TABLE `release_orders` ADD COLUMN `RowVersion` varchar(64) NULL;"),
        ("release_orders", "AttachmentIdsJson", "ALTER TABLE `release_orders` ADD COLUMN `AttachmentIdsJson` json NULL;"),

        ("release_order_entries", "SourceOrderEntryId", "ALTER TABLE `release_order_entries` ADD COLUMN `SourceOrderEntryId` varchar(64) NULL;"),
        ("release_order_entries", "PublishDate", "ALTER TABLE `release_order_entries` ADD COLUMN `PublishDate` date NULL;"),
        ("release_order_entries", "PublicationId", "ALTER TABLE `release_order_entries` ADD COLUMN `PublicationId` varchar(64) NULL;"),
        ("release_order_entries", "PublicationName", "ALTER TABLE `release_order_entries` ADD COLUMN `PublicationName` varchar(200) NULL;"),
        ("release_order_entries", "EditionId", "ALTER TABLE `release_order_entries` ADD COLUMN `EditionId` varchar(64) NULL;"),
        ("release_order_entries", "EditionName", "ALTER TABLE `release_order_entries` ADD COLUMN `EditionName` varchar(160) NULL;"),
        ("release_order_entries", "PositionId", "ALTER TABLE `release_order_entries` ADD COLUMN `PositionId` varchar(64) NULL;"),
        ("release_order_entries", "PositionName", "ALTER TABLE `release_order_entries` ADD COLUMN `PositionName` varchar(160) NULL;"),
        ("release_order_entries", "LanguageId", "ALTER TABLE `release_order_entries` ADD COLUMN `LanguageId` varchar(64) NULL;"),
        ("release_order_entries", "LanguageName", "ALTER TABLE `release_order_entries` ADD COLUMN `LanguageName` varchar(80) NULL;"),
        ("release_order_entries", "Material", "ALTER TABLE `release_order_entries` ADD COLUMN `Material` varchar(200) NULL;"),
        ("release_order_entries", "Width", "ALTER TABLE `release_order_entries` ADD COLUMN `Width` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "Height", "ALTER TABLE `release_order_entries` ADD COLUMN `Height` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "ClientRate", "ALTER TABLE `release_order_entries` ADD COLUMN `ClientRate` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "ExtraPercentage", "ALTER TABLE `release_order_entries` ADD COLUMN `ExtraPercentage` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "DesignCharges", "ALTER TABLE `release_order_entries` ADD COLUMN `DesignCharges` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "PublisherWidth", "ALTER TABLE `release_order_entries` ADD COLUMN `PublisherWidth` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "PublisherHeight", "ALTER TABLE `release_order_entries` ADD COLUMN `PublisherHeight` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "PublisherColumnCm", "ALTER TABLE `release_order_entries` ADD COLUMN `PublisherColumnCm` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "PublisherRate", "ALTER TABLE `release_order_entries` ADD COLUMN `PublisherRate` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "OriginalClientValue", "ALTER TABLE `release_order_entries` ADD COLUMN `OriginalClientValue` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "OriginalPublisherValue", "ALTER TABLE `release_order_entries` ADD COLUMN `OriginalPublisherValue` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "TelecastTimeFrom", "ALTER TABLE `release_order_entries` ADD COLUMN `TelecastTimeFrom` varchar(16) NULL;"),
        ("release_order_entries", "TelecastTimeTo", "ALTER TABLE `release_order_entries` ADD COLUMN `TelecastTimeTo` varchar(16) NULL;"),
        ("release_order_entries", "IsNextDay", "ALTER TABLE `release_order_entries` ADD COLUMN `IsNextDay` tinyint(1) NOT NULL DEFAULT 0;"),
        ("release_order_entries", "Category", "ALTER TABLE `release_order_entries` ADD COLUMN `Category` varchar(120) NULL;"),
        ("release_order_entries", "DurationSeconds", "ALTER TABLE `release_order_entries` ADD COLUMN `DurationSeconds` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "ClientRateBasis", "ALTER TABLE `release_order_entries` ADD COLUMN `ClientRateBasis` varchar(32) NULL;"),
        ("release_order_entries", "MediaCompanyDurationSeconds", "ALTER TABLE `release_order_entries` ADD COLUMN `MediaCompanyDurationSeconds` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "MediaCompanyRateBasis", "ALTER TABLE `release_order_entries` ADD COLUMN `MediaCompanyRateBasis` varchar(32) NULL;"),
        ("release_order_entries", "MediaCompanyRate", "ALTER TABLE `release_order_entries` ADD COLUMN `MediaCompanyRate` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "ActualExecutionDate", "ALTER TABLE `release_order_entries` ADD COLUMN `ActualExecutionDate` date NULL;"),
        ("release_order_entries", "ActualExecutionTime", "ALTER TABLE `release_order_entries` ADD COLUMN `ActualExecutionTime` varchar(16) NULL;"),
        ("release_order_entries", "ActualDurationSeconds", "ALTER TABLE `release_order_entries` ADD COLUMN `ActualDurationSeconds` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("release_order_entries", "ExecutionRemarks", "ALTER TABLE `release_order_entries` ADD COLUMN `ExecutionRemarks` varchar(500) NULL;"),
        ("release_order_entries", "CancellationReason", "ALTER TABLE `release_order_entries` ADD COLUMN `CancellationReason` varchar(500) NULL;"),
        ("release_order_entries", "ProofAttachmentIdsJson", "ALTER TABLE `release_order_entries` ADD COLUMN `ProofAttachmentIdsJson` json NULL;"),
        ("release_order_entries", "RescheduleHistoryJson", "ALTER TABLE `release_order_entries` ADD COLUMN `RescheduleHistoryJson` json NULL;")
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        await db.Database.ExecuteSqlRawAsync(CreateRoCounterTableSql, ct);

        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
        {
            await conn.OpenAsync(ct);
        }

        foreach (var (tableName, columnName, alterSql) in ColumnMigrations)
        {
            await using var checkCmd = conn.CreateCommand();
            checkCmd.CommandText =
                "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = @t AND column_name = @c;";
            var pTable = checkCmd.CreateParameter();
            pTable.ParameterName = "@t";
            pTable.Value = tableName;
            checkCmd.Parameters.Add(pTable);
            var pCol = checkCmd.CreateParameter();
            pCol.ParameterName = "@c";
            pCol.Value = columnName;
            checkCmd.Parameters.Add(pCol);

            var exists = Convert.ToInt32(await checkCmd.ExecuteScalarAsync(ct)) > 0;
            if (!exists)
            {
                await using var alterCmd = conn.CreateCommand();
                alterCmd.CommandText = alterSql;
                await alterCmd.ExecuteNonQueryAsync(ct);
            }
        }

        logger.LogInformation("Release Orders extended schema columns & counters verified.");
    }

    public static async Task SeedSamplePrintRosIfEmptyAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct = default)
    {
        if (await db.ReleaseOrders.AnyAsync(r => r.CompanyId == "NPMP" && r.FinancialYearId == "2024-2025" && r.MediaType == "Print", ct))
        {
            return;
        }

        var hasClient = await db.Clients.AnyAsync(c => c.Id == "CL-09", ct);
        if (!hasClient) return;

        var now = DateTime.UtcNow;
        var ro1 = new ReleaseOrder
        {
            Id = "RO-NP-P-001",
            CompanyId = "NPMP",
            BranchId = "HYDERABAD",
            FinancialYearId = "2024-2025",
            ClientId = "CL-09",
            ClientName = "Telangana Builders Guild",
            SupplierId = "SUP-NP-P1",
            SupplierName = "Ushodaya Enterprises (Eenadu)",
            PublicationId = "PUB-NP-01",
            PublicationOrChannel = "Eenadu Daily",
            EditionOrProgramme = "Hyderabad Main",
            ExecutiveId = "EX-NP-01",
            ExecutiveName = "K. Srinivas Reddy",
            RoNumber = "HYD-24-25-RO-P-0001",
            MediaType = "Print",
            SourceType = "ORDER_FORM",
            SourceOrderId = "OF-NP-001",
            SourceOrderNumber = "HYD-24-25-P-0001",
            TransactionDate = new DateOnly(2024, 10, 13),
            ScheduleDate = new DateOnly(2024, 10, 14),
            Amount = 145000m,
            TotalSupplierValue = 123250m,
            EstimatedMargin = 21750m,
            LifecycleStatus = "Issued",
            Status = "Pending",
            Caption = "Dussehra Grand Launch",
            RoDoneBy = "admin",
            IssuedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            RowVersion = Guid.NewGuid().ToString("N"),
            Entries =
            [
                new ReleaseOrderEntry
                {
                    Id = "ROE-NP-P-001-E1",
                    ReleaseOrderId = "RO-NP-P-001",
                    ExecutionStatus = "Published",
                    BillingStatus = "Not Billed",
                    PublisherBillingStatus = "Unbilled",
                    PublishDate = new DateOnly(2024, 10, 14),
                    PublicationId = "PUB-NP-01",
                    PublicationName = "Eenadu Daily",
                    EditionId = "ED-NP-01",
                    EditionName = "Hyderabad Main",
                    PositionId = "POS-NP-01",
                    PositionName = "Front Page",
                    LanguageId = "LNG-02",
                    LanguageName = "Telugu",
                    Material = "PDF / CDR Print-Ready Artwork",
                    Width = 12m,
                    Height = 15m,
                    ClientRate = 402.78m,
                    ClientValue = 72500m,
                    PublisherWidth = 12m,
                    PublisherHeight = 15m,
                    PublisherColumnCm = 180m,
                    PublisherRate = 342.36m,
                    SupplierValue = 61625m,
                    OriginalClientValue = 72500m,
                    OriginalPublisherValue = 61625m
                },
                new ReleaseOrderEntry
                {
                    Id = "ROE-NP-P-001-E2",
                    ReleaseOrderId = "RO-NP-P-001",
                    ExecutionStatus = "Pending",
                    BillingStatus = "Not Billed",
                    PublisherBillingStatus = "Unbilled",
                    PublishDate = new DateOnly(2024, 10, 16),
                    PublicationId = "PUB-NP-01",
                    PublicationName = "Eenadu Daily",
                    EditionId = "ED-NP-01",
                    EditionName = "Hyderabad Main",
                    PositionId = "POS-NP-02",
                    PositionName = "Inner Page 3",
                    LanguageId = "LNG-02",
                    LanguageName = "Telugu",
                    Material = "PDF / CDR Print-Ready Artwork",
                    Width = 12m,
                    Height = 15m,
                    ClientRate = 402.78m,
                    ClientValue = 72500m,
                    PublisherWidth = 12m,
                    PublisherHeight = 15m,
                    PublisherColumnCm = 180m,
                    PublisherRate = 342.36m,
                    SupplierValue = 61625m,
                    OriginalClientValue = 72500m,
                    OriginalPublisherValue = 61625m
                }
            ]
        };

        var ro2 = new ReleaseOrder
        {
            Id = "RO-NP-P-002",
            CompanyId = "NPMP",
            BranchId = "HYDERABAD",
            FinancialYearId = "2024-2025",
            ClientId = "CL-09",
            ClientName = "Telangana Builders Guild",
            SupplierId = "SUP-NP-P3",
            SupplierName = "Deccan Chronicle Holdings",
            PublicationId = "PUB-NP-03",
            PublicationOrChannel = "Deccan Chronicle",
            EditionOrProgramme = "Hyderabad Metro",
            ExecutiveId = "EX-NP-01",
            ExecutiveName = "K. Srinivas Reddy",
            RoNumber = "HYD-24-25-RO-P-0002",
            MediaType = "Print",
            SourceType = "DIRECT",
            TransactionDate = new DateOnly(2024, 11, 2),
            ScheduleDate = new DateOnly(2024, 11, 4),
            Amount = 64000m,
            TotalSupplierValue = 54400m,
            EstimatedMargin = 9600m,
            LifecycleStatus = "Draft",
            Status = "Draft",
            Caption = "Direct Property Notice",
            RoDoneBy = "admin",
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            RowVersion = Guid.NewGuid().ToString("N"),
            Entries =
            [
                new ReleaseOrderEntry
                {
                    Id = "ROE-NP-P-002-E1",
                    ReleaseOrderId = "RO-NP-P-002",
                    ExecutionStatus = "Pending",
                    BillingStatus = "Not Billed",
                    PublisherBillingStatus = "Unbilled",
                    PublishDate = new DateOnly(2024, 11, 4),
                    PublicationId = "PUB-NP-03",
                    PublicationName = "Deccan Chronicle",
                    EditionId = "ED-NP-04",
                    EditionName = "Hyderabad Metro",
                    PositionId = "POS-NP-04",
                    PositionName = "Back Page",
                    LanguageId = "LNG-01",
                    LanguageName = "English",
                    Width = 10m,
                    Height = 16m,
                    ClientRate = 400m,
                    ClientValue = 64000m,
                    PublisherWidth = 10m,
                    PublisherHeight = 16m,
                    PublisherColumnCm = 160m,
                    PublisherRate = 340m,
                    SupplierValue = 54400m
                }
            ]
        };

        db.ReleaseOrders.AddRange(ro1, ro2);

        if (!await db.RoNumberCounters.AnyAsync(c => c.CounterKey == "NPMP::HYDERABAD::2024-2025::Print", ct))
        {
            db.RoNumberCounters.Add(new RoNumberCounter
            {
                CounterKey = "NPMP::HYDERABAD::2024-2025::Print",
                LastSequence = 2,
                UpdatedAtUtc = now
            });
        }

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Seeded sample Print Media Release Orders for NPMP/HYDERABAD/2024-2025.");
    }

    public static async Task SeedSampleElectronicRosIfEmptyAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct = default)
    {
        if (await db.ReleaseOrders.AnyAsync(r => r.CompanyId == "NPMP" && r.FinancialYearId == "2024-2025" && r.MediaType == "Electronic", ct))
        {
            return;
        }

        if (!await db.Clients.AnyAsync(c => c.Id == "CL-09", ct)) return;

        var now = DateTime.UtcNow;
        var ero1 = new ReleaseOrder
        {
            Id = "RO-NP-E-001",
            CompanyId = "NPMP",
            BranchId = "HYDERABAD",
            FinancialYearId = "2024-2025",
            ClientId = "CL-09",
            ClientName = "Telangana Builders Guild",
            SupplierId = "SUP-NP-E1",
            SupplierName = "ETV Network (Ushodaya)",
            PublicationId = "CHN-NP-01",
            PublicationOrChannel = "ETV Telugu",
            ProgrammeId = "PRG-NP-01",
            ProgrammeName = "Prime News 9 PM",
            EditionOrProgramme = "Prime News 9 PM",
            ExecutiveId = "EX-NP-01",
            ExecutiveName = "K. Srinivas Reddy",
            RoNumber = "HYD-24-25-RO-E-0001",
            MediaType = "Electronic",
            SourceType = "ORDER_FORM",
            SourceOrderId = "OF-E-NP-001",
            SourceOrderNumber = "HYD-24-25-E-0001",
            Product = "Skyline Towers",
            Caption = "Festive TV Spot",
            TransactionDate = new DateOnly(2024, 10, 15),
            ScheduleDate = new DateOnly(2024, 10, 16),
            TelecastTime = "21:00",
            Amount = 180000m,
            TotalSupplierValue = 153000m,
            EstimatedMargin = 27000m,
            LifecycleStatus = "Issued",
            Status = "Pending",
            RoDoneBy = "admin",
            IssuedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            RowVersion = Guid.NewGuid().ToString("N"),
            Entries =
            [
                new ReleaseOrderEntry
                {
                    Id = "ROE-NP-E-001-E1",
                    ReleaseOrderId = "RO-NP-E-001",
                    ExecutionStatus = "Telecast",
                    BillingStatus = "Not Billed",
                    PublisherBillingStatus = "Unbilled",
                    PublishDate = new DateOnly(2024, 10, 16),
                    PublicationId = "CHN-NP-01",
                    PublicationName = "ETV Telugu",
                    PositionId = "SPT-NP-01",
                    PositionName = "Mid Break 1",
                    TelecastTimeFrom = "21:00",
                    TelecastTimeTo = "22:00",
                    IsNextDay = false,
                    Category = "Commercial Spot",
                    DurationSeconds = 30m,
                    ClientRateBasis = "Per 10 Seconds",
                    ClientRate = 30000m,
                    ClientValue = 90000m,
                    MediaCompanyDurationSeconds = 30m,
                    MediaCompanyRateBasis = "Per 10 Seconds",
                    MediaCompanyRate = 25500m,
                    SupplierValue = 76500m,
                    OriginalClientValue = 90000m,
                    OriginalPublisherValue = 76500m
                },
                new ReleaseOrderEntry
                {
                    Id = "ROE-NP-E-001-E2",
                    ReleaseOrderId = "RO-NP-E-001",
                    ExecutionStatus = "Pending",
                    BillingStatus = "Not Billed",
                    PublisherBillingStatus = "Unbilled",
                    PublishDate = new DateOnly(2024, 10, 18),
                    PublicationId = "CHN-NP-01",
                    PublicationName = "ETV Telugu",
                    PositionId = "SPT-NP-01",
                    PositionName = "Mid Break 1",
                    TelecastTimeFrom = "21:00",
                    TelecastTimeTo = "22:00",
                    IsNextDay = false,
                    Category = "Commercial Spot",
                    DurationSeconds = 30m,
                    ClientRateBasis = "Per 10 Seconds",
                    ClientRate = 30000m,
                    ClientValue = 90000m,
                    MediaCompanyDurationSeconds = 30m,
                    MediaCompanyRateBasis = "Per 10 Seconds",
                    MediaCompanyRate = 25500m,
                    SupplierValue = 76500m,
                    OriginalClientValue = 90000m,
                    OriginalPublisherValue = 76500m
                }
            ]
        };

        var ero2 = new ReleaseOrder
        {
            Id = "RO-NP-E-002",
            CompanyId = "NPMP",
            BranchId = "HYDERABAD",
            FinancialYearId = "2024-2025",
            ClientId = "CL-09",
            ClientName = "Telangana Builders Guild",
            SupplierId = "SUP-NP-E2",
            SupplierName = "ABCL Broadcasting (TV9)",
            PublicationId = "CHN-NP-02",
            PublicationOrChannel = "TV9 Telugu",
            ProgrammeId = "PRG-NP-02",
            ProgrammeName = "Hyderabad Live 8 PM",
            EditionOrProgramme = "Hyderabad Live 8 PM",
            ExecutiveId = "EX-NP-01",
            ExecutiveName = "K. Srinivas Reddy",
            RoNumber = "HYD-24-25-RO-E-0002",
            MediaType = "Electronic",
            SourceType = "DIRECT",
            Product = "Skyline Phase II",
            Caption = "Prime Time Band",
            TransactionDate = new DateOnly(2024, 11, 6),
            ScheduleDate = new DateOnly(2024, 11, 8),
            TelecastTime = "20:00",
            Amount = 95000m,
            TotalSupplierValue = 80750m,
            EstimatedMargin = 14250m,
            LifecycleStatus = "Draft",
            Status = "Draft",
            RoDoneBy = "admin",
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            RowVersion = Guid.NewGuid().ToString("N"),
            Entries =
            [
                new ReleaseOrderEntry
                {
                    Id = "ROE-NP-E-002-E1",
                    ReleaseOrderId = "RO-NP-E-002",
                    ExecutionStatus = "Pending",
                    BillingStatus = "Not Billed",
                    PublisherBillingStatus = "Unbilled",
                    PublishDate = new DateOnly(2024, 11, 8),
                    PublicationId = "CHN-NP-02",
                    PublicationName = "TV9 Telugu",
                    PositionId = "SPT-NP-02",
                    PositionName = "L-Band Scroll",
                    TelecastTimeFrom = "20:00",
                    TelecastTimeTo = "21:00",
                    IsNextDay = false,
                    Category = "L-Band",
                    DurationSeconds = 20m,
                    ClientRateBasis = "Per 10 Seconds",
                    ClientRate = 47500m,
                    ClientValue = 95000m,
                    MediaCompanyDurationSeconds = 20m,
                    MediaCompanyRateBasis = "Per 10 Seconds",
                    MediaCompanyRate = 40375m,
                    SupplierValue = 80750m
                }
            ]
        };

        db.ReleaseOrders.AddRange(ero1, ero2);

        if (!await db.RoNumberCounters.AnyAsync(c => c.CounterKey == "NPMP::HYDERABAD::2024-2025::Electronic", ct))
        {
            db.RoNumberCounters.Add(new RoNumberCounter
            {
                CounterKey = "NPMP::HYDERABAD::2024-2025::Electronic",
                LastSequence = 2,
                UpdatedAtUtc = now
            });
        }

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Seeded sample Electronic Media Release Orders for NPMP/HYDERABAD/2024-2025.");
    }
}

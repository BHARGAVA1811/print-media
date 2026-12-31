using Microsoft.EntityFrameworkCore;
using Printmedia.Models.Entities;

namespace Printmedia.Data;

public static class OrderSchemaAndSeeder
{
    private static readonly string[] CreateTableStatements =
    [
        """
        CREATE TABLE IF NOT EXISTS `publishers` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(200) NOT NULL,
            `MediaType` varchar(32) NOT NULL,
            `Gstin` varchar(20) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_publishers_CompanyId_MediaType_Code` (`CompanyId`, `MediaType`, `Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `publications` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `SupplierId` varchar(64) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(200) NOT NULL,
            `MediaType` varchar(32) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_publications_CompanyId_SupplierId_MediaType` (`CompanyId`, `SupplierId`, `MediaType`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `executives` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_executives_CompanyId_BranchId` (`CompanyId`, `BranchId`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `editions` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `PublicationId` varchar(64) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(160) NOT NULL,
            `MediaType` varchar(32) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_editions_CompanyId_PublicationId_MediaType` (`CompanyId`, `PublicationId`, `MediaType`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `positions` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `PublicationId` varchar(64) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(160) NOT NULL,
            `MediaType` varchar(32) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_positions_CompanyId_PublicationId_MediaType` (`CompanyId`, `PublicationId`, `MediaType`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `languages` (
            `Id` varchar(64) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(80) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `order_forms` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NOT NULL,
            `OrderNumber` varchar(64) NOT NULL,
            `OrderDate` date NOT NULL,
            `MediaType` varchar(20) NOT NULL,
            `ClientId` varchar(64) NOT NULL,
            `ClientNameSnapshot` varchar(200) NOT NULL,
            `SupplierAccountId` varchar(64) NOT NULL,
            `SupplierNameSnapshot` varchar(200) NOT NULL,
            `PublicationId` varchar(64) NOT NULL,
            `PublicationNameSnapshot` varchar(200) NOT NULL,
            `ProgrammeId` varchar(64) NULL,
            `ProgrammeNameSnapshot` varchar(200) NULL,
            `ExecutiveId` varchar(64) NOT NULL,
            `ExecutiveNameSnapshot` varchar(150) NOT NULL,
            `Caption` varchar(300) NULL,
            `Scheme` varchar(150) NULL,
            `Request` varchar(200) NULL,
            `Product` varchar(150) NULL,
            `KeyNumber` varchar(100) NULL,
            `Status` varchar(32) NOT NULL,
            `TotalClientValue` decimal(18,2) NOT NULL DEFAULT 0.00,
            `TotalSupplierValue` decimal(18,2) NOT NULL DEFAULT 0.00,
            `EstimatedMargin` decimal(18,2) NOT NULL DEFAULT 0.00,
            `CancelledAtUtc` datetime(6) NULL,
            `CancellationReason` varchar(500) NULL,
            `CreatedBy` varchar(100) NOT NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `UpdatedAtUtc` datetime(6) NOT NULL,
            `RowVersion` varchar(64) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_order_forms_CompanyId_FinancialYearId_OrderNumber` (`CompanyId`, `FinancialYearId`, `OrderNumber`),
            KEY `IX_order_forms_Scope` (`CompanyId`, `BranchId`, `FinancialYearId`, `MediaType`, `OrderDate`),
            KEY `IX_order_forms_CompanyId_Status` (`CompanyId`, `Status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `order_form_entries` (
            `Id` varchar(64) NOT NULL,
            `OrderFormId` varchar(64) NOT NULL,
            `PublishDate` date NOT NULL,
            `PublicationId` varchar(64) NOT NULL,
            `PublicationName` varchar(200) NOT NULL,
            `EditionId` varchar(64) NULL,
            `EditionName` varchar(160) NULL,
            `PositionId` varchar(64) NULL,
            `PositionName` varchar(160) NULL,
            `LanguageId` varchar(64) NULL,
            `LanguageName` varchar(80) NULL,
            `Material` varchar(200) NULL,
            `Width` decimal(10,2) NOT NULL DEFAULT 0.00,
            `Height` decimal(10,2) NOT NULL DEFAULT 0.00,
            `ClientRate` decimal(18,2) NOT NULL DEFAULT 0.00,
            `ExtraPercentage` decimal(8,2) NOT NULL DEFAULT 0.00,
            `DesignCharges` decimal(18,2) NOT NULL DEFAULT 0.00,
            `ClientValue` decimal(18,2) NOT NULL DEFAULT 0.00,
            `PublisherColumnCm` decimal(10,2) NOT NULL DEFAULT 0.00,
            `PublisherRate` decimal(18,2) NOT NULL DEFAULT 0.00,
            `SupplierValue` decimal(18,2) NOT NULL DEFAULT 0.00,
            `TelecastTime` varchar(16) NULL,
            `Category` varchar(120) NULL,
            `DurationSeconds` decimal(10,2) NOT NULL DEFAULT 0.00,
            `ClientRateBasis` varchar(32) NULL,
            `MediaCompanyDurationSeconds` decimal(10,2) NOT NULL DEFAULT 0.00,
            `MediaCompanyRateBasis` varchar(32) NULL,
            `MediaCompanyRate` decimal(18,2) NOT NULL DEFAULT 0.00,
            PRIMARY KEY (`Id`),
            KEY `IX_order_form_entries_OrderFormId` (`OrderFormId`),
            CONSTRAINT `FK_order_form_entries_order_forms_OrderFormId` FOREIGN KEY (`OrderFormId`) REFERENCES `order_forms` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `order_number_counters` (
            `CounterKey` varchar(180) NOT NULL,
            `LastSequence` int NOT NULL DEFAULT 0,
            `UpdatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`CounterKey`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `order_release_links` (
            `OrderFormId` varchar(64) NOT NULL,
            `ReleaseOrderId` varchar(64) NOT NULL,
            `SourceOrderEntryId` varchar(64) NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`OrderFormId`, `ReleaseOrderId`),
            CONSTRAINT `FK_order_release_links_order_forms_OrderFormId` FOREIGN KEY (`OrderFormId`) REFERENCES `order_forms` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `order_attachments` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NULL,
            `FileName` varchar(255) NOT NULL,
            `StoredFileName` varchar(128) NOT NULL,
            `ContentType` varchar(100) NOT NULL,
            `Extension` varchar(16) NOT NULL,
            `SizeBytes` bigint NOT NULL DEFAULT 0,
            `UploadedBy` varchar(100) NOT NULL,
            `UploadedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_order_attachments_StoredFileName` (`StoredFileName`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        foreach (var sql in CreateTableStatements)
        {
            await db.Database.ExecuteSqlRawAsync(sql, ct);
        }

        // Safely add columns if tables existed from an earlier run
        await EnsureColumnsAsync(db, ct);

        logger.LogInformation("Print & Electronic Media Order Forms schema tables verified.");
    }

    private static readonly (string Table, string Column, string AlterSql)[] ColumnMigrations =
    [
        ("order_forms", "ProgrammeId", "ALTER TABLE `order_forms` ADD COLUMN `ProgrammeId` varchar(64) NULL AFTER `PublicationNameSnapshot`;"),
        ("order_forms", "ProgrammeNameSnapshot", "ALTER TABLE `order_forms` ADD COLUMN `ProgrammeNameSnapshot` varchar(200) NULL AFTER `ProgrammeId`;"),
        ("order_forms", "AttachmentIdsJson", "ALTER TABLE `order_forms` ADD COLUMN `AttachmentIdsJson` json NULL AFTER `CancellationReason`;"),
        ("order_form_entries", "Material", "ALTER TABLE `order_form_entries` ADD COLUMN `Material` varchar(200) NULL AFTER `LanguageName`;"),
        ("order_form_entries", "TelecastTime", "ALTER TABLE `order_form_entries` ADD COLUMN `TelecastTime` varchar(16) NULL;"),
        ("order_form_entries", "Category", "ALTER TABLE `order_form_entries` ADD COLUMN `Category` varchar(120) NULL;"),
        ("order_form_entries", "DurationSeconds", "ALTER TABLE `order_form_entries` ADD COLUMN `DurationSeconds` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("order_form_entries", "ClientRateBasis", "ALTER TABLE `order_form_entries` ADD COLUMN `ClientRateBasis` varchar(32) NULL;"),
        ("order_form_entries", "MediaCompanyDurationSeconds", "ALTER TABLE `order_form_entries` ADD COLUMN `MediaCompanyDurationSeconds` decimal(10,2) NOT NULL DEFAULT 0.00;"),
        ("order_form_entries", "MediaCompanyRateBasis", "ALTER TABLE `order_form_entries` ADD COLUMN `MediaCompanyRateBasis` varchar(32) NULL;"),
        ("order_form_entries", "MediaCompanyRate", "ALTER TABLE `order_form_entries` ADD COLUMN `MediaCompanyRate` decimal(18,2) NOT NULL DEFAULT 0.00;")
    ];

    private static async Task EnsureColumnsAsync(AppDbContext db, CancellationToken ct)
    {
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
    }

    public static async Task SeedSampleDataIfEmptyAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct = default)
    {
        var changed = false;

        if (!await db.Publishers.AnyAsync(ct))
        {
            db.Publishers.AddRange(
                new PublisherAccount { Id = "SUP-P1", CompanyId = "KCPL", Code = "PUBA-001", Name = "Ushodaya Enterprises (Eenadu)", MediaType = "Print Media", Gstin = "36AAACU1234A1Z1", IsActive = true },
                new PublisherAccount { Id = "SUP-P2", CompanyId = "KCPL", Code = "PUBA-002", Name = "Jagati Publications (Sakshi)", MediaType = "Print Media", Gstin = "36AAACJ2345B1Z2", IsActive = true },
                new PublisherAccount { Id = "SUP-P3", CompanyId = "KCPL", Code = "PUBA-003", Name = "Aamoda Publications (Andhra Jyothy)", MediaType = "Print Media", Gstin = "36AAACA3456C1Z3", IsActive = true },
                new PublisherAccount { Id = "SUP-P4", CompanyId = "KCPL", Code = "PUBA-004", Name = "The Hindu Group", MediaType = "Print Media", Gstin = "33AAACT4567D1Z4", IsActive = true },
                new PublisherAccount { Id = "SUP-NP-P1", CompanyId = "NPMP", Code = "PUBA-001", Name = "Ushodaya Enterprises (Eenadu)", MediaType = "Print Media", Gstin = "36AAACU1234A1Z1", IsActive = true },
                new PublisherAccount { Id = "SUP-NP-P2", CompanyId = "NPMP", Code = "PUBA-002", Name = "Jagati Publications (Sakshi)", MediaType = "Print Media", Gstin = "36AAACJ2345B1Z2", IsActive = true },
                new PublisherAccount { Id = "SUP-NP-P3", CompanyId = "NPMP", Code = "PUBA-003", Name = "Deccan Chronicle Holdings", MediaType = "Print Media", Gstin = "36AAACD5678E1Z5", IsActive = true }
            );
            changed = true;
        }

        if (!await db.Publications.AnyAsync(ct))
        {
            db.Publications.AddRange(
                new PublicationMaster { Id = "PUB-01", CompanyId = "KCPL", SupplierId = "SUP-P1", Code = "PUB-001", Name = "Eenadu Daily", MediaType = "Print Media", IsActive = true },
                new PublicationMaster { Id = "PUB-02", CompanyId = "KCPL", SupplierId = "SUP-P2", Code = "PUB-002", Name = "Sakshi Daily", MediaType = "Print Media", IsActive = true },
                new PublicationMaster { Id = "PUB-03", CompanyId = "KCPL", SupplierId = "SUP-P3", Code = "PUB-003", Name = "Andhra Jyothy", MediaType = "Print Media", IsActive = true },
                new PublicationMaster { Id = "PUB-04", CompanyId = "KCPL", SupplierId = "SUP-P4", Code = "PUB-004", Name = "The Hindu", MediaType = "Print Media", IsActive = true },
                new PublicationMaster { Id = "PUB-NP-01", CompanyId = "NPMP", SupplierId = "SUP-NP-P1", Code = "PUB-001", Name = "Eenadu Daily", MediaType = "Print Media", IsActive = true },
                new PublicationMaster { Id = "PUB-NP-02", CompanyId = "NPMP", SupplierId = "SUP-NP-P2", Code = "PUB-002", Name = "Sakshi Daily", MediaType = "Print Media", IsActive = true },
                new PublicationMaster { Id = "PUB-NP-03", CompanyId = "NPMP", SupplierId = "SUP-NP-P3", Code = "PUB-003", Name = "Deccan Chronicle", MediaType = "Print Media", IsActive = true }
            );
            changed = true;
        }

        if (!await db.Executives.AnyAsync(ct))
        {
            db.Executives.AddRange(
                new ExecutiveMaster { Id = "EX-01", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-001", Name = "R. Prasad Rao", IsActive = true },
                new ExecutiveMaster { Id = "EX-02", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-002", Name = "S. Lakshmi Narayana", IsActive = true },
                new ExecutiveMaster { Id = "EX-03", CompanyId = "KCPL", BranchId = "VIJAYAWADA", Code = "EX-003", Name = "V. Ramesh Babu", IsActive = true },
                new ExecutiveMaster { Id = "EX-NP-01", CompanyId = "NPMP", BranchId = "HYDERABAD", Code = "EX-001", Name = "K. Srinivas Reddy", IsActive = true },
                new ExecutiveMaster { Id = "EX-NP-02", CompanyId = "NPMP", BranchId = "BHIMAVARAM", Code = "EX-002", Name = "M. Kavitha Devi", IsActive = true }
            );
            changed = true;
        }

        if (!await db.Languages.AnyAsync(ct))
        {
            db.Languages.AddRange(
                new LanguageMaster { Id = "LNG-01", Code = "ENG", Name = "English", IsActive = true },
                new LanguageMaster { Id = "LNG-02", Code = "TEL", Name = "Telugu", IsActive = true },
                new LanguageMaster { Id = "LNG-03", Code = "HIN", Name = "Hindi", IsActive = true }
            );
            changed = true;
        }

        if (!await db.Editions.AnyAsync(ct))
        {
            db.Editions.AddRange(
                new EditionMaster { Id = "ED-01", CompanyId = "KCPL", PublicationId = "PUB-01", Code = "ED-001", Name = "West Godavari Main", MediaType = "Print Media", IsActive = true },
                new EditionMaster { Id = "ED-02", CompanyId = "KCPL", PublicationId = "PUB-01", Code = "ED-002", Name = "Andhra Pradesh Main", MediaType = "Print Media", IsActive = true },
                new EditionMaster { Id = "ED-03", CompanyId = "KCPL", PublicationId = "PUB-02", Code = "ED-003", Name = "Bhimavaram Tabloid", MediaType = "Print Media", IsActive = true },
                new EditionMaster { Id = "ED-04", CompanyId = "KCPL", PublicationId = "PUB-03", Code = "ED-004", Name = "Coastal Combined", MediaType = "Print Media", IsActive = true },
                new EditionMaster { Id = "ED-05", CompanyId = "KCPL", PublicationId = "PUB-04", Code = "ED-005", Name = "Education Supplement", MediaType = "Print Media", IsActive = true },
                new EditionMaster { Id = "ED-NP-01", CompanyId = "NPMP", PublicationId = "PUB-NP-01", Code = "ED-001", Name = "Hyderabad Main", MediaType = "Print Media", IsActive = true },
                new EditionMaster { Id = "ED-NP-02", CompanyId = "NPMP", PublicationId = "PUB-NP-01", Code = "ED-002", Name = "Greater Hyderabad District", MediaType = "Print Media", IsActive = true },
                new EditionMaster { Id = "ED-NP-03", CompanyId = "NPMP", PublicationId = "PUB-NP-02", Code = "ED-003", Name = "Hyderabad City", MediaType = "Print Media", IsActive = true },
                new EditionMaster { Id = "ED-NP-04", CompanyId = "NPMP", PublicationId = "PUB-NP-03", Code = "ED-004", Name = "Hyderabad Metro", MediaType = "Print Media", IsActive = true }
            );
            changed = true;
        }

        if (!await db.Positions.AnyAsync(ct))
        {
            db.Positions.AddRange(
                new PositionMaster { Id = "POS-01", CompanyId = "KCPL", PublicationId = "PUB-01", Code = "POS-001", Name = "Front Page", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-02", CompanyId = "KCPL", PublicationId = "PUB-01", Code = "POS-002", Name = "Inner Page 3", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-03", CompanyId = "KCPL", PublicationId = "PUB-02", Code = "POS-003", Name = "Front Page", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-04", CompanyId = "KCPL", PublicationId = "PUB-02", Code = "POS-004", Name = "Back Page", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-05", CompanyId = "KCPL", PublicationId = "PUB-03", Code = "POS-005", Name = "Page 2", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-06", CompanyId = "KCPL", PublicationId = "PUB-04", Code = "POS-006", Name = "Front Page", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-NP-01", CompanyId = "NPMP", PublicationId = "PUB-NP-01", Code = "POS-001", Name = "Front Page", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-NP-02", CompanyId = "NPMP", PublicationId = "PUB-NP-01", Code = "POS-002", Name = "Inner Page 3", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-NP-03", CompanyId = "NPMP", PublicationId = "PUB-NP-02", Code = "POS-003", Name = "Front Page", MediaType = "Print Media", IsActive = true },
                new PositionMaster { Id = "POS-NP-04", CompanyId = "NPMP", PublicationId = "PUB-NP-03", Code = "POS-004", Name = "Back Page", MediaType = "Print Media", IsActive = true }
            );
            changed = true;
        }

        if (!await db.OrderForms.AnyAsync(ct))
        {
            var orders = new[]
            {
                BuildOrder("OF-NP-001", "NPMP", "HYDERABAD", "2024-2025", "HYD-24-25-P-0001", "2024-10-12", "CL-09", "Telangana Builders Guild", "SUP-NP-P1", "Ushodaya Enterprises (Eenadu)", "PUB-NP-01", "Eenadu Daily", "EX-NP-01", "K. Srinivas Reddy", "Dussehra Grand Launch", "Confirmed", 145000m, 123250m, 2),
                BuildOrder("OF-NP-002", "NPMP", "HYDERABAD", "2024-2025", "HYD-24-25-P-0002", "2024-10-28", "CL-09", "Telangana Builders Guild", "SUP-NP-P3", "Deccan Chronicle Holdings", "PUB-NP-03", "Deccan Chronicle", "EX-NP-01", "K. Srinivas Reddy", "Diwali Property Showcase", "Draft", 88000m, 74800m, 1),
                BuildOrder("OF-NP-003", "NPMP", "HYDERABAD", "2024-2025", "HYD-24-25-P-0003", "2024-11-15", "CL-09", "Telangana Builders Guild", "SUP-NP-P2", "Jagati Publications (Sakshi)", "PUB-NP-02", "Sakshi Daily", "EX-NP-01", "K. Srinivas Reddy", "Year End Tower Booking", "Released", 210000m, 178500m, 2),
                BuildOrder("OF-NP-004", "NPMP", "HYDERABAD", "2024-2025", "HYD-24-25-P-0004", "2024-12-03", "CL-09", "Telangana Builders Guild", "SUP-NP-P1", "Ushodaya Enterprises (Eenadu)", "PUB-NP-01", "Eenadu Daily", "EX-NP-01", "K. Srinivas Reddy", "Cancelled Trial Ad", "Cancelled", 42000m, 35700m, 1, "Client postponed campaign"),
                BuildOrder("OF-KC-001", "KCPL", "BHIMAVARAM", "2026-2027", "BHM-26-27-P-0001", "2026-04-10", "CL-01", "Sri Venkateswara Jewellers", "SUP-P1", "Ushodaya Enterprises (Eenadu)", "PUB-01", "Eenadu Daily", "EX-01", "R. Prasad Rao", "Akshaya Tritiya Gold Offer", "Released", 285000m, 242000m, 2),
                BuildOrder("OF-KC-002", "KCPL", "BHIMAVARAM", "2026-2027", "BHM-26-27-P-0002", "2026-06-12", "CL-03", "Vishnu Educational Society", "SUP-P2", "Jagati Publications (Sakshi)", "PUB-02", "Sakshi Daily", "EX-02", "S. Lakshmi Narayana", "Admissions Open 2026", "Confirmed", 215000m, 182750m, 2),
                BuildOrder("OF-KC-003", "KCPL", "BHIMAVARAM", "2026-2027", "BHM-26-27-P-0003", "2026-07-18", "CL-04", "Delta Super Speciality Hospital", "SUP-P3", "Aamoda Publications (Andhra Jyothy)", "PUB-03", "Andhra Jyothy", "EX-01", "R. Prasad Rao", "Cardiology Camp Notice", "Partially Released", 198000m, 168300m, 2),
                BuildOrder("OF-KC-004", "KCPL", "BHIMAVARAM", "2026-2027", "BHM-26-27-P-0004", "2026-10-08", "CL-01", "Sri Venkateswara Jewellers", "SUP-P4", "The Hindu Group", "PUB-04", "The Hindu", "EX-02", "S. Lakshmi Narayana", "Festive Supplement Preview", "Draft", 134000m, 113900m, 1)
            };
            db.OrderForms.AddRange(orders);

            if (!await db.OrderNumberCounters.AnyAsync(ct))
            {
                db.OrderNumberCounters.AddRange(
                    new OrderNumberCounter { CounterKey = "NPMP::HYDERABAD::2024-2025::Print", LastSequence = 4, UpdatedAtUtc = DateTime.UtcNow },
                    new OrderNumberCounter { CounterKey = "KCPL::BHIMAVARAM::2026-2027::Print", LastSequence = 4, UpdatedAtUtc = DateTime.UtcNow }
                );
            }

            changed = true;
        }

        if (!await db.Publishers.AnyAsync(p => p.MediaType == "Electronic Media", ct))
        {
            db.Publishers.AddRange(
                new PublisherAccount { Id = "SUP-E1", CompanyId = "KCPL", Code = "MED-001", Name = "ETV Network (Ushodaya)", MediaType = "Electronic Media", Gstin = "36AAACU1234A1Z1", IsActive = true },
                new PublisherAccount { Id = "SUP-E2", CompanyId = "KCPL", Code = "MED-002", Name = "ABCL Broadcasting (TV9)", MediaType = "Electronic Media", Gstin = "36AAACA9988B1Z2", IsActive = true },
                new PublisherAccount { Id = "SUP-E3", CompanyId = "KCPL", Code = "MED-003", Name = "Star Maa Network", MediaType = "Electronic Media", Gstin = "36AAACS7766C1Z3", IsActive = true },
                new PublisherAccount { Id = "SUP-NP-E1", CompanyId = "NPMP", Code = "MED-001", Name = "ETV Network (Ushodaya)", MediaType = "Electronic Media", Gstin = "36AAACU1234A1Z1", IsActive = true },
                new PublisherAccount { Id = "SUP-NP-E2", CompanyId = "NPMP", Code = "MED-002", Name = "ABCL Broadcasting (TV9)", MediaType = "Electronic Media", Gstin = "36AAACA9988B1Z2", IsActive = true }
            );
            changed = true;
        }

        if (!await db.Publications.AnyAsync(p => p.MediaType == "Electronic Media", ct))
        {
            db.Publications.AddRange(
                new PublicationMaster { Id = "CHN-01", CompanyId = "KCPL", SupplierId = "SUP-E1", Code = "CHN-001", Name = "ETV Telugu", MediaType = "Electronic Media", IsActive = true },
                new PublicationMaster { Id = "CHN-02", CompanyId = "KCPL", SupplierId = "SUP-E2", Code = "CHN-002", Name = "TV9 Telugu", MediaType = "Electronic Media", IsActive = true },
                new PublicationMaster { Id = "CHN-03", CompanyId = "KCPL", SupplierId = "SUP-E3", Code = "CHN-003", Name = "Star Maa", MediaType = "Electronic Media", IsActive = true },
                new PublicationMaster { Id = "CHN-NP-01", CompanyId = "NPMP", SupplierId = "SUP-NP-E1", Code = "CHN-001", Name = "ETV Telugu", MediaType = "Electronic Media", IsActive = true },
                new PublicationMaster { Id = "CHN-NP-02", CompanyId = "NPMP", SupplierId = "SUP-NP-E2", Code = "CHN-002", Name = "TV9 Telugu", MediaType = "Electronic Media", IsActive = true }
            );
            changed = true;
        }

        if (!await db.Editions.AnyAsync(e => e.MediaType == "Electronic Media", ct))
        {
            db.Editions.AddRange(
                new EditionMaster { Id = "PRG-01", CompanyId = "KCPL", PublicationId = "CHN-01", Code = "PRG-001", Name = "Prime News 9 PM", MediaType = "Electronic Media", IsActive = true },
                new EditionMaster { Id = "PRG-02", CompanyId = "KCPL", PublicationId = "CHN-02", Code = "PRG-002", Name = "Morning Bulletins", MediaType = "Electronic Media", IsActive = true },
                new EditionMaster { Id = "PRG-03", CompanyId = "KCPL", PublicationId = "CHN-03", Code = "PRG-003", Name = "Evening Serial Break", MediaType = "Electronic Media", IsActive = true },
                new EditionMaster { Id = "PRG-NP-01", CompanyId = "NPMP", PublicationId = "CHN-NP-01", Code = "PRG-001", Name = "Prime News 9 PM", MediaType = "Electronic Media", IsActive = true },
                new EditionMaster { Id = "PRG-NP-02", CompanyId = "NPMP", PublicationId = "CHN-NP-02", Code = "PRG-002", Name = "Hyderabad Live 8 PM", MediaType = "Electronic Media", IsActive = true }
            );
            changed = true;
        }

        if (!await db.Positions.AnyAsync(p => p.MediaType == "Electronic Media", ct))
        {
            db.Positions.AddRange(
                new PositionMaster { Id = "SPT-01", CompanyId = "KCPL", PublicationId = "CHN-01", Code = "SPT-001", Name = "Mid Break 1", MediaType = "Electronic Media", IsActive = true },
                new PositionMaster { Id = "SPT-02", CompanyId = "KCPL", PublicationId = "CHN-01", Code = "SPT-002", Name = "Aston Band", MediaType = "Electronic Media", IsActive = true },
                new PositionMaster { Id = "SPT-03", CompanyId = "KCPL", PublicationId = "CHN-02", Code = "SPT-003", Name = "L-Band Scroll", MediaType = "Electronic Media", IsActive = true },
                new PositionMaster { Id = "SPT-04", CompanyId = "KCPL", PublicationId = "CHN-03", Code = "SPT-004", Name = "Title Break", MediaType = "Electronic Media", IsActive = true },
                new PositionMaster { Id = "SPT-NP-01", CompanyId = "NPMP", PublicationId = "CHN-NP-01", Code = "SPT-001", Name = "Mid Break 1", MediaType = "Electronic Media", IsActive = true },
                new PositionMaster { Id = "SPT-NP-02", CompanyId = "NPMP", PublicationId = "CHN-NP-02", Code = "SPT-002", Name = "L-Band Scroll", MediaType = "Electronic Media", IsActive = true }
            );
            changed = true;
        }

        if (!await db.OrderForms.AnyAsync(o => o.MediaType == "Electronic", ct))
        {
            db.OrderForms.AddRange(
                BuildElectronicOrder("OF-E-NP-001", "NPMP", "HYDERABAD", "2024-2025", "HYD-24-25-E-0001", "2024-10-14", "CL-09", "Telangana Builders Guild", "SUP-NP-E1", "ETV Network (Ushodaya)", "CHN-NP-01", "ETV Telugu", "PRG-NP-01", "Prime News 9 PM", "EX-NP-01", "K. Srinivas Reddy", "Skyline Towers", "Festive TV Spot", "Confirmed", 180000m, 153000m, "SPT-NP-01", "Mid Break 1", "21:00", 30m, 2),
                BuildElectronicOrder("OF-E-NP-002", "NPMP", "HYDERABAD", "2024-2025", "HYD-24-25-E-0002", "2024-11-05", "CL-09", "Telangana Builders Guild", "SUP-NP-E2", "ABCL Broadcasting (TV9)", "CHN-NP-02", "TV9 Telugu", "PRG-NP-02", "Hyderabad Live 8 PM", "EX-NP-01", "K. Srinivas Reddy", "Skyline Phase II", "Prime Time Band", "Draft", 95000m, 80750m, "SPT-NP-02", "L-Band Scroll", "20:00", 20m, 1),
                BuildElectronicOrder("OF-E-KC-001", "KCPL", "BHIMAVARAM", "2026-2027", "BHM-26-27-E-0001", "2026-05-06", "CL-02", "Godavari Aqua Feeds Pvt Ltd", "SUP-E1", "ETV Network (Ushodaya)", "CHN-01", "ETV Telugu", "PRG-01", "Prime News 9 PM", "EX-01", "R. Prasad Rao", "Aqua Gold Feed", "Monsoon TVC", "Released", 340000m, 312000m, "SPT-01", "Mid Break 1", "21:00", 30m, 2),
                BuildElectronicOrder("OF-E-KC-002", "KCPL", "BHIMAVARAM", "2026-2027", "BHM-26-27-E-0002", "2026-08-20", "CL-01", "Sri Venkateswara Jewellers", "SUP-E2", "ABCL Broadcasting (TV9)", "CHN-02", "TV9 Telugu", "PRG-02", "Morning Bulletins", "EX-02", "S. Lakshmi Narayana", "Bridal Gold", "Morning News Campaign", "Confirmed", 410000m, 369000m, "SPT-03", "L-Band Scroll", "08:30", 20m, 2)
            );

            if (!await db.OrderNumberCounters.AnyAsync(c => c.CounterKey == "NPMP::HYDERABAD::2024-2025::Electronic", ct))
            {
                db.OrderNumberCounters.Add(new OrderNumberCounter { CounterKey = "NPMP::HYDERABAD::2024-2025::Electronic", LastSequence = 2, UpdatedAtUtc = DateTime.UtcNow });
            }
            if (!await db.OrderNumberCounters.AnyAsync(c => c.CounterKey == "KCPL::BHIMAVARAM::2026-2027::Electronic", ct))
            {
                db.OrderNumberCounters.Add(new OrderNumberCounter { CounterKey = "KCPL::BHIMAVARAM::2026-2027::Electronic", LastSequence = 2, UpdatedAtUtc = DateTime.UtcNow });
            }

            changed = true;
        }

        if (changed)
        {
            await db.SaveChangesAsync(ct);
            logger.LogInformation("Seeded sample Print & Electronic Media Order Forms & Billing Masters.");
        }
    }

    private static OrderForm BuildElectronicOrder(
        string id,
        string companyId,
        string branchId,
        string fyId,
        string orderNumber,
        string orderDate,
        string clientId,
        string clientName,
        string supplierId,
        string supplierName,
        string channelId,
        string channelName,
        string programmeId,
        string programmeName,
        string executiveId,
        string executiveName,
        string product,
        string caption,
        string status,
        decimal totalClientValue,
        decimal totalSupplierValue,
        string spotId,
        string spotName,
        string telecastTime,
        decimal durationSeconds,
        int entryCount)
    {
        var date = DateOnly.Parse(orderDate);
        var entries = new List<OrderFormEntry>();
        var perClient = Math.Round(totalClientValue / entryCount, 2);
        var perSupplier = Math.Round(totalSupplierValue / entryCount, 2);

        for (var i = 1; i <= entryCount; i++)
        {
            var cVal = i == entryCount ? totalClientValue - (perClient * (entryCount - 1)) : perClient;
            var sVal = i == entryCount ? totalSupplierValue - (perSupplier * (entryCount - 1)) : perSupplier;
            entries.Add(new OrderFormEntry
            {
                Id = $"{id}-E{i}",
                OrderFormId = id,
                PublishDate = date.AddDays(i * 2),
                PublicationId = channelId,
                PublicationName = channelName,
                PositionId = spotId,
                PositionName = spotName,
                TelecastTime = telecastTime,
                Category = "Commercial Spot",
                DurationSeconds = durationSeconds,
                ClientRateBasis = "Per 10 Seconds",
                ClientRate = Math.Round((cVal * 10m) / durationSeconds, 2),
                DesignCharges = 0m,
                ClientValue = cVal,
                MediaCompanyDurationSeconds = durationSeconds,
                MediaCompanyRateBasis = "Per 10 Seconds",
                MediaCompanyRate = Math.Round((sVal * 10m) / durationSeconds, 2),
                SupplierValue = sVal
            });
        }

        return new OrderForm
        {
            Id = id,
            CompanyId = companyId,
            BranchId = branchId,
            FinancialYearId = fyId,
            OrderNumber = orderNumber,
            OrderDate = date,
            MediaType = "Electronic",
            ClientId = clientId,
            ClientNameSnapshot = clientName,
            SupplierAccountId = supplierId,
            SupplierNameSnapshot = supplierName,
            PublicationId = channelId,
            PublicationNameSnapshot = channelName,
            ProgrammeId = programmeId,
            ProgrammeNameSnapshot = programmeName,
            ExecutiveId = executiveId,
            ExecutiveNameSnapshot = executiveName,
            Product = product,
            Caption = caption,
            Status = status,
            TotalClientValue = totalClientValue,
            TotalSupplierValue = totalSupplierValue,
            EstimatedMargin = totalClientValue - totalSupplierValue,
            CreatedBy = "admin",
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow,
            RowVersion = Guid.NewGuid().ToString("N"),
            Entries = entries
        };
    }

    private static OrderForm BuildOrder(
        string id,
        string companyId,
        string branchId,
        string fyId,
        string orderNumber,
        string orderDate,
        string clientId,
        string clientName,
        string supplierId,
        string supplierName,
        string publicationId,
        string publicationName,
        string executiveId,
        string executiveName,
        string caption,
        string status,
        decimal totalClientValue,
        decimal totalSupplierValue,
        int entryCount,
        string? cancellationReason = null)
    {
        var date = DateOnly.Parse(orderDate);
        var entries = new List<OrderFormEntry>();
        var perClient = Math.Round(totalClientValue / entryCount, 2);
        var perSupplier = Math.Round(totalSupplierValue / entryCount, 2);

        for (var i = 1; i <= entryCount; i++)
        {
            var cVal = i == entryCount ? totalClientValue - (perClient * (entryCount - 1)) : perClient;
            var sVal = i == entryCount ? totalSupplierValue - (perSupplier * (entryCount - 1)) : perSupplier;
            entries.Add(new OrderFormEntry
            {
                Id = $"{id}-E{i}",
                OrderFormId = id,
                PublishDate = date.AddDays(i * 2),
                PublicationId = publicationId,
                PublicationName = publicationName,
                EditionName = branchId == "HYDERABAD" ? "Hyderabad Main" : "West Godavari Main",
                PositionName = i == 1 ? "Front Page" : "Inner Page 3",
                LanguageName = publicationName.Contains("Hindu") || publicationName.Contains("Deccan") ? "English" : "Telugu",
                Width = 12m,
                Height = 15m,
                ClientRate = Math.Round(cVal / 180m, 2),
                ExtraPercentage = 0m,
                DesignCharges = 0m,
                ClientValue = cVal,
                PublisherColumnCm = 180m,
                PublisherRate = Math.Round(sVal / 180m, 2),
                SupplierValue = sVal
            });
        }

        return new OrderForm
        {
            Id = id,
            CompanyId = companyId,
            BranchId = branchId,
            FinancialYearId = fyId,
            OrderNumber = orderNumber,
            OrderDate = date,
            MediaType = "Print",
            ClientId = clientId,
            ClientNameSnapshot = clientName,
            SupplierAccountId = supplierId,
            SupplierNameSnapshot = supplierName,
            PublicationId = publicationId,
            PublicationNameSnapshot = publicationName,
            ExecutiveId = executiveId,
            ExecutiveNameSnapshot = executiveName,
            Caption = caption,
            Status = status,
            TotalClientValue = totalClientValue,
            TotalSupplierValue = totalSupplierValue,
            EstimatedMargin = totalClientValue - totalSupplierValue,
            CancelledAtUtc = status == "Cancelled" ? DateTime.UtcNow : null,
            CancellationReason = cancellationReason,
            CreatedBy = "admin",
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow,
            RowVersion = Guid.NewGuid().ToString("N"),
            Entries = entries
        };
    }
}

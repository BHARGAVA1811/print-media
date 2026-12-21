using Microsoft.EntityFrameworkCore;
using Printmedia.Models.Entities;

namespace Printmedia.Data;

public static class DashboardSchemaAndSeeder
{
    private static readonly string[] CreateTableStatements =
    [
        """
        CREATE TABLE IF NOT EXISTS `companies` (
            `Id` varchar(32) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(200) NOT NULL,
            `ShortName` varchar(120) NOT NULL,
            `Initials` varchar(8) NOT NULL,
            `DefaultFinancialYearId` varchar(32) NULL,
            `DefaultBranch` varchar(100) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_companies_Code` (`Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `branches` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(120) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_branches_CompanyId_Code` (`CompanyId`, `Code`),
            CONSTRAINT `FK_branches_companies_CompanyId` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `financial_years` (
            `Id` varchar(32) NOT NULL,
            `Code` varchar(16) NOT NULL,
            `YearRange` varchar(32) NOT NULL,
            `Label` varchar(80) NOT NULL,
            `ShortLabel` varchar(32) NOT NULL,
            `StartDate` date NOT NULL,
            `EndDate` date NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_financial_years_Code` (`Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `clients` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `Name` varchar(200) NOT NULL,
            `City` varchar(100) NULL,
            `Gstin` varchar(20) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_clients_CompanyId_BranchId` (`CompanyId`, `BranchId`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `release_orders` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NOT NULL,
            `ClientId` varchar(64) NOT NULL,
            `ClientName` varchar(200) NOT NULL,
            `SupplierId` varchar(64) NULL,
            `PublicationOrChannel` varchar(160) NOT NULL,
            `EditionOrProgramme` varchar(160) NOT NULL,
            `RoNumber` varchar(64) NOT NULL,
            `MediaType` varchar(20) NOT NULL,
            `TransactionDate` date NOT NULL,
            `ScheduleDate` date NOT NULL,
            `TelecastTime` varchar(32) NULL,
            `Amount` decimal(18,2) NOT NULL DEFAULT 0.00,
            `LifecycleStatus` varchar(32) NOT NULL,
            `Status` varchar(32) NOT NULL,
            `BilledToClient` tinyint(1) NOT NULL DEFAULT 0,
            `PublisherBillLogged` tinyint(1) NOT NULL DEFAULT 0,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_release_orders_RoNumber` (`RoNumber`),
            KEY `IX_release_orders_Scope` (`CompanyId`, `BranchId`, `FinancialYearId`, `TransactionDate`),
            KEY `IX_release_orders_ClientId` (`ClientId`),
            CONSTRAINT `FK_release_orders_clients_ClientId` FOREIGN KEY (`ClientId`) REFERENCES `clients` (`Id`) ON DELETE RESTRICT
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `release_order_entries` (
            `Id` varchar(64) NOT NULL,
            `ReleaseOrderId` varchar(64) NOT NULL,
            `ExecutionStatus` varchar(32) NOT NULL,
            `BillingStatus` varchar(32) NOT NULL,
            `ClientBillId` varchar(64) NULL,
            `PublisherBillId` varchar(64) NULL,
            `PublisherBillingStatus` varchar(32) NOT NULL,
            `ClientValue` decimal(18,2) NOT NULL DEFAULT 0.00,
            `SupplierValue` decimal(18,2) NOT NULL DEFAULT 0.00,
            PRIMARY KEY (`Id`),
            KEY `IX_release_order_entries_ReleaseOrderId` (`ReleaseOrderId`),
            CONSTRAINT `FK_release_order_entries_release_orders_ReleaseOrderId` FOREIGN KEY (`ReleaseOrderId`) REFERENCES `release_orders` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `client_bills` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NOT NULL,
            `ClientId` varchar(64) NOT NULL,
            `ClientName` varchar(200) NOT NULL,
            `ReleaseOrderId` varchar(64) NULL,
            `BillNumber` varchar(64) NOT NULL,
            `MediaType` varchar(20) NOT NULL,
            `TransactionDate` date NOT NULL,
            `DueDate` date NOT NULL,
            `TotalAmount` decimal(18,2) NOT NULL DEFAULT 0.00,
            `LifecycleStatus` varchar(32) NOT NULL,
            `Status` varchar(32) NOT NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_client_bills_BillNumber` (`BillNumber`),
            KEY `IX_client_bills_Scope` (`CompanyId`, `BranchId`, `FinancialYearId`, `TransactionDate`),
            KEY `IX_client_bills_ClientId` (`ClientId`),
            CONSTRAINT `FK_client_bills_clients_ClientId` FOREIGN KEY (`ClientId`) REFERENCES `clients` (`Id`) ON DELETE RESTRICT
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `receipt_allocations` (
            `Id` varchar(64) NOT NULL,
            `ReceiptId` varchar(64) NOT NULL,
            `ClientBillId` varchar(64) NOT NULL,
            `AllocationDate` date NOT NULL,
            `Amount` decimal(18,2) NOT NULL DEFAULT 0.00,
            PRIMARY KEY (`Id`),
            KEY `IX_receipt_allocations_ClientBillId_AllocationDate` (`ClientBillId`, `AllocationDate`),
            CONSTRAINT `FK_receipt_allocations_client_bills_ClientBillId` FOREIGN KEY (`ClientBillId`) REFERENCES `client_bills` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `supplier_bills` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NOT NULL,
            `SupplierId` varchar(64) NULL,
            `BillNumber` varchar(64) NOT NULL,
            `MediaType` varchar(20) NOT NULL,
            `TransactionDate` date NOT NULL,
            `DueDate` date NOT NULL,
            `NetPayable` decimal(18,2) NOT NULL DEFAULT 0.00,
            `LifecycleStatus` varchar(32) NOT NULL,
            `Status` varchar(32) NOT NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_supplier_bills_BillNumber` (`BillNumber`),
            KEY `IX_supplier_bills_Scope` (`CompanyId`, `BranchId`, `FinancialYearId`, `TransactionDate`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `payment_allocations` (
            `Id` varchar(64) NOT NULL,
            `PaymentId` varchar(64) NOT NULL,
            `BillType` varchar(20) NOT NULL,
            `SupplierBillId` varchar(64) NOT NULL,
            `AllocationDate` date NOT NULL,
            `Amount` decimal(18,2) NOT NULL DEFAULT 0.00,
            PRIMARY KEY (`Id`),
            KEY `IX_payment_allocations_SupplierBillId_AllocationDate` (`SupplierBillId`, `AllocationDate`),
            CONSTRAINT `FK_payment_allocations_supplier_bills_SupplierBillId` FOREIGN KEY (`SupplierBillId`) REFERENCES `supplier_bills` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `cash_receipts` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NOT NULL,
            `ClientId` varchar(64) NOT NULL,
            `VoucherNo` varchar(64) NOT NULL,
            `TransactionDate` date NOT NULL,
            `Amount` decimal(18,2) NOT NULL DEFAULT 0.00,
            `Status` varchar(32) NOT NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_cash_receipts_VoucherNo` (`VoucherNo`),
            KEY `IX_cash_receipts_Scope` (`CompanyId`, `BranchId`, `FinancialYearId`, `TransactionDate`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `collection_follow_ups` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NULL,
            `ClientId` varchar(64) NOT NULL,
            `FollowUpDate` date NOT NULL,
            `NextFollowUpDateRaw` varchar(20) NULL,
            `Priority` varchar(20) NOT NULL,
            `Status` varchar(32) NOT NULL,
            `PromisedPaymentAmount` decimal(18,2) NOT NULL DEFAULT 0.00,
            PRIMARY KEY (`Id`),
            KEY `IX_collection_follow_ups_Scope` (`CompanyId`, `BranchId`, `Status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `leave_applications` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `EmployeeName` varchar(150) NOT NULL,
            `LeaveType` varchar(64) NOT NULL,
            `FromDate` date NOT NULL,
            `ToDate` date NOT NULL,
            `Status` varchar(32) NOT NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_leave_applications_Scope` (`CompanyId`, `BranchId`, `Status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `optional_holiday_applications` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `EmployeeName` varchar(150) NOT NULL,
            `HolidayName` varchar(150) NOT NULL,
            `HolidayDate` date NOT NULL,
            `Status` varchar(32) NOT NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_optional_holiday_applications_Scope` (`CompanyId`, `BranchId`, `Status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        foreach (var sql in CreateTableStatements)
        {
            await db.Database.ExecuteSqlRawAsync(sql, ct);
        }

        logger.LogInformation("Dashboard & ERP schema tables verified.");
    }

    public static async Task SeedSampleDataIfEmptyAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct = default)
    {
        if (await db.Companies.AnyAsync(ct))
        {
            return;
        }

        var companies = new[]
        {
            new Company { Id = "KCPL", Code = "KCPL-01", Name = "Kalyani Communications Private Limited", ShortName = "Kalyani Communications", Initials = "KC", DefaultFinancialYearId = "2026-2027", DefaultBranch = "BHIMAVARAM" },
            new Company { Id = "NPMP", Code = "NPMP-02", Name = "Navodaya Print & Media House Pvt. Ltd.", ShortName = "Navodaya Media", Initials = "NM", DefaultFinancialYearId = "2026-2027", DefaultBranch = "HYDERABAD" },
            new Company { Id = "CAPA", Code = "CAPA-03", Name = "Coastal Andhra Press & Advertising Co.", ShortName = "Coastal Press", Initials = "CP", DefaultFinancialYearId = "2026-2027", DefaultBranch = "VISAKHAPATNAM" },
            new Company { Id = "DSMA", Code = "DSMA-04", Name = "Deccan Chronicle Ad & Syndicate LLP", ShortName = "Deccan Syndicate", Initials = "DS", DefaultFinancialYearId = "2026-2027", DefaultBranch = "GUNTUR" }
        };
        db.Companies.AddRange(companies);

        var branches = new[]
        {
            new Branch { Id = "BR-KCPL-BHM", CompanyId = "KCPL", Code = "BHM", Name = "BHIMAVARAM" },
            new Branch { Id = "BR-KCPL-VJA", CompanyId = "KCPL", Code = "VJA", Name = "VIJAYAWADA" },
            new Branch { Id = "BR-KCPL-HYD", CompanyId = "KCPL", Code = "HYD", Name = "HYDERABAD" },
            new Branch { Id = "BR-KCPL-GNT", CompanyId = "KCPL", Code = "GNT", Name = "GUNTUR" },
            new Branch { Id = "BR-NPMP-BHM", CompanyId = "NPMP", Code = "BHM", Name = "BHIMAVARAM" },
            new Branch { Id = "BR-NPMP-HYD", CompanyId = "NPMP", Code = "HYD", Name = "HYDERABAD" },
            new Branch { Id = "BR-CAPA-VIZ", CompanyId = "CAPA", Code = "VIZ", Name = "VISAKHAPATNAM" },
            new Branch { Id = "BR-DSMA-GNT", CompanyId = "DSMA", Code = "GNT", Name = "GUNTUR" }
        };
        db.Branches.AddRange(branches);

        var financialYears = new[]
        {
            new FinancialYear { Id = "2024-2025", Code = "24-25", YearRange = "2024-2025", Label = "01 Apr 2024 - 31 Mar 2025", ShortLabel = "FY 2024-25", StartDate = new DateOnly(2024, 4, 1), EndDate = new DateOnly(2025, 3, 31) },
            new FinancialYear { Id = "2025-2026", Code = "25-26", YearRange = "2025-2026", Label = "01 Apr 2025 - 31 Mar 2026", ShortLabel = "FY 2025-26", StartDate = new DateOnly(2025, 4, 1), EndDate = new DateOnly(2026, 3, 31) },
            new FinancialYear { Id = "2026-2027", Code = "26-27", YearRange = "2026-2027", Label = "01 Apr 2026 - 31 Mar 2027", ShortLabel = "FY 2026-27", StartDate = new DateOnly(2026, 4, 1), EndDate = new DateOnly(2027, 3, 31) },
            new FinancialYear { Id = "2027-2028", Code = "27-28", YearRange = "2027-2028", Label = "01 Apr 2027 - 31 Mar 2028", ShortLabel = "FY 2027-28", StartDate = new DateOnly(2027, 4, 1), EndDate = new DateOnly(2028, 3, 31) }
        };
        db.FinancialYears.AddRange(financialYears);

        var clients = new[]
        {
            new ClientAccount { Id = "CL-01", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Name = "Sri Venkateswara Jewellers", City = "Bhimavaram", Gstin = "37AABCS1122D1Z1" },
            new ClientAccount { Id = "CL-02", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Name = "Godavari Aqua Feeds Pvt Ltd", City = "Bhimavaram", Gstin = "37AABCG2233E1Z2" },
            new ClientAccount { Id = "CL-03", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Name = "Vishnu Educational Society", City = "Bhimavaram", Gstin = "37AABCV3344F1Z3" },
            new ClientAccount { Id = "CL-04", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Name = "Delta Super Speciality Hospital", City = "Bhimavaram", Gstin = "37AABCD4455G1Z4" },
            new ClientAccount { Id = "CL-05", CompanyId = "KCPL", BranchId = "VIJAYAWADA", Name = "Amaravathi Heart Institute", City = "Vijayawada", Gstin = "37AABCA5566H1Z5" },
            new ClientAccount { Id = "CL-06", CompanyId = "KCPL", BranchId = "HYDERABAD", Name = "Deccan Infrastructure Ltd", City = "Hyderabad", Gstin = "36AABCD6677J1Z6" },
            new ClientAccount { Id = "CL-07", CompanyId = "KCPL", BranchId = "GUNTUR", Name = "Vignan Educational Trust", City = "Guntur", Gstin = "37AABCV7788K1Z7" },
            new ClientAccount { Id = "CL-08", CompanyId = "NPMP", BranchId = "BHIMAVARAM", Name = "Surya Silk Emporium", City = "Bhimavaram", Gstin = "37AABCS8899L1Z8" },
            new ClientAccount { Id = "CL-09", CompanyId = "NPMP", BranchId = "HYDERABAD", Name = "Telangana Builders Guild", City = "Hyderabad", Gstin = "36AABCT9900M1Z9" },
            new ClientAccount { Id = "CL-10", CompanyId = "CAPA", BranchId = "VISAKHAPATNAM", Name = "Coastal Motors Pvt Ltd", City = "Visakhapatnam", Gstin = "37AABCC1010N1Z0" }
        };
        var clientNames = clients.ToDictionary(c => c.Id, c => c.Name);
        db.Clients.AddRange(clients);

        var releaseOrders = new[]
        {
            BuildRo("RO-201", "KCPL", "BHIMAVARAM", "2026-2027", "CL-01", clientNames["CL-01"], "SUP-P1", "Eenadu Daily", "West Godavari Main", "BHM-26-27/1038", "Print", "2026-04-12", "2026-04-15", null, 285000m, "Bill to Client", true, true, "Published", "Billed to Client", "CB-101", "PB-101", "Billed", 242000m),
            BuildRo("RO-202", "KCPL", "BHIMAVARAM", "2026-2027", "CL-02", clientNames["CL-02"], "SUP-E1", "ETV Telugu", "Prime News 9 PM", "BHM-26-27/E-041", "Electronic", "2026-05-08", "2026-05-11", "09:00 PM", 340000m, "Telecast", true, true, "Telecast", "Billed to Client", "CB-102", "CHB-101", "Billed", 312000m),
            BuildRo("RO-203", "KCPL", "BHIMAVARAM", "2026-2027", "CL-03", clientNames["CL-03"], "SUP-P2", "Sakshi Daily", "Bhimavaram Tabloid", "BHM-26-27/1044", "Print", "2026-06-14", "2026-06-18", null, 215000m, "Bill to Client", true, true, "Published", "Billed to Client", "CB-103", "PB-102", "Billed", 182750m),
            BuildRo("RO-204", "KCPL", "BHIMAVARAM", "2026-2027", "CL-04", clientNames["CL-04"], "SUP-P3", "Andhra Jyothy", "Coastal Combined", "BHM-26-27/1049", "Print", "2026-07-19", "2026-07-22", null, 198000m, "Bill to Client", true, true, "Published", "Billed to Client", "CB-104", "PB-103", "Billed", 168300m),
            BuildRo("RO-205", "KCPL", "BHIMAVARAM", "2026-2027", "CL-01", clientNames["CL-01"], "SUP-E2", "TV9 Telugu", "Morning Bulletins", "BHM-26-27/E-058", "Electronic", "2026-08-22", "2026-08-25", "08:30 AM", 410000m, "Telecast", true, true, "Telecast", "Billed to Client", "CB-105", "CHB-102", "Billed", 369000m),
            BuildRo("RO-206", "KCPL", "BHIMAVARAM", "2026-2027", "CL-02", clientNames["CL-02"], "SUP-P1", "Eenadu Daily", "Andhra Pradesh Main", "BHM-26-27/1062", "Print", "2026-09-14", "2026-09-17", null, 325000m, "Bill to Client", true, true, "Published", "Billed to Client", "CB-106", "PB-104", "Billed", 276250m),
            BuildRo("RO-207", "KCPL", "BHIMAVARAM", "2026-2027", "CL-03", clientNames["CL-03"], "SUP-P4", "The Hindu", "Education Supplement", "BHM-26-27/1075", "Print", "2026-10-10", "2026-10-14", null, 268000m, "Bill to Client", true, true, "Published", "Billed to Client", "CB-107", "PB-105", "Billed", 227800m),
            BuildRo("RO-208", "KCPL", "BHIMAVARAM", "2026-2027", "CL-04", clientNames["CL-04"], "SUP-E3", "Star Maa", "Evening Serial Break", "BHM-26-27/E-079", "Electronic", "2026-11-12", "2026-11-15", "07:30 PM", 295000m, "Telecast", true, true, "Telecast", "Billed to Client", "CB-108", "CHB-103", "Billed", 265500m),
            BuildRo("RO-209", "KCPL", "BHIMAVARAM", "2026-2027", "CL-01", clientNames["CL-01"], "SUP-P1", "Eenadu Daily", "West Godavari Main", "BHM-26-27/1088", "Print", "2026-11-26", "2026-11-29", null, 148000m, "Published", false, false, "Published", "Unbilled", null, null, "Unbilled", 125800m),
            BuildRo("RO-210", "KCPL", "BHIMAVARAM", "2026-2027", "CL-02", clientNames["CL-02"], "SUP-E1", "ETV Telugu", "Agri News 6 PM", "BHM-26-27/E-092", "Electronic", "2026-11-28", "2026-11-30", "06:00 PM", 175000m, "Telecast", false, false, "Telecast", "Unbilled", null, null, "Unbilled", 148750m),
            BuildRo("RO-211", "KCPL", "BHIMAVARAM", "2026-2027", "CL-03", clientNames["CL-03"], "SUP-P2", "Sakshi Daily", "West Godavari Main", "BHM-26-27/1093", "Print", "2026-12-01", "2026-12-23", null, 96000m, "Pending", false, false, "Pending", "Unbilled", null, null, "Unbilled", 81600m),
            BuildRo("RO-212", "KCPL", "BHIMAVARAM", "2026-2027", "CL-04", clientNames["CL-04"], "SUP-E2", "TV9 Telugu", "Health Desk 11 AM", "BHM-26-27/E-097", "Electronic", "2026-12-02", "2026-12-24", "11:00 AM", 132000m, "Pending", false, false, "Pending", "Unbilled", null, null, "Unbilled", 112200m),
            BuildRo("RO-213", "KCPL", "BHIMAVARAM", "2026-2027", "CL-01", clientNames["CL-01"], "SUP-P3", "Andhra Jyothy", "Sunday Magazine", "BHM-26-27/1096", "Print", "2026-12-02", "2026-12-26", null, 112000m, "Pending", false, false, "Pending", "Unbilled", null, null, "Unbilled", 95200m),
            BuildRo("RO-214", "KCPL", "BHIMAVARAM", "2026-2027", "CL-02", clientNames["CL-02"], "SUP-P2", "Sakshi Daily", "Classifieds", "BHM-26-27/1084", "Print", "2026-11-22", "2026-12-05", null, 42000m, "Cancelled", false, false, "Cancelled", "Unbilled", null, null, "Unbilled", 35700m, "Cancelled"),
            BuildRo("RO-215", "KCPL", "BHIMAVARAM", "2026-2027", "CL-03", clientNames["CL-03"], "SUP-E1", "ETV Telugu", "Afternoon Movie Slot", "BHM-26-27/E-089", "Electronic", "2026-11-25", "2026-11-27", "02:30 PM", 88000m, "Not Telecast", false, false, "Not Telecast", "Unbilled", null, null, "Unbilled", 74800m),
            // Vijayawada
            BuildRo("RO-220", "KCPL", "VIJAYAWADA", "2026-2027", "CL-05", clientNames["CL-05"], "SUP-P1", "Eenadu Daily", "Vijayawada City", "VJA-26-27/0882", "Print", "2026-10-18", "2026-10-21", null, 310000m, "Bill to Client", true, true, "Published", "Billed to Client", "CB-201", "PB-201", "Billed", 263500m),
            BuildRo("RO-221", "KCPL", "VIJAYAWADA", "2026-2027", "CL-05", clientNames["CL-05"], "SUP-E1", "ETV Telugu", "Prime News 9 PM", "VJA-26-27/E-045", "Electronic", "2026-11-29", "2026-12-25", "09:00 PM", 165000m, "Pending", false, false, "Pending", "Unbilled", null, null, "Unbilled", 140250m),
            // NPMP isolation
            BuildRo("RO-301", "NPMP", "BHIMAVARAM", "2026-2027", "CL-08", clientNames["CL-08"], "SUP-P2", "Sakshi Daily", "West Godavari Main", "NP-BHM-26-27/101", "Print", "2026-11-10", "2026-11-14", null, 185000m, "Published", false, false, "Published", "Unbilled", null, null, "Unbilled", 157250m),
            // FY 2025-2026 isolation
            BuildRo("RO-401", "KCPL", "BHIMAVARAM", "2025-2026", "CL-01", clientNames["CL-01"], "SUP-P1", "Eenadu Daily", "West Godavari Main", "BHM-25-26/912", "Print", "2026-02-10", "2026-02-14", null, 240000m, "Bill to Client", true, true, "Published", "Billed to Client", "CB-401", "PB-401", "Billed", 204000m)
        };
        db.ReleaseOrders.AddRange(releaseOrders);

        var clientBills = new[]
        {
            BuildClientBill("CB-101", "KCPL", "BHIMAVARAM", "2026-2027", "CL-01", clientNames["CL-01"], "RO-201", "GST/BHM-26-27/001", "Print", "2026-04-20", "2026-05-20", 299250m),
            BuildClientBill("CB-102", "KCPL", "BHIMAVARAM", "2026-2027", "CL-02", clientNames["CL-02"], "RO-202", "BHM-26-27/E/001", "Electronic", "2026-05-15", "2026-06-14", 401200m),
            BuildClientBill("CB-103", "KCPL", "BHIMAVARAM", "2026-2027", "CL-03", clientNames["CL-03"], "RO-203", "GST/BHM-26-27/002", "Print", "2026-06-22", "2026-07-22", 225750m),
            BuildClientBill("CB-104", "KCPL", "BHIMAVARAM", "2026-2027", "CL-04", clientNames["CL-04"], "RO-204", "GST/BHM-26-27/003", "Print", "2026-07-26", "2026-08-25", 207900m),
            BuildClientBill("CB-105", "KCPL", "BHIMAVARAM", "2026-2027", "CL-01", clientNames["CL-01"], "RO-205", "BHM-26-27/E/002", "Electronic", "2026-08-29", "2026-09-28", 483800m),
            BuildClientBill("CB-106", "KCPL", "BHIMAVARAM", "2026-2027", "CL-02", clientNames["CL-02"], "RO-206", "GST/BHM-26-27/004", "Print", "2026-09-20", "2026-10-20", 341250m),
            BuildClientBill("CB-107", "KCPL", "BHIMAVARAM", "2026-2027", "CL-03", clientNames["CL-03"], "RO-207", "GST/BHM-26-27/005", "Print", "2026-10-18", "2026-11-17", 281400m),
            BuildClientBill("CB-108", "KCPL", "BHIMAVARAM", "2026-2027", "CL-04", clientNames["CL-04"], "RO-208", "BHM-26-27/E/003", "Electronic", "2026-11-18", "2026-12-18", 348100m),
            BuildClientBill("CB-109", "KCPL", "BHIMAVARAM", "2026-2027", "CL-01", clientNames["CL-01"], "RO-201", "GST/BHM-26-27/006", "Print", "2026-12-01", "2026-12-31", 196000m),
            BuildClientBill("CB-201", "KCPL", "VIJAYAWADA", "2026-2027", "CL-05", clientNames["CL-05"], "RO-220", "GST/VJA-26-27/001", "Print", "2026-10-24", "2026-11-23", 325500m),
            BuildClientBill("CB-301", "NPMP", "BHIMAVARAM", "2026-2027", "CL-08", clientNames["CL-08"], "RO-301", "NP/BHM-26-27/001", "Print", "2026-11-18", "2026-12-18", 194250m),
            BuildClientBill("CB-401", "KCPL", "BHIMAVARAM", "2025-2026", "CL-01", clientNames["CL-01"], "RO-401", "GST/BHM-25-26/088", "Print", "2026-02-18", "2026-03-20", 252000m)
        };
        db.ClientBills.AddRange(clientBills);

        var supplierBills = new[]
        {
            BuildSupplierBill("PB-101", "KCPL", "BHIMAVARAM", "2026-2027", "SUP-P1", "USH/26-27/441", "Print", "2026-04-22", "2026-05-22", 242000m),
            BuildSupplierBill("PB-102", "KCPL", "BHIMAVARAM", "2026-2027", "SUP-P2", "JGT/26-27/198", "Print", "2026-06-25", "2026-07-25", 182750m),
            BuildSupplierBill("PB-103", "KCPL", "BHIMAVARAM", "2026-2027", "SUP-P3", "AMD/26-27/302", "Print", "2026-07-28", "2026-08-27", 168300m),
            BuildSupplierBill("PB-104", "KCPL", "BHIMAVARAM", "2026-2027", "SUP-P1", "USH/26-27/815", "Print", "2026-09-24", "2026-10-24", 276250m),
            BuildSupplierBill("PB-105", "KCPL", "BHIMAVARAM", "2026-2027", "SUP-P4", "THG/26-27/119", "Print", "2026-10-20", "2026-11-19", 227800m),
            BuildSupplierBill("PB-201", "KCPL", "VIJAYAWADA", "2026-2027", "SUP-P1", "USH/VJA/26-27/12", "Print", "2026-10-28", "2026-11-27", 263500m),
            BuildSupplierBill("PB-401", "KCPL", "BHIMAVARAM", "2025-2026", "SUP-P1", "USH/25-26/990", "Print", "2026-02-22", "2026-03-24", 204000m),
            BuildSupplierBill("CHB-101", "KCPL", "BHIMAVARAM", "2026-2027", "SUP-E1", "ETV/26-27/210", "Electronic", "2026-05-18", "2026-06-17", 312000m),
            BuildSupplierBill("CHB-102", "KCPL", "BHIMAVARAM", "2026-2027", "SUP-E2", "TV9/26-27/504", "Electronic", "2026-08-31", "2026-09-30", 369000m),
            BuildSupplierBill("CHB-103", "KCPL", "BHIMAVARAM", "2026-2027", "SUP-E3", "MAA/26-27/144", "Electronic", "2026-11-21", "2026-12-21", 265500m)
        };
        db.SupplierBills.AddRange(supplierBills);

        var receipts = new[]
        {
            new CashReceipt { Id = "CR-01", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-01", VoucherNo = "BHM/CR/26-27/01", TransactionDate = DateOnly.Parse("2026-05-05"), Amount = 299250m, Status = "Posted" },
            new CashReceipt { Id = "CR-02", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-02", VoucherNo = "BHM/CR/26-27/02", TransactionDate = DateOnly.Parse("2026-06-10"), Amount = 401200m, Status = "Posted" },
            new CashReceipt { Id = "CR-03", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-03", VoucherNo = "BHM/CR/26-27/03", TransactionDate = DateOnly.Parse("2026-07-15"), Amount = 225750m, Status = "Posted" },
            new CashReceipt { Id = "CR-04", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-04", VoucherNo = "BHM/CR/26-27/04", TransactionDate = DateOnly.Parse("2026-09-05"), Amount = 120000m, Status = "Posted" },
            new CashReceipt { Id = "CR-05", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-01", VoucherNo = "BHM/CR/26-27/05", TransactionDate = DateOnly.Parse("2026-10-08"), Amount = 300000m, Status = "Posted" },
            new CashReceipt { Id = "CR-06", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-02", VoucherNo = "BHM/CR/26-27/06", TransactionDate = DateOnly.Parse("2026-11-12"), Amount = 200000m, Status = "Posted" },
            new CashReceipt { Id = "CR-07", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-04", VoucherNo = "BHM/CR/26-27/07", TransactionDate = DateOnly.Parse("2026-12-01"), Amount = 150000m, Status = "Posted" },
            new CashReceipt { Id = "CR-201", CompanyId = "KCPL", BranchId = "VIJAYAWADA", FinancialYearId = "2026-2027", ClientId = "CL-05", VoucherNo = "VJA/CR/26-27/01", TransactionDate = DateOnly.Parse("2026-11-10"), Amount = 175500m, Status = "Posted" },
            new CashReceipt { Id = "CR-401", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2025-2026", ClientId = "CL-01", VoucherNo = "BHM/CR/25-26/44", TransactionDate = DateOnly.Parse("2026-03-10"), Amount = 252000m, Status = "Posted" }
        };
        db.CashReceipts.AddRange(receipts);

        db.ReceiptAllocations.AddRange(
            new ReceiptAllocation { Id = "RA-01", ReceiptId = "CR-01", ClientBillId = "CB-101", AllocationDate = DateOnly.Parse("2026-05-05"), Amount = 299250m },
            new ReceiptAllocation { Id = "RA-02", ReceiptId = "CR-02", ClientBillId = "CB-102", AllocationDate = DateOnly.Parse("2026-06-10"), Amount = 401200m },
            new ReceiptAllocation { Id = "RA-03", ReceiptId = "CR-03", ClientBillId = "CB-103", AllocationDate = DateOnly.Parse("2026-07-15"), Amount = 225750m },
            new ReceiptAllocation { Id = "RA-04", ReceiptId = "CR-04", ClientBillId = "CB-104", AllocationDate = DateOnly.Parse("2026-09-05"), Amount = 120000m },
            new ReceiptAllocation { Id = "RA-05", ReceiptId = "CR-05", ClientBillId = "CB-105", AllocationDate = DateOnly.Parse("2026-10-08"), Amount = 300000m },
            new ReceiptAllocation { Id = "RA-06", ReceiptId = "CR-06", ClientBillId = "CB-106", AllocationDate = DateOnly.Parse("2026-11-12"), Amount = 200000m },
            new ReceiptAllocation { Id = "RA-07", ReceiptId = "CR-07", ClientBillId = "CB-108", AllocationDate = DateOnly.Parse("2026-12-01"), Amount = 150000m },
            new ReceiptAllocation { Id = "RA-201", ReceiptId = "CR-201", ClientBillId = "CB-201", AllocationDate = DateOnly.Parse("2026-11-10"), Amount = 175500m },
            new ReceiptAllocation { Id = "RA-401", ReceiptId = "CR-401", ClientBillId = "CB-401", AllocationDate = DateOnly.Parse("2026-03-10"), Amount = 252000m }
        );

        db.PaymentAllocations.AddRange(
            new PaymentAllocation { Id = "PA-01", PaymentId = "BP-01", BillType = "Print", SupplierBillId = "PB-101", AllocationDate = DateOnly.Parse("2026-05-12"), Amount = 242000m },
            new PaymentAllocation { Id = "PA-02", PaymentId = "BP-02", BillType = "Electronic", SupplierBillId = "CHB-101", AllocationDate = DateOnly.Parse("2026-06-15"), Amount = 312000m },
            new PaymentAllocation { Id = "PA-03", PaymentId = "BP-03", BillType = "Print", SupplierBillId = "PB-102", AllocationDate = DateOnly.Parse("2026-07-20"), Amount = 182750m },
            new PaymentAllocation { Id = "PA-04", PaymentId = "BP-04", BillType = "Electronic", SupplierBillId = "CHB-102", AllocationDate = DateOnly.Parse("2026-10-12"), Amount = 200000m },
            new PaymentAllocation { Id = "PA-05", PaymentId = "BP-05", BillType = "Print", SupplierBillId = "PB-104", AllocationDate = DateOnly.Parse("2026-11-05"), Amount = 150000m },
            new PaymentAllocation { Id = "PA-401", PaymentId = "BP-401", BillType = "Print", SupplierBillId = "PB-401", AllocationDate = DateOnly.Parse("2026-03-18"), Amount = 204000m }
        );

        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5)); // IST calendar date
        db.CollectionFollowUps.AddRange(
            new CollectionFollowUp { Id = "FU-101", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-04", FollowUpDate = today.AddDays(-18), Priority = "High", Status = "Payment Promised", PromisedPaymentAmount = 87900m },
            new CollectionFollowUp { Id = "FU-102", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-01", FollowUpDate = today.AddDays(-10), Priority = "High", Status = "Scheduled", PromisedPaymentAmount = 183800m },
            new CollectionFollowUp { Id = "FU-103", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-03", FollowUpDate = today.AddDays(-4), Priority = "Medium", Status = "Contacted", PromisedPaymentAmount = 141250m },
            new CollectionFollowUp { Id = "FU-104", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", ClientId = "CL-02", FollowUpDate = today.AddDays(-1), Priority = "Medium", Status = "Scheduled", PromisedPaymentAmount = 198100m }
        );

        db.LeaveApplications.AddRange(
            new LeaveApplication { Id = "LV-101", CompanyId = "KCPL", BranchId = "BHIMAVARAM", EmployeeName = "K. Raghavendra Rao", LeaveType = "Casual Leave", FromDate = today.AddDays(3), ToDate = today.AddDays(4), Status = "Pending Approval" },
            new LeaveApplication { Id = "LV-102", CompanyId = "KCPL", BranchId = "BHIMAVARAM", EmployeeName = "M. Swathi Devi", LeaveType = "Earned Leave", FromDate = today.AddDays(8), ToDate = today.AddDays(10), Status = "Pending Approval" }
        );

        db.OptionalHolidayApplications.Add(
            new OptionalHolidayApplication { Id = "OH-101", CompanyId = "KCPL", BranchId = "BHIMAVARAM", EmployeeName = "P. Srinivas", HolidayName = "Bhogi / Sankranti Eve", HolidayDate = new DateOnly(2027, 1, 13), Status = "Pending Approval" }
        );

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Seeded sample ERP dashboard data ({Companies} companies, {ROs} release orders, {Bills} client bills).",
            companies.Length, releaseOrders.Length, clientBills.Length);
    }

    private static ReleaseOrder BuildRo(
        string id,
        string companyId,
        string branchId,
        string fyId,
        string clientId,
        string clientName,
        string supplierId,
        string pubOrChannel,
        string editionOrProg,
        string roNumber,
        string mediaType,
        string txDate,
        string schedDate,
        string? telecastTime,
        decimal amount,
        string status,
        bool billedToClient,
        bool publisherBillLogged,
        string entryExecStatus,
        string entryBillingStatus,
        string? clientBillId,
        string? publisherBillId,
        string publisherBillingStatus,
        decimal supplierValue,
        string lifecycleStatus = "Issued") =>
        new()
        {
            Id = id,
            CompanyId = companyId,
            BranchId = branchId,
            FinancialYearId = fyId,
            ClientId = clientId,
            ClientName = clientName,
            SupplierId = supplierId,
            PublicationOrChannel = pubOrChannel,
            EditionOrProgramme = editionOrProg,
            RoNumber = roNumber,
            MediaType = mediaType,
            TransactionDate = DateOnly.Parse(txDate),
            ScheduleDate = DateOnly.Parse(schedDate),
            TelecastTime = telecastTime,
            Amount = amount,
            LifecycleStatus = lifecycleStatus,
            Status = status,
            BilledToClient = billedToClient,
            PublisherBillLogged = publisherBillLogged,
            Entries =
            [
                new ReleaseOrderEntry
                {
                    Id = $"{id}-E1",
                    ReleaseOrderId = id,
                    ExecutionStatus = entryExecStatus,
                    BillingStatus = entryBillingStatus,
                    ClientBillId = clientBillId,
                    PublisherBillId = publisherBillId,
                    PublisherBillingStatus = publisherBillingStatus,
                    ClientValue = amount,
                    SupplierValue = supplierValue
                }
            ]
        };

    private static ClientBill BuildClientBill(
        string id,
        string companyId,
        string branchId,
        string fyId,
        string clientId,
        string clientName,
        string roId,
        string billNumber,
        string mediaType,
        string txDate,
        string dueDate,
        decimal totalAmount) =>
        new()
        {
            Id = id,
            CompanyId = companyId,
            BranchId = branchId,
            FinancialYearId = fyId,
            ClientId = clientId,
            ClientName = clientName,
            ReleaseOrderId = roId,
            BillNumber = billNumber,
            MediaType = mediaType,
            TransactionDate = DateOnly.Parse(txDate),
            DueDate = DateOnly.Parse(dueDate),
            TotalAmount = totalAmount,
            LifecycleStatus = "Issued",
            Status = "Billed"
        };

    private static SupplierBill BuildSupplierBill(
        string id,
        string companyId,
        string branchId,
        string fyId,
        string supplierId,
        string billNumber,
        string mediaType,
        string txDate,
        string dueDate,
        decimal netPayable) =>
        new()
        {
            Id = id,
            CompanyId = companyId,
            BranchId = branchId,
            FinancialYearId = fyId,
            SupplierId = supplierId,
            BillNumber = billNumber,
            MediaType = mediaType,
            TransactionDate = DateOnly.Parse(txDate),
            DueDate = DateOnly.Parse(dueDate),
            NetPayable = netPayable,
            LifecycleStatus = "Recorded",
            Status = "Approved"
        };
}

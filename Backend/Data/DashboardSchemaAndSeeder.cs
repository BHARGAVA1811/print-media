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
            `CompanyType` varchar(64) NOT NULL DEFAULT 'Private Limited',
            `LogoDataUrl` longtext NULL,
            `Location` varchar(200) NULL,
            `ContactPerson` varchar(150) NULL,
            `Mobile` varchar(32) NULL,
            `AlternateMobile` varchar(32) NULL,
            `Email` varchar(200) NULL,
            `Website` varchar(250) NULL,
            `AddressLine1` varchar(250) NULL,
            `AddressLine2` varchar(250) NULL,
            `CountryId` varchar(64) NULL,
            `CountryName` varchar(120) NULL,
            `StateId` varchar(64) NULL,
            `StateName` varchar(120) NULL,
            `DistrictId` varchar(64) NULL,
            `DistrictName` varchar(120) NULL,
            `CityId` varchar(64) NULL,
            `CityName` varchar(120) NULL,
            `PinCode` varchar(16) NULL,
            `GstRegistrationStatus` varchar(32) NOT NULL DEFAULT 'Registered',
            `IsGstRegistered` tinyint(1) NOT NULL DEFAULT 1,
            `Gstin` varchar(20) NULL,
            `Pan` varchar(16) NULL,
            `Cin` varchar(32) NULL,
            `StateCode` varchar(8) NULL,
            `DefaultFinancialYearId` varchar(32) NULL,
            `DefaultBranch` varchar(100) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `Remarks` varchar(500) NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `CreatedBy` varchar(100) NULL,
            `UpdatedAtUtc` datetime(6) NULL,
            `UpdatedBy` varchar(100) NULL,
            `RowVersion` varchar(64) NOT NULL DEFAULT '',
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
            `ShortName` varchar(80) NULL,
            `BranchType` varchar(32) NOT NULL DEFAULT 'Branch Office',
            `IsHeadOffice` tinyint(1) NOT NULL DEFAULT 0,
            `IsDefault` tinyint(1) NOT NULL DEFAULT 0,
            `Gstin` varchar(20) NULL,
            `Pan` varchar(16) NULL,
            `StateCode` varchar(8) NULL,
            `CityName` varchar(120) NULL,
            `StateName` varchar(120) NULL,
            `PinCode` varchar(16) NULL,
            `Remarks` varchar(500) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_branches_CompanyId_Code` (`CompanyId`, `Code`),
            CONSTRAINT `FK_branches_companies_CompanyId` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `countries` (
            `Id` varchar(32) NOT NULL,
            `Code` varchar(16) NOT NULL,
            `Name` varchar(120) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `UpdatedAtUtc` datetime(6) NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_countries_Code` (`Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `states` (
            `Id` varchar(32) NOT NULL,
            `Code` varchar(16) NOT NULL,
            `Name` varchar(120) NOT NULL,
            `CountryId` varchar(32) NOT NULL,
            `GstStateCode` varchar(8) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `UpdatedAtUtc` datetime(6) NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_states_CountryId_Code` (`CountryId`, `Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `districts` (
            `Id` varchar(32) NOT NULL,
            `Code` varchar(16) NOT NULL,
            `Name` varchar(120) NOT NULL,
            `CountryId` varchar(32) NOT NULL,
            `StateId` varchar(32) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `UpdatedAtUtc` datetime(6) NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_districts_StateId_Code` (`StateId`, `Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `cities` (
            `Id` varchar(32) NOT NULL,
            `Code` varchar(16) NOT NULL,
            `Name` varchar(120) NOT NULL,
            `CountryId` varchar(32) NOT NULL,
            `StateId` varchar(32) NOT NULL,
            `DistrictId` varchar(32) NOT NULL,
            `PinCode` varchar(16) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `UpdatedAtUtc` datetime(6) NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_cities_Code` (`Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `areas` (
            `Id` varchar(32) NOT NULL,
            `Code` varchar(24) NOT NULL,
            `Name` varchar(120) NOT NULL,
            `CountryId` varchar(32) NOT NULL,
            `StateId` varchar(32) NOT NULL,
            `DistrictId` varchar(32) NOT NULL,
            `CityId` varchar(32) NOT NULL,
            `PinCode` varchar(16) NULL,
            `Description` varchar(300) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `UpdatedAtUtc` datetime(6) NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_areas_Code` (`Code`)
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
        """,
        """
        CREATE TABLE IF NOT EXISTS `account_groups` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `ParentGroupId` varchar(64) NULL,
            `Nature` varchar(32) NOT NULL,
            `IsSystem` tinyint(1) NOT NULL DEFAULT 0,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_account_groups_CompanyId_Code` (`CompanyId`, `Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `account_masters` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(200) NOT NULL,
            `AccountGroupId` varchar(64) NOT NULL,
            `AccountCategory` varchar(40) NOT NULL,
            `MediaType` varchar(40) NULL,
            `TaxType` varchar(32) NOT NULL,
            `PermissionMode` varchar(16) NOT NULL,
            `Gstin` varchar(20) NULL,
            `Pan` varchar(16) NULL,
            `HsnSac` varchar(16) NULL,
            `MaskedAccountRef` varchar(80) NULL,
            `CityName` varchar(100) NULL,
            `StateName` varchar(100) NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_account_masters_CompanyId_Code` (`CompanyId`, `Code`),
            KEY `IX_account_masters_CompanyId_Category` (`CompanyId`, `AccountCategory`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `account_opening_balances` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `AccountId` varchar(64) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NOT NULL,
            `OpeningBalance` decimal(18,2) NOT NULL DEFAULT 0.00,
            `DrCr` varchar(4) NOT NULL,
            `EffectiveDate` date NOT NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_account_opening_balances_Scope` (`CompanyId`, `AccountId`, `BranchId`, `FinancialYearId`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `accounting_mappings` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `DefaultCashAccountId` varchar(64) NULL,
            `DefaultBankAccountId` varchar(64) NULL,
            `AdvertisingRevenueAccountId` varchar(64) NULL,
            `ElectronicRevenueAccountId` varchar(64) NULL,
            `PublisherExpenseAccountId` varchar(64) NULL,
            `ChannelExpenseAccountId` varchar(64) NULL,
            `AdminExpenseAccountId` varchar(64) NULL,
            `OutputGstAccountId` varchar(64) NULL,
            `InputGstAccountId` varchar(64) NULL,
            `CapitalAccountId` varchar(64) NULL,
            `UpdatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_accounting_mappings_CompanyId` (`CompanyId`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `accounting_vouchers` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NOT NULL,
            `VoucherNumber` varchar(64) NOT NULL,
            `VoucherType` varchar(32) NOT NULL,
            `TransactionDate` date NOT NULL,
            `PrimaryAccountId` varchar(64) NOT NULL,
            `PrimaryAccountName` varchar(200) NOT NULL,
            `PaymentMode` varchar(32) NOT NULL,
            `DepositType` varchar(32) NULL,
            `ReferenceNumber` varchar(100) NULL,
            `ChequeDate` date NULL,
            `BankName` varchar(120) NULL,
            `ExecutiveId` varchar(64) NULL,
            `ExecutiveName` varchar(150) NULL,
            `PartyName` varchar(200) NULL,
            `GrandTotal` decimal(18,2) NOT NULL DEFAULT 0.00,
            `Narration` varchar(500) NULL,
            `Status` varchar(24) NOT NULL,
            `PostedAtUtc` datetime(6) NULL,
            `PostedBy` varchar(100) NULL,
            `ReversedAtUtc` datetime(6) NULL,
            `ReversedBy` varchar(100) NULL,
            `ReversalReason` varchar(300) NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `CreatedBy` varchar(100) NULL,
            `UpdatedAtUtc` datetime(6) NULL,
            `UpdatedBy` varchar(100) NULL,
            `RowVersion` varchar(64) NOT NULL DEFAULT '',
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_accounting_vouchers_CompanyId_VoucherNumber` (`CompanyId`, `VoucherNumber`),
            KEY `IX_accounting_vouchers_Scope` (`CompanyId`, `BranchId`, `FinancialYearId`, `TransactionDate`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `accounting_voucher_rows` (
            `Id` varchar(64) NOT NULL,
            `VoucherId` varchar(64) NOT NULL,
            `LineNo` int NOT NULL,
            `AccountId` varchar(64) NOT NULL,
            `AccountName` varchar(200) NOT NULL,
            `AccountCategory` varchar(40) NOT NULL,
            `Particulars` varchar(300) NULL,
            `Amount` decimal(18,2) NOT NULL DEFAULT 0.00,
            `LinkedDocId` varchar(64) NULL,
            `LinkedDocNumber` varchar(64) NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_accounting_voucher_rows_VoucherId` (`VoucherId`),
            CONSTRAINT `FK_accounting_voucher_rows_VoucherId` FOREIGN KEY (`VoucherId`) REFERENCES `accounting_vouchers` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `journal_entries` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `FinancialYearId` varchar(32) NOT NULL,
            `VoucherId` varchar(64) NULL,
            `SourceDocumentType` varchar(32) NOT NULL,
            `SourceDocumentId` varchar(64) NOT NULL,
            `SourceDocumentNumber` varchar(64) NOT NULL,
            `TransactionDate` date NOT NULL,
            `AccountId` varchar(64) NOT NULL,
            `AccountName` varchar(200) NOT NULL,
            `AccountCategory` varchar(40) NOT NULL,
            `DrCr` varchar(4) NOT NULL,
            `Amount` decimal(18,2) NOT NULL DEFAULT 0.00,
            `Narration` varchar(500) NULL,
            `PostingStatus` varchar(24) NOT NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            `CreatedBy` varchar(100) NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_journal_entries_Scope` (`CompanyId`, `BranchId`, `FinancialYearId`, `TransactionDate`),
            KEY `IX_journal_entries_SourceDoc` (`CompanyId`, `SourceDocumentId`, `PostingStatus`),
            KEY `IX_journal_entries_AccountId` (`AccountId`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `gstin_update_history` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `AccountId` varchar(64) NOT NULL,
            `EntityName` varchar(200) NOT NULL,
            `EntityType` varchar(40) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `PreviousGstin` varchar(20) NOT NULL,
            `UpdatedGstin` varchar(20) NOT NULL,
            `HsnSac` varchar(16) NULL,
            `EffectiveDate` date NOT NULL,
            `Remarks` varchar(300) NULL,
            `UpdatedBy` varchar(100) NOT NULL,
            `UpdatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_gstin_update_history_Scope` (`CompanyId`, `UpdatedAtUtc`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `departments` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_departments_CompanyId_Code` (`CompanyId`, `Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `employees` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `BranchId` varchar(64) NOT NULL,
            `Code` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `DepartmentId` varchar(64) NOT NULL,
            `DepartmentName` varchar(150) NOT NULL,
            `Designation` varchar(150) NOT NULL,
            `EmploymentType` varchar(32) NOT NULL,
            `JoiningDate` date NOT NULL,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            UNIQUE KEY `IX_employees_CompanyId_Code` (`CompanyId`, `Code`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `leave_policies` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `LeaveTypeCode` varchar(16) NOT NULL,
            `LeaveTypeName` varchar(100) NOT NULL,
            `Name` varchar(120) NOT NULL,
            `PolicyPeriod` varchar(32) NOT NULL,
            `AnnualEntitlement` decimal(6,2) NOT NULL DEFAULT 0.00,
            `AccrualFrequency` varchar(24) NOT NULL,
            `IsPaid` tinyint(1) NOT NULL DEFAULT 1,
            `AllowHalfDay` tinyint(1) NOT NULL DEFAULT 1,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            PRIMARY KEY (`Id`),
            KEY `IX_leave_policies_Scope` (`CompanyId`, `LeaveTypeCode`, `PolicyPeriod`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `leave_ledger` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `EmployeeId` varchar(64) NOT NULL,
            `LeaveTypeCode` varchar(16) NOT NULL,
            `PolicyPeriod` varchar(32) NOT NULL,
            `TransactionDate` date NOT NULL,
            `TransactionType` varchar(32) NOT NULL,
            `Days` decimal(6,2) NOT NULL DEFAULT 0.00,
            `ApplicationId` varchar(64) NULL,
            `Remarks` varchar(300) NULL,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_leave_ledger_Scope` (`CompanyId`, `EmployeeId`, `LeaveTypeCode`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """,
        """
        CREATE TABLE IF NOT EXISTS `holiday_calendar` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NOT NULL,
            `Name` varchar(150) NOT NULL,
            `Date` date NOT NULL,
            `HolidayType` varchar(40) NOT NULL,
            `ApplicableBranches` varchar(200) NOT NULL DEFAULT 'ALL',
            `IsOptionalQuota` tinyint(1) NOT NULL DEFAULT 0,
            `IsActive` tinyint(1) NOT NULL DEFAULT 1,
            `CreatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_holiday_calendar_Scope` (`CompanyId`, `Date`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """
    ];

    private static readonly (string Name, string Definition)[] CompanyProfileColumns =
    [
        ("CompanyType", "varchar(64) NOT NULL DEFAULT 'Private Limited'"),
        ("LogoDataUrl", "longtext NULL"),
        ("Location", "varchar(200) NULL"),
        ("ContactPerson", "varchar(150) NULL"),
        ("Mobile", "varchar(32) NULL"),
        ("AlternateMobile", "varchar(32) NULL"),
        ("Email", "varchar(200) NULL"),
        ("Website", "varchar(250) NULL"),
        ("AddressLine1", "varchar(250) NULL"),
        ("AddressLine2", "varchar(250) NULL"),
        ("CountryId", "varchar(64) NULL"),
        ("CountryName", "varchar(120) NULL"),
        ("StateId", "varchar(64) NULL"),
        ("StateName", "varchar(120) NULL"),
        ("DistrictId", "varchar(64) NULL"),
        ("DistrictName", "varchar(120) NULL"),
        ("CityId", "varchar(64) NULL"),
        ("CityName", "varchar(120) NULL"),
        ("PinCode", "varchar(16) NULL"),
        ("GstRegistrationStatus", "varchar(32) NOT NULL DEFAULT 'Registered'"),
        ("IsGstRegistered", "tinyint(1) NOT NULL DEFAULT 1"),
        ("Gstin", "varchar(20) NULL"),
        ("Pan", "varchar(16) NULL"),
        ("Cin", "varchar(32) NULL"),
        ("StateCode", "varchar(8) NULL"),
        ("Remarks", "varchar(500) NULL"),
        ("CreatedBy", "varchar(100) NULL"),
        ("UpdatedAtUtc", "datetime(6) NULL"),
        ("UpdatedBy", "varchar(100) NULL"),
        ("RowVersion", "varchar(64) NOT NULL DEFAULT ''")
    ];

    private static readonly (string Name, string Definition)[] BranchProfileColumns =
    [
        ("ShortName", "varchar(80) NULL"),
        ("BranchType", "varchar(32) NOT NULL DEFAULT 'Branch Office'"),
        ("IsHeadOffice", "tinyint(1) NOT NULL DEFAULT 0"),
        ("IsDefault", "tinyint(1) NOT NULL DEFAULT 0"),
        ("ManagerName", "varchar(150) NULL"),
        ("ContactPerson", "varchar(150) NULL"),
        ("Mobile", "varchar(32) NULL"),
        ("AlternateMobile", "varchar(32) NULL"),
        ("Email", "varchar(200) NULL"),
        ("Landline", "varchar(32) NULL"),
        ("AddressLine1", "varchar(250) NULL"),
        ("AddressLine2", "varchar(250) NULL"),
        ("CountryId", "varchar(64) NULL"),
        ("CountryName", "varchar(120) NULL"),
        ("StateId", "varchar(64) NULL"),
        ("StateName", "varchar(120) NULL"),
        ("DistrictId", "varchar(64) NULL"),
        ("DistrictName", "varchar(120) NULL"),
        ("CityId", "varchar(64) NULL"),
        ("CityName", "varchar(120) NULL"),
        ("PinCode", "varchar(16) NULL"),
        ("Location", "varchar(200) NULL"),
        ("GstRegistrationStatus", "varchar(32) NOT NULL DEFAULT 'Unregistered'"),
        ("Gstin", "varchar(20) NULL"),
        ("Pan", "varchar(16) NULL"),
        ("StateCode", "varchar(8) NULL"),
        ("OpeningDate", "date NULL"),
        ("Remarks", "varchar(500) NULL"),
        ("LegacyBranchKey", "varchar(100) NULL"),
        ("CreatedAtUtc", "datetime(6) NOT NULL DEFAULT '2026-04-01 09:00:00'"),
        ("CreatedBy", "varchar(100) NULL"),
        ("UpdatedAtUtc", "datetime(6) NULL"),
        ("UpdatedBy", "varchar(100) NULL"),
        ("RowVersion", "varchar(64) NOT NULL DEFAULT ''")
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        foreach (var sql in CreateTableStatements)
        {
            await db.Database.ExecuteSqlRawAsync(sql, ct);
        }

        await EnsureMissingColumnsAsync(db, "companies", CompanyProfileColumns, logger, ct);
        await EnsureMissingColumnsAsync(db, "branches", BranchProfileColumns, logger, ct);
        await EnsureMissingColumnsAsync(db, "account_groups",
        [
            ("ParentGroupId", "varchar(64) NULL"),
            ("Nature", "varchar(32) NOT NULL DEFAULT 'Asset'"),
            ("AccountOrder", "int NOT NULL DEFAULT 0"),
            ("IsSystem", "tinyint(1) NOT NULL DEFAULT 0"),
            ("IsActive", "tinyint(1) NOT NULL DEFAULT 1")
        ], logger, ct);
        await EnsureNullableLegacyColumnAsync(db, "account_groups", "Category", "varchar(32) NULL", ct);
        await EnsureMissingColumnsAsync(db, "leave_applications",
        [
            ("ApplicationNumber", "varchar(32) NULL"),
            ("DepartmentId", "varchar(64) NULL"),
            ("DepartmentName", "varchar(150) NULL"),
            ("EmployeeId", "varchar(64) NULL"),
            ("LeaveTypeCode", "varchar(16) NULL"),
            ("LeaveTypeName", "varchar(100) NULL"),
            ("ApplicationDate", "date NULL"),
            ("IsHalfDay", "tinyint(1) NOT NULL DEFAULT 0"),
            ("HalfDaySession", "varchar(32) NULL"),
            ("RequestedDays", "decimal(6,2) NOT NULL DEFAULT 1.00"),
            ("PaidDays", "decimal(6,2) NOT NULL DEFAULT 0.00"),
            ("LopDays", "decimal(6,2) NOT NULL DEFAULT 0.00"),
            ("Reason", "varchar(500) NULL"),
            ("AddressDuringLeave", "varchar(300) NULL"),
            ("ContactPhone", "varchar(32) NULL"),
            ("ApprovedDate", "date NULL"),
            ("ApprovedBy", "varchar(100) NULL"),
            ("ApprovalRemarks", "varchar(300) NULL"),
            ("CreatedAtUtc", "datetime(6) NOT NULL DEFAULT '2026-04-01 09:00:00'"),
            ("UpdatedAtUtc", "datetime(6) NULL")
        ], logger, ct);
        await EnsureMissingColumnsAsync(db, "optional_holiday_applications",
        [
            ("ApplicationNumber", "varchar(32) NULL"),
            ("DepartmentId", "varchar(64) NULL"),
            ("DepartmentName", "varchar(150) NULL"),
            ("EmployeeId", "varchar(64) NULL"),
            ("HolidayId", "varchar(64) NULL"),
            ("ApplicationDate", "date NULL"),
            ("Remarks", "varchar(300) NULL"),
            ("ApprovedDate", "date NULL"),
            ("ApprovedBy", "varchar(100) NULL"),
            ("ApprovalRemarks", "varchar(300) NULL"),
            ("CreatedAtUtc", "datetime(6) NOT NULL DEFAULT '2026-04-01 09:00:00'")
        ], logger, ct);
        await DropForeignKeyIfExistsAsync(db, "payment_allocations", "FK_payment_allocations_bank_payments", logger, ct);
        await BackfillSeedCompanyProfilesAsync(db, logger, ct);
        await SeedLocationsIfEmptyAsync(db, logger, ct);
        await BackfillSeedBranchProfilesAsync(db, logger, ct);
        await SeedAccountingIfEmptyAsync(db, logger, ct);
        await SeedPayrollLeaveIfEmptyAsync(db, logger, ct);

        logger.LogInformation("Dashboard & ERP schema tables verified.");
    }

    private static async Task SeedPayrollLeaveIfEmptyAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct)
    {
        if (await db.Employees.AnyAsync(ct))
        {
            return;
        }

        var seededAt = new DateTime(2026, 4, 1, 9, 0, 0, DateTimeKind.Utc);

        db.Departments.AddRange(
            new DepartmentMaster { Id = "DEPT-MBR", CompanyId = "KCPL", Code = "MBR", Name = "Media Buying & Release" },
            new DepartmentMaster { Id = "DEPT-SCS", CompanyId = "KCPL", Code = "SCS", Name = "Sales & Client Servicing" },
            new DepartmentMaster { Id = "DEPT-ACR", CompanyId = "KCPL", Code = "ACR", Name = "Accounts & Recovery" },
            new DepartmentMaster { Id = "DEPT-CRD", CompanyId = "KCPL", Code = "CRD", Name = "Creative & Design" }
        );

        db.Employees.AddRange(
            new EmployeeProfile { Id = "EX-001", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-001", Name = "K. Raghavendra Rao", DepartmentId = "DEPT-MBR", DepartmentName = "Media Buying & Release", Designation = "Senior Media Executive", EmploymentType = "Permanent", JoiningDate = new DateOnly(2021, 4, 12) },
            new EmployeeProfile { Id = "EX-002", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-002", Name = "M. Swathi Devi", DepartmentId = "DEPT-SCS", DepartmentName = "Sales & Client Servicing", Designation = "Client Servicing Manager", EmploymentType = "Permanent", JoiningDate = new DateOnly(2019, 7, 1) },
            new EmployeeProfile { Id = "EX-005", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-005", Name = "T. Nagaraju", DepartmentId = "DEPT-MBR", DepartmentName = "Media Buying & Release", Designation = "Media Coordinator", EmploymentType = "Permanent", JoiningDate = new DateOnly(2022, 1, 15) },
            new EmployeeProfile { Id = "EX-006", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-006", Name = "L. Sowjanya Reddy", DepartmentId = "DEPT-ACR", DepartmentName = "Accounts & Recovery", Designation = "Recovery & Billing Executive", EmploymentType = "Permanent", JoiningDate = new DateOnly(2024, 6, 10) },
            new EmployeeProfile { Id = "EX-007", CompanyId = "KCPL", BranchId = "BHIMAVARAM", Code = "EX-007", Name = "G. Sai Kiran", DepartmentId = "DEPT-CRD", DepartmentName = "Creative & Design", Designation = "Creative Layout Designer", EmploymentType = "Intern", JoiningDate = new DateOnly(2026, 8, 1) }
        );

        db.LeavePolicies.AddRange(
            new LeavePolicy { Id = "LP-KCPL-CL", CompanyId = "KCPL", LeaveTypeCode = "CL", LeaveTypeName = "Casual Leave", Name = "Casual Leave", PolicyPeriod = "2026-2027", AnnualEntitlement = 12m, AccrualFrequency = "Annual", IsPaid = true, AllowHalfDay = true },
            new LeavePolicy { Id = "LP-KCPL-EL", CompanyId = "KCPL", LeaveTypeCode = "EL", LeaveTypeName = "Earned Leave", Name = "Earned Leave", PolicyPeriod = "2026-2027", AnnualEntitlement = 15m, AccrualFrequency = "Monthly", IsPaid = true, AllowHalfDay = false },
            new LeavePolicy { Id = "LP-KCPL-LWP", CompanyId = "KCPL", LeaveTypeCode = "LWP", LeaveTypeName = "Leave Without Pay", Name = "Leave Without Pay", PolicyPeriod = "2026-2027", AnnualEntitlement = 0m, AccrualFrequency = "None", IsPaid = false, AllowHalfDay = true },
            new LeavePolicy { Id = "LP-KCPL-OPT", CompanyId = "KCPL", LeaveTypeCode = "OPT", LeaveTypeName = "Optional Holiday", Name = "Optional Holiday", PolicyPeriod = "2026-2027", AnnualEntitlement = 2m, AccrualFrequency = "Annual", IsPaid = true, AllowHalfDay = false },
            new LeavePolicy { Id = "LP-KCPL-SL", CompanyId = "KCPL", LeaveTypeCode = "SL", LeaveTypeName = "Sick Leave", Name = "Sick Leave", PolicyPeriod = "2026-2027", AnnualEntitlement = 8m, AccrualFrequency = "Annual", IsPaid = true, AllowHalfDay = true }
        );

        var empIds = new[] { "EX-001", "EX-002", "EX-005", "EX-006" };
        foreach (var empId in empIds)
        {
            db.LeaveLedger.AddRange(
                new LeaveLedgerEntry { Id = $"LL-{empId}-CL", CompanyId = "KCPL", EmployeeId = empId, LeaveTypeCode = "CL", PolicyPeriod = "2026-2027", TransactionDate = new DateOnly(2026, 4, 1), TransactionType = "ENTITLEMENT", Days = 12m, Remarks = "Annual CL entitlement", CreatedAtUtc = seededAt },
                new LeaveLedgerEntry { Id = $"LL-{empId}-SL", CompanyId = "KCPL", EmployeeId = empId, LeaveTypeCode = "SL", PolicyPeriod = "2026-2027", TransactionDate = new DateOnly(2026, 4, 1), TransactionType = "ENTITLEMENT", Days = 8m, Remarks = "Annual SL entitlement", CreatedAtUtc = seededAt },
                new LeaveLedgerEntry { Id = $"LL-{empId}-EL", CompanyId = "KCPL", EmployeeId = empId, LeaveTypeCode = "EL", PolicyPeriod = "2026-2027", TransactionDate = new DateOnly(2026, 4, 1), TransactionType = "ENTITLEMENT", Days = 14m, Remarks = "Accrued EL entitlement", CreatedAtUtc = seededAt },
                new LeaveLedgerEntry { Id = $"LL-{empId}-OPT", CompanyId = "KCPL", EmployeeId = empId, LeaveTypeCode = "OPT", PolicyPeriod = "2026-2027", TransactionDate = new DateOnly(2026, 4, 1), TransactionType = "ENTITLEMENT", Days = 2m, Remarks = "Optional holiday quota", CreatedAtUtc = seededAt }
            );
        }

        db.HolidayCalendar.AddRange(
            new HolidayCalendarItem { Id = "HOL-01", CompanyId = "KCPL", Name = "Independence Day (Sample)", Date = new DateOnly(2026, 8, 15), HolidayType = "Public Holiday", ApplicableBranches = "ALL", CreatedAtUtc = seededAt },
            new HolidayCalendarItem { Id = "HOL-02", CompanyId = "KCPL", Name = "Gandhi Jayanti (Sample)", Date = new DateOnly(2026, 10, 2), HolidayType = "Public Holiday", ApplicableBranches = "ALL", CreatedAtUtc = seededAt },
            new HolidayCalendarItem { Id = "HOL-03", CompanyId = "KCPL", Name = "Deepavali Festival Day (Sample)", Date = new DateOnly(2026, 11, 8), HolidayType = "Company Holiday", ApplicableBranches = "ALL", CreatedAtUtc = seededAt },
            new HolidayCalendarItem { Id = "HOL-04", CompanyId = "KCPL", Name = "Kartika Purnima / Gurunanak Jayanti (Optional Sample)", Date = new DateOnly(2026, 11, 24), HolidayType = "Optional Holiday", ApplicableBranches = "ALL", IsOptionalQuota = true, CreatedAtUtc = seededAt },
            new HolidayCalendarItem { Id = "HOL-05", CompanyId = "KCPL", Name = "Branch Foundation Celebration (Sample)", Date = new DateOnly(2026, 12, 15), HolidayType = "Branch-specific Holiday", ApplicableBranches = "BHIMAVARAM", CreatedAtUtc = seededAt },
            new HolidayCalendarItem { Id = "HOL-06", CompanyId = "KCPL", Name = "Christmas Eve Optional Observance (Sample)", Date = new DateOnly(2026, 12, 24), HolidayType = "Optional Holiday", ApplicableBranches = "ALL", IsOptionalQuota = true, CreatedAtUtc = seededAt },
            new HolidayCalendarItem { Id = "HOL-07", CompanyId = "KCPL", Name = "Christmas Day (Sample)", Date = new DateOnly(2026, 12, 25), HolidayType = "Public Holiday", ApplicableBranches = "ALL", CreatedAtUtc = seededAt },
            new HolidayCalendarItem { Id = "HOL-08", CompanyId = "KCPL", Name = "Year-End Optional Holiday (Sample)", Date = new DateOnly(2026, 12, 31), HolidayType = "Optional Holiday", ApplicableBranches = "ALL", IsOptionalQuota = true, CreatedAtUtc = seededAt }
        );

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Seeded payroll departments, employees, leave policies, ledger, and holiday calendar.");
    }

    private static async Task SeedAccountingIfEmptyAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct)
    {
        if (await db.AccountMasters.AnyAsync(ct))
        {
            return;
        }

        var seededAt = new DateTime(2026, 4, 1, 9, 0, 0, DateTimeKind.Utc);

        db.AccountGroups.AddRange(
            new AccountGroup { Id = "KCPL-GRP-CSH", CompanyId = "KCPL", Code = "CSH", Name = "Cash-in-Hand", Nature = "Asset", IsSystem = true },
            new AccountGroup { Id = "KCPL-GRP-BNK", CompanyId = "KCPL", Code = "BNK", Name = "Bank Accounts", Nature = "Asset", IsSystem = true },
            new AccountGroup { Id = "KCPL-GRP-CLN", CompanyId = "KCPL", Code = "CLN", Name = "Sundry Debtors (Clients)", Nature = "Asset", IsSystem = true },
            new AccountGroup { Id = "KCPL-GRP-SUP", CompanyId = "KCPL", Code = "SUP", Name = "Sundry Creditors (Media Suppliers)", Nature = "Liability", IsSystem = true },
            new AccountGroup { Id = "KCPL-GRP-ADI", CompanyId = "KCPL", Code = "ADI", Name = "Advertising Income", Nature = "Income", IsSystem = true },
            new AccountGroup { Id = "KCPL-GRP-PBE", CompanyId = "KCPL", Code = "PBE", Name = "Direct Media Expenses", Nature = "Expense", IsSystem = true },
            new AccountGroup { Id = "KCPL-GRP-ADE", CompanyId = "KCPL", Code = "ADE", Name = "Indirect & Admin Expenses", Nature = "Expense", IsSystem = true },
            new AccountGroup { Id = "KCPL-GRP-TAX", CompanyId = "KCPL", Code = "TAX", Name = "Duties & Taxes (GST)", Nature = "Liability", IsSystem = true },
            new AccountGroup { Id = "KCPL-GRP-CAP", CompanyId = "KCPL", Code = "CAP", Name = "Capital & Reserves", Nature = "Liability", IsSystem = true }
        );

        db.AccountMasters.AddRange(
            new AccountMaster { Id = "ACC-CSH-01", CompanyId = "KCPL", Code = "ACC-CS-001", Name = "Main Cash Account - Bhimavaram", AccountGroupId = "KCPL-GRP-CSH", AccountCategory = "Cash", TaxType = "Exempt", CityName = "Bhimavaram", StateName = "Andhra Pradesh", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-BNK-01", CompanyId = "KCPL", Code = "ACC-BK-001", Name = "HDFC Current Account - Bhimavaram", AccountGroupId = "KCPL-GRP-BNK", AccountCategory = "Bank", TaxType = "Exempt", MaskedAccountRef = "HDFC-****5521", CityName = "Bhimavaram", StateName = "Andhra Pradesh", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-BNK-02", CompanyId = "KCPL", Code = "ACC-BK-002", Name = "SBI Current Account - Vijayawada", AccountGroupId = "KCPL-GRP-BNK", AccountCategory = "Bank", TaxType = "Exempt", MaskedAccountRef = "SBI-****8812", CityName = "Vijayawada", StateName = "Andhra Pradesh", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "CL-01", CompanyId = "KCPL", Code = "CL-001", Name = "Sri Venkateswara Jewellers", AccountGroupId = "KCPL-GRP-CLN", AccountCategory = "Client", TaxType = "GST", Gstin = "37AABCS1122D1Z1", CityName = "Bhimavaram", StateName = "Andhra Pradesh", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "CL-02", CompanyId = "KCPL", Code = "CL-002", Name = "Godavari Aqua Feeds Pvt Ltd", AccountGroupId = "KCPL-GRP-CLN", AccountCategory = "Client", TaxType = "GST", Gstin = "37AABCG2233E1Z2", CityName = "Bhimavaram", StateName = "Andhra Pradesh", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "CL-03", CompanyId = "KCPL", Code = "CL-003", Name = "Vishnu Educational Society", AccountGroupId = "KCPL-GRP-CLN", AccountCategory = "Client", TaxType = "GST", Gstin = "37AABCV3344F1Z3", CityName = "Bhimavaram", StateName = "Andhra Pradesh", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "CL-04", CompanyId = "KCPL", Code = "CL-004", Name = "Delta Super Speciality Hospital", AccountGroupId = "KCPL-GRP-CLN", AccountCategory = "Client", TaxType = "GST", Gstin = "37AABCD4455G1Z4", CityName = "Bhimavaram", StateName = "Andhra Pradesh", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "SUP-P1", CompanyId = "KCPL", Code = "SUP-P-001", Name = "Eenadu Daily (Ushodaya Enterprises)", AccountGroupId = "KCPL-GRP-SUP", AccountCategory = "Publisher", MediaType = "Print Media", TaxType = "GST", CityName = "Vijayawada", StateName = "Andhra Pradesh", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "SUP-P2", CompanyId = "KCPL", Code = "SUP-P-002", Name = "Sakshi Daily (Jagati Publications)", AccountGroupId = "KCPL-GRP-SUP", AccountCategory = "Publisher", MediaType = "Print Media", TaxType = "GST", CityName = "Hyderabad", StateName = "Telangana", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "SUP-E1", CompanyId = "KCPL", Code = "SUP-E-001", Name = "ETV Telugu (Eenadu Television)", AccountGroupId = "KCPL-GRP-SUP", AccountCategory = "Media Company", MediaType = "Electronic Media", TaxType = "GST", CityName = "Hyderabad", StateName = "Telangana", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-INC-01", CompanyId = "KCPL", Code = "ACC-IN-001", Name = "Print Advertisement Sales", AccountGroupId = "KCPL-GRP-ADI", AccountCategory = "Income", MediaType = "Print Media", TaxType = "GST", HsnSac = "998363", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-INC-02", CompanyId = "KCPL", Code = "ACC-IN-002", Name = "Electronic Advertisement Sales", AccountGroupId = "KCPL-GRP-ADI", AccountCategory = "Income", MediaType = "Electronic Media", TaxType = "GST", HsnSac = "998366", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-EXP-01", CompanyId = "KCPL", Code = "ACC-EX-001", Name = "Print Space Purchase A/c", AccountGroupId = "KCPL-GRP-PBE", AccountCategory = "Expense", MediaType = "Print Media", TaxType = "GST", HsnSac = "998363", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-EXP-02", CompanyId = "KCPL", Code = "ACC-EX-002", Name = "Electronic Airtime Purchase A/c", AccountGroupId = "KCPL-GRP-PBE", AccountCategory = "Expense", MediaType = "Electronic Media", TaxType = "GST", HsnSac = "998366", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-EXP-03", CompanyId = "KCPL", Code = "ACC-EX-003", Name = "Office & Administrative Expenses", AccountGroupId = "KCPL-GRP-ADE", AccountCategory = "Expense", TaxType = "Exempt", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-TAX-01", CompanyId = "KCPL", Code = "ACC-TX-001", Name = "Output GST Payable", AccountGroupId = "KCPL-GRP-TAX", AccountCategory = "Tax", TaxType = "GST", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-TAX-02", CompanyId = "KCPL", Code = "ACC-TX-002", Name = "Input GST Eligible Credit", AccountGroupId = "KCPL-GRP-TAX", AccountCategory = "Tax", TaxType = "GST", CreatedAtUtc = seededAt },
            new AccountMaster { Id = "ACC-CAP-01", CompanyId = "KCPL", Code = "ACC-CP-001", Name = "Agency Capital & Reserves", AccountGroupId = "KCPL-GRP-CAP", AccountCategory = "Other", TaxType = "Exempt", CreatedAtUtc = seededAt }
        );

        db.AccountOpeningBalances.AddRange(
            new AccountOpeningBalance { Id = "AOB-01", CompanyId = "KCPL", AccountId = "ACC-CSH-01", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", OpeningBalance = 185000m, DrCr = "Dr", EffectiveDate = new DateOnly(2026, 4, 1) },
            new AccountOpeningBalance { Id = "AOB-02", CompanyId = "KCPL", AccountId = "ACC-BNK-01", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", OpeningBalance = 840000m, DrCr = "Dr", EffectiveDate = new DateOnly(2026, 4, 1) },
            new AccountOpeningBalance { Id = "AOB-03", CompanyId = "KCPL", AccountId = "ACC-BNK-02", BranchId = "VIJAYAWADA", FinancialYearId = "2026-2027", OpeningBalance = 320000m, DrCr = "Dr", EffectiveDate = new DateOnly(2026, 4, 1) },
            new AccountOpeningBalance { Id = "AOB-04", CompanyId = "KCPL", AccountId = "ACC-CAP-01", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", OpeningBalance = 1025000m, DrCr = "Cr", EffectiveDate = new DateOnly(2026, 4, 1) }
        );

        db.AccountingMappings.Add(new AccountingMapping
        {
            Id = "MAP-KCPL",
            CompanyId = "KCPL",
            DefaultCashAccountId = "ACC-CSH-01",
            DefaultBankAccountId = "ACC-BNK-01",
            AdvertisingRevenueAccountId = "ACC-INC-01",
            ElectronicRevenueAccountId = "ACC-INC-02",
            PublisherExpenseAccountId = "ACC-EXP-01",
            ChannelExpenseAccountId = "ACC-EXP-02",
            AdminExpenseAccountId = "ACC-EXP-03",
            OutputGstAccountId = "ACC-TAX-01",
            InputGstAccountId = "ACC-TAX-02",
            CapitalAccountId = "ACC-CAP-01",
            UpdatedAtUtc = seededAt
        });

        var v1 = new AccountingVoucher
        {
            Id = "VCH-CR-001",
            CompanyId = "KCPL",
            BranchId = "BHIMAVARAM",
            FinancialYearId = "2026-2027",
            VoucherNumber = "BHM/CR/26-27/0001",
            VoucherType = "Cash Receipt",
            TransactionDate = new DateOnly(2026, 5, 25),
            PrimaryAccountId = "ACC-CSH-01",
            PrimaryAccountName = "Main Cash Account - Bhimavaram",
            PaymentMode = "Cash",
            PartyName = "Sri Venkateswara Jewellers",
            GrandTotal = 150000m,
            Narration = "Part receipt against invoice GST/BHM-26-27/001",
            Status = "Posted",
            PostedAtUtc = new DateTime(2026, 5, 25, 11, 0, 0, DateTimeKind.Utc),
            PostedBy = "admin",
            CreatedAtUtc = new DateTime(2026, 5, 25, 11, 0, 0, DateTimeKind.Utc),
            CreatedBy = "admin",
            Rows =
            [
                new AccountingVoucherRow { Id = "VCHR-001", LineNo = 1, AccountId = "CL-01", AccountName = "Sri Venkateswara Jewellers", AccountCategory = "Client", Particulars = "Against GST/BHM-26-27/001", Amount = 150000m, LinkedDocId = "CB-101", LinkedDocNumber = "GST/BHM-26-27/001" }
            ]
        };

        var v2 = new AccountingVoucher
        {
            Id = "VCH-BP-001",
            CompanyId = "KCPL",
            BranchId = "BHIMAVARAM",
            FinancialYearId = "2026-2027",
            VoucherNumber = "BHM/BP/26-27/0001",
            VoucherType = "Bank Payment",
            TransactionDate = new DateOnly(2026, 6, 15),
            PrimaryAccountId = "ACC-BNK-01",
            PrimaryAccountName = "HDFC Current Account - Bhimavaram",
            PaymentMode = "NEFT",
            ReferenceNumber = "UTR-HDFC-2026061501",
            PartyName = "Eenadu Daily (Ushodaya Enterprises)",
            GrandTotal = 120000m,
            Narration = "NEFT settlement towards Eenadu print bills",
            Status = "Posted",
            PostedAtUtc = new DateTime(2026, 6, 15, 14, 30, 0, DateTimeKind.Utc),
            PostedBy = "admin",
            CreatedAtUtc = new DateTime(2026, 6, 15, 14, 30, 0, DateTimeKind.Utc),
            CreatedBy = "admin",
            Rows =
            [
                new AccountingVoucherRow { Id = "VCHR-002", LineNo = 1, AccountId = "SUP-P1", AccountName = "Eenadu Daily (Ushodaya Enterprises)", AccountCategory = "Publisher", Particulars = "Print space settlement", Amount = 120000m }
            ]
        };

        var v3 = new AccountingVoucher
        {
            Id = "VCH-BD-001",
            CompanyId = "KCPL",
            BranchId = "BHIMAVARAM",
            FinancialYearId = "2026-2027",
            VoucherNumber = "BHM/BD/26-27/0001",
            VoucherType = "Bank Deposit",
            TransactionDate = new DateOnly(2026, 7, 10),
            PrimaryAccountId = "ACC-BNK-01",
            PrimaryAccountName = "HDFC Current Account - Bhimavaram",
            PaymentMode = "Cash Deposit",
            DepositType = "Cash Deposit",
            ReferenceNumber = "SLIP-2026-0710",
            PartyName = "Main Cash Account - Bhimavaram",
            GrandTotal = 50000m,
            Narration = "Branch cash deposited into HDFC current account",
            Status = "Posted",
            PostedAtUtc = new DateTime(2026, 7, 10, 16, 0, 0, DateTimeKind.Utc),
            PostedBy = "admin",
            CreatedAtUtc = new DateTime(2026, 7, 10, 16, 0, 0, DateTimeKind.Utc),
            CreatedBy = "admin",
            Rows =
            [
                new AccountingVoucherRow { Id = "VCHR-003", LineNo = 1, AccountId = "ACC-CSH-01", AccountName = "Main Cash Account - Bhimavaram", AccountCategory = "Cash", Particulars = "Cash deposit contra", Amount = 50000m }
            ]
        };

        var v4 = new AccountingVoucher
        {
            Id = "VCH-CP-001",
            CompanyId = "KCPL",
            BranchId = "BHIMAVARAM",
            FinancialYearId = "2026-2027",
            VoucherNumber = "DRAFT-CP-001",
            VoucherType = "Cash Payment",
            TransactionDate = new DateOnly(2026, 12, 18),
            PrimaryAccountId = "ACC-CSH-01",
            PrimaryAccountName = "Main Cash Account - Bhimavaram",
            PaymentMode = "Cash",
            ReferenceNumber = "PETTY-019",
            PartyName = "Office & Administrative Expenses",
            GrandTotal = 4500m,
            Narration = "Stationery & courier charges (draft)",
            Status = "Draft",
            CreatedAtUtc = new DateTime(2026, 12, 18, 10, 0, 0, DateTimeKind.Utc),
            CreatedBy = "admin",
            Rows =
            [
                new AccountingVoucherRow { Id = "VCHR-004", LineNo = 1, AccountId = "ACC-EXP-03", AccountName = "Office & Administrative Expenses", AccountCategory = "Expense", Particulars = "Courier & stationery", Amount = 4500m }
            ]
        };

        db.AccountingVouchers.AddRange(v1, v2, v3, v4);

        db.JournalEntries.AddRange(
            new JournalEntryLine { Id = "JE-001", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", VoucherId = v1.Id, SourceDocumentType = "Voucher", SourceDocumentId = v1.Id, SourceDocumentNumber = v1.VoucherNumber, TransactionDate = v1.TransactionDate, AccountId = "ACC-CSH-01", AccountName = "Main Cash Account - Bhimavaram", AccountCategory = "Cash", DrCr = "DR", Amount = 150000m, Narration = v1.Narration, PostingStatus = "Posted", CreatedAtUtc = v1.CreatedAtUtc, CreatedBy = "admin" },
            new JournalEntryLine { Id = "JE-002", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", VoucherId = v1.Id, SourceDocumentType = "Voucher", SourceDocumentId = v1.Id, SourceDocumentNumber = v1.VoucherNumber, TransactionDate = v1.TransactionDate, AccountId = "CL-01", AccountName = "Sri Venkateswara Jewellers", AccountCategory = "Client", DrCr = "CR", Amount = 150000m, Narration = v1.Narration, PostingStatus = "Posted", CreatedAtUtc = v1.CreatedAtUtc, CreatedBy = "admin" },
            new JournalEntryLine { Id = "JE-003", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", VoucherId = v2.Id, SourceDocumentType = "Voucher", SourceDocumentId = v2.Id, SourceDocumentNumber = v2.VoucherNumber, TransactionDate = v2.TransactionDate, AccountId = "SUP-P1", AccountName = "Eenadu Daily (Ushodaya Enterprises)", AccountCategory = "Publisher", DrCr = "DR", Amount = 120000m, Narration = v2.Narration, PostingStatus = "Posted", CreatedAtUtc = v2.CreatedAtUtc, CreatedBy = "admin" },
            new JournalEntryLine { Id = "JE-004", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", VoucherId = v2.Id, SourceDocumentType = "Voucher", SourceDocumentId = v2.Id, SourceDocumentNumber = v2.VoucherNumber, TransactionDate = v2.TransactionDate, AccountId = "ACC-BNK-01", AccountName = "HDFC Current Account - Bhimavaram", AccountCategory = "Bank", DrCr = "CR", Amount = 120000m, Narration = v2.Narration, PostingStatus = "Posted", CreatedAtUtc = v2.CreatedAtUtc, CreatedBy = "admin" },
            new JournalEntryLine { Id = "JE-005", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", VoucherId = v3.Id, SourceDocumentType = "Voucher", SourceDocumentId = v3.Id, SourceDocumentNumber = v3.VoucherNumber, TransactionDate = v3.TransactionDate, AccountId = "ACC-BNK-01", AccountName = "HDFC Current Account - Bhimavaram", AccountCategory = "Bank", DrCr = "DR", Amount = 50000m, Narration = v3.Narration, PostingStatus = "Posted", CreatedAtUtc = v3.CreatedAtUtc, CreatedBy = "admin" },
            new JournalEntryLine { Id = "JE-006", CompanyId = "KCPL", BranchId = "BHIMAVARAM", FinancialYearId = "2026-2027", VoucherId = v3.Id, SourceDocumentType = "Voucher", SourceDocumentId = v3.Id, SourceDocumentNumber = v3.VoucherNumber, TransactionDate = v3.TransactionDate, AccountId = "ACC-CSH-01", AccountName = "Main Cash Account - Bhimavaram", AccountCategory = "Cash", DrCr = "CR", Amount = 50000m, Narration = v3.Narration, PostingStatus = "Posted", CreatedAtUtc = v3.CreatedAtUtc, CreatedBy = "admin" }
        );

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Seeded accounting masters, balances, mappings, and sample vouchers.");
    }

    private static async Task EnsureMissingColumnsAsync(
        AppDbContext db,
        string tableName,
        (string Name, string Definition)[] columns,
        ILogger logger,
        CancellationToken ct)
    {
        var conn = db.Database.GetDbConnection();
        var shouldClose = conn.State != System.Data.ConnectionState.Open;
        if (shouldClose) await conn.OpenAsync(ct);

        try
        {
            var existingColumns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText =
                    $"SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS " +
                    $"WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{tableName}';";
                using var reader = await cmd.ExecuteReaderAsync(ct);
                while (await reader.ReadAsync(ct))
                {
                    existingColumns.Add(reader.GetString(0));
                }
            }

            foreach (var (colName, definition) in columns)
            {
                if (existingColumns.Contains(colName)) continue;
                using var alterCmd = conn.CreateCommand();
                alterCmd.CommandText = $"ALTER TABLE `{tableName}` ADD COLUMN `{colName}` {definition};";
                await alterCmd.ExecuteNonQueryAsync(ct);
                logger.LogInformation("Added missing column '{Table}.{Column}'.", tableName, colName);
            }
        }
        finally
        {
            if (shouldClose) await conn.CloseAsync();
        }
    }

    private static async Task EnsureNullableLegacyColumnAsync(
        AppDbContext db,
        string tableName,
        string columnName,
        string nullableDefinition,
        CancellationToken ct)
    {
        var conn = db.Database.GetDbConnection();
        var shouldClose = conn.State != System.Data.ConnectionState.Open;
        if (shouldClose) await conn.OpenAsync(ct);

        try
        {
            using var checkCmd = conn.CreateCommand();
            checkCmd.CommandText =
                $"SELECT IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS " +
                $"WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{tableName}' AND COLUMN_NAME = '{columnName}';";
            var isNullable = await checkCmd.ExecuteScalarAsync(ct) as string;
            if (!string.Equals(isNullable, "NO", StringComparison.OrdinalIgnoreCase)) return;

            using var alterCmd = conn.CreateCommand();
            alterCmd.CommandText = $"ALTER TABLE `{tableName}` MODIFY COLUMN `{columnName}` {nullableDefinition};";
            await alterCmd.ExecuteNonQueryAsync(ct);
        }
        finally
        {
            if (shouldClose) await conn.CloseAsync();
        }
    }

    private static async Task DropForeignKeyIfExistsAsync(
        AppDbContext db,
        string tableName,
        string constraintName,
        ILogger logger,
        CancellationToken ct)
    {
        var conn = db.Database.GetDbConnection();
        var shouldClose = conn.State != System.Data.ConnectionState.Open;
        if (shouldClose) await conn.OpenAsync(ct);

        try
        {
            using var checkCmd = conn.CreateCommand();
            checkCmd.CommandText =
                $"SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS " +
                $"WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{tableName}' " +
                $"AND CONSTRAINT_NAME = '{constraintName}' AND CONSTRAINT_TYPE = 'FOREIGN KEY';";
            var count = Convert.ToInt64(await checkCmd.ExecuteScalarAsync(ct));
            if (count == 0) return;

            using var dropCmd = conn.CreateCommand();
            dropCmd.CommandText = $"ALTER TABLE `{tableName}` DROP FOREIGN KEY `{constraintName}`;";
            await dropCmd.ExecuteNonQueryAsync(ct);
            logger.LogInformation("Dropped obsolete foreign key '{Table}.{Constraint}'.", tableName, constraintName);
        }
        finally
        {
            if (shouldClose) await conn.CloseAsync();
        }
    }

    private static async Task SeedLocationsIfEmptyAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct)
    {
        if (await db.Countries.AnyAsync(ct))
        {
            return;
        }

        var seededAt = new DateTime(2026, 4, 1, 9, 0, 0, DateTimeKind.Utc);
        db.Countries.AddRange(
            new Country { Id = "CTR-IN", Code = "IN", Name = "India", IsActive = true, CreatedAtUtc = seededAt },
            new Country { Id = "CTR-US", Code = "US", Name = "United States", IsActive = true, CreatedAtUtc = seededAt },
            new Country { Id = "CTR-UK", Code = "UK", Name = "United Kingdom", IsActive = true, CreatedAtUtc = seededAt },
            new Country { Id = "CTR-AE", Code = "AE", Name = "United Arab Emirates", IsActive = true, CreatedAtUtc = seededAt }
        );
        await db.SaveChangesAsync(ct);

        db.States.AddRange(
            new State { Id = "ST-AP", Code = "AP", Name = "Andhra Pradesh", CountryId = "CTR-IN", GstStateCode = "37", IsActive = true, CreatedAtUtc = seededAt },
            new State { Id = "ST-TS", Code = "TS", Name = "Telangana", CountryId = "CTR-IN", GstStateCode = "36", IsActive = true, CreatedAtUtc = seededAt },
            new State { Id = "ST-TN", Code = "TN", Name = "Tamil Nadu", CountryId = "CTR-IN", GstStateCode = "33", IsActive = true, CreatedAtUtc = seededAt },
            new State { Id = "ST-KA", Code = "KA", Name = "Karnataka", CountryId = "CTR-IN", GstStateCode = "29", IsActive = true, CreatedAtUtc = seededAt },
            new State { Id = "ST-MH", Code = "MH", Name = "Maharashtra", CountryId = "CTR-IN", GstStateCode = "27", IsActive = true, CreatedAtUtc = seededAt },
            new State { Id = "ST-KL", Code = "KL", Name = "Kerala", CountryId = "CTR-IN", GstStateCode = "32", IsActive = true, CreatedAtUtc = seededAt },
            new State { Id = "ST-OD", Code = "OD", Name = "Odisha", CountryId = "CTR-IN", GstStateCode = "21", IsActive = true, CreatedAtUtc = seededAt }
        );
        await db.SaveChangesAsync(ct);

        db.Districts.AddRange(
            new District { Id = "DST-WG", Code = "WG", Name = "West Godavari", CountryId = "CTR-IN", StateId = "ST-AP", IsActive = true, CreatedAtUtc = seededAt },
            new District { Id = "DST-ELR", Code = "ELR", Name = "Eluru", CountryId = "CTR-IN", StateId = "ST-AP", IsActive = true, CreatedAtUtc = seededAt },
            new District { Id = "DST-NTR", Code = "NTR", Name = "NTR (Vijayawada)", CountryId = "CTR-IN", StateId = "ST-AP", IsActive = true, CreatedAtUtc = seededAt },
            new District { Id = "DST-GNT", Code = "GNT", Name = "Guntur", CountryId = "CTR-IN", StateId = "ST-AP", IsActive = true, CreatedAtUtc = seededAt },
            new District { Id = "DST-EG", Code = "EG", Name = "East Godavari", CountryId = "CTR-IN", StateId = "ST-AP", IsActive = true, CreatedAtUtc = seededAt },
            new District { Id = "DST-VSP", Code = "VSP", Name = "Visakhapatnam", CountryId = "CTR-IN", StateId = "ST-AP", IsActive = true, CreatedAtUtc = seededAt },
            new District { Id = "DST-HYD", Code = "HYD", Name = "Hyderabad", CountryId = "CTR-IN", StateId = "ST-TS", IsActive = true, CreatedAtUtc = seededAt },
            new District { Id = "DST-CHN", Code = "CHN", Name = "Chennai", CountryId = "CTR-IN", StateId = "ST-TN", IsActive = true, CreatedAtUtc = seededAt },
            new District { Id = "DST-BLR", Code = "BLR", Name = "Bengaluru Urban", CountryId = "CTR-IN", StateId = "ST-KA", IsActive = true, CreatedAtUtc = seededAt }
        );
        await db.SaveChangesAsync(ct);

        db.Cities.AddRange(
            new City { Id = "CTY-BHM", Code = "BHM", Name = "Bhimavaram", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-WG", PinCode = "534201", IsActive = true, CreatedAtUtc = seededAt },
            new City { Id = "CTY-ELR", Code = "ELR", Name = "Eluru", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-ELR", PinCode = "534001", IsActive = true, CreatedAtUtc = seededAt },
            new City { Id = "CTY-VJA", Code = "VJA", Name = "Vijayawada", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-NTR", PinCode = "520001", IsActive = true, CreatedAtUtc = seededAt },
            new City { Id = "CTY-GNT", Code = "GNT", Name = "Guntur", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-GNT", PinCode = "522001", IsActive = true, CreatedAtUtc = seededAt },
            new City { Id = "CTY-RJY", Code = "RJY", Name = "Rajahmundry", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-EG", PinCode = "533101", IsActive = true, CreatedAtUtc = seededAt },
            new City { Id = "CTY-VSP", Code = "VSP", Name = "Visakhapatnam", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-VSP", PinCode = "530001", IsActive = true, CreatedAtUtc = seededAt },
            new City { Id = "CTY-HYD", Code = "HYD", Name = "Hyderabad", CountryId = "CTR-IN", StateId = "ST-TS", DistrictId = "DST-HYD", PinCode = "500001", IsActive = true, CreatedAtUtc = seededAt },
            new City { Id = "CTY-CHN", Code = "CHN", Name = "Chennai", CountryId = "CTR-IN", StateId = "ST-TN", DistrictId = "DST-CHN", PinCode = "600001", IsActive = true, CreatedAtUtc = seededAt },
            new City { Id = "CTY-BLR", Code = "BLR", Name = "Bengaluru", CountryId = "CTR-IN", StateId = "ST-KA", DistrictId = "DST-BLR", PinCode = "560001", IsActive = true, CreatedAtUtc = seededAt }
        );
        await db.SaveChangesAsync(ct);

        db.Areas.AddRange(
            new Area { Id = "ARE-01", Code = "AR-BHM-01", Name = "Juvvalapalem Road", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-WG", CityId = "CTY-BHM", PinCode = "534202", Description = "Commercial retail hub in Bhimavaram", IsActive = true, CreatedAtUtc = seededAt },
            new Area { Id = "ARE-02", Code = "AR-BHM-02", Name = "PP Road", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-WG", CityId = "CTY-BHM", PinCode = "534201", Description = "Main market & jewellery stretch", IsActive = true, CreatedAtUtc = seededAt },
            new Area { Id = "ARE-03", Code = "AR-VJA-01", Name = "Benz Circle", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-NTR", CityId = "CTY-VJA", PinCode = "520010", Description = "Central Vijayawada commercial corridor", IsActive = true, CreatedAtUtc = seededAt },
            new Area { Id = "ARE-04", Code = "AR-GNT-01", Name = "Brodipet", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-GNT", CityId = "CTY-GNT", PinCode = "522002", Description = "Guntur business & media zone", IsActive = true, CreatedAtUtc = seededAt },
            new Area { Id = "ARE-05", Code = "AR-HYD-01", Name = "Somajiguda", CountryId = "CTR-IN", StateId = "ST-TS", DistrictId = "DST-HYD", CityId = "CTY-HYD", PinCode = "500082", Description = "Press & media headquarters district", IsActive = true, CreatedAtUtc = seededAt },
            new Area { Id = "ARE-06", Code = "AR-VSP-01", Name = "Dwaraka Nagar", CountryId = "CTR-IN", StateId = "ST-AP", DistrictId = "DST-VSP", CityId = "CTY-VSP", PinCode = "530016", Description = "Visakhapatnam central commercial area", IsActive = true, CreatedAtUtc = seededAt }
        );
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Seeded location master data (countries, states, districts, cities, areas).");
    }

    private static async Task BackfillSeedBranchProfilesAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct)
    {
        var locationPresets = new Dictionary<string, (
            string CountryId, string Country, string StateId, string State, string StateCode,
            string DistrictId, string District, string CityId, string City, string PinCode, string Location)>(StringComparer.OrdinalIgnoreCase)
        {
            ["BHIMAVARAM"] = ("CTR-IN", "India", "ST-AP", "Andhra Pradesh", "37", "DST-WG", "West Godavari", "CTY-BHM", "Bhimavaram", "534201", "Bhimavaram, Andhra Pradesh"),
            ["VIJAYAWADA"] = ("CTR-IN", "India", "ST-AP", "Andhra Pradesh", "37", "DST-NTR", "NTR (Vijayawada)", "CTY-VJA", "Vijayawada", "520001", "Vijayawada, Andhra Pradesh"),
            ["HYDERABAD"] = ("CTR-IN", "India", "ST-TS", "Telangana", "36", "DST-HYD", "Hyderabad", "CTY-HYD", "Hyderabad", "500001", "Hyderabad, Telangana"),
            ["GUNTUR"] = ("CTR-IN", "India", "ST-AP", "Andhra Pradesh", "37", "DST-GNT", "Guntur", "CTY-GNT", "Guntur", "522001", "Guntur, Andhra Pradesh"),
            ["VISAKHAPATNAM"] = ("CTR-IN", "India", "ST-AP", "Andhra Pradesh", "37", "DST-VSP", "Visakhapatnam", "CTY-VSP", "Visakhapatnam", "530001", "Visakhapatnam, Andhra Pradesh"),
            ["ELURU"] = ("CTR-IN", "India", "ST-AP", "Andhra Pradesh", "37", "DST-ELR", "Eluru", "CTY-ELR", "Eluru", "534001", "Eluru, Andhra Pradesh")
        };

        var companies = await db.Companies.AsNoTracking().ToDictionaryAsync(c => c.Id, ct);
        var branches = await db.Branches.ToListAsync(ct);
        var updated = false;

        foreach (var b in branches)
        {
            if (string.IsNullOrWhiteSpace(b.RowVersion))
            {
                b.RowVersion = Guid.NewGuid().ToString("N");
                updated = true;
            }

            if (string.IsNullOrWhiteSpace(b.LegacyBranchKey))
            {
                b.LegacyBranchKey = b.Name;
                updated = true;
            }

            if (locationPresets.TryGetValue(b.Name, out var preset) && string.IsNullOrWhiteSpace(b.Location))
            {
                b.CountryId = preset.CountryId;
                b.CountryName = preset.Country;
                b.StateId = preset.StateId;
                b.StateName = preset.State;
                b.StateCode = preset.StateCode;
                b.DistrictId = preset.DistrictId;
                b.DistrictName = preset.District;
                b.CityId = preset.CityId;
                b.CityName = preset.City;
                b.PinCode = preset.PinCode;
                b.Location = preset.Location;
                updated = true;
            }

            if (companies.TryGetValue(b.CompanyId, out var comp))
            {
                var isDefault = string.Equals(comp.DefaultBranch, b.Name, StringComparison.OrdinalIgnoreCase);
                if (isDefault && !b.IsHeadOffice && !b.IsDefault)
                {
                    b.BranchType = "Head Office";
                    b.IsHeadOffice = true;
                    b.IsDefault = true;
                    if (string.IsNullOrWhiteSpace(b.ShortName)) b.ShortName = $"{b.CityName ?? b.Name} HO";
                    updated = true;
                }
                else if (string.Equals(b.Name, "VIJAYAWADA", StringComparison.OrdinalIgnoreCase) && b.BranchType == "Branch Office")
                {
                    b.BranchType = "Regional Office";
                    updated = true;
                }
                else if (string.Equals(b.Name, "HYDERABAD", StringComparison.OrdinalIgnoreCase) && b.BranchType == "Branch Office" && b.CompanyId == "KCPL")
                {
                    b.BranchType = "Regional Office";
                    updated = true;
                }

                if (b.GstRegistrationStatus == "Unregistered" &&
                    comp.IsGstRegistered &&
                    !string.IsNullOrWhiteSpace(comp.Gstin) &&
                    string.Equals(b.StateCode, comp.StateCode, StringComparison.OrdinalIgnoreCase))
                {
                    b.GstRegistrationStatus = "Same as Company";
                    b.Gstin = comp.Gstin;
                    b.Pan = comp.Pan;
                    updated = true;
                }
            }
        }

        if (updated)
        {
            await db.SaveChangesAsync(ct);
            logger.LogInformation("Backfilled branch profile metadata for existing records.");
        }
    }

    private static async Task BackfillSeedCompanyProfilesAsync(
        AppDbContext db,
        ILogger logger,
        CancellationToken ct)
    {
        var seedProfiles = new Dictionary<string, (
            string CompanyType, string Location, string City, string State,
            string Gstin, string Pan, string StateCode)>(StringComparer.OrdinalIgnoreCase)
        {
            ["KCPL"] = ("Private Limited", "Vijayawada, Andhra Pradesh", "Vijayawada", "Andhra Pradesh", "37AABCK1234F1Z5", "AABCK1234F", "37"),
            ["NPMP"] = ("Private Limited", "Hyderabad, Telangana", "Hyderabad", "Telangana", "36AABCN5678G1Z2", "AABCN5678G", "36"),
            ["CAPA"] = ("Partnership", "Visakhapatnam, Andhra Pradesh", "Visakhapatnam", "Andhra Pradesh", "37AABCC9012H1Z8", "AABCC9012H", "37"),
            ["DSMA"] = ("LLP", "Guntur, Andhra Pradesh", "Guntur", "Andhra Pradesh", "37AABCD3456J1Z4", "AABCD3456J", "37")
        };

        var companies = await db.Companies.ToListAsync(ct);
        var updated = false;

        foreach (var company in companies)
        {
            if (string.IsNullOrWhiteSpace(company.RowVersion))
            {
                company.RowVersion = Guid.NewGuid().ToString("N");
                updated = true;
            }

            if (seedProfiles.TryGetValue(company.Id, out var profile))
            {
                if (string.IsNullOrWhiteSpace(company.Location))
                {
                    company.Location = profile.Location;
                    company.CityName = profile.City;
                    company.StateName = profile.State;
                    company.CountryName = "India";
                    company.CompanyType = profile.CompanyType;
                    updated = true;
                }
                if (string.IsNullOrWhiteSpace(company.Gstin))
                {
                    company.Gstin = profile.Gstin;
                    company.Pan = profile.Pan;
                    company.StateCode = profile.StateCode;
                    company.GstRegistrationStatus = "Registered";
                    company.IsGstRegistered = true;
                    updated = true;
                }
            }
        }

        if (updated)
        {
            await db.SaveChangesAsync(ct);
            logger.LogInformation("Backfilled company profile metadata for existing records.");
        }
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
            new Company { Id = "KCPL", Code = "KCPL-01", Name = "Kalyani Communications Private Limited", ShortName = "Kalyani Communications", Initials = "KC", CompanyType = "Private Limited", Location = "Vijayawada, Andhra Pradesh", CityName = "Vijayawada", StateName = "Andhra Pradesh", CountryName = "India", GstRegistrationStatus = "Registered", IsGstRegistered = true, Gstin = "37AABCK1234F1Z5", Pan = "AABCK1234F", StateCode = "37", DefaultFinancialYearId = "2026-2027", DefaultBranch = "BHIMAVARAM", CreatedBy = "system", RowVersion = Guid.NewGuid().ToString("N") },
            new Company { Id = "NPMP", Code = "NPMP-02", Name = "Navodaya Print & Media House Pvt. Ltd.", ShortName = "Navodaya Media", Initials = "NM", CompanyType = "Private Limited", Location = "Hyderabad, Telangana", CityName = "Hyderabad", StateName = "Telangana", CountryName = "India", GstRegistrationStatus = "Registered", IsGstRegistered = true, Gstin = "36AABCN5678G1Z2", Pan = "AABCN5678G", StateCode = "36", DefaultFinancialYearId = "2026-2027", DefaultBranch = "HYDERABAD", CreatedBy = "system", RowVersion = Guid.NewGuid().ToString("N") },
            new Company { Id = "CAPA", Code = "CAPA-03", Name = "Coastal Andhra Press & Advertising Co.", ShortName = "Coastal Press", Initials = "CP", CompanyType = "Partnership", Location = "Visakhapatnam, Andhra Pradesh", CityName = "Visakhapatnam", StateName = "Andhra Pradesh", CountryName = "India", GstRegistrationStatus = "Registered", IsGstRegistered = true, Gstin = "37AABCC9012H1Z8", Pan = "AABCC9012H", StateCode = "37", DefaultFinancialYearId = "2026-2027", DefaultBranch = "VISAKHAPATNAM", CreatedBy = "system", RowVersion = Guid.NewGuid().ToString("N") },
            new Company { Id = "DSMA", Code = "DSMA-04", Name = "Deccan Chronicle Ad & Syndicate LLP", ShortName = "Deccan Syndicate", Initials = "DS", CompanyType = "LLP", Location = "Guntur, Andhra Pradesh", CityName = "Guntur", StateName = "Andhra Pradesh", CountryName = "India", GstRegistrationStatus = "Registered", IsGstRegistered = true, Gstin = "37AABCD3456J1Z4", Pan = "AABCD3456J", StateCode = "37", DefaultFinancialYearId = "2026-2027", DefaultBranch = "GUNTUR", CreatedBy = "system", RowVersion = Guid.NewGuid().ToString("N") }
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

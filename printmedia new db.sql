-- MySQL dump 10.13  Distrib 26.10.0, for Win64 (x86_64)
--
-- Host: localhost    Database: printmedia
-- ------------------------------------------------------
-- Server version	8.0.45

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `account_branch_permissions`
--

DROP TABLE IF EXISTS `account_branch_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `account_branch_permissions` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. ABP-01',
  `CompanyId` varchar(32) NOT NULL,
  `AccountId` varchar(64) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_abp_Company_Account_Branch` (`CompanyId`,`AccountId`,`BranchId`),
  KEY `IX_abp_AccountId` (`AccountId`),
  CONSTRAINT `FK_abp_accounts` FOREIGN KEY (`AccountId`) REFERENCES `accounts` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `account_branch_permissions`
--

LOCK TABLES `account_branch_permissions` WRITE;
/*!40000 ALTER TABLE `account_branch_permissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `account_branch_permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `account_groups`
--

DROP TABLE IF EXISTS `account_groups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `account_groups` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. KCPL-GRP-DEB',
  `CompanyId` varchar(32) NOT NULL,
  `Code` varchar(32) NOT NULL COMMENT 'e.g. AST-11',
  `Name` varchar(150) NOT NULL,
  `ParentId` varchar(64) DEFAULT NULL,
  `Category` varchar(32) NOT NULL COMMENT 'Assets | Liabilities | Income | Expenses | Capital',
  `AccountOrder` int NOT NULL DEFAULT '0',
  `Description` varchar(300) DEFAULT NULL,
  `Status` varchar(20) NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_account_groups_Company_Code` (`CompanyId`,`Code`),
  KEY `IX_account_groups_Category_Order` (`CompanyId`,`Category`,`AccountOrder`),
  KEY `IX_account_groups_ParentId` (`ParentId`),
  CONSTRAINT `FK_account_groups_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_account_groups_parent` FOREIGN KEY (`ParentId`) REFERENCES `account_groups` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `account_groups`
--

LOCK TABLES `account_groups` WRITE;
/*!40000 ALTER TABLE `account_groups` DISABLE KEYS */;
/*!40000 ALTER TABLE `account_groups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `account_opening_balances`
--

DROP TABLE IF EXISTS `account_opening_balances`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `account_opening_balances` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. AOB-01',
  `CompanyId` varchar(32) NOT NULL,
  `AccountId` varchar(64) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `OpeningBalance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `DrCr` varchar(2) NOT NULL COMMENT 'Dr | Cr',
  `EffectiveDate` date DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_aob_Scope` (`CompanyId`,`AccountId`,`BranchId`,`FinancialYearId`),
  KEY `IX_aob_AccountId` (`AccountId`),
  CONSTRAINT `FK_aob_accounts` FOREIGN KEY (`AccountId`) REFERENCES `accounts` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `account_opening_balances`
--

LOCK TABLES `account_opening_balances` WRITE;
/*!40000 ALTER TABLE `account_opening_balances` DISABLE KEYS */;
/*!40000 ALTER TABLE `account_opening_balances` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `accounting_activity`
--

DROP TABLE IF EXISTS `accounting_activity`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `accounting_activity` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. ACT-ACC-INIT',
  `CompanyId` varchar(32) NOT NULL,
  `EntityType` varchar(40) NOT NULL COMMENT 'Voucher | PostingAdapter | System',
  `EntityId` varchar(64) NOT NULL,
  `Action` varchar(200) NOT NULL,
  `Remarks` varchar(500) DEFAULT NULL,
  `PerformedBy` varchar(100) NOT NULL,
  `PerformedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_accounting_activity_Company_Date` (`CompanyId`,`PerformedAtUtc`),
  CONSTRAINT `FK_accounting_activity_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accounting_activity`
--

LOCK TABLES `accounting_activity` WRITE;
/*!40000 ALTER TABLE `accounting_activity` DISABLE KEYS */;
/*!40000 ALTER TABLE `accounting_activity` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `accounting_config`
--

DROP TABLE IF EXISTS `accounting_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `accounting_config` (
  `CompanyId` varchar(32) NOT NULL,
  `AdvancedReportsEnabled` tinyint(1) NOT NULL DEFAULT '0',
  `BlockNegativeCash` tinyint(1) NOT NULL DEFAULT '1',
  `RequireChequeFieldsOnChequeMode` tinyint(1) NOT NULL DEFAULT '1',
  `PayrollAccountingIntegrationEnabled` tinyint(1) NOT NULL DEFAULT '0',
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`CompanyId`),
  CONSTRAINT `FK_accounting_config_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accounting_config`
--

LOCK TABLES `accounting_config` WRITE;
/*!40000 ALTER TABLE `accounting_config` DISABLE KEYS */;
/*!40000 ALTER TABLE `accounting_config` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `accounting_mappings`
--

DROP TABLE IF EXISTS `accounting_mappings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `accounting_mappings` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. MAP-KCPL',
  `CompanyId` varchar(32) NOT NULL,
  `DefaultCashAccountId` varchar(64) DEFAULT NULL,
  `DefaultBankAccountId` varchar(64) DEFAULT NULL,
  `AdvertisingRevenueAccountId` varchar(64) DEFAULT NULL,
  `ElectronicRevenueAccountId` varchar(64) DEFAULT NULL,
  `PublisherExpenseAccountId` varchar(64) DEFAULT NULL,
  `ChannelExpenseAccountId` varchar(64) DEFAULT NULL,
  `AdminExpenseAccountId` varchar(64) DEFAULT NULL,
  `OutputGstAccountId` varchar(64) DEFAULT NULL,
  `InputGstAccountId` varchar(64) DEFAULT NULL,
  `CapitalAccountId` varchar(64) DEFAULT NULL,
  `SalaryPayableAccountId` varchar(64) DEFAULT NULL,
  `SalaryExpenseAccountId` varchar(64) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_accounting_mappings_CompanyId` (`CompanyId`),
  CONSTRAINT `FK_accounting_mappings_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accounting_mappings`
--

LOCK TABLES `accounting_mappings` WRITE;
/*!40000 ALTER TABLE `accounting_mappings` DISABLE KEYS */;
/*!40000 ALTER TABLE `accounting_mappings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `accounts`
--

DROP TABLE IF EXISTS `accounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `accounts` (
  `Id` varchar(64) NOT NULL COMMENT 'Reuses CL-01, SUP-P1, ACC-BNK-01',
  `CompanyId` varchar(32) NOT NULL,
  `Code` varchar(32) NOT NULL,
  `Name` varchar(200) NOT NULL,
  `AccountGroupId` varchar(64) NOT NULL,
  `AccountCategory` varchar(32) NOT NULL COMMENT 'Client | Publisher | Media Company | Bank | Cash | Income | Expense | Tax | Other',
  `MediaType` varchar(32) DEFAULT NULL,
  `TaxType` varchar(16) NOT NULL DEFAULT 'Exempt' COMMENT 'GST | IGST | Exempt',
  `PermissionMode` varchar(16) NOT NULL DEFAULT 'All' COMMENT 'All | Limited',
  `PersonName` varchar(150) DEFAULT NULL,
  `Phone` varchar(32) DEFAULT NULL,
  `Mobile` varchar(32) DEFAULT NULL,
  `Email` varchar(200) DEFAULT NULL,
  `Address1` varchar(250) DEFAULT NULL,
  `Address2` varchar(250) DEFAULT NULL,
  `Address3` varchar(250) DEFAULT NULL,
  `PinCode` varchar(16) DEFAULT NULL,
  `CountryId` varchar(32) DEFAULT NULL,
  `StateId` varchar(32) DEFAULT NULL,
  `DistrictId` varchar(32) DEFAULT NULL,
  `CityId` varchar(32) DEFAULT NULL,
  `AreaId` varchar(32) DEFAULT NULL,
  `Gstin` varchar(20) DEFAULT NULL,
  `PanNo` varchar(16) DEFAULT NULL,
  `HsnSac` varchar(16) DEFAULT NULL,
  `CstNo` varchar(32) DEFAULT NULL,
  `TinNo` varchar(32) DEFAULT NULL,
  `MflNo` varchar(32) DEFAULT NULL,
  `ServiceTaxNo` varchar(32) DEFAULT NULL,
  `MaskedAccountRef` varchar(64) DEFAULT NULL,
  `BillToBillAdjustment` tinyint(1) NOT NULL DEFAULT '0',
  `CostCentreAnalysis` tinyint(1) NOT NULL DEFAULT '0',
  `CreditDays` int DEFAULT NULL,
  `Remarks` varchar(500) DEFAULT NULL,
  `Status` varchar(20) NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_accounts_Company_Code` (`CompanyId`,`Code`),
  KEY `IX_accounts_Category_Status` (`CompanyId`,`AccountCategory`,`Status`),
  KEY `IX_accounts_AccountGroupId` (`AccountGroupId`),
  CONSTRAINT `FK_accounts_account_groups` FOREIGN KEY (`AccountGroupId`) REFERENCES `account_groups` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_accounts_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accounts`
--

LOCK TABLES `accounts` WRITE;
/*!40000 ALTER TABLE `accounts` DISABLE KEYS */;
/*!40000 ALTER TABLE `accounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `areas`
--

DROP TABLE IF EXISTS `areas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `areas` (
  `Id` varchar(32) NOT NULL COMMENT 'e.g. ARE-01',
  `Code` varchar(24) NOT NULL,
  `Name` varchar(120) NOT NULL,
  `CountryId` varchar(32) NOT NULL,
  `StateId` varchar(32) NOT NULL,
  `DistrictId` varchar(32) NOT NULL,
  `CityId` varchar(32) NOT NULL,
  `PinCode` varchar(16) DEFAULT NULL,
  `Description` varchar(300) DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_areas_Code` (`Code`),
  KEY `IX_areas_Parents` (`CountryId`,`StateId`,`DistrictId`,`CityId`),
  KEY `FK_areas_states` (`StateId`),
  KEY `FK_areas_districts` (`DistrictId`),
  KEY `FK_areas_cities` (`CityId`),
  CONSTRAINT `FK_areas_cities` FOREIGN KEY (`CityId`) REFERENCES `cities` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_areas_countries` FOREIGN KEY (`CountryId`) REFERENCES `countries` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_areas_districts` FOREIGN KEY (`DistrictId`) REFERENCES `districts` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_areas_states` FOREIGN KEY (`StateId`) REFERENCES `states` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `areas`
--

LOCK TABLES `areas` WRITE;
/*!40000 ALTER TABLE `areas` DISABLE KEYS */;
/*!40000 ALTER TABLE `areas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `attachment_links`
--

DROP TABLE IF EXISTS `attachment_links`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `attachment_links` (
  `AttachmentId` varchar(64) NOT NULL,
  `EntityType` varchar(40) NOT NULL COMMENT 'ORDER_FORM | RO_ENTRY_PROOF | SUPPLIER_BILL',
  `EntityId` varchar(64) NOT NULL,
  `LinkedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`AttachmentId`,`EntityType`,`EntityId`),
  KEY `IX_attachment_links_Entity` (`EntityType`,`EntityId`),
  CONSTRAINT `FK_attachment_links_attachments` FOREIGN KEY (`AttachmentId`) REFERENCES `attachments` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `attachment_links`
--

LOCK TABLES `attachment_links` WRITE;
/*!40000 ALTER TABLE `attachment_links` DISABLE KEYS */;
/*!40000 ALTER TABLE `attachment_links` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `attachments`
--

DROP TABLE IF EXISTS `attachments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `attachments` (
  `Id` varchar(64) NOT NULL COMMENT 'ATT-* | SATT-*',
  `CompanyId` varchar(32) NOT NULL,
  `OriginalFileName` varchar(260) NOT NULL,
  `Extension` varchar(16) NOT NULL COMMENT 'pdf, jpg, jpeg, png',
  `MimeType` varchar(100) NOT NULL,
  `SizeBytes` bigint NOT NULL,
  `StorageProvider` varchar(32) NOT NULL DEFAULT 'local' COMMENT 'local | s3 | azure-blob',
  `StorageKey` varchar(500) NOT NULL,
  `Sha256Hash` varchar(64) DEFAULT NULL,
  `UploadedBy` varchar(100) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_attachments_Company_Date` (`CompanyId`,`CreatedAtUtc`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `attachments`
--

LOCK TABLES `attachments` WRITE;
/*!40000 ALTER TABLE `attachments` DISABLE KEYS */;
/*!40000 ALTER TABLE `attachments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `attendance_records`
--

DROP TABLE IF EXISTS `attendance_records`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `attendance_records` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. ATT-01-1201',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `EmployeeId` varchar(64) NOT NULL,
  `AttendanceDate` date NOT NULL,
  `Status` varchar(32) NOT NULL COMMENT 'Present | Absent | Half Day | WFH | On Duty | Leave',
  `CheckInTime` varchar(8) DEFAULT NULL COMMENT 'HH:mm',
  `CheckOutTime` varchar(8) DEFAULT NULL COMMENT 'HH:mm',
  `Remarks` varchar(300) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_attendance_Company_Emp_Date` (`CompanyId`,`EmployeeId`,`AttendanceDate`),
  KEY `IX_attendance_Company_Branch_Date` (`CompanyId`,`BranchId`,`AttendanceDate`),
  KEY `IX_attendance_EmployeeId` (`EmployeeId`),
  CONSTRAINT `FK_attendance_records_executives` FOREIGN KEY (`EmployeeId`) REFERENCES `executives` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `attendance_records`
--

LOCK TABLES `attendance_records` WRITE;
/*!40000 ALTER TABLE `attendance_records` DISABLE KEYS */;
/*!40000 ALTER TABLE `attendance_records` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `bank_payments`
--

DROP TABLE IF EXISTS `bank_payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bank_payments` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. BP-01',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `SupplierId` varchar(64) NOT NULL,
  `BankAccountId` varchar(64) DEFAULT NULL,
  `ExecutiveId` varchar(64) DEFAULT NULL,
  `VoucherId` varchar(64) DEFAULT NULL COMMENT 'FK to vouchers.Id added after M10',
  `VoucherNo` varchar(64) NOT NULL COMMENT 'e.g. BHM/BP/26-27/01',
  `TransactionDate` date NOT NULL,
  `PaymentMode` varchar(32) DEFAULT NULL COMMENT 'NEFT | RTGS | Cheque',
  `ReferenceNumber` varchar(100) DEFAULT NULL,
  `Narration` varchar(500) DEFAULT NULL,
  `Amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `Status` varchar(32) NOT NULL DEFAULT 'Posted' COMMENT 'Draft | Posted | Cancelled | Reversed',
  `CreatedBy` varchar(100) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `PostedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_bank_payments_VoucherNo` (`VoucherNo`),
  KEY `IX_bank_payments_Scope` (`CompanyId`,`BranchId`,`FinancialYearId`,`TransactionDate`),
  KEY `IX_bank_payments_SupplierId` (`SupplierId`),
  KEY `IX_bank_payments_VoucherId` (`VoucherId`),
  CONSTRAINT `FK_bank_payments_publishers` FOREIGN KEY (`SupplierId`) REFERENCES `publishers` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_bank_payments_vouchers` FOREIGN KEY (`VoucherId`) REFERENCES `vouchers` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bank_payments`
--

LOCK TABLES `bank_payments` WRITE;
/*!40000 ALTER TABLE `bank_payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `bank_payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `bank_reconciliation_records`
--

DROP TABLE IF EXISTS `bank_reconciliation_records`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bank_reconciliation_records` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. BRS-01',
  `CompanyId` varchar(32) NOT NULL,
  `BankAccountId` varchar(64) NOT NULL,
  `StatementDate` date NOT NULL,
  `StatementRef` varchar(100) DEFAULT NULL,
  `Description` varchar(300) DEFAULT NULL,
  `DebitAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `CreditAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `MatchedVoucherId` varchar(64) DEFAULT NULL,
  `Status` varchar(24) NOT NULL DEFAULT 'Unmatched' COMMENT 'Unmatched | Matched | Reconciled',
  PRIMARY KEY (`Id`),
  KEY `IX_brs_Company_Bank_Date` (`CompanyId`,`BankAccountId`,`StatementDate`),
  KEY `IX_brs_MatchedVoucherId` (`MatchedVoucherId`),
  KEY `FK_brs_accounts` (`BankAccountId`),
  CONSTRAINT `FK_brs_accounts` FOREIGN KEY (`BankAccountId`) REFERENCES `accounts` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_brs_vouchers` FOREIGN KEY (`MatchedVoucherId`) REFERENCES `vouchers` (`Id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bank_reconciliation_records`
--

LOCK TABLES `bank_reconciliation_records` WRITE;
/*!40000 ALTER TABLE `bank_reconciliation_records` DISABLE KEYS */;
/*!40000 ALTER TABLE `bank_reconciliation_records` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `branches`
--

DROP TABLE IF EXISTS `branches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `branches` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. BR-KCPL-BHM',
  `CompanyId` varchar(32) NOT NULL,
  `Code` varchar(32) NOT NULL COMMENT 'e.g. BHM, VJA, HYD',
  `Name` varchar(120) NOT NULL COMMENT 'e.g. BHIMAVARAM',
  `ShortName` varchar(80) DEFAULT NULL,
  `BranchType` varchar(32) NOT NULL DEFAULT 'Branch Office',
  `IsHeadOffice` tinyint(1) NOT NULL DEFAULT '0',
  `IsDefault` tinyint(1) NOT NULL DEFAULT '0',
  `Gstin` varchar(20) DEFAULT NULL,
  `Pan` varchar(16) DEFAULT NULL,
  `StateCode` varchar(8) DEFAULT NULL,
  `CityName` varchar(120) DEFAULT NULL,
  `StateName` varchar(120) DEFAULT NULL,
  `PinCode` varchar(16) DEFAULT NULL,
  `Remarks` varchar(500) DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_branches_Company_Code` (`CompanyId`,`Code`),
  CONSTRAINT `FK_branches_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `branches`
--

LOCK TABLES `branches` WRITE;
/*!40000 ALTER TABLE `branches` DISABLE KEYS */;
/*!40000 ALTER TABLE `branches` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cash_receipts`
--

DROP TABLE IF EXISTS `cash_receipts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cash_receipts` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. CR-01',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `ClientId` varchar(64) NOT NULL,
  `VoucherNo` varchar(64) NOT NULL COMMENT 'e.g. BHM/CR/26-27/01',
  `TransactionDate` date NOT NULL,
  `Amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `Status` varchar(32) NOT NULL DEFAULT 'Posted' COMMENT 'Draft | Posted | Cancelled | Reversed',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `CashAccountId` varchar(64) DEFAULT NULL,
  `ExecutiveId` varchar(64) DEFAULT NULL,
  `VoucherId` varchar(64) DEFAULT NULL COMMENT 'NEW: FK to vouchers.Id added after M10',
  `PaymentMode` varchar(32) DEFAULT NULL,
  `ReferenceNumber` varchar(100) DEFAULT NULL,
  `Narration` varchar(500) DEFAULT NULL,
  `CreatedBy` varchar(100) DEFAULT NULL,
  `PostedBy` varchar(100) DEFAULT NULL,
  `PostedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_cash_receipts_VoucherNo` (`VoucherNo`),
  KEY `IX_cash_receipts_Scope` (`CompanyId`,`BranchId`,`FinancialYearId`,`TransactionDate`),
  KEY `IX_cash_receipts_VoucherId` (`VoucherId`),
  CONSTRAINT `FK_cash_receipts_vouchers` FOREIGN KEY (`VoucherId`) REFERENCES `vouchers` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cash_receipts`
--

LOCK TABLES `cash_receipts` WRITE;
/*!40000 ALTER TABLE `cash_receipts` DISABLE KEYS */;
/*!40000 ALTER TABLE `cash_receipts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cities`
--

DROP TABLE IF EXISTS `cities`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cities` (
  `Id` varchar(32) NOT NULL COMMENT 'e.g. CTY-BHM',
  `Code` varchar(16) NOT NULL,
  `Name` varchar(120) NOT NULL,
  `CountryId` varchar(32) NOT NULL,
  `StateId` varchar(32) NOT NULL,
  `DistrictId` varchar(32) NOT NULL,
  `PinCode` varchar(16) DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_cities_Code` (`Code`),
  KEY `IX_cities_Country_State_District` (`CountryId`,`StateId`,`DistrictId`),
  KEY `FK_cities_states` (`StateId`),
  KEY `FK_cities_districts` (`DistrictId`),
  CONSTRAINT `FK_cities_countries` FOREIGN KEY (`CountryId`) REFERENCES `countries` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_cities_districts` FOREIGN KEY (`DistrictId`) REFERENCES `districts` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_cities_states` FOREIGN KEY (`StateId`) REFERENCES `states` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cities`
--

LOCK TABLES `cities` WRITE;
/*!40000 ALTER TABLE `cities` DISABLE KEYS */;
/*!40000 ALTER TABLE `cities` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_bill_entries`
--

DROP TABLE IF EXISTS `client_bill_entries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_bill_entries` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. CBE-CB-101-1',
  `ClientBillId` varchar(64) NOT NULL,
  `ReleaseOrderId` varchar(64) DEFAULT NULL,
  `ReleaseOrderEntryId` varchar(64) DEFAULT NULL,
  `ReleaseOrderNumber` varchar(64) DEFAULT NULL,
  `SourceOrderId` varchar(64) DEFAULT NULL,
  `SourceOrderNo` varchar(64) DEFAULT NULL,
  `MediaType` varchar(20) NOT NULL COMMENT 'Print | Electronic',
  `AdvertisementDescription` varchar(300) NOT NULL,
  `PublicationOrChannelSnapshot` varchar(200) DEFAULT NULL,
  `EditionOrProgrammeSnapshot` varchar(160) DEFAULT NULL,
  `PositionOrSpotSnapshot` varchar(160) DEFAULT NULL,
  `ExecutionDate` date DEFAULT NULL,
  `TimeFrom` varchar(16) DEFAULT NULL,
  `TimeTo` varchar(16) DEFAULT NULL,
  `IsNextDay` tinyint(1) NOT NULL DEFAULT '0',
  `Category` varchar(120) DEFAULT NULL,
  `AdvertisementDimensions` varchar(120) DEFAULT NULL,
  `Duration` decimal(10,2) NOT NULL DEFAULT '0.00',
  `RateBasis` varchar(32) DEFAULT NULL,
  `Rate` decimal(18,2) NOT NULL DEFAULT '0.00',
  `AdvertisementBaseValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ExtraCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `DesignCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `LineValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ApplicableTaxConfiguration` decimal(8,2) NOT NULL DEFAULT '0.00',
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `ActiveReleaseOrderEntryLock` varchar(64) GENERATED ALWAYS AS ((case when (`IsActive` = 1) then `ReleaseOrderEntryId` else NULL end)) STORED,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_client_bill_entries_ActiveRoEntry` (`ActiveReleaseOrderEntryLock`),
  KEY `IX_client_bill_entries_ClientBillId` (`ClientBillId`),
  KEY `FK_client_bill_entries_release_order_entries` (`ReleaseOrderEntryId`),
  CONSTRAINT `FK_client_bill_entries_client_bills` FOREIGN KEY (`ClientBillId`) REFERENCES `client_bills` (`Id`) ON DELETE CASCADE,
  CONSTRAINT `FK_client_bill_entries_release_order_entries` FOREIGN KEY (`ReleaseOrderEntryId`) REFERENCES `release_order_entries` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_bill_entries`
--

LOCK TABLES `client_bill_entries` WRITE;
/*!40000 ALTER TABLE `client_bill_entries` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_bill_entries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_bill_number_counters`
--

DROP TABLE IF EXISTS `client_bill_number_counters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_bill_number_counters` (
  `CounterKey` varchar(180) NOT NULL COMMENT 'CompanyId::BranchCode::FY::MediaType',
  `LastSequence` int NOT NULL DEFAULT '0',
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`CounterKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_bill_number_counters`
--

LOCK TABLES `client_bill_number_counters` WRITE;
/*!40000 ALTER TABLE `client_bill_number_counters` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_bill_number_counters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `client_bills`
--

DROP TABLE IF EXISTS `client_bills`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `client_bills` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. CB-101',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `ClientId` varchar(64) NOT NULL,
  `ClientName` varchar(200) NOT NULL,
  `ReleaseOrderId` varchar(64) DEFAULT NULL,
  `BillNumber` varchar(64) NOT NULL COMMENT 'e.g. GST/BHM-26-27/001',
  `MediaType` varchar(20) NOT NULL COMMENT 'Print | Electronic',
  `TransactionDate` date NOT NULL,
  `DueDate` date NOT NULL,
  `TotalAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `LifecycleStatus` varchar(32) NOT NULL DEFAULT 'Issued' COMMENT 'Draft | Issued | Cancelled',
  `Status` varchar(32) NOT NULL DEFAULT 'Billed' COMMENT 'Draft | Billed | Cancelled',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `BillingNameSnapshot` varchar(200) DEFAULT NULL,
  `BillingAddressSnapshot` varchar(500) DEFAULT NULL,
  `City` varchar(100) DEFAULT NULL,
  `BillingState` varchar(100) DEFAULT NULL,
  `StateCode` varchar(8) DEFAULT NULL,
  `PlaceOfSupply` varchar(120) DEFAULT NULL,
  `ClientGstinSnapshot` varchar(20) DEFAULT NULL,
  `MobileSnapshot` varchar(32) DEFAULT NULL,
  `EmailSnapshot` varchar(200) DEFAULT NULL,
  `AdvertisementBaseValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ExtraCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `BillValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `DesignCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `OtherCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `OtherChargesDesc` varchar(300) DEFAULT NULL,
  `GrossAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TaxableValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `DiscountType` varchar(20) DEFAULT NULL,
  `DiscountPct` decimal(8,2) NOT NULL DEFAULT '0.00',
  `DiscountAmt` decimal(18,2) NOT NULL DEFAULT '0.00',
  `PreTax` tinyint(1) NOT NULL DEFAULT '1',
  `TaxType` varchar(16) DEFAULT NULL COMMENT 'GST | IGST',
  `TaxPercentage` decimal(8,2) NOT NULL DEFAULT '0.00',
  `TaxAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `CgstRate` decimal(8,2) NOT NULL DEFAULT '0.00',
  `CgstAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `SgstRate` decimal(8,2) NOT NULL DEFAULT '0.00',
  `SgstAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `IgstRate` decimal(8,2) NOT NULL DEFAULT '0.00',
  `IgstAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `IsMixedLineRates` tinyint(1) NOT NULL DEFAULT '0',
  `RoundOffEnabled` tinyint(1) NOT NULL DEFAULT '1',
  `RoundOff` decimal(18,2) NOT NULL DEFAULT '0.00',
  `GrandTotal` decimal(18,2) NOT NULL DEFAULT '0.00',
  `PreviousDue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `BillDoneBy` varchar(100) DEFAULT NULL,
  `CreatedBy` varchar(100) DEFAULT NULL,
  `IssuedBy` varchar(100) DEFAULT NULL,
  `IssuedAtUtc` datetime(6) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  `CancelledAtUtc` datetime(6) DEFAULT NULL,
  `CancellationReason` varchar(500) DEFAULT NULL,
  `IsDummy` tinyint(1) NOT NULL DEFAULT '0',
  `AdjustmentReason` varchar(300) DEFAULT NULL,
  `RowVersion` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_client_bills_BillNumber` (`BillNumber`),
  KEY `IX_client_bills_Scope` (`CompanyId`,`BranchId`,`FinancialYearId`,`TransactionDate`),
  KEY `IX_client_bills_ClientId` (`ClientId`),
  CONSTRAINT `FK_client_bills_clients` FOREIGN KEY (`ClientId`) REFERENCES `clients` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `client_bills`
--

LOCK TABLES `client_bills` WRITE;
/*!40000 ALTER TABLE `client_bills` DISABLE KEYS */;
/*!40000 ALTER TABLE `client_bills` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `clients`
--

DROP TABLE IF EXISTS `clients`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `clients` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. CL-01',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `Name` varchar(200) NOT NULL,
  `City` varchar(100) DEFAULT NULL,
  `Gstin` varchar(20) DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `AccountId` varchar(64) DEFAULT NULL COMMENT 'NEW: FK to accounts.Id added after M10',
  `ContactPerson` varchar(150) DEFAULT NULL,
  `Phone` varchar(32) DEFAULT NULL,
  `Mobile` varchar(32) DEFAULT NULL,
  `Email` varchar(200) DEFAULT NULL,
  `Address1` varchar(250) DEFAULT NULL,
  `Address2` varchar(250) DEFAULT NULL,
  `PinCode` varchar(16) DEFAULT NULL,
  `StateId` varchar(32) DEFAULT NULL,
  `StateCode` varchar(8) DEFAULT NULL,
  `PanNo` varchar(16) DEFAULT NULL,
  `HsnSac` varchar(16) DEFAULT NULL,
  `CreditDays` int NOT NULL DEFAULT '30',
  PRIMARY KEY (`Id`),
  KEY `IX_clients_Company_Branch` (`CompanyId`,`BranchId`),
  KEY `IX_clients_AccountId` (`AccountId`),
  CONSTRAINT `FK_clients_accounts` FOREIGN KEY (`AccountId`) REFERENCES `accounts` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `clients`
--

LOCK TABLES `clients` WRITE;
/*!40000 ALTER TABLE `clients` DISABLE KEYS */;
/*!40000 ALTER TABLE `clients` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `collection_follow_up_invoices`
--

DROP TABLE IF EXISTS `collection_follow_up_invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `collection_follow_up_invoices` (
  `FollowUpId` varchar(64) NOT NULL,
  `ClientBillId` varchar(64) NOT NULL,
  PRIMARY KEY (`FollowUpId`,`ClientBillId`),
  KEY `IX_cfui_ClientBillId` (`ClientBillId`),
  CONSTRAINT `FK_cfui_client_bills` FOREIGN KEY (`ClientBillId`) REFERENCES `client_bills` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_cfui_follow_ups` FOREIGN KEY (`FollowUpId`) REFERENCES `collection_follow_ups` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `collection_follow_up_invoices`
--

LOCK TABLES `collection_follow_up_invoices` WRITE;
/*!40000 ALTER TABLE `collection_follow_up_invoices` DISABLE KEYS */;
/*!40000 ALTER TABLE `collection_follow_up_invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `collection_follow_ups`
--

DROP TABLE IF EXISTS `collection_follow_ups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `collection_follow_ups` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. FU-101',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) DEFAULT NULL,
  `ClientId` varchar(64) NOT NULL,
  `FollowUpDate` date NOT NULL,
  `NextFollowUpDateRaw` varchar(20) DEFAULT NULL,
  `Priority` varchar(20) NOT NULL DEFAULT 'Medium' COMMENT 'High | Medium | Low',
  `Status` varchar(32) NOT NULL DEFAULT 'Scheduled' COMMENT 'Scheduled | Contacted | Payment Promised | Completed | Cancelled',
  `PromisedPaymentAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `AssignedUserId` varchar(64) DEFAULT NULL,
  `AssignedUserName` varchar(150) DEFAULT NULL,
  `FollowUpTime` varchar(16) DEFAULT NULL,
  `FollowUpMethod` varchar(32) DEFAULT NULL COMMENT 'Phone | Meeting | Email | WhatsApp',
  `ContactPersonSnapshot` varchar(150) DEFAULT NULL,
  `ContactNumberSnapshot` varchar(32) DEFAULT NULL,
  `DiscussionNotes` varchar(1000) DEFAULT NULL,
  `Remarks` varchar(500) DEFAULT NULL,
  `PromisedPaymentDate` date DEFAULT NULL,
  `NextFollowUpDate` date DEFAULT NULL,
  `CreatedBy` varchar(100) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) DEFAULT NULL,
  `UpdatedBy` varchar(100) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  `CompletedBy` varchar(100) DEFAULT NULL,
  `CompletedAtUtc` datetime(6) DEFAULT NULL,
  `CancelledAtUtc` datetime(6) DEFAULT NULL,
  `CancelReason` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_collection_follow_ups_Scope_Status` (`CompanyId`,`BranchId`,`Status`),
  KEY `IX_collection_follow_ups_ClientId` (`ClientId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `collection_follow_ups`
--

LOCK TABLES `collection_follow_ups` WRITE;
/*!40000 ALTER TABLE `collection_follow_ups` DISABLE KEYS */;
/*!40000 ALTER TABLE `collection_follow_ups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `companies`
--

DROP TABLE IF EXISTS `companies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `companies` (
  `Id` varchar(32) NOT NULL COMMENT 'e.g. KCPL, NPMP, CAPA, DSMA',
  `Code` varchar(32) NOT NULL COMMENT 'e.g. KCPL-01',
  `Name` varchar(200) NOT NULL,
  `ShortName` varchar(120) NOT NULL,
  `Initials` varchar(8) NOT NULL,
  `CompanyType` varchar(64) NOT NULL DEFAULT 'Private Limited',
  `LogoDataUrl` longtext,
  `Location` varchar(200) DEFAULT NULL,
  `ContactPerson` varchar(150) DEFAULT NULL,
  `Mobile` varchar(32) DEFAULT NULL,
  `AlternateMobile` varchar(32) DEFAULT NULL,
  `Email` varchar(200) DEFAULT NULL,
  `Website` varchar(250) DEFAULT NULL,
  `AddressLine1` varchar(250) DEFAULT NULL,
  `AddressLine2` varchar(250) DEFAULT NULL,
  `CountryId` varchar(64) DEFAULT NULL,
  `StateId` varchar(64) DEFAULT NULL,
  `DistrictId` varchar(64) DEFAULT NULL,
  `CityId` varchar(64) DEFAULT NULL,
  `CountryName` varchar(120) DEFAULT NULL,
  `StateName` varchar(120) DEFAULT NULL,
  `DistrictName` varchar(120) DEFAULT NULL,
  `CityName` varchar(120) DEFAULT NULL,
  `PinCode` varchar(16) DEFAULT NULL,
  `GstRegistrationStatus` varchar(32) NOT NULL DEFAULT 'Registered',
  `IsGstRegistered` tinyint(1) NOT NULL DEFAULT '1',
  `Gstin` varchar(20) DEFAULT NULL,
  `Pan` varchar(16) DEFAULT NULL,
  `Cin` varchar(32) DEFAULT NULL,
  `StateCode` varchar(8) DEFAULT NULL,
  `DefaultFinancialYearId` varchar(32) DEFAULT NULL,
  `DefaultBranch` varchar(100) DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `Remarks` varchar(500) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  `CreatedBy` varchar(100) DEFAULT NULL,
  `UpdatedBy` varchar(100) DEFAULT NULL,
  `RowVersion` varchar(64) NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_companies_Code` (`Code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `companies`
--

LOCK TABLES `companies` WRITE;
/*!40000 ALTER TABLE `companies` DISABLE KEYS */;
/*!40000 ALTER TABLE `companies` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `countries`
--

DROP TABLE IF EXISTS `countries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `countries` (
  `Id` varchar(32) NOT NULL COMMENT 'e.g. CTR-IN',
  `Code` varchar(16) NOT NULL COMMENT 'e.g. IN',
  `Name` varchar(120) NOT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_countries_Code` (`Code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `countries`
--

LOCK TABLES `countries` WRITE;
/*!40000 ALTER TABLE `countries` DISABLE KEYS */;
/*!40000 ALTER TABLE `countries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `credit_adjustments`
--

DROP TABLE IF EXISTS `credit_adjustments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `credit_adjustments` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. CADJ-001',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `ClientId` varchar(64) NOT NULL,
  `ClientBillId` varchar(64) DEFAULT NULL,
  `AdjustmentDate` date NOT NULL,
  `AdjustmentType` varchar(24) NOT NULL COMMENT 'Credit Note | Debit Note | Write-Off',
  `Amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `Reason` varchar(500) DEFAULT NULL,
  `Status` varchar(32) NOT NULL DEFAULT 'Active',
  `CreatedBy` varchar(100) NOT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_credit_adjustments_Scope` (`CompanyId`,`BranchId`,`FinancialYearId`,`ClientId`),
  KEY `IX_credit_adjustments_ClientBillId` (`ClientBillId`),
  KEY `FK_credit_adjustments_clients` (`ClientId`),
  CONSTRAINT `FK_credit_adjustments_client_bills` FOREIGN KEY (`ClientBillId`) REFERENCES `client_bills` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_credit_adjustments_clients` FOREIGN KEY (`ClientId`) REFERENCES `clients` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `credit_adjustments`
--

LOCK TABLES `credit_adjustments` WRITE;
/*!40000 ALTER TABLE `credit_adjustments` DISABLE KEYS */;
/*!40000 ALTER TABLE `credit_adjustments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `departments`
--

DROP TABLE IF EXISTS `departments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `departments` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. DEPT-SCS',
  `CompanyId` varchar(32) NOT NULL,
  `Code` varchar(24) NOT NULL,
  `Name` varchar(120) NOT NULL,
  `Status` varchar(20) NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_departments_Company_Code` (`CompanyId`,`Code`),
  CONSTRAINT `FK_departments_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `departments`
--

LOCK TABLES `departments` WRITE;
/*!40000 ALTER TABLE `departments` DISABLE KEYS */;
/*!40000 ALTER TABLE `departments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `designations`
--

DROP TABLE IF EXISTS `designations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `designations` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. DES-01',
  `CompanyId` varchar(32) NOT NULL,
  `Name` varchar(120) NOT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_designations_Company_Name` (`CompanyId`,`Name`),
  CONSTRAINT `FK_designations_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `designations`
--

LOCK TABLES `designations` WRITE;
/*!40000 ALTER TABLE `designations` DISABLE KEYS */;
/*!40000 ALTER TABLE `designations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `districts`
--

DROP TABLE IF EXISTS `districts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `districts` (
  `Id` varchar(32) NOT NULL COMMENT 'e.g. DST-WG',
  `Code` varchar(16) NOT NULL,
  `Name` varchar(120) NOT NULL,
  `CountryId` varchar(32) NOT NULL,
  `StateId` varchar(32) NOT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_districts_State_Code` (`StateId`,`Code`),
  KEY `IX_districts_CountryId` (`CountryId`),
  CONSTRAINT `FK_districts_countries` FOREIGN KEY (`CountryId`) REFERENCES `countries` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_districts_states` FOREIGN KEY (`StateId`) REFERENCES `states` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `districts`
--

LOCK TABLES `districts` WRITE;
/*!40000 ALTER TABLE `districts` DISABLE KEYS */;
/*!40000 ALTER TABLE `districts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `document_settings`
--

DROP TABLE IF EXISTS `document_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `document_settings` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. DOCSET-KCPL',
  `CompanyId` varchar(32) NOT NULL,
  `DisplayName` varchar(200) NOT NULL,
  `TradingName` varchar(120) DEFAULT NULL,
  `RegisteredAddress` varchar(500) DEFAULT NULL,
  `Phone` varchar(40) DEFAULT NULL,
  `Email` varchar(200) DEFAULT NULL,
  `Website` varchar(250) DEFAULT NULL,
  `Gstin` varchar(20) DEFAULT NULL,
  `Pan` varchar(16) DEFAULT NULL,
  `PrimaryColor` varchar(16) NOT NULL DEFAULT '#1d4ed8',
  `SecondaryColor` varchar(16) NOT NULL DEFAULT '#0f2942',
  `LogoUrl` longtext,
  `SignatureUrl` longtext,
  `BankDetailsJson` json DEFAULT NULL,
  `TemplatesJson` json NOT NULL,
  `PageConfigJson` json NOT NULL,
  `HeaderFooterConfigJson` json NOT NULL,
  `TermsJson` json DEFAULT NULL,
  `UpdatedBy` varchar(100) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_document_settings_CompanyId` (`CompanyId`),
  CONSTRAINT `FK_document_settings_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `document_settings`
--

LOCK TABLES `document_settings` WRITE;
/*!40000 ALTER TABLE `document_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `document_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `editions`
--

DROP TABLE IF EXISTS `editions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `editions` (
  `Id` varchar(64) NOT NULL COMMENT 'ED-01 | PRG-01',
  `CompanyId` varchar(32) NOT NULL,
  `PublicationId` varchar(64) NOT NULL,
  `Code` varchar(32) NOT NULL COMMENT 'EDT-001 | PRG-001',
  `Name` varchar(160) NOT NULL,
  `MediaType` varchar(32) NOT NULL COMMENT 'Print Media | Electronic Media',
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `SupplierId` varchar(64) DEFAULT NULL,
  `Description` varchar(300) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_editions_Company_Publication_Media` (`CompanyId`,`PublicationId`,`MediaType`),
  KEY `IX_editions_SupplierId` (`SupplierId`),
  KEY `FK_editions_publications` (`PublicationId`),
  CONSTRAINT `FK_editions_publications` FOREIGN KEY (`PublicationId`) REFERENCES `publications` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_editions_publishers` FOREIGN KEY (`SupplierId`) REFERENCES `publishers` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `editions`
--

LOCK TABLES `editions` WRITE;
/*!40000 ALTER TABLE `editions` DISABLE KEYS */;
/*!40000 ALTER TABLE `editions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `executives`
--

DROP TABLE IF EXISTS `executives`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `executives` (
  `Id` varchar(64) NOT NULL COMMENT 'SINGLE SHARED Employee & Media Executive Master (EXC-01 / EX-01)',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `Code` varchar(32) NOT NULL COMMENT 'EX-001',
  `Name` varchar(150) NOT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `FirstName` varchar(80) DEFAULT NULL,
  `LastName` varchar(80) DEFAULT NULL,
  `Gender` varchar(20) DEFAULT NULL,
  `Dob` date DEFAULT NULL,
  `Mobile` varchar(32) DEFAULT NULL,
  `AlternateMobile` varchar(32) DEFAULT NULL,
  `Email` varchar(200) DEFAULT NULL,
  `Address` varchar(300) DEFAULT NULL,
  `StateName` varchar(120) DEFAULT NULL,
  `CityName` varchar(120) DEFAULT NULL,
  `PinCode` varchar(16) DEFAULT NULL,
  `DepartmentId` varchar(64) DEFAULT NULL,
  `DepartmentName` varchar(120) DEFAULT NULL,
  `DesignationId` varchar(64) DEFAULT NULL,
  `Designation` varchar(120) DEFAULT NULL,
  `EmploymentType` varchar(32) DEFAULT NULL COMMENT 'Permanent | Contract | Intern | Temp',
  `JoiningDate` date DEFAULT NULL,
  `EmploymentEndDate` date DEFAULT NULL,
  `ReportingManagerId` varchar(64) DEFAULT NULL,
  `ShiftId` varchar(64) DEFAULT NULL,
  `LeaveEligibilityDate` date DEFAULT NULL,
  `OptionalHolidayEligible` tinyint(1) NOT NULL DEFAULT '1',
  `MaskedBankRef` varchar(80) DEFAULT NULL,
  `PaymentMethod` varchar(64) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_executives_Company_Code` (`CompanyId`,`Code`),
  KEY `IX_executives_Company_Branch` (`CompanyId`,`BranchId`),
  KEY `IX_executives_DepartmentId` (`DepartmentId`),
  KEY `IX_executives_DesignationId` (`DesignationId`),
  KEY `IX_executives_ReportingManagerId` (`ReportingManagerId`),
  KEY `IX_executives_ShiftId` (`ShiftId`),
  CONSTRAINT `FK_executives_departments` FOREIGN KEY (`DepartmentId`) REFERENCES `departments` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_executives_designations` FOREIGN KEY (`DesignationId`) REFERENCES `designations` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_executives_manager` FOREIGN KEY (`ReportingManagerId`) REFERENCES `executives` (`Id`) ON DELETE SET NULL,
  CONSTRAINT `FK_executives_work_shifts` FOREIGN KEY (`ShiftId`) REFERENCES `work_shifts` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `executives`
--

LOCK TABLES `executives` WRITE;
/*!40000 ALTER TABLE `executives` DISABLE KEYS */;
/*!40000 ALTER TABLE `executives` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `financial_period_locks`
--

DROP TABLE IF EXISTS `financial_period_locks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `financial_period_locks` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. LOCK-001',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `LockFromDate` date NOT NULL,
  `LockToDate` date NOT NULL,
  `IsLocked` tinyint(1) NOT NULL DEFAULT '1',
  `Reason` varchar(300) DEFAULT NULL,
  `LockedBy` varchar(100) NOT NULL,
  `LockedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_fpl_Scope_Range` (`CompanyId`,`BranchId`,`FinancialYearId`,`LockFromDate`,`LockToDate`),
  KEY `IX_fpl_FinancialYearId` (`FinancialYearId`),
  CONSTRAINT `FK_fpl_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_fpl_financial_years` FOREIGN KEY (`FinancialYearId`) REFERENCES `financial_years` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `financial_period_locks`
--

LOCK TABLES `financial_period_locks` WRITE;
/*!40000 ALTER TABLE `financial_period_locks` DISABLE KEYS */;
/*!40000 ALTER TABLE `financial_period_locks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `financial_years`
--

DROP TABLE IF EXISTS `financial_years`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `financial_years` (
  `Id` varchar(32) NOT NULL COMMENT 'e.g. 2026-2027',
  `Code` varchar(16) NOT NULL COMMENT 'e.g. 26-27',
  `YearRange` varchar(32) NOT NULL COMMENT 'e.g. 2026-2027',
  `Label` varchar(80) NOT NULL COMMENT 'e.g. 01 Apr 2026 - 31 Mar 2027',
  `ShortLabel` varchar(32) NOT NULL COMMENT 'e.g. FY 2026-27',
  `StartDate` date NOT NULL,
  `EndDate` date NOT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_financial_years_Code` (`Code`),
  CONSTRAINT `CHK_financial_years_Dates` CHECK ((`EndDate` > `StartDate`))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `financial_years`
--

LOCK TABLES `financial_years` WRITE;
/*!40000 ALTER TABLE `financial_years` DISABLE KEYS */;
/*!40000 ALTER TABLE `financial_years` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `follow_up_activities`
--

DROP TABLE IF EXISTS `follow_up_activities`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `follow_up_activities` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. FUA-101-1',
  `FollowUpId` varchar(64) NOT NULL,
  `ActivityType` varchar(64) NOT NULL COMMENT 'Created | Contacted | Payment Promised | Completed',
  `PreviousStatus` varchar(32) DEFAULT NULL,
  `NewStatus` varchar(32) DEFAULT NULL,
  `PreviousFollowUpDate` date DEFAULT NULL,
  `NewFollowUpDate` date DEFAULT NULL,
  `Notes` varchar(1000) DEFAULT NULL,
  `PerformedBy` varchar(100) NOT NULL,
  `PerformedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_follow_up_activities_FollowUp_Date` (`FollowUpId`,`PerformedAtUtc`),
  CONSTRAINT `FK_follow_up_activities_follow_ups` FOREIGN KEY (`FollowUpId`) REFERENCES `collection_follow_ups` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `follow_up_activities`
--

LOCK TABLES `follow_up_activities` WRITE;
/*!40000 ALTER TABLE `follow_up_activities` DISABLE KEYS */;
/*!40000 ALTER TABLE `follow_up_activities` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `gstin_update_history`
--

DROP TABLE IF EXISTS `gstin_update_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `gstin_update_history` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. GSTH-1700000',
  `CompanyId` varchar(32) NOT NULL,
  `AccountId` varchar(64) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `EntityName` varchar(200) NOT NULL,
  `EntityType` varchar(40) NOT NULL COMMENT 'Client | Publisher | Media Company',
  `PreviousGstin` varchar(20) DEFAULT NULL,
  `UpdatedGstin` varchar(20) NOT NULL,
  `HsnSac` varchar(16) DEFAULT NULL,
  `EffectiveDate` date NOT NULL,
  `Remarks` varchar(500) DEFAULT NULL,
  `UpdatedBy` varchar(100) NOT NULL,
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_gstin_history_Company_Account_Date` (`CompanyId`,`AccountId`,`EffectiveDate`),
  KEY `IX_gstin_history_AccountId` (`AccountId`),
  CONSTRAINT `FK_gstin_history_accounts` FOREIGN KEY (`AccountId`) REFERENCES `accounts` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `gstin_update_history`
--

LOCK TABLES `gstin_update_history` WRITE;
/*!40000 ALTER TABLE `gstin_update_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `gstin_update_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `holiday_calendar`
--

DROP TABLE IF EXISTS `holiday_calendar`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `holiday_calendar` (
  `Id` varchar(64) NOT NULL COMMENT 'HOL-2026-01 | OHOL-2026-01',
  `CompanyId` varchar(32) NOT NULL,
  `Name` varchar(160) NOT NULL,
  `HolidayDate` date NOT NULL,
  `HolidayType` varchar(40) NOT NULL COMMENT 'Public | Company | Branch-specific | Optional Holiday',
  `ApplicableBranchesJson` json NOT NULL,
  `Description` varchar(300) DEFAULT NULL,
  `Status` varchar(20) NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Id`),
  KEY `IX_holiday_calendar_Company_Date_Type` (`CompanyId`,`HolidayDate`,`HolidayType`),
  CONSTRAINT `FK_holiday_calendar_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `holiday_calendar`
--

LOCK TABLES `holiday_calendar` WRITE;
/*!40000 ALTER TABLE `holiday_calendar` DISABLE KEYS */;
/*!40000 ALTER TABLE `holiday_calendar` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `journal_entries`
--

DROP TABLE IF EXISTS `journal_entries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `journal_entries` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. JE-BD-101-P0 (IMMUTABLE)',
  `VoucherId` varchar(64) DEFAULT NULL,
  `VoucherNumber` varchar(64) DEFAULT NULL,
  `SourceDocumentId` varchar(64) NOT NULL,
  `SourceModule` varchar(40) NOT NULL,
  `SourceDocumentType` varchar(40) NOT NULL,
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `PostingDate` date NOT NULL,
  `AccountId` varchar(64) NOT NULL,
  `AccountName` varchar(200) NOT NULL,
  `DebitPaise` bigint NOT NULL DEFAULT '0',
  `CreditPaise` bigint NOT NULL DEFAULT '0',
  `DebitAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `CreditAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `Narration` varchar(500) DEFAULT NULL,
  `Reference` varchar(100) DEFAULT NULL,
  `IsReversal` tinyint(1) NOT NULL DEFAULT '0',
  `ReversedEntryId` varchar(64) DEFAULT NULL,
  `PostingStatus` varchar(20) NOT NULL DEFAULT 'Posted',
  `CreatedBy` varchar(100) NOT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_journal_entries_Scope` (`CompanyId`,`BranchId`,`FinancialYearId`,`PostingDate`),
  KEY `IX_journal_entries_Account_Date` (`AccountId`,`PostingDate`),
  KEY `IX_journal_entries_SourceDoc` (`SourceDocumentId`),
  KEY `IX_journal_entries_VoucherId` (`VoucherId`),
  KEY `IX_journal_entries_ReversedEntryId` (`ReversedEntryId`),
  CONSTRAINT `FK_journal_entries_accounts` FOREIGN KEY (`AccountId`) REFERENCES `accounts` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_journal_entries_reversal` FOREIGN KEY (`ReversedEntryId`) REFERENCES `journal_entries` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_journal_entries_vouchers` FOREIGN KEY (`VoucherId`) REFERENCES `vouchers` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `journal_entries`
--

LOCK TABLES `journal_entries` WRITE;
/*!40000 ALTER TABLE `journal_entries` DISABLE KEYS */;
/*!40000 ALTER TABLE `journal_entries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `languages`
--

DROP TABLE IF EXISTS `languages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `languages` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. LNG-01 (standardize seed mapping across Backend & Frontend)',
  `Code` varchar(32) NOT NULL COMMENT 'ENG | TEL | HIN',
  `Name` varchar(80) NOT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_languages_Code` (`Code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `languages`
--

LOCK TABLES `languages` WRITE;
/*!40000 ALTER TABLE `languages` DISABLE KEYS */;
/*!40000 ALTER TABLE `languages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `leave_applications`
--

DROP TABLE IF EXISTS `leave_applications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `leave_applications` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. LVA-101',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `EmployeeName` varchar(150) NOT NULL,
  `LeaveType` varchar(64) NOT NULL,
  `FromDate` date NOT NULL,
  `ToDate` date NOT NULL,
  `Status` varchar(32) NOT NULL DEFAULT 'Pending Approval' COMMENT 'Pending Approval | Approved | Rejected | Cancelled',
  `ApplicationNumber` varchar(40) DEFAULT NULL COMMENT 'e.g. LV-26-27-001',
  `DepartmentId` varchar(64) DEFAULT NULL,
  `EmployeeId` varchar(64) DEFAULT NULL,
  `LeaveTypeCode` varchar(16) DEFAULT NULL,
  `ApplicationDate` date DEFAULT NULL,
  `IsHalfDay` tinyint(1) NOT NULL DEFAULT '0',
  `HalfDaySession` varchar(20) DEFAULT NULL COMMENT 'First Half | Second Half',
  `RequestedDays` decimal(6,2) NOT NULL DEFAULT '0.00',
  `ApprovedDays` decimal(6,2) NOT NULL DEFAULT '0.00',
  `LossOfPayDays` decimal(6,2) NOT NULL DEFAULT '0.00',
  `Reason` varchar(500) DEFAULT NULL,
  `ContactAddress` varchar(250) DEFAULT NULL,
  `ContactPhone` varchar(32) DEFAULT NULL,
  `ApprovedDate` date DEFAULT NULL,
  `ApprovedBy` varchar(100) DEFAULT NULL,
  `ApprovalRemarks` varchar(300) DEFAULT NULL,
  `CreatedBy` varchar(100) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) DEFAULT NULL,
  `UpdatedBy` varchar(100) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_leave_applications_AppNo` (`ApplicationNumber`),
  KEY `IX_leave_applications_Company_Branch_Status` (`CompanyId`,`BranchId`,`Status`),
  KEY `IX_leave_applications_EmployeeId` (`EmployeeId`),
  KEY `IX_leave_applications_DepartmentId` (`DepartmentId`),
  CONSTRAINT `FK_leave_applications_departments` FOREIGN KEY (`DepartmentId`) REFERENCES `departments` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_leave_applications_executives` FOREIGN KEY (`EmployeeId`) REFERENCES `executives` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `leave_applications`
--

LOCK TABLES `leave_applications` WRITE;
/*!40000 ALTER TABLE `leave_applications` DISABLE KEYS */;
/*!40000 ALTER TABLE `leave_applications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `leave_approval_history`
--

DROP TABLE IF EXISTS `leave_approval_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `leave_approval_history` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. LVH-101-1',
  `ApplicationId` varchar(64) NOT NULL,
  `PreviousStatus` varchar(32) NOT NULL,
  `NewStatus` varchar(32) NOT NULL,
  `Action` varchar(32) NOT NULL,
  `PerformedBy` varchar(100) NOT NULL,
  `PerformedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `Remarks` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_leave_approval_history_App_Date` (`ApplicationId`,`PerformedAtUtc`),
  CONSTRAINT `FK_leave_approval_history_apps` FOREIGN KEY (`ApplicationId`) REFERENCES `leave_applications` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `leave_approval_history`
--

LOCK TABLES `leave_approval_history` WRITE;
/*!40000 ALTER TABLE `leave_approval_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `leave_approval_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `leave_ledger`
--

DROP TABLE IF EXISTS `leave_ledger`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `leave_ledger` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. LL-EXC-05-LVA-101',
  `CompanyId` varchar(32) NOT NULL,
  `EmployeeId` varchar(64) NOT NULL,
  `LeaveTypeCode` varchar(16) NOT NULL,
  `PolicyPeriod` varchar(32) NOT NULL,
  `TransactionType` varchar(32) NOT NULL COMMENT 'ACCRUAL | CARRY_FORWARD | APPROVED_DEDUCTION | REVERSAL | ADJUSTMENT',
  `Days` decimal(6,2) NOT NULL,
  `ApplicationId` varchar(64) DEFAULT NULL,
  `TransactionDate` date NOT NULL,
  `Remarks` varchar(300) DEFAULT NULL,
  `CreatedBy` varchar(100) NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_leave_ledger_Lookup` (`CompanyId`,`EmployeeId`,`LeaveTypeCode`,`PolicyPeriod`),
  KEY `IX_leave_ledger_EmployeeId` (`EmployeeId`),
  KEY `IX_leave_ledger_ApplicationId` (`ApplicationId`),
  CONSTRAINT `FK_leave_ledger_applications` FOREIGN KEY (`ApplicationId`) REFERENCES `leave_applications` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_leave_ledger_executives` FOREIGN KEY (`EmployeeId`) REFERENCES `executives` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `leave_ledger`
--

LOCK TABLES `leave_ledger` WRITE;
/*!40000 ALTER TABLE `leave_ledger` DISABLE KEYS */;
/*!40000 ALTER TABLE `leave_ledger` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `leave_policies`
--

DROP TABLE IF EXISTS `leave_policies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `leave_policies` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. LP-KCPL-CL',
  `CompanyId` varchar(32) NOT NULL,
  `LeaveTypeCode` varchar(16) NOT NULL COMMENT 'CL | SL | EL | LWP | OPT',
  `LeaveTypeName` varchar(80) NOT NULL,
  `Name` varchar(160) NOT NULL,
  `PolicyPeriod` varchar(32) NOT NULL,
  `ApplicableBranchesJson` json NOT NULL,
  `EmpTypesJson` json NOT NULL,
  `AnnualEntitlement` decimal(6,2) NOT NULL DEFAULT '0.00',
  `CarryForwardLimit` decimal(6,2) NOT NULL DEFAULT '0.00',
  `MaxContinuousDays` decimal(6,2) NOT NULL DEFAULT '0.00',
  `AccrualFrequency` varchar(24) NOT NULL DEFAULT 'Annual' COMMENT 'Annual | Monthly | None',
  `HalfDayAllowed` tinyint(1) NOT NULL DEFAULT '1',
  `AllowNegativeBalance` tinyint(1) NOT NULL DEFAULT '0',
  `IsLossOfPay` tinyint(1) NOT NULL DEFAULT '0',
  `ExcludeHolidays` tinyint(1) NOT NULL DEFAULT '1',
  `ExcludeWeeklyOffs` tinyint(1) NOT NULL DEFAULT '1',
  `ApprovalRequired` tinyint(1) NOT NULL DEFAULT '1',
  `EffectiveFrom` date NOT NULL,
  `EffectiveTo` date NOT NULL,
  `Status` varchar(20) NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_leave_policies_Company_Code_Period` (`CompanyId`,`LeaveTypeCode`,`PolicyPeriod`),
  CONSTRAINT `FK_leave_policies_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `leave_policies`
--

LOCK TABLES `leave_policies` WRITE;
/*!40000 ALTER TABLE `leave_policies` DISABLE KEYS */;
/*!40000 ALTER TABLE `leave_policies` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `login_audit_logs`
--

DROP TABLE IF EXISTS `login_audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_audit_logs` (
  `Id` bigint NOT NULL AUTO_INCREMENT,
  `UserId` varchar(64) DEFAULT NULL,
  `UsernameAttempted` varchar(150) NOT NULL,
  `EventType` varchar(40) NOT NULL COMMENT 'LOGIN | REFRESH | LOGOUT | CHANGE_PASSWORD | FORGOT_PASSWORD | RESET_PASSWORD',
  `Succeeded` tinyint(1) NOT NULL,
  `FailureReason` varchar(250) DEFAULT NULL,
  `IpAddress` varchar(64) DEFAULT NULL,
  `UserAgent` varchar(512) DEFAULT NULL,
  `CorrelationId` varchar(100) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_login_audit_logs_User_Date` (`UserId`,`CreatedAtUtc`),
  KEY `IX_login_audit_logs_CreatedAtUtc` (`CreatedAtUtc`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `login_audit_logs`
--

LOCK TABLES `login_audit_logs` WRITE;
/*!40000 ALTER TABLE `login_audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `login_audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. notif-1',
  `UserId` varchar(64) DEFAULT NULL COMMENT 'NULL = broadcast',
  `CompanyId` varchar(32) DEFAULT NULL,
  `BranchId` varchar(64) DEFAULT NULL,
  `Title` varchar(160) NOT NULL,
  `Message` varchar(500) NOT NULL,
  `Type` varchar(20) NOT NULL DEFAULT 'info' COMMENT 'info | success | warning | error',
  `TargetPath` varchar(200) DEFAULT NULL,
  `IsRead` tinyint(1) NOT NULL DEFAULT '0',
  `ReadAtUtc` datetime(6) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_notifications_User_Read_Date` (`UserId`,`IsRead`,`CreatedAtUtc`),
  KEY `IX_notifications_Company_Branch_Date` (`CompanyId`,`BranchId`,`CreatedAtUtc`),
  CONSTRAINT `FK_notifications_users` FOREIGN KEY (`UserId`) REFERENCES `users` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `optional_holiday_applications`
--

DROP TABLE IF EXISTS `optional_holiday_applications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `optional_holiday_applications` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. OHA-101',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `EmployeeName` varchar(150) NOT NULL,
  `HolidayName` varchar(160) NOT NULL,
  `HolidayDate` date NOT NULL,
  `Status` varchar(32) NOT NULL DEFAULT 'Pending Approval' COMMENT 'Pending Approval | Approved | Rejected | Cancelled',
  `ApplicationNumber` varchar(40) DEFAULT NULL COMMENT 'e.g. OH-26-27-001',
  `DepartmentId` varchar(64) DEFAULT NULL,
  `EmployeeId` varchar(64) DEFAULT NULL,
  `HolidayId` varchar(64) DEFAULT NULL,
  `ApplicationDate` date DEFAULT NULL,
  `Remarks` varchar(500) DEFAULT NULL,
  `ApprovedDate` date DEFAULT NULL,
  `ApprovedBy` varchar(100) DEFAULT NULL,
  `ApprovalRemarks` varchar(300) DEFAULT NULL,
  `CreatedBy` varchar(100) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) DEFAULT NULL,
  `UpdatedBy` varchar(100) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_oha_AppNo` (`ApplicationNumber`),
  KEY `IX_oha_Company_Branch_Status` (`CompanyId`,`BranchId`,`Status`),
  KEY `IX_oha_EmployeeId` (`EmployeeId`),
  KEY `IX_oha_HolidayId` (`HolidayId`),
  KEY `IX_oha_DepartmentId` (`DepartmentId`),
  CONSTRAINT `FK_oha_departments` FOREIGN KEY (`DepartmentId`) REFERENCES `departments` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_oha_executives` FOREIGN KEY (`EmployeeId`) REFERENCES `executives` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_oha_holiday_calendar` FOREIGN KEY (`HolidayId`) REFERENCES `holiday_calendar` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `optional_holiday_applications`
--

LOCK TABLES `optional_holiday_applications` WRITE;
/*!40000 ALTER TABLE `optional_holiday_applications` DISABLE KEYS */;
/*!40000 ALTER TABLE `optional_holiday_applications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `optional_holiday_ledger`
--

DROP TABLE IF EXISTS `optional_holiday_ledger`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `optional_holiday_ledger` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. OHL-EXC-01-26-27',
  `CompanyId` varchar(32) NOT NULL,
  `EmployeeId` varchar(64) NOT NULL,
  `PolicyPeriod` varchar(32) NOT NULL,
  `TransactionType` varchar(32) NOT NULL COMMENT 'ENTITLEMENT | DEDUCTION | REVERSAL',
  `Days` decimal(6,2) NOT NULL,
  `TransactionDate` date NOT NULL,
  `Remarks` varchar(300) DEFAULT NULL,
  `CreatedBy` varchar(100) NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_optional_holiday_ledger_Lookup` (`CompanyId`,`EmployeeId`,`PolicyPeriod`),
  KEY `IX_optional_holiday_ledger_EmployeeId` (`EmployeeId`),
  CONSTRAINT `FK_optional_holiday_ledger_executives` FOREIGN KEY (`EmployeeId`) REFERENCES `executives` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `optional_holiday_ledger`
--

LOCK TABLES `optional_holiday_ledger` WRITE;
/*!40000 ALTER TABLE `optional_holiday_ledger` DISABLE KEYS */;
/*!40000 ALTER TABLE `optional_holiday_ledger` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_form_entries`
--

DROP TABLE IF EXISTS `order_form_entries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_form_entries` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. OFE-P-101',
  `OrderFormId` varchar(64) NOT NULL,
  `PublishDate` date NOT NULL,
  `PublicationId` varchar(64) NOT NULL,
  `PublicationName` varchar(200) NOT NULL,
  `EditionId` varchar(64) DEFAULT NULL,
  `EditionName` varchar(160) DEFAULT NULL,
  `PositionId` varchar(64) DEFAULT NULL,
  `PositionName` varchar(160) DEFAULT NULL,
  `LanguageId` varchar(64) DEFAULT NULL,
  `LanguageName` varchar(80) DEFAULT NULL,
  `Material` varchar(200) DEFAULT NULL,
  `Width` decimal(10,2) NOT NULL DEFAULT '0.00',
  `Height` decimal(10,2) NOT NULL DEFAULT '0.00',
  `ClientRate` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ExtraPercentage` decimal(8,2) NOT NULL DEFAULT '0.00',
  `DesignCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ClientValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `PublisherColumnCm` decimal(10,2) NOT NULL DEFAULT '0.00',
  `PublisherRate` decimal(18,2) NOT NULL DEFAULT '0.00',
  `SupplierValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TelecastTime` varchar(16) DEFAULT NULL,
  `Category` varchar(120) DEFAULT NULL,
  `DurationSeconds` decimal(10,2) NOT NULL DEFAULT '0.00',
  `ClientRateBasis` varchar(32) DEFAULT NULL,
  `MediaCompanyDurationSeconds` decimal(10,2) NOT NULL DEFAULT '0.00',
  `MediaCompanyRateBasis` varchar(32) DEFAULT NULL,
  `MediaCompanyRate` decimal(18,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`Id`),
  KEY `IX_order_form_entries_OrderFormId` (`OrderFormId`),
  CONSTRAINT `FK_order_form_entries_order_forms` FOREIGN KEY (`OrderFormId`) REFERENCES `order_forms` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_form_entries`
--

LOCK TABLES `order_form_entries` WRITE;
/*!40000 ALTER TABLE `order_form_entries` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_form_entries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_forms`
--

DROP TABLE IF EXISTS `order_forms`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_forms` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. OF-01',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `OrderNumber` varchar(64) NOT NULL COMMENT 'e.g. BHM-26-27-P-0001',
  `OrderDate` date NOT NULL,
  `MediaType` varchar(20) NOT NULL COMMENT 'Print | Electronic',
  `ClientId` varchar(64) NOT NULL,
  `ClientNameSnapshot` varchar(200) NOT NULL,
  `SupplierAccountId` varchar(64) NOT NULL,
  `SupplierNameSnapshot` varchar(200) NOT NULL,
  `PublicationId` varchar(64) NOT NULL,
  `PublicationNameSnapshot` varchar(200) NOT NULL,
  `ProgrammeId` varchar(64) DEFAULT NULL,
  `ProgrammeNameSnapshot` varchar(200) DEFAULT NULL,
  `ExecutiveId` varchar(64) NOT NULL,
  `ExecutiveNameSnapshot` varchar(150) NOT NULL,
  `Caption` varchar(300) DEFAULT NULL,
  `Scheme` varchar(150) DEFAULT NULL,
  `Request` varchar(200) DEFAULT NULL,
  `Product` varchar(150) DEFAULT NULL,
  `KeyNumber` varchar(100) DEFAULT NULL,
  `Status` varchar(32) NOT NULL DEFAULT 'Draft' COMMENT 'Draft | Confirmed | Partially Released | Released | Cancelled',
  `TotalClientValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TotalSupplierValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `EstimatedMargin` decimal(18,2) NOT NULL DEFAULT '0.00',
  `CancelledAtUtc` datetime(6) DEFAULT NULL,
  `CancellationReason` varchar(500) DEFAULT NULL,
  `CreatedBy` varchar(100) NOT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `RowVersion` varchar(64) NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_order_forms_Number` (`CompanyId`,`FinancialYearId`,`OrderNumber`),
  KEY `IX_order_forms_Scope` (`CompanyId`,`BranchId`,`FinancialYearId`,`OrderDate`),
  KEY `IX_order_forms_Company_Status` (`CompanyId`,`Status`),
  KEY `IX_order_forms_MediaType` (`MediaType`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_forms`
--

LOCK TABLES `order_forms` WRITE;
/*!40000 ALTER TABLE `order_forms` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_forms` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_number_counters`
--

DROP TABLE IF EXISTS `order_number_counters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_number_counters` (
  `CounterKey` varchar(180) NOT NULL COMMENT 'CompanyId::BranchId::FY::MediaType',
  `LastSequence` int NOT NULL DEFAULT '0',
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`CounterKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_number_counters`
--

LOCK TABLES `order_number_counters` WRITE;
/*!40000 ALTER TABLE `order_number_counters` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_number_counters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_release_links`
--

DROP TABLE IF EXISTS `order_release_links`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_release_links` (
  `OrderFormId` varchar(64) NOT NULL,
  `ReleaseOrderId` varchar(64) NOT NULL,
  `SourceOrderEntryId` varchar(64) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`OrderFormId`,`ReleaseOrderId`),
  KEY `IX_order_release_links_ReleaseOrderId` (`ReleaseOrderId`),
  CONSTRAINT `FK_order_release_links_order_forms` FOREIGN KEY (`OrderFormId`) REFERENCES `order_forms` (`Id`) ON DELETE CASCADE,
  CONSTRAINT `FK_order_release_links_release_orders` FOREIGN KEY (`ReleaseOrderId`) REFERENCES `release_orders` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_release_links`
--

LOCK TABLES `order_release_links` WRITE;
/*!40000 ALTER TABLE `order_release_links` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_release_links` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `password_reset_tokens`
--

DROP TABLE IF EXISTS `password_reset_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `password_reset_tokens` (
  `Id` bigint NOT NULL AUTO_INCREMENT,
  `UserId` varchar(64) NOT NULL,
  `TokenHash` varchar(128) NOT NULL,
  `ExpiresAtUtc` datetime(6) NOT NULL,
  `UsedAtUtc` datetime(6) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `RequestedByIp` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_password_reset_tokens_TokenHash` (`TokenHash`),
  KEY `IX_password_reset_tokens_UserId` (`UserId`),
  CONSTRAINT `FK_password_reset_tokens_users` FOREIGN KEY (`UserId`) REFERENCES `users` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `password_reset_tokens`
--

LOCK TABLES `password_reset_tokens` WRITE;
/*!40000 ALTER TABLE `password_reset_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `password_reset_tokens` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payment_allocations`
--

DROP TABLE IF EXISTS `payment_allocations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_allocations` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. PA-01',
  `PaymentId` varchar(64) NOT NULL,
  `BillType` varchar(20) NOT NULL COMMENT 'Print | Electronic',
  `SupplierBillId` varchar(64) NOT NULL,
  `AllocationDate` date NOT NULL,
  `Amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`Id`),
  KEY `IX_payment_allocations_Bill_Date` (`SupplierBillId`,`AllocationDate`),
  KEY `IX_payment_allocations_PaymentId` (`PaymentId`),
  CONSTRAINT `FK_payment_allocations_bank_payments` FOREIGN KEY (`PaymentId`) REFERENCES `bank_payments` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_payment_allocations_supplier_bills` FOREIGN KEY (`SupplierBillId`) REFERENCES `supplier_bills` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payment_allocations`
--

LOCK TABLES `payment_allocations` WRITE;
/*!40000 ALTER TABLE `payment_allocations` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_allocations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payroll_activity`
--

DROP TABLE IF EXISTS `payroll_activity`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payroll_activity` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. PA-1700000',
  `RunId` varchar(64) NOT NULL,
  `Action` varchar(120) NOT NULL,
  `Remarks` varchar(500) DEFAULT NULL,
  `PerformedBy` varchar(100) NOT NULL,
  `PerformedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  KEY `IX_payroll_activity_Run_Date` (`RunId`,`PerformedAtUtc`),
  CONSTRAINT `FK_payroll_activity_batches` FOREIGN KEY (`RunId`) REFERENCES `payroll_batches` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payroll_activity`
--

LOCK TABLES `payroll_activity` WRITE;
/*!40000 ALTER TABLE `payroll_activity` DISABLE KEYS */;
/*!40000 ALTER TABLE `payroll_activity` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payroll_batch_lines`
--

DROP TABLE IF EXISTS `payroll_batch_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payroll_batch_lines` (
  `Id` varchar(64) NOT NULL COMMENT 'Payslip ID',
  `BatchId` varchar(64) NOT NULL,
  `EmployeeId` varchar(64) NOT NULL,
  `DaysInMonth` decimal(6,2) NOT NULL,
  `ActiveDays` decimal(6,2) NOT NULL,
  `PayableDays` decimal(6,2) NOT NULL,
  `UnpaidLeaveDays` decimal(6,2) NOT NULL DEFAULT '0.00',
  `EarningsJson` json NOT NULL,
  `DeductionsJson` json NOT NULL,
  `AdditionalEarnings` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ManualDeductionAdj` decimal(18,2) NOT NULL DEFAULT '0.00',
  `GrossEarnings` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TotalDeductions` decimal(18,2) NOT NULL DEFAULT '0.00',
  `NetPay` decimal(18,2) NOT NULL DEFAULT '0.00',
  `HasAttendanceIssues` tinyint(1) NOT NULL DEFAULT '0',
  `IsNegativeNetPay` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_pbl_Batch_Employee` (`BatchId`,`EmployeeId`),
  KEY `IX_pbl_EmployeeId` (`EmployeeId`),
  CONSTRAINT `FK_pbl_executives` FOREIGN KEY (`EmployeeId`) REFERENCES `executives` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_pbl_payroll_batches` FOREIGN KEY (`BatchId`) REFERENCES `payroll_batches` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payroll_batch_lines`
--

LOCK TABLES `payroll_batch_lines` WRITE;
/*!40000 ALTER TABLE `payroll_batch_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `payroll_batch_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payroll_batches`
--

DROP TABLE IF EXISTS `payroll_batches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payroll_batches` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. PRUN-2612-001',
  `RunNumber` varchar(40) NOT NULL COMMENT 'PR-2612-001',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `DepartmentId` varchar(64) DEFAULT NULL,
  `Year` int NOT NULL,
  `Month` int NOT NULL,
  `PeriodLabel` varchar(40) NOT NULL COMMENT 'e.g. December 2026',
  `ProrationBasis` varchar(32) NOT NULL DEFAULT 'CALENDAR_DAYS' COMMENT 'CALENDAR_DAYS | WORKING_DAYS',
  `Status` varchar(24) NOT NULL DEFAULT 'Calculated' COMMENT 'Calculated | Finalized | Cancelled',
  `PaymentStatus` varchar(64) NOT NULL DEFAULT 'Unpaid',
  `EligibleEmployees` int NOT NULL DEFAULT '0',
  `ConfiguredEmployees` int NOT NULL DEFAULT '0',
  `GrossEarnings` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TotalDeductions` decimal(18,2) NOT NULL DEFAULT '0.00',
  `NetPayable` decimal(18,2) NOT NULL DEFAULT '0.00',
  `IsDemo` tinyint(1) NOT NULL DEFAULT '0',
  `CreatedBy` varchar(100) NOT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `FinalizedBy` varchar(100) DEFAULT NULL,
  `FinalizedAtUtc` datetime(6) DEFAULT NULL,
  `ActivePeriodKey` varchar(128) GENERATED ALWAYS AS ((case when (`Status` <> _utf8mb4'Cancelled') then concat(`CompanyId`,_utf8mb4'::',`BranchId`,_utf8mb4'::',`Year`,_utf8mb4'::',`Month`) else NULL end)) STORED,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_payroll_batches_RunNumber` (`RunNumber`),
  UNIQUE KEY `UQ_payroll_batches_ActivePeriod` (`ActivePeriodKey`),
  KEY `IX_payroll_batches_Scope` (`CompanyId`,`BranchId`,`DepartmentId`),
  CONSTRAINT `FK_payroll_batches_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payroll_batches`
--

LOCK TABLES `payroll_batches` WRITE;
/*!40000 ALTER TABLE `payroll_batches` DISABLE KEYS */;
/*!40000 ALTER TABLE `payroll_batches` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payroll_config`
--

DROP TABLE IF EXISTS `payroll_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payroll_config` (
  `CompanyId` varchar(32) NOT NULL,
  `SalaryModuleEnabled` tinyint(1) NOT NULL DEFAULT '0',
  `DefaultProrationBasis` varchar(32) NOT NULL DEFAULT 'CALENDAR_DAYS' COMMENT 'CALENDAR_DAYS | WORKING_DAYS',
  `WeeklyOffDaysJson` json NOT NULL,
  `LeavePolicyPeriod` varchar(32) NOT NULL COMMENT 'e.g. 2026-2027',
  PRIMARY KEY (`CompanyId`),
  CONSTRAINT `FK_payroll_config_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payroll_config`
--

LOCK TABLES `payroll_config` WRITE;
/*!40000 ALTER TABLE `payroll_config` DISABLE KEYS */;
/*!40000 ALTER TABLE `payroll_config` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payroll_counters`
--

DROP TABLE IF EXISTS `payroll_counters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payroll_counters` (
  `CounterKey` varchar(180) NOT NULL COMMENT 'CompanyId::YYYY-MM',
  `LastSequence` int NOT NULL DEFAULT '0',
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`CounterKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payroll_counters`
--

LOCK TABLES `payroll_counters` WRITE;
/*!40000 ALTER TABLE `payroll_counters` DISABLE KEYS */;
/*!40000 ALTER TABLE `payroll_counters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `permissions`
--

DROP TABLE IF EXISTS `permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissions` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `Key` varchar(100) NOT NULL,
  `Description` varchar(250) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_permissions_Key` (`Key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissions`
--

LOCK TABLES `permissions` WRITE;
/*!40000 ALTER TABLE `permissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `positions`
--

DROP TABLE IF EXISTS `positions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `positions` (
  `Id` varchar(64) NOT NULL COMMENT 'POS-01 | SPT-01',
  `CompanyId` varchar(32) NOT NULL,
  `PublicationId` varchar(64) NOT NULL,
  `Code` varchar(32) NOT NULL COMMENT 'POS-001 | SPT-001',
  `Name` varchar(160) NOT NULL,
  `MediaType` varchar(32) NOT NULL COMMENT 'Print Media | Electronic Media',
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `SupplierId` varchar(64) DEFAULT NULL,
  `Description` varchar(300) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_positions_Company_Publication_Media` (`CompanyId`,`PublicationId`,`MediaType`),
  KEY `IX_positions_SupplierId` (`SupplierId`),
  KEY `FK_positions_publications` (`PublicationId`),
  CONSTRAINT `FK_positions_publications` FOREIGN KEY (`PublicationId`) REFERENCES `publications` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_positions_publishers` FOREIGN KEY (`SupplierId`) REFERENCES `publishers` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `positions`
--

LOCK TABLES `positions` WRITE;
/*!40000 ALTER TABLE `positions` DISABLE KEYS */;
/*!40000 ALTER TABLE `positions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `publications`
--

DROP TABLE IF EXISTS `publications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `publications` (
  `Id` varchar(64) NOT NULL COMMENT 'PUB-01 | CHN-01',
  `CompanyId` varchar(32) NOT NULL,
  `SupplierId` varchar(64) NOT NULL,
  `Code` varchar(32) NOT NULL COMMENT 'PUB-001 | CHN-001',
  `Name` varchar(200) NOT NULL,
  `MediaType` varchar(32) NOT NULL COMMENT 'Print Media | Electronic Media',
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `Description` varchar(300) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_publications_Company_Supplier_Media` (`CompanyId`,`SupplierId`,`MediaType`),
  KEY `FK_publications_publishers` (`SupplierId`),
  CONSTRAINT `FK_publications_publishers` FOREIGN KEY (`SupplierId`) REFERENCES `publishers` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `publications`
--

LOCK TABLES `publications` WRITE;
/*!40000 ALTER TABLE `publications` DISABLE KEYS */;
/*!40000 ALTER TABLE `publications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `publishers`
--

DROP TABLE IF EXISTS `publishers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `publishers` (
  `Id` varchar(64) NOT NULL COMMENT 'SUP-P1 (Print) | SUP-E1 (Electronic)',
  `CompanyId` varchar(32) NOT NULL,
  `Code` varchar(32) NOT NULL COMMENT 'PUBA-001 | MED-001',
  `Name` varchar(200) NOT NULL,
  `MediaType` varchar(32) NOT NULL COMMENT 'Print Media | Electronic Media',
  `Gstin` varchar(20) DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `AccountId` varchar(64) DEFAULT NULL COMMENT 'NEW: FK to accounts.Id added after M10',
  `City` varchar(100) DEFAULT NULL,
  `StateCode` varchar(8) DEFAULT NULL,
  `PanNo` varchar(16) DEFAULT NULL,
  `CreditDays` int DEFAULT '45',
  `ContactPerson` varchar(150) DEFAULT NULL,
  `Mobile` varchar(32) DEFAULT NULL,
  `Email` varchar(200) DEFAULT NULL,
  `Address` varchar(250) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_publishers_Company_Media_Code` (`CompanyId`,`MediaType`,`Code`),
  KEY `IX_publishers_AccountId` (`AccountId`),
  CONSTRAINT `FK_publishers_accounts` FOREIGN KEY (`AccountId`) REFERENCES `accounts` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `publishers`
--

LOCK TABLES `publishers` WRITE;
/*!40000 ALTER TABLE `publishers` DISABLE KEYS */;
/*!40000 ALTER TABLE `publishers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `rate_cards`
--

DROP TABLE IF EXISTS `rate_cards`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `rate_cards` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. RC-001',
  `CompanyId` varchar(32) NOT NULL,
  `MediaType` varchar(20) NOT NULL COMMENT 'Print | Electronic',
  `SupplierId` varchar(64) NOT NULL,
  `PublicationId` varchar(64) NOT NULL,
  `EditionId` varchar(64) DEFAULT NULL,
  `PositionId` varchar(64) DEFAULT NULL,
  `ClientRateBasis` varchar(32) NOT NULL COMMENT 'Per Sq.CM | Per 10 Seconds | Per Spot',
  `DefaultClientRate` decimal(18,2) NOT NULL DEFAULT '0.00',
  `DefaultSupplierRate` decimal(18,2) NOT NULL DEFAULT '0.00',
  `EffectiveFrom` date NOT NULL,
  `EffectiveTo` date DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`Id`),
  KEY `IX_rate_cards_Lookup` (`CompanyId`,`MediaType`,`PublicationId`,`EffectiveFrom`),
  KEY `IX_rate_cards_SupplierId` (`SupplierId`),
  CONSTRAINT `FK_rate_cards_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `rate_cards`
--

LOCK TABLES `rate_cards` WRITE;
/*!40000 ALTER TABLE `rate_cards` DISABLE KEYS */;
/*!40000 ALTER TABLE `rate_cards` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `receipt_allocations`
--

DROP TABLE IF EXISTS `receipt_allocations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `receipt_allocations` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. RA-01',
  `ReceiptId` varchar(64) NOT NULL,
  `ClientBillId` varchar(64) NOT NULL,
  `AllocationDate` date NOT NULL,
  `Amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`Id`),
  KEY `IX_receipt_allocations_Bill_Date` (`ClientBillId`,`AllocationDate`),
  KEY `IX_receipt_allocations_ReceiptId` (`ReceiptId`),
  CONSTRAINT `FK_receipt_allocations_cash_receipts` FOREIGN KEY (`ReceiptId`) REFERENCES `cash_receipts` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_receipt_allocations_client_bills` FOREIGN KEY (`ClientBillId`) REFERENCES `client_bills` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receipt_allocations`
--

LOCK TABLES `receipt_allocations` WRITE;
/*!40000 ALTER TABLE `receipt_allocations` DISABLE KEYS */;
/*!40000 ALTER TABLE `receipt_allocations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `refresh_tokens`
--

DROP TABLE IF EXISTS `refresh_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `refresh_tokens` (
  `Id` bigint NOT NULL AUTO_INCREMENT,
  `UserId` varchar(64) NOT NULL,
  `TokenHash` varchar(128) NOT NULL,
  `FamilyId` varchar(64) NOT NULL,
  `ExpiresAtUtc` datetime(6) NOT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `CreatedByIp` varchar(64) DEFAULT NULL,
  `UserAgent` varchar(512) DEFAULT NULL,
  `RevokedAtUtc` datetime(6) DEFAULT NULL,
  `RevokedByIp` varchar(64) DEFAULT NULL,
  `ReplacedByTokenHash` varchar(128) DEFAULT NULL,
  `RevocationReason` varchar(200) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_refresh_tokens_TokenHash` (`TokenHash`),
  KEY `IX_refresh_tokens_UserId_FamilyId` (`UserId`,`FamilyId`),
  CONSTRAINT `FK_refresh_tokens_users` FOREIGN KEY (`UserId`) REFERENCES `users` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `refresh_tokens`
--

LOCK TABLES `refresh_tokens` WRITE;
/*!40000 ALTER TABLE `refresh_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `refresh_tokens` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `release_order_entries`
--

DROP TABLE IF EXISTS `release_order_entries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `release_order_entries` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. ROE-P-209',
  `ReleaseOrderId` varchar(64) NOT NULL,
  `SourceOrderEntryId` varchar(64) DEFAULT NULL,
  `ExecutionStatus` varchar(32) NOT NULL DEFAULT 'Pending' COMMENT 'Pending | Published | Telecast | Not Telecast | Cancelled',
  `BillingStatus` varchar(32) NOT NULL DEFAULT 'Unbilled' COMMENT 'Unbilled | Not Billed | Billed to Client',
  `ClientBillId` varchar(64) DEFAULT NULL,
  `PublisherBillId` varchar(64) DEFAULT NULL,
  `PublisherBillingStatus` varchar(32) NOT NULL DEFAULT 'Unbilled' COMMENT 'Unbilled | Billed',
  `PublishDate` date DEFAULT NULL,
  `ActualExecutionDate` date DEFAULT NULL COMMENT 'Diary verification date',
  `ActualExecutionTime` varchar(16) DEFAULT NULL COMMENT 'Diary verification telecast time',
  `ActualDurationSeconds` decimal(10,2) DEFAULT NULL COMMENT 'Diary verified spot duration',
  `ExecutionRemarks` varchar(500) DEFAULT NULL COMMENT 'Diary verification remarks',
  `PublicationId` varchar(64) DEFAULT NULL,
  `PublicationName` varchar(200) DEFAULT NULL,
  `EditionId` varchar(64) DEFAULT NULL,
  `EditionName` varchar(160) DEFAULT NULL,
  `PositionId` varchar(64) DEFAULT NULL,
  `PositionName` varchar(160) DEFAULT NULL,
  `LanguageId` varchar(64) DEFAULT NULL,
  `LanguageName` varchar(80) DEFAULT NULL,
  `Material` varchar(200) DEFAULT NULL,
  `Width` decimal(10,2) NOT NULL DEFAULT '0.00',
  `Height` decimal(10,2) NOT NULL DEFAULT '0.00',
  `ClientRate` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ExtraPercentage` decimal(8,2) NOT NULL DEFAULT '0.00',
  `DesignCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ClientValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `SupplierValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `PublisherWidth` decimal(10,2) NOT NULL DEFAULT '0.00',
  `PublisherHeight` decimal(10,2) NOT NULL DEFAULT '0.00',
  `PublisherColumnCm` decimal(10,2) NOT NULL DEFAULT '0.00',
  `PublisherRate` decimal(18,2) NOT NULL DEFAULT '0.00',
  `OriginalClientValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `OriginalPublisherValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TelecastTimeFrom` varchar(16) DEFAULT NULL,
  `TelecastTimeTo` varchar(16) DEFAULT NULL,
  `IsNextDay` tinyint(1) NOT NULL DEFAULT '0',
  `Category` varchar(120) DEFAULT NULL,
  `DurationSeconds` decimal(10,2) NOT NULL DEFAULT '0.00',
  `ClientRateBasis` varchar(32) DEFAULT NULL,
  `MediaCompanyDurationSeconds` decimal(10,2) NOT NULL DEFAULT '0.00',
  `RateBasis` varchar(32) DEFAULT NULL,
  `Rate` decimal(18,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`Id`),
  KEY `IX_release_order_entries_ReleaseOrderId` (`ReleaseOrderId`),
  KEY `IX_release_order_entries_ClientBillId` (`ClientBillId`),
  KEY `IX_release_order_entries_PublisherBillId` (`PublisherBillId`),
  CONSTRAINT `FK_release_order_entries_release_orders` FOREIGN KEY (`ReleaseOrderId`) REFERENCES `release_orders` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `release_order_entries`
--

LOCK TABLES `release_order_entries` WRITE;
/*!40000 ALTER TABLE `release_order_entries` DISABLE KEYS */;
/*!40000 ALTER TABLE `release_order_entries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `release_orders`
--

DROP TABLE IF EXISTS `release_orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `release_orders` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. RO-201',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `ClientId` varchar(64) NOT NULL,
  `ClientName` varchar(200) NOT NULL,
  `SupplierId` varchar(64) DEFAULT NULL,
  `SupplierName` varchar(200) DEFAULT NULL,
  `PublicationId` varchar(64) DEFAULT NULL,
  `PublicationOrChannel` varchar(160) NOT NULL,
  `ProgrammeId` varchar(64) DEFAULT NULL,
  `ProgrammeName` varchar(200) DEFAULT NULL,
  `EditionOrProgramme` varchar(160) NOT NULL,
  `RoNumber` varchar(64) NOT NULL COMMENT 'e.g. BHM-26-27-RO-P-0001',
  `MediaType` varchar(20) NOT NULL COMMENT 'Print | Electronic',
  `SourceType` varchar(20) DEFAULT NULL COMMENT 'ORDER_FORM | DIRECT',
  `SourceOrderId` varchar(64) DEFAULT NULL,
  `SourceOrderNumber` varchar(64) DEFAULT NULL,
  `TransactionDate` date NOT NULL,
  `ScheduleDate` date NOT NULL,
  `TelecastTime` varchar(32) DEFAULT NULL,
  `Amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TotalSupplierValue` decimal(18,2) NOT NULL DEFAULT '0.00',
  `EstimatedMargin` decimal(18,2) NOT NULL DEFAULT '0.00',
  `LifecycleStatus` varchar(32) NOT NULL DEFAULT 'Issued' COMMENT 'Draft | Issued | Cancelled',
  `Status` varchar(32) NOT NULL DEFAULT 'Pending' COMMENT 'Pending | Published | Telecast | Bill to Client | Not Telecast | Cancelled',
  `BilledToClient` tinyint(1) NOT NULL DEFAULT '0',
  `PublisherBillLogged` tinyint(1) NOT NULL DEFAULT '0',
  `ExecutiveId` varchar(64) DEFAULT NULL,
  `ExecutiveName` varchar(150) DEFAULT NULL,
  `Product` varchar(150) DEFAULT NULL,
  `KeyNumber` varchar(100) DEFAULT NULL,
  `Caption` varchar(300) DEFAULT NULL,
  `Scheme` varchar(150) DEFAULT NULL,
  `Request` varchar(200) DEFAULT NULL,
  `SpecialInstructions` varchar(1000) DEFAULT NULL,
  `RoDoneBy` varchar(100) DEFAULT NULL,
  `IssuedAtUtc` datetime(6) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  `CancelledAtUtc` datetime(6) DEFAULT NULL,
  `CancellationReason` varchar(500) DEFAULT NULL,
  `EditReason` varchar(500) DEFAULT NULL,
  `RowVersion` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_release_orders_RoNumber` (`RoNumber`),
  KEY `IX_release_orders_Scope` (`CompanyId`,`BranchId`,`FinancialYearId`,`TransactionDate`),
  KEY `IX_release_orders_ClientId` (`ClientId`),
  CONSTRAINT `FK_release_orders_clients` FOREIGN KEY (`ClientId`) REFERENCES `clients` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `release_orders`
--

LOCK TABLES `release_orders` WRITE;
/*!40000 ALTER TABLE `release_orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `release_orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ro_number_counters`
--

DROP TABLE IF EXISTS `ro_number_counters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ro_number_counters` (
  `CounterKey` varchar(180) NOT NULL COMMENT 'CompanyId::BranchId::FY::MediaType',
  `LastSequence` int NOT NULL DEFAULT '0',
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`CounterKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ro_number_counters`
--

LOCK TABLES `ro_number_counters` WRITE;
/*!40000 ALTER TABLE `ro_number_counters` DISABLE KEYS */;
/*!40000 ALTER TABLE `ro_number_counters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `role_permissions`
--

DROP TABLE IF EXISTS `role_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_permissions` (
  `RoleId` int NOT NULL,
  `PermissionId` int NOT NULL,
  PRIMARY KEY (`RoleId`,`PermissionId`),
  KEY `IX_role_permissions_PermissionId` (`PermissionId`),
  CONSTRAINT `FK_role_permissions_permissions` FOREIGN KEY (`PermissionId`) REFERENCES `permissions` (`Id`) ON DELETE CASCADE,
  CONSTRAINT `FK_role_permissions_roles` FOREIGN KEY (`RoleId`) REFERENCES `roles` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `role_permissions`
--

LOCK TABLES `role_permissions` WRITE;
/*!40000 ALTER TABLE `role_permissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `role_permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `Name` varchar(100) NOT NULL,
  `NormalizedName` varchar(100) NOT NULL,
  `Description` varchar(250) DEFAULT NULL,
  `IsSystemRole` tinyint(1) NOT NULL DEFAULT '1',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_roles_NormalizedName` (`NormalizedName`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `salary_assignments`
--

DROP TABLE IF EXISTS `salary_assignments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `salary_assignments` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. SALA-01',
  `CompanyId` varchar(32) NOT NULL,
  `EmployeeId` varchar(64) NOT NULL,
  `StructureId` varchar(64) NOT NULL,
  `StructureVersion` int NOT NULL,
  `EffectiveFrom` date NOT NULL,
  `ComponentOverridesJson` json DEFAULT NULL,
  `Remarks` varchar(300) DEFAULT NULL,
  `Status` varchar(20) NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Id`),
  KEY `IX_salary_assignments_Company_Emp_Date` (`CompanyId`,`EmployeeId`,`EffectiveFrom`),
  KEY `IX_salary_assignments_EmployeeId` (`EmployeeId`),
  KEY `IX_salary_assignments_StructureId` (`StructureId`),
  CONSTRAINT `FK_salary_assignments_executives` FOREIGN KEY (`EmployeeId`) REFERENCES `executives` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_salary_assignments_structures` FOREIGN KEY (`StructureId`) REFERENCES `salary_structures` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `salary_assignments`
--

LOCK TABLES `salary_assignments` WRITE;
/*!40000 ALTER TABLE `salary_assignments` DISABLE KEYS */;
/*!40000 ALTER TABLE `salary_assignments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `salary_structure_components`
--

DROP TABLE IF EXISTS `salary_structure_components`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `salary_structure_components` (
  `Id` bigint NOT NULL AUTO_INCREMENT,
  `StructureId` varchar(64) NOT NULL,
  `Code` varchar(32) NOT NULL COMMENT 'BASIC | HRA | CONV | SPEC | DED_PF | DED_PT',
  `Name` varchar(120) NOT NULL,
  `Category` varchar(16) NOT NULL COMMENT 'Earning | Deduction',
  `CalculationType` varchar(32) NOT NULL COMMENT 'FIXED | PERCENT_OF_COMPONENT | MANUAL',
  `DefaultAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `Percentage` decimal(8,2) NOT NULL DEFAULT '0.00',
  `BaseComponentCode` varchar(32) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_ssc_Structure_Code` (`StructureId`,`Code`),
  CONSTRAINT `FK_ssc_salary_structures` FOREIGN KEY (`StructureId`) REFERENCES `salary_structures` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `salary_structure_components`
--

LOCK TABLES `salary_structure_components` WRITE;
/*!40000 ALTER TABLE `salary_structure_components` DISABLE KEYS */;
/*!40000 ALTER TABLE `salary_structure_components` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `salary_structures`
--

DROP TABLE IF EXISTS `salary_structures`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `salary_structures` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. SAL-STR-01',
  `CompanyId` varchar(32) NOT NULL,
  `Code` varchar(32) NOT NULL,
  `Name` varchar(160) NOT NULL,
  `Version` int NOT NULL DEFAULT '1',
  `EffectiveFrom` date NOT NULL,
  `EffectiveTo` date DEFAULT NULL,
  `Status` varchar(20) NOT NULL DEFAULT 'Active',
  `IsDemo` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_salary_structures_Company_Code_Version` (`CompanyId`,`Code`,`Version`),
  CONSTRAINT `FK_salary_structures_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `salary_structures`
--

LOCK TABLES `salary_structures` WRITE;
/*!40000 ALTER TABLE `salary_structures` DISABLE KEYS */;
/*!40000 ALTER TABLE `salary_structures` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `states`
--

DROP TABLE IF EXISTS `states`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `states` (
  `Id` varchar(32) NOT NULL COMMENT 'e.g. ST-AP',
  `Code` varchar(16) NOT NULL COMMENT 'e.g. AP',
  `Name` varchar(120) NOT NULL,
  `CountryId` varchar(32) NOT NULL,
  `GstStateCode` varchar(8) DEFAULT NULL COMMENT '2-digit GST state code e.g. 37, 36',
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_states_Country_Code` (`CountryId`,`Code`),
  CONSTRAINT `FK_states_countries` FOREIGN KEY (`CountryId`) REFERENCES `countries` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `states`
--

LOCK TABLES `states` WRITE;
/*!40000 ALTER TABLE `states` DISABLE KEYS */;
/*!40000 ALTER TABLE `states` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_bill_entries`
--

DROP TABLE IF EXISTS `supplier_bill_entries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_bill_entries` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. SBE-PB-101-1',
  `SupplierBillId` varchar(64) NOT NULL,
  `ReleaseOrderId` varchar(64) DEFAULT NULL,
  `ReleaseOrderEntryId` varchar(64) DEFAULT NULL,
  `RoNumber` varchar(64) DEFAULT NULL,
  `SourceOrderId` varchar(64) DEFAULT NULL,
  `ClientId` varchar(64) DEFAULT NULL,
  `MediaType` varchar(20) NOT NULL,
  `PublisherId` varchar(64) DEFAULT NULL,
  `MediaCompanyId` varchar(64) DEFAULT NULL,
  `PublicationSnapshot` varchar(200) DEFAULT NULL,
  `EditionSnapshot` varchar(160) DEFAULT NULL,
  `ChannelSnapshot` varchar(200) DEFAULT NULL,
  `ProgrammeSnapshot` varchar(160) DEFAULT NULL,
  `PositionSnapshot` varchar(160) DEFAULT NULL,
  `ExecutionDate` date DEFAULT NULL,
  `TimeFrom` varchar(16) DEFAULT NULL,
  `TimeTo` varchar(16) DEFAULT NULL,
  `AdvertisementSize` varchar(120) DEFAULT NULL,
  `Duration` decimal(10,2) NOT NULL DEFAULT '0.00',
  `RateBasis` varchar(32) DEFAULT NULL,
  `ExpectedSupplierRate` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ExpectedSupplierCost` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ActualSupplierCost` decimal(18,2) NOT NULL DEFAULT '0.00',
  `CostVariance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `VarianceReason` varchar(300) DEFAULT NULL,
  `ApplicableTaxConfiguration` decimal(8,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`Id`),
  KEY `IX_supplier_bill_entries_SupplierBillId` (`SupplierBillId`),
  KEY `IX_supplier_bill_entries_ReleaseOrderEntryId` (`ReleaseOrderEntryId`),
  CONSTRAINT `FK_supplier_bill_entries_release_order_entries` FOREIGN KEY (`ReleaseOrderEntryId`) REFERENCES `release_order_entries` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_supplier_bill_entries_supplier_bills` FOREIGN KEY (`SupplierBillId`) REFERENCES `supplier_bills` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_bill_entries`
--

LOCK TABLES `supplier_bill_entries` WRITE;
/*!40000 ALTER TABLE `supplier_bill_entries` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_bill_entries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_bill_number_counters`
--

DROP TABLE IF EXISTS `supplier_bill_number_counters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_bill_number_counters` (
  `CounterKey` varchar(180) NOT NULL COMMENT 'CompanyId::BranchCode::FY::SupplierType',
  `LastSequence` int NOT NULL DEFAULT '0',
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`CounterKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_bill_number_counters`
--

LOCK TABLES `supplier_bill_number_counters` WRITE;
/*!40000 ALTER TABLE `supplier_bill_number_counters` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_bill_number_counters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_bills`
--

DROP TABLE IF EXISTS `supplier_bills`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_bills` (
  `Id` varchar(64) NOT NULL COMMENT 'PB-101 | CHB-101',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `SupplierId` varchar(64) DEFAULT NULL,
  `BillNumber` varchar(64) NOT NULL,
  `MediaType` varchar(20) NOT NULL COMMENT 'Print | Electronic',
  `TransactionDate` date NOT NULL,
  `DueDate` date NOT NULL,
  `NetPayable` decimal(18,2) NOT NULL DEFAULT '0.00',
  `LifecycleStatus` varchar(32) NOT NULL DEFAULT 'Recorded' COMMENT 'Draft | Recorded | Approved | Cancelled',
  `Status` varchar(32) NOT NULL DEFAULT 'Recorded',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `SupplierType` varchar(32) DEFAULT NULL COMMENT 'Publisher | Media Company',
  `PublisherId` varchar(64) DEFAULT NULL,
  `MediaCompanyId` varchar(64) DEFAULT NULL,
  `ClientId` varchar(64) DEFAULT NULL,
  `SupplierBillNumber` varchar(64) DEFAULT NULL,
  `SupplierRefNo` varchar(64) DEFAULT NULL,
  `InternalReferenceNumber` varchar(64) DEFAULT NULL COMMENT 'e.g. PB-26-27-0001',
  `BillDate` date DEFAULT NULL,
  `BillReceivedDate` date DEFAULT NULL,
  `SupplierInvoiceFY` varchar(32) DEFAULT NULL,
  `SupplierNameSnapshot` varchar(200) DEFAULT NULL,
  `AddressSnapshot` varchar(500) DEFAULT NULL,
  `Gstin` varchar(20) DEFAULT NULL,
  `SupplierState` varchar(100) DEFAULT NULL,
  `StateCode` varchar(8) DEFAULT NULL,
  `PlaceOfSupply` varchar(120) DEFAULT NULL,
  `ExpectedCost` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ActualGrossAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `CostVariance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TradeDiscountType` varchar(20) DEFAULT NULL,
  `TradeDiscountPct` decimal(8,2) NOT NULL DEFAULT '0.00',
  `TradeDiscountAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `AdditionalDiscountType` varchar(20) DEFAULT NULL,
  `AdditionalDiscountPct` decimal(8,2) NOT NULL DEFAULT '0.00',
  `AdditionalDiscountAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `AdditionalDiscountBase` varchar(32) DEFAULT NULL,
  `BoxAndPostage` decimal(18,2) NOT NULL DEFAULT '0.00',
  `MiscCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `OtherCharges` decimal(18,2) NOT NULL DEFAULT '0.00',
  `BoldTickFlag` varchar(32) DEFAULT NULL,
  `TaxableAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `TaxType` varchar(16) DEFAULT NULL,
  `TaxPct` decimal(8,2) NOT NULL DEFAULT '0.00',
  `TaxAmount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `CgstAmt` decimal(18,2) NOT NULL DEFAULT '0.00',
  `SgstAmt` decimal(18,2) NOT NULL DEFAULT '0.00',
  `IgstAmt` decimal(18,2) NOT NULL DEFAULT '0.00',
  `LegacyCessEnabled` tinyint(1) NOT NULL DEFAULT '0',
  `CessAmt` decimal(18,2) NOT NULL DEFAULT '0.00',
  `RoundOffEnabled` tinyint(1) NOT NULL DEFAULT '1',
  `RoundOff` decimal(18,2) NOT NULL DEFAULT '0.00',
  `SupplierStatedTotal` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ReconciliationDifference` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ReconciliationStatus` varchar(24) DEFAULT NULL COMMENT 'MATCHED | MISMATCHED',
  `ReconciliationReason` varchar(300) DEFAULT NULL,
  `Remarks` varchar(500) DEFAULT NULL,
  `CreatedBy` varchar(100) DEFAULT NULL,
  `RecordedBy` varchar(100) DEFAULT NULL,
  `RecordedAtUtc` datetime(6) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  `CancelledAtUtc` datetime(6) DEFAULT NULL,
  `CancellationReason` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_supplier_bills_BillNumber` (`BillNumber`),
  KEY `IX_supplier_bills_Scope` (`CompanyId`,`BranchId`,`FinancialYearId`,`TransactionDate`),
  KEY `IX_supplier_bills_SupplierId` (`SupplierId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_bills`
--

LOCK TABLES `supplier_bills` WRITE;
/*!40000 ALTER TABLE `supplier_bills` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_bills` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_favorites`
--

DROP TABLE IF EXISTS `user_favorites`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_favorites` (
  `Id` bigint NOT NULL AUTO_INCREMENT,
  `UserId` varchar(64) NOT NULL,
  `Path` varchar(200) NOT NULL,
  `Title` varchar(120) NOT NULL,
  `Module` varchar(64) DEFAULT NULL,
  `Description` varchar(300) DEFAULT NULL,
  `SortOrder` int NOT NULL DEFAULT '0',
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_user_favorites_User_Path` (`UserId`,`Path`),
  KEY `IX_user_favorites_User_Sort` (`UserId`,`SortOrder`),
  CONSTRAINT `FK_user_favorites_users` FOREIGN KEY (`UserId`) REFERENCES `users` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_favorites`
--

LOCK TABLES `user_favorites` WRITE;
/*!40000 ALTER TABLE `user_favorites` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_favorites` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_roles`
--

DROP TABLE IF EXISTS `user_roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_roles` (
  `UserId` varchar(64) NOT NULL,
  `RoleId` int NOT NULL,
  PRIMARY KEY (`UserId`,`RoleId`),
  KEY `IX_user_roles_RoleId` (`RoleId`),
  CONSTRAINT `FK_user_roles_roles` FOREIGN KEY (`RoleId`) REFERENCES `roles` (`Id`) ON DELETE CASCADE,
  CONSTRAINT `FK_user_roles_users` FOREIGN KEY (`UserId`) REFERENCES `users` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_roles`
--

LOCK TABLES `user_roles` WRITE;
/*!40000 ALTER TABLE `user_roles` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. USR-001',
  `Username` varchar(100) NOT NULL,
  `NormalizedUsername` varchar(100) NOT NULL,
  `PasswordHash` varchar(512) NOT NULL,
  `FullName` varchar(150) NOT NULL,
  `Email` varchar(200) NOT NULL,
  `NormalizedEmail` varchar(200) NOT NULL,
  `Department` varchar(150) DEFAULT NULL,
  `AvatarInitials` varchar(8) DEFAULT 'U',
  `DefaultBranch` varchar(100) DEFAULT NULL,
  `AllowedBranchesJson` json DEFAULT NULL,
  `AllowedCompanyIdsJson` json DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  `FailedLoginAttempts` int NOT NULL DEFAULT '0',
  `LockoutEndUtc` datetime(6) DEFAULT NULL,
  `PasswordChangedAtUtc` datetime(6) DEFAULT NULL,
  `LastLoginUtc` datetime(6) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `ConcurrencyStamp` varchar(64) NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_users_NormalizedUsername` (`NormalizedUsername`),
  UNIQUE KEY `UQ_users_NormalizedEmail` (`NormalizedEmail`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `voucher_number_counters`
--

DROP TABLE IF EXISTS `voucher_number_counters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `voucher_number_counters` (
  `CounterKey` varchar(180) NOT NULL COMMENT 'Company::Branch::VoucherType::FY',
  `LastSequence` int NOT NULL DEFAULT '0',
  `UpdatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`CounterKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `voucher_number_counters`
--

LOCK TABLES `voucher_number_counters` WRITE;
/*!40000 ALTER TABLE `voucher_number_counters` DISABLE KEYS */;
/*!40000 ALTER TABLE `voucher_number_counters` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `voucher_rows`
--

DROP TABLE IF EXISTS `voucher_rows`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `voucher_rows` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. VROW-BD-101-1',
  `VoucherId` varchar(64) NOT NULL,
  `AccountId` varchar(64) NOT NULL,
  `AccountName` varchar(200) NOT NULL,
  `Particulars` varchar(500) DEFAULT NULL,
  `Amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `ChequeNumber` varchar(40) DEFAULT NULL,
  `ChequeDate` date DEFAULT NULL,
  `BankName` varchar(120) DEFAULT NULL,
  `SourceModule` varchar(40) DEFAULT NULL COMMENT 'Recovery | Supplier Billing | Accounts',
  `SourceDocumentId` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_voucher_rows_VoucherId` (`VoucherId`),
  KEY `IX_voucher_rows_AccountId` (`AccountId`),
  CONSTRAINT `FK_voucher_rows_accounts` FOREIGN KEY (`AccountId`) REFERENCES `accounts` (`Id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_voucher_rows_vouchers` FOREIGN KEY (`VoucherId`) REFERENCES `vouchers` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `voucher_rows`
--

LOCK TABLES `voucher_rows` WRITE;
/*!40000 ALTER TABLE `voucher_rows` DISABLE KEYS */;
/*!40000 ALTER TABLE `voucher_rows` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vouchers`
--

DROP TABLE IF EXISTS `vouchers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vouchers` (
  `Id` varchar(64) NOT NULL COMMENT 'CR-01 / BP-01 / BD-101 / CP-101',
  `CompanyId` varchar(32) NOT NULL,
  `BranchId` varchar(64) NOT NULL,
  `FinancialYearId` varchar(32) NOT NULL,
  `VoucherType` varchar(32) NOT NULL COMMENT 'Cash Receipt | Cash Payment | Bank Deposit | Bank Payment | Journal | Contra',
  `VoucherNumber` varchar(64) NOT NULL COMMENT 'e.g. BHM/BD/26-27/0001',
  `TransactionDate` date NOT NULL,
  `PrimaryAccountId` varchar(64) NOT NULL,
  `PrimaryAccountName` varchar(200) NOT NULL,
  `PartyAccountId` varchar(64) DEFAULT NULL,
  `PartyName` varchar(200) DEFAULT NULL,
  `ExecutiveId` varchar(64) DEFAULT NULL,
  `DepositType` varchar(32) DEFAULT NULL,
  `PaymentMode` varchar(32) DEFAULT NULL,
  `ReferenceNumber` varchar(100) DEFAULT NULL,
  `Narration` varchar(500) DEFAULT NULL,
  `GrandTotal` decimal(18,2) NOT NULL DEFAULT '0.00',
  `Status` varchar(32) NOT NULL DEFAULT 'Posted' COMMENT 'Draft | Posted | Cancelled | Reversed',
  `RecoveryReceiptId` varchar(64) DEFAULT NULL,
  `SupplierPaymentId` varchar(64) DEFAULT NULL,
  `CreatedBy` varchar(100) DEFAULT NULL,
  `CreatedAtUtc` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `PostedBy` varchar(100) DEFAULT NULL,
  `PostedAtUtc` datetime(6) DEFAULT NULL,
  `UpdatedBy` varchar(100) DEFAULT NULL,
  `UpdatedAtUtc` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_vouchers_Number` (`CompanyId`,`FinancialYearId`,`VoucherNumber`),
  KEY `IX_vouchers_Scope_Type_Date` (`CompanyId`,`BranchId`,`FinancialYearId`,`VoucherType`,`TransactionDate`),
  KEY `IX_vouchers_PrimaryAccountId` (`PrimaryAccountId`),
  CONSTRAINT `FK_vouchers_accounts_primary` FOREIGN KEY (`PrimaryAccountId`) REFERENCES `accounts` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vouchers`
--

LOCK TABLES `vouchers` WRITE;
/*!40000 ALTER TABLE `vouchers` DISABLE KEYS */;
/*!40000 ALTER TABLE `vouchers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary view structure for view `vw_account_trial_balance`
--

DROP TABLE IF EXISTS `vw_account_trial_balance`;
/*!50001 DROP VIEW IF EXISTS `vw_account_trial_balance`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_account_trial_balance` AS SELECT 
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `FinancialYearId`,
 1 AS `AccountId`,
 1 AS `AccountCode`,
 1 AS `AccountName`,
 1 AS `AccountCategory`,
 1 AS `AccountGroupId`,
 1 AS `AccountGroupName`,
 1 AS `FinancialCategory`,
 1 AS `OpeningSigned`,
 1 AS `PeriodDebit`,
 1 AS `PeriodCredit`,
 1 AS `ClosingSigned`,
 1 AS `ClosingDebit`,
 1 AS `ClosingCredit`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_active_rate_cards`
--

DROP TABLE IF EXISTS `vw_active_rate_cards`;
/*!50001 DROP VIEW IF EXISTS `vw_active_rate_cards`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_active_rate_cards` AS SELECT 
 1 AS `RateCardId`,
 1 AS `CompanyId`,
 1 AS `MediaType`,
 1 AS `SupplierId`,
 1 AS `SupplierName`,
 1 AS `PublicationId`,
 1 AS `PublicationName`,
 1 AS `EditionId`,
 1 AS `EditionName`,
 1 AS `PositionId`,
 1 AS `PositionName`,
 1 AS `ClientRateBasis`,
 1 AS `DefaultClientRate`,
 1 AS `DefaultSupplierRate`,
 1 AS `DefaultUnitSpread`,
 1 AS `EffectiveFrom`,
 1 AS `EffectiveTo`,
 1 AS `IsActive`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_brs_status_summary`
--

DROP TABLE IF EXISTS `vw_brs_status_summary`;
/*!50001 DROP VIEW IF EXISTS `vw_brs_status_summary`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_brs_status_summary` AS SELECT 
 1 AS `BrsId`,
 1 AS `CompanyId`,
 1 AS `BankAccountId`,
 1 AS `BankAccountName`,
 1 AS `StatementDate`,
 1 AS `StatementRef`,
 1 AS `Description`,
 1 AS `DebitAmount`,
 1 AS `CreditAmount`,
 1 AS `Status`,
 1 AS `MatchedVoucherId`,
 1 AS `MatchedVoucherNumber`,
 1 AS `MatchedVoucherDate`,
 1 AS `MatchedVoucherAmount`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_client_bill_outstanding`
--

DROP TABLE IF EXISTS `vw_client_bill_outstanding`;
/*!50001 DROP VIEW IF EXISTS `vw_client_bill_outstanding`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_client_bill_outstanding` AS SELECT 
 1 AS `ClientBillId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `BillNumber`,
 1 AS `MediaType`,
 1 AS `ClientId`,
 1 AS `ClientName`,
 1 AS `ReleaseOrderId`,
 1 AS `BillDate`,
 1 AS `DueDate`,
 1 AS `LifecycleStatus`,
 1 AS `Status`,
 1 AS `TaxableValue`,
 1 AS `TaxType`,
 1 AS `TaxPercentage`,
 1 AS `TaxAmount`,
 1 AS `GrandTotal`,
 1 AS `PaidAmount`,
 1 AS `AdjustmentAmount`,
 1 AS `BalanceDue`,
 1 AS `DaysOverdue`,
 1 AS `AgingBucket`,
 1 AS `SettlementStatus`,
 1 AS `IsDummy`,
 1 AS `BillDoneBy`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_client_master_directory`
--

DROP TABLE IF EXISTS `vw_client_master_directory`;
/*!50001 DROP VIEW IF EXISTS `vw_client_master_directory`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_client_master_directory` AS SELECT 
 1 AS `ClientId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `BranchName`,
 1 AS `ClientName`,
 1 AS `City`,
 1 AS `StateId`,
 1 AS `StateName`,
 1 AS `EffectiveStateCode`,
 1 AS `Gstin`,
 1 AS `PanNo`,
 1 AS `HsnSac`,
 1 AS `CreditDays`,
 1 AS `ContactPerson`,
 1 AS `Mobile`,
 1 AS `Email`,
 1 AS `AccountId`,
 1 AS `LedgerAccountCode`,
 1 AS `LedgerTaxType`,
 1 AS `BillToBillAdjustment`,
 1 AS `IsActive`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_client_receivable_summary`
--

DROP TABLE IF EXISTS `vw_client_receivable_summary`;
/*!50001 DROP VIEW IF EXISTS `vw_client_receivable_summary`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_client_receivable_summary` AS SELECT 
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `ClientId`,
 1 AS `ClientName`,
 1 AS `TotalBills`,
 1 AS `OpenBills`,
 1 AS `TotalBilledAmount`,
 1 AS `TotalCollectedAmount`,
 1 AS `TotalAdjustedAmount`,
 1 AS `TotalOutstanding`,
 1 AS `BucketNotDue`,
 1 AS `Bucket0To30`,
 1 AS `Bucket31To60`,
 1 AS `Bucket61To90`,
 1 AS `Bucket90Plus`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_collection_followup_queue`
--

DROP TABLE IF EXISTS `vw_collection_followup_queue`;
/*!50001 DROP VIEW IF EXISTS `vw_collection_followup_queue`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_collection_followup_queue` AS SELECT 
 1 AS `FollowUpId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `FinancialYearId`,
 1 AS `ClientId`,
 1 AS `ClientName`,
 1 AS `FollowUpDate`,
 1 AS `NextFollowUpDate`,
 1 AS `Priority`,
 1 AS `Status`,
 1 AS `FollowUpMethod`,
 1 AS `AssignedUserId`,
 1 AS `AssignedUserName`,
 1 AS `PromisedPaymentDate`,
 1 AS `PromisedPaymentAmount`,
 1 AS `LinkedInvoiceCount`,
 1 AS `LinkedInvoicesPendingAmount`,
 1 AS `ContactPersonSnapshot`,
 1 AS `ContactNumberSnapshot`,
 1 AS `DiscussionNotes`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_company_branch_directory`
--

DROP TABLE IF EXISTS `vw_company_branch_directory`;
/*!50001 DROP VIEW IF EXISTS `vw_company_branch_directory`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_company_branch_directory` AS SELECT 
 1 AS `CompanyId`,
 1 AS `CompanyCode`,
 1 AS `CompanyName`,
 1 AS `CompanyShortName`,
 1 AS `CompanyGstin`,
 1 AS `CompanyPan`,
 1 AS `CompanyStateCode`,
 1 AS `DefaultFinancialYearId`,
 1 AS `CompanyIsActive`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `BranchName`,
 1 AS `BranchType`,
 1 AS `IsHeadOffice`,
 1 AS `IsDefault`,
 1 AS `EffectiveGstin`,
 1 AS `EffectiveStateCode`,
 1 AS `CityName`,
 1 AS `StateName`,
 1 AS `BranchIsActive`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_document_attachment_index`
--

DROP TABLE IF EXISTS `vw_document_attachment_index`;
/*!50001 DROP VIEW IF EXISTS `vw_document_attachment_index`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_document_attachment_index` AS SELECT 
 1 AS `EntityType`,
 1 AS `EntityId`,
 1 AS `LinkedAtUtc`,
 1 AS `AttachmentId`,
 1 AS `CompanyId`,
 1 AS `OriginalFileName`,
 1 AS `Extension`,
 1 AS `MimeType`,
 1 AS `SizeBytes`,
 1 AS `StorageProvider`,
 1 AS `StorageKey`,
 1 AS `Sha256Hash`,
 1 AS `UploadedBy`,
 1 AS `UploadedAtUtc`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_employee_leave_balances`
--

DROP TABLE IF EXISTS `vw_employee_leave_balances`;
/*!50001 DROP VIEW IF EXISTS `vw_employee_leave_balances`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_employee_leave_balances` AS SELECT 
 1 AS `CompanyId`,
 1 AS `EmployeeId`,
 1 AS `EmployeeCode`,
 1 AS `EmployeeName`,
 1 AS `BranchId`,
 1 AS `DepartmentName`,
 1 AS `PolicyPeriod`,
 1 AS `LeaveTypeCode`,
 1 AS `LeaveTypeName`,
 1 AS `CreditedDays`,
 1 AS `UtilizedDays`,
 1 AS `CurrentBalanceDays`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_executive_employee_directory`
--

DROP TABLE IF EXISTS `vw_executive_employee_directory`;
/*!50001 DROP VIEW IF EXISTS `vw_executive_employee_directory`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_executive_employee_directory` AS SELECT 
 1 AS `EmployeeId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `BranchName`,
 1 AS `EmployeeCode`,
 1 AS `EmployeeName`,
 1 AS `Mobile`,
 1 AS `Email`,
 1 AS `DepartmentId`,
 1 AS `DepartmentName`,
 1 AS `DesignationId`,
 1 AS `DesignationName`,
 1 AS `EmploymentType`,
 1 AS `JoiningDate`,
 1 AS `EmploymentEndDate`,
 1 AS `ReportingManagerId`,
 1 AS `ReportingManagerName`,
 1 AS `ShiftId`,
 1 AS `ShiftName`,
 1 AS `ShiftStartTime`,
 1 AS `ShiftEndTime`,
 1 AS `OptionalHolidayEligible`,
 1 AS `IsActive`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_gst_input_register`
--

DROP TABLE IF EXISTS `vw_gst_input_register`;
/*!50001 DROP VIEW IF EXISTS `vw_gst_input_register`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_gst_input_register` AS SELECT 
 1 AS `SupplierBillId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `SupplierInvoiceNumber`,
 1 AS `InternalReferenceNumber`,
 1 AS `InvoiceDate`,
 1 AS `MediaType`,
 1 AS `SupplierType`,
 1 AS `SupplierId`,
 1 AS `SupplierName`,
 1 AS `SupplierGstin`,
 1 AS `StateCode`,
 1 AS `PlaceOfSupply`,
 1 AS `TaxType`,
 1 AS `TaxPct`,
 1 AS `TaxableAmount`,
 1 AS `CgstAmount`,
 1 AS `SgstAmount`,
 1 AS `IgstAmount`,
 1 AS `CessAmount`,
 1 AS `TotalTaxAmount`,
 1 AS `ReconciliationStatus`,
 1 AS `NetPayable`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_gst_output_register`
--

DROP TABLE IF EXISTS `vw_gst_output_register`;
/*!50001 DROP VIEW IF EXISTS `vw_gst_output_register`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_gst_output_register` AS SELECT 
 1 AS `ClientBillId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `BillNumber`,
 1 AS `InvoiceDate`,
 1 AS `MediaType`,
 1 AS `ClientId`,
 1 AS `ClientName`,
 1 AS `ClientGstin`,
 1 AS `StateCode`,
 1 AS `PlaceOfSupply`,
 1 AS `TaxType`,
 1 AS `TaxPercentage`,
 1 AS `TaxableValue`,
 1 AS `CgstRate`,
 1 AS `CgstAmount`,
 1 AS `SgstRate`,
 1 AS `SgstAmount`,
 1 AS `IgstRate`,
 1 AS `IgstAmount`,
 1 AS `TotalTaxAmount`,
 1 AS `RoundOff`,
 1 AS `GrandTotal`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_location_hierarchy`
--

DROP TABLE IF EXISTS `vw_location_hierarchy`;
/*!50001 DROP VIEW IF EXISTS `vw_location_hierarchy`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_location_hierarchy` AS SELECT 
 1 AS `AreaId`,
 1 AS `AreaCode`,
 1 AS `AreaName`,
 1 AS `PinCode`,
 1 AS `CityId`,
 1 AS `CityCode`,
 1 AS `CityName`,
 1 AS `DistrictId`,
 1 AS `DistrictCode`,
 1 AS `DistrictName`,
 1 AS `StateId`,
 1 AS `StateCode`,
 1 AS `StateName`,
 1 AS `GstStateCode`,
 1 AS `CountryId`,
 1 AS `CountryCode`,
 1 AS `CountryName`,
 1 AS `AreaIsActive`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_media_diary_execution`
--

DROP TABLE IF EXISTS `vw_media_diary_execution`;
/*!50001 DROP VIEW IF EXISTS `vw_media_diary_execution`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_media_diary_execution` AS SELECT 
 1 AS `ReleaseOrderEntryId`,
 1 AS `ReleaseOrderId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `RoNumber`,
 1 AS `MediaType`,
 1 AS `RoDate`,
 1 AS `ScheduleDate`,
 1 AS `PublishDate`,
 1 AS `ActualExecutionDate`,
 1 AS `ActualExecutionTime`,
 1 AS `ActualDurationSeconds`,
 1 AS `ExecutionStatus`,
 1 AS `BillingStatus`,
 1 AS `PublisherBillingStatus`,
 1 AS `ClientBillId`,
 1 AS `PublisherBillId`,
 1 AS `ClientId`,
 1 AS `ClientName`,
 1 AS `SupplierId`,
 1 AS `SupplierName`,
 1 AS `PublicationOrChannel`,
 1 AS `EditionOrProgramme`,
 1 AS `PositionName`,
 1 AS `LanguageName`,
 1 AS `Material`,
 1 AS `Width`,
 1 AS `Height`,
 1 AS `ClientRate`,
 1 AS `ExtraPercentage`,
 1 AS `DesignCharges`,
 1 AS `ClientValue`,
 1 AS `SupplierValue`,
 1 AS `EntryMargin`,
 1 AS `TelecastTimeFrom`,
 1 AS `TelecastTimeTo`,
 1 AS `DurationSeconds`,
 1 AS `ExecutionRemarks`,
 1 AS `ExecutiveId`,
 1 AS `ExecutiveName`,
 1 AS `LifecycleStatus`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_order_forms_summary`
--

DROP TABLE IF EXISTS `vw_order_forms_summary`;
/*!50001 DROP VIEW IF EXISTS `vw_order_forms_summary`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_order_forms_summary` AS SELECT 
 1 AS `OrderFormId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `OrderNumber`,
 1 AS `OrderDate`,
 1 AS `MediaType`,
 1 AS `ClientId`,
 1 AS `ClientNameSnapshot`,
 1 AS `SupplierAccountId`,
 1 AS `SupplierNameSnapshot`,
 1 AS `PublicationId`,
 1 AS `PublicationNameSnapshot`,
 1 AS `ProgrammeId`,
 1 AS `ProgrammeNameSnapshot`,
 1 AS `ExecutiveId`,
 1 AS `ExecutiveNameSnapshot`,
 1 AS `Caption`,
 1 AS `Status`,
 1 AS `TotalClientValue`,
 1 AS `TotalSupplierValue`,
 1 AS `EstimatedMargin`,
 1 AS `EstimatedMarginPct`,
 1 AS `EntryCount`,
 1 AS `ReleaseOrderCount`,
 1 AS `CreatedBy`,
 1 AS `CreatedAtUtc`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_payroll_batch_summary`
--

DROP TABLE IF EXISTS `vw_payroll_batch_summary`;
/*!50001 DROP VIEW IF EXISTS `vw_payroll_batch_summary`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_payroll_batch_summary` AS SELECT 
 1 AS `BatchId`,
 1 AS `RunNumber`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `BranchName`,
 1 AS `DepartmentId`,
 1 AS `DepartmentName`,
 1 AS `Year`,
 1 AS `Month`,
 1 AS `PeriodLabel`,
 1 AS `ProrationBasis`,
 1 AS `Status`,
 1 AS `PaymentStatus`,
 1 AS `EligibleEmployees`,
 1 AS `ConfiguredEmployees`,
 1 AS `GrossEarnings`,
 1 AS `TotalDeductions`,
 1 AS `NetPayable`,
 1 AS `PayslipLineCount`,
 1 AS `AttendanceIssueCount`,
 1 AS `NegativeNetPayCount`,
 1 AS `CreatedBy`,
 1 AS `CreatedAtUtc`,
 1 AS `FinalizedBy`,
 1 AS `FinalizedAtUtc`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_release_orders_master`
--

DROP TABLE IF EXISTS `vw_release_orders_master`;
/*!50001 DROP VIEW IF EXISTS `vw_release_orders_master`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_release_orders_master` AS SELECT 
 1 AS `ReleaseOrderId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `RoNumber`,
 1 AS `MediaType`,
 1 AS `SourceType`,
 1 AS `SourceOrderId`,
 1 AS `SourceOrderNumber`,
 1 AS `TransactionDate`,
 1 AS `ScheduleDate`,
 1 AS `ClientId`,
 1 AS `ClientName`,
 1 AS `SupplierId`,
 1 AS `SupplierName`,
 1 AS `PublicationOrChannel`,
 1 AS `EditionOrProgramme`,
 1 AS `ExecutiveId`,
 1 AS `ExecutiveName`,
 1 AS `TotalClientAmount`,
 1 AS `TotalSupplierValue`,
 1 AS `EstimatedMargin`,
 1 AS `LifecycleStatus`,
 1 AS `ExecutionStageStatus`,
 1 AS `BilledToClient`,
 1 AS `PublisherBillLogged`,
 1 AS `TotalEntries`,
 1 AS `ExecutedEntries`,
 1 AS `PendingEntries`,
 1 AS `ClientBilledEntries`,
 1 AS `SupplierBilledEntries`,
 1 AS `CreatedAtUtc`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_supplier_bill_outstanding`
--

DROP TABLE IF EXISTS `vw_supplier_bill_outstanding`;
/*!50001 DROP VIEW IF EXISTS `vw_supplier_bill_outstanding`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_supplier_bill_outstanding` AS SELECT 
 1 AS `SupplierBillId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `BillNumber`,
 1 AS `InternalReferenceNumber`,
 1 AS `MediaType`,
 1 AS `SupplierType`,
 1 AS `SupplierId`,
 1 AS `SupplierName`,
 1 AS `BillDate`,
 1 AS `DueDate`,
 1 AS `LifecycleStatus`,
 1 AS `Status`,
 1 AS `ExpectedCost`,
 1 AS `ActualGrossAmount`,
 1 AS `CostVariance`,
 1 AS `TaxableAmount`,
 1 AS `TaxType`,
 1 AS `TaxAmount`,
 1 AS `NetPayable`,
 1 AS `ReconciliationStatus`,
 1 AS `PaidAmount`,
 1 AS `BalancePayable`,
 1 AS `DaysOverdue`,
 1 AS `AgingBucket`,
 1 AS `SettlementStatus`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_supplier_media_catalog`
--

DROP TABLE IF EXISTS `vw_supplier_media_catalog`;
/*!50001 DROP VIEW IF EXISTS `vw_supplier_media_catalog`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_supplier_media_catalog` AS SELECT 
 1 AS `SupplierId`,
 1 AS `CompanyId`,
 1 AS `SupplierCode`,
 1 AS `SupplierName`,
 1 AS `MediaType`,
 1 AS `SupplierGstin`,
 1 AS `SupplierStateCode`,
 1 AS `CreditDays`,
 1 AS `AccountId`,
 1 AS `PublicationId`,
 1 AS `PublicationCode`,
 1 AS `PublicationName`,
 1 AS `EditionId`,
 1 AS `EditionCode`,
 1 AS `EditionName`,
 1 AS `PositionId`,
 1 AS `PositionCode`,
 1 AS `PositionName`,
 1 AS `SupplierIsActive`,
 1 AS `PublicationIsActive`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_supplier_payable_summary`
--

DROP TABLE IF EXISTS `vw_supplier_payable_summary`;
/*!50001 DROP VIEW IF EXISTS `vw_supplier_payable_summary`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_supplier_payable_summary` AS SELECT 
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `SupplierId`,
 1 AS `SupplierName`,
 1 AS `SupplierType`,
 1 AS `TotalBills`,
 1 AS `OpenBills`,
 1 AS `TotalNetPayable`,
 1 AS `TotalPaidAmount`,
 1 AS `TotalOutstandingPayable`,
 1 AS `TotalCostVariance`,
 1 AS `BucketNotDue`,
 1 AS `Bucket0To30`,
 1 AS `Bucket31To60`,
 1 AS `Bucket61To90`,
 1 AS `Bucket90Plus`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_unbilled_executed_ro_entries`
--

DROP TABLE IF EXISTS `vw_unbilled_executed_ro_entries`;
/*!50001 DROP VIEW IF EXISTS `vw_unbilled_executed_ro_entries`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_unbilled_executed_ro_entries` AS SELECT 
 1 AS `ReleaseOrderEntryId`,
 1 AS `ReleaseOrderId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `RoNumber`,
 1 AS `MediaType`,
 1 AS `RoDate`,
 1 AS `ScheduleDate`,
 1 AS `PublishDate`,
 1 AS `ActualExecutionDate`,
 1 AS `ActualExecutionTime`,
 1 AS `ActualDurationSeconds`,
 1 AS `ExecutionStatus`,
 1 AS `BillingStatus`,
 1 AS `PublisherBillingStatus`,
 1 AS `ClientBillId`,
 1 AS `PublisherBillId`,
 1 AS `ClientId`,
 1 AS `ClientName`,
 1 AS `SupplierId`,
 1 AS `SupplierName`,
 1 AS `PublicationOrChannel`,
 1 AS `EditionOrProgramme`,
 1 AS `PositionName`,
 1 AS `LanguageName`,
 1 AS `Material`,
 1 AS `Width`,
 1 AS `Height`,
 1 AS `ClientRate`,
 1 AS `ExtraPercentage`,
 1 AS `DesignCharges`,
 1 AS `ClientValue`,
 1 AS `SupplierValue`,
 1 AS `EntryMargin`,
 1 AS `TelecastTimeFrom`,
 1 AS `TelecastTimeTo`,
 1 AS `DurationSeconds`,
 1 AS `ExecutionRemarks`,
 1 AS `ExecutiveId`,
 1 AS `ExecutiveName`,
 1 AS `LifecycleStatus`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_unbilled_supplier_ro_entries`
--

DROP TABLE IF EXISTS `vw_unbilled_supplier_ro_entries`;
/*!50001 DROP VIEW IF EXISTS `vw_unbilled_supplier_ro_entries`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_unbilled_supplier_ro_entries` AS SELECT 
 1 AS `ReleaseOrderEntryId`,
 1 AS `ReleaseOrderId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `RoNumber`,
 1 AS `MediaType`,
 1 AS `RoDate`,
 1 AS `ScheduleDate`,
 1 AS `PublishDate`,
 1 AS `ActualExecutionDate`,
 1 AS `ActualExecutionTime`,
 1 AS `ActualDurationSeconds`,
 1 AS `ExecutionStatus`,
 1 AS `BillingStatus`,
 1 AS `PublisherBillingStatus`,
 1 AS `ClientBillId`,
 1 AS `PublisherBillId`,
 1 AS `ClientId`,
 1 AS `ClientName`,
 1 AS `SupplierId`,
 1 AS `SupplierName`,
 1 AS `PublicationOrChannel`,
 1 AS `EditionOrProgramme`,
 1 AS `PositionName`,
 1 AS `LanguageName`,
 1 AS `Material`,
 1 AS `Width`,
 1 AS `Height`,
 1 AS `ClientRate`,
 1 AS `ExtraPercentage`,
 1 AS `DesignCharges`,
 1 AS `ClientValue`,
 1 AS `SupplierValue`,
 1 AS `EntryMargin`,
 1 AS `TelecastTimeFrom`,
 1 AS `TelecastTimeTo`,
 1 AS `DurationSeconds`,
 1 AS `ExecutionRemarks`,
 1 AS `ExecutiveId`,
 1 AS `ExecutiveName`,
 1 AS `LifecycleStatus`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_user_effective_permissions`
--

DROP TABLE IF EXISTS `vw_user_effective_permissions`;
/*!50001 DROP VIEW IF EXISTS `vw_user_effective_permissions`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_user_effective_permissions` AS SELECT 
 1 AS `UserId`,
 1 AS `Username`,
 1 AS `FullName`,
 1 AS `UserIsActive`,
 1 AS `RoleId`,
 1 AS `RoleName`,
 1 AS `PermissionId`,
 1 AS `PermissionKey`,
 1 AS `PermissionDescription`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_user_rbac_summary`
--

DROP TABLE IF EXISTS `vw_user_rbac_summary`;
/*!50001 DROP VIEW IF EXISTS `vw_user_rbac_summary`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_user_rbac_summary` AS SELECT 
 1 AS `UserId`,
 1 AS `Username`,
 1 AS `FullName`,
 1 AS `Email`,
 1 AS `AvatarInitials`,
 1 AS `DefaultBranch`,
 1 AS `AllowedBranchesJson`,
 1 AS `AllowedCompanyIdsJson`,
 1 AS `IsActive`,
 1 AS `FailedLoginAttempts`,
 1 AS `LockoutEndUtc`,
 1 AS `LastLoginUtc`,
 1 AS `AssignedRoles`,
 1 AS `RoleCount`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `vw_voucher_ledger_register`
--

DROP TABLE IF EXISTS `vw_voucher_ledger_register`;
/*!50001 DROP VIEW IF EXISTS `vw_voucher_ledger_register`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_voucher_ledger_register` AS SELECT 
 1 AS `VoucherId`,
 1 AS `CompanyId`,
 1 AS `BranchId`,
 1 AS `BranchCode`,
 1 AS `FinancialYearId`,
 1 AS `VoucherType`,
 1 AS `VoucherNumber`,
 1 AS `TransactionDate`,
 1 AS `PrimaryAccountId`,
 1 AS `PrimaryAccountName`,
 1 AS `PartyAccountId`,
 1 AS `PartyName`,
 1 AS `PaymentMode`,
 1 AS `ReferenceNumber`,
 1 AS `Narration`,
 1 AS `GrandTotal`,
 1 AS `Status`,
 1 AS `VoucherRowCount`,
 1 AS `JournalDrPaise`,
 1 AS `JournalCrPaise`,
 1 AS `IsBalanced`,
 1 AS `PostedBy`,
 1 AS `PostedAtUtc`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `work_shifts`
--

DROP TABLE IF EXISTS `work_shifts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_shifts` (
  `Id` varchar(64) NOT NULL COMMENT 'e.g. SHF-DAY',
  `CompanyId` varchar(32) NOT NULL,
  `Code` varchar(24) NOT NULL,
  `Name` varchar(120) NOT NULL,
  `StartTime` varchar(8) NOT NULL COMMENT 'HH:mm',
  `EndTime` varchar(8) NOT NULL COMMENT 'HH:mm',
  `GraceInMinutes` int NOT NULL DEFAULT '15',
  `GraceOutMinutes` int NOT NULL DEFAULT '10',
  `BreakMinutes` int NOT NULL DEFAULT '60',
  `IsOvernight` tinyint(1) NOT NULL DEFAULT '0',
  `Status` varchar(20) NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Id`),
  UNIQUE KEY `UQ_work_shifts_Company_Code` (`CompanyId`,`Code`),
  CONSTRAINT `FK_work_shifts_companies` FOREIGN KEY (`CompanyId`) REFERENCES `companies` (`Id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_shifts`
--

LOCK TABLES `work_shifts` WRITE;
/*!40000 ALTER TABLE `work_shifts` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_shifts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Final view structure for view `vw_account_trial_balance`
--

/*!50001 DROP VIEW IF EXISTS `vw_account_trial_balance`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_account_trial_balance` AS select `scoped`.`CompanyId` AS `CompanyId`,`scoped`.`BranchId` AS `BranchId`,`scoped`.`FinancialYearId` AS `FinancialYearId`,`a`.`Id` AS `AccountId`,`a`.`Code` AS `AccountCode`,`a`.`Name` AS `AccountName`,`a`.`AccountCategory` AS `AccountCategory`,`ag`.`Id` AS `AccountGroupId`,`ag`.`Name` AS `AccountGroupName`,`ag`.`Category` AS `FinancialCategory`,coalesce(`ob`.`SignedOpening`,0.00) AS `OpeningSigned`,coalesce(`je_sum`.`PeriodDebit`,0.00) AS `PeriodDebit`,coalesce(`je_sum`.`PeriodCredit`,0.00) AS `PeriodCredit`,round(((coalesce(`ob`.`SignedOpening`,0.00) + coalesce(`je_sum`.`PeriodDebit`,0.00)) - coalesce(`je_sum`.`PeriodCredit`,0.00)),2) AS `ClosingSigned`,(case when (((coalesce(`ob`.`SignedOpening`,0.00) + coalesce(`je_sum`.`PeriodDebit`,0.00)) - coalesce(`je_sum`.`PeriodCredit`,0.00)) >= 0) then round(((coalesce(`ob`.`SignedOpening`,0.00) + coalesce(`je_sum`.`PeriodDebit`,0.00)) - coalesce(`je_sum`.`PeriodCredit`,0.00)),2) else 0.00 end) AS `ClosingDebit`,(case when (((coalesce(`ob`.`SignedOpening`,0.00) + coalesce(`je_sum`.`PeriodDebit`,0.00)) - coalesce(`je_sum`.`PeriodCredit`,0.00)) < 0) then abs(round(((coalesce(`ob`.`SignedOpening`,0.00) + coalesce(`je_sum`.`PeriodDebit`,0.00)) - coalesce(`je_sum`.`PeriodCredit`,0.00)),2)) else 0.00 end) AS `ClosingCredit` from (((((select `account_opening_balances`.`CompanyId` AS `CompanyId`,`account_opening_balances`.`BranchId` AS `BranchId`,`account_opening_balances`.`FinancialYearId` AS `FinancialYearId`,`account_opening_balances`.`AccountId` AS `AccountId` from `account_opening_balances` union select `journal_entries`.`CompanyId` AS `CompanyId`,`journal_entries`.`BranchId` AS `BranchId`,`journal_entries`.`FinancialYearId` AS `FinancialYearId`,`journal_entries`.`AccountId` AS `AccountId` from `journal_entries` where (`journal_entries`.`PostingStatus` = 'Posted')) `scoped` join `accounts` `a` on((`a`.`Id` = `scoped`.`AccountId`))) join `account_groups` `ag` on((`ag`.`Id` = `a`.`AccountGroupId`))) left join (select `account_opening_balances`.`CompanyId` AS `CompanyId`,`account_opening_balances`.`BranchId` AS `BranchId`,`account_opening_balances`.`FinancialYearId` AS `FinancialYearId`,`account_opening_balances`.`AccountId` AS `AccountId`,sum((case when (`account_opening_balances`.`DrCr` = 'Dr') then `account_opening_balances`.`OpeningBalance` else -(`account_opening_balances`.`OpeningBalance`) end)) AS `SignedOpening` from `account_opening_balances` group by `account_opening_balances`.`CompanyId`,`account_opening_balances`.`BranchId`,`account_opening_balances`.`FinancialYearId`,`account_opening_balances`.`AccountId`) `ob` on(((`ob`.`CompanyId` = `scoped`.`CompanyId`) and (`ob`.`BranchId` = `scoped`.`BranchId`) and (`ob`.`FinancialYearId` = `scoped`.`FinancialYearId`) and (`ob`.`AccountId` = `scoped`.`AccountId`)))) left join (select `journal_entries`.`CompanyId` AS `CompanyId`,`journal_entries`.`BranchId` AS `BranchId`,`journal_entries`.`FinancialYearId` AS `FinancialYearId`,`journal_entries`.`AccountId` AS `AccountId`,round((sum(`journal_entries`.`DebitPaise`) / 100.00),2) AS `PeriodDebit`,round((sum(`journal_entries`.`CreditPaise`) / 100.00),2) AS `PeriodCredit` from `journal_entries` where (`journal_entries`.`PostingStatus` = 'Posted') group by `journal_entries`.`CompanyId`,`journal_entries`.`BranchId`,`journal_entries`.`FinancialYearId`,`journal_entries`.`AccountId`) `je_sum` on(((`je_sum`.`CompanyId` = `scoped`.`CompanyId`) and (`je_sum`.`BranchId` = `scoped`.`BranchId`) and (`je_sum`.`FinancialYearId` = `scoped`.`FinancialYearId`) and (`je_sum`.`AccountId` = `scoped`.`AccountId`)))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_active_rate_cards`
--

/*!50001 DROP VIEW IF EXISTS `vw_active_rate_cards`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_active_rate_cards` AS select `rc`.`Id` AS `RateCardId`,`rc`.`CompanyId` AS `CompanyId`,`rc`.`MediaType` AS `MediaType`,`rc`.`SupplierId` AS `SupplierId`,`sup`.`Name` AS `SupplierName`,`rc`.`PublicationId` AS `PublicationId`,`pub`.`Name` AS `PublicationName`,`rc`.`EditionId` AS `EditionId`,`ed`.`Name` AS `EditionName`,`rc`.`PositionId` AS `PositionId`,`pos`.`Name` AS `PositionName`,`rc`.`ClientRateBasis` AS `ClientRateBasis`,`rc`.`DefaultClientRate` AS `DefaultClientRate`,`rc`.`DefaultSupplierRate` AS `DefaultSupplierRate`,(`rc`.`DefaultClientRate` - `rc`.`DefaultSupplierRate`) AS `DefaultUnitSpread`,`rc`.`EffectiveFrom` AS `EffectiveFrom`,`rc`.`EffectiveTo` AS `EffectiveTo`,`rc`.`IsActive` AS `IsActive` from ((((`rate_cards` `rc` left join `publishers` `sup` on((`sup`.`Id` = `rc`.`SupplierId`))) left join `publications` `pub` on((`pub`.`Id` = `rc`.`PublicationId`))) left join `editions` `ed` on((`ed`.`Id` = `rc`.`EditionId`))) left join `positions` `pos` on((`pos`.`Id` = `rc`.`PositionId`))) where (`rc`.`IsActive` = 1) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_brs_status_summary`
--

/*!50001 DROP VIEW IF EXISTS `vw_brs_status_summary`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_brs_status_summary` AS select `brs`.`Id` AS `BrsId`,`brs`.`CompanyId` AS `CompanyId`,`brs`.`BankAccountId` AS `BankAccountId`,`a`.`Name` AS `BankAccountName`,`brs`.`StatementDate` AS `StatementDate`,`brs`.`StatementRef` AS `StatementRef`,`brs`.`Description` AS `Description`,`brs`.`DebitAmount` AS `DebitAmount`,`brs`.`CreditAmount` AS `CreditAmount`,`brs`.`Status` AS `Status`,`brs`.`MatchedVoucherId` AS `MatchedVoucherId`,`v`.`VoucherNumber` AS `MatchedVoucherNumber`,`v`.`TransactionDate` AS `MatchedVoucherDate`,`v`.`GrandTotal` AS `MatchedVoucherAmount` from ((`bank_reconciliation_records` `brs` join `accounts` `a` on((`a`.`Id` = `brs`.`BankAccountId`))) left join `vouchers` `v` on((`v`.`Id` = `brs`.`MatchedVoucherId`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_client_bill_outstanding`
--

/*!50001 DROP VIEW IF EXISTS `vw_client_bill_outstanding`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_client_bill_outstanding` AS select `cb`.`Id` AS `ClientBillId`,`cb`.`CompanyId` AS `CompanyId`,`cb`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`cb`.`FinancialYearId` AS `FinancialYearId`,`cb`.`BillNumber` AS `BillNumber`,`cb`.`MediaType` AS `MediaType`,`cb`.`ClientId` AS `ClientId`,`cb`.`ClientName` AS `ClientName`,`cb`.`ReleaseOrderId` AS `ReleaseOrderId`,`cb`.`TransactionDate` AS `BillDate`,`cb`.`DueDate` AS `DueDate`,`cb`.`LifecycleStatus` AS `LifecycleStatus`,`cb`.`Status` AS `Status`,`cb`.`TaxableValue` AS `TaxableValue`,`cb`.`TaxType` AS `TaxType`,`cb`.`TaxPercentage` AS `TaxPercentage`,`cb`.`TaxAmount` AS `TaxAmount`,`cb`.`GrandTotal` AS `GrandTotal`,coalesce(`rcp`.`PaidAmount`,0.00) AS `PaidAmount`,coalesce(`adj`.`NetAdjustmentAmount`,0.00) AS `AdjustmentAmount`,(case when (`cb`.`LifecycleStatus` = 'Cancelled') then 0.00 else greatest(0.00,round(((`cb`.`GrandTotal` - coalesce(`rcp`.`PaidAmount`,0.00)) - coalesce(`adj`.`NetAdjustmentAmount`,0.00)),2)) end) AS `BalanceDue`,(case when (`cb`.`LifecycleStatus` = 'Cancelled') then 0 when (((`cb`.`GrandTotal` - coalesce(`rcp`.`PaidAmount`,0.00)) - coalesce(`adj`.`NetAdjustmentAmount`,0.00)) <= 0.00) then 0 else greatest(0,(to_days(curdate()) - to_days(`cb`.`DueDate`))) end) AS `DaysOverdue`,(case when (`cb`.`LifecycleStatus` = 'Cancelled') then 'Cancelled' when (((`cb`.`GrandTotal` - coalesce(`rcp`.`PaidAmount`,0.00)) - coalesce(`adj`.`NetAdjustmentAmount`,0.00)) <= 0.00) then 'Settled' else `fn_aging_bucket`(`cb`.`DueDate`,curdate()) end) AS `AgingBucket`,(case when (`cb`.`LifecycleStatus` = 'Cancelled') then 'Cancelled' when (((`cb`.`GrandTotal` - coalesce(`rcp`.`PaidAmount`,0.00)) - coalesce(`adj`.`NetAdjustmentAmount`,0.00)) <= 0.00) then 'Paid' when ((coalesce(`rcp`.`PaidAmount`,0.00) + coalesce(`adj`.`NetAdjustmentAmount`,0.00)) > 0.00) then 'Partial' else 'Unpaid' end) AS `SettlementStatus`,`cb`.`IsDummy` AS `IsDummy`,`cb`.`BillDoneBy` AS `BillDoneBy` from (((`client_bills` `cb` left join `branches` `b` on((`b`.`Id` = `cb`.`BranchId`))) left join (select `ra`.`ClientBillId` AS `ClientBillId`,sum(`ra`.`Amount`) AS `PaidAmount` from (`receipt_allocations` `ra` join `cash_receipts` `cr` on((`cr`.`Id` = `ra`.`ReceiptId`))) where (`cr`.`Status` = 'Posted') group by `ra`.`ClientBillId`) `rcp` on((`rcp`.`ClientBillId` = `cb`.`Id`))) left join (select `ca`.`ClientBillId` AS `ClientBillId`,sum((case when (`ca`.`AdjustmentType` in ('Credit Note','Write-Off')) then `ca`.`Amount` when (`ca`.`AdjustmentType` = 'Debit Note') then -(`ca`.`Amount`) else 0.00 end)) AS `NetAdjustmentAmount` from `credit_adjustments` `ca` where ((`ca`.`Status` = 'Active') and (`ca`.`ClientBillId` is not null)) group by `ca`.`ClientBillId`) `adj` on((`adj`.`ClientBillId` = `cb`.`Id`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_client_master_directory`
--

/*!50001 DROP VIEW IF EXISTS `vw_client_master_directory`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_client_master_directory` AS select `cl`.`Id` AS `ClientId`,`cl`.`CompanyId` AS `CompanyId`,`cl`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`b`.`Name` AS `BranchName`,`cl`.`Name` AS `ClientName`,`cl`.`City` AS `City`,`cl`.`StateId` AS `StateId`,`s`.`Name` AS `StateName`,coalesce(`cl`.`StateCode`,`s`.`GstStateCode`) AS `EffectiveStateCode`,`cl`.`Gstin` AS `Gstin`,`cl`.`PanNo` AS `PanNo`,`cl`.`HsnSac` AS `HsnSac`,`cl`.`CreditDays` AS `CreditDays`,`cl`.`ContactPerson` AS `ContactPerson`,`cl`.`Mobile` AS `Mobile`,`cl`.`Email` AS `Email`,`cl`.`AccountId` AS `AccountId`,`a`.`Code` AS `LedgerAccountCode`,`a`.`TaxType` AS `LedgerTaxType`,`a`.`BillToBillAdjustment` AS `BillToBillAdjustment`,`cl`.`IsActive` AS `IsActive` from (((`clients` `cl` left join `branches` `b` on((`b`.`Id` = `cl`.`BranchId`))) left join `states` `s` on((`s`.`Id` = `cl`.`StateId`))) left join `accounts` `a` on((`a`.`Id` = `cl`.`AccountId`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_client_receivable_summary`
--

/*!50001 DROP VIEW IF EXISTS `vw_client_receivable_summary`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_client_receivable_summary` AS select `v`.`CompanyId` AS `CompanyId`,`v`.`BranchId` AS `BranchId`,`v`.`BranchCode` AS `BranchCode`,`v`.`FinancialYearId` AS `FinancialYearId`,`v`.`ClientId` AS `ClientId`,`v`.`ClientName` AS `ClientName`,count(0) AS `TotalBills`,sum((case when (`v`.`BalanceDue` > 0) then 1 else 0 end)) AS `OpenBills`,sum(`v`.`GrandTotal`) AS `TotalBilledAmount`,sum(`v`.`PaidAmount`) AS `TotalCollectedAmount`,sum(`v`.`AdjustmentAmount`) AS `TotalAdjustedAmount`,sum(`v`.`BalanceDue`) AS `TotalOutstanding`,sum((case when (`v`.`AgingBucket` = 'Not Due') then `v`.`BalanceDue` else 0.00 end)) AS `BucketNotDue`,sum((case when (`v`.`AgingBucket` = '0-30 Days') then `v`.`BalanceDue` else 0.00 end)) AS `Bucket0To30`,sum((case when (`v`.`AgingBucket` = '31-60 Days') then `v`.`BalanceDue` else 0.00 end)) AS `Bucket31To60`,sum((case when (`v`.`AgingBucket` = '61-90 Days') then `v`.`BalanceDue` else 0.00 end)) AS `Bucket61To90`,sum((case when (`v`.`AgingBucket` = '90+ Days') then `v`.`BalanceDue` else 0.00 end)) AS `Bucket90Plus` from `vw_client_bill_outstanding` `v` where (`v`.`LifecycleStatus` <> 'Cancelled') group by `v`.`CompanyId`,`v`.`BranchId`,`v`.`BranchCode`,`v`.`FinancialYearId`,`v`.`ClientId`,`v`.`ClientName` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_collection_followup_queue`
--

/*!50001 DROP VIEW IF EXISTS `vw_collection_followup_queue`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_collection_followup_queue` AS select `fu`.`Id` AS `FollowUpId`,`fu`.`CompanyId` AS `CompanyId`,`fu`.`BranchId` AS `BranchId`,`fu`.`FinancialYearId` AS `FinancialYearId`,`fu`.`ClientId` AS `ClientId`,`cl`.`Name` AS `ClientName`,`fu`.`FollowUpDate` AS `FollowUpDate`,`fu`.`NextFollowUpDate` AS `NextFollowUpDate`,`fu`.`Priority` AS `Priority`,`fu`.`Status` AS `Status`,`fu`.`FollowUpMethod` AS `FollowUpMethod`,`fu`.`AssignedUserId` AS `AssignedUserId`,`fu`.`AssignedUserName` AS `AssignedUserName`,`fu`.`PromisedPaymentDate` AS `PromisedPaymentDate`,`fu`.`PromisedPaymentAmount` AS `PromisedPaymentAmount`,count(distinct `cfui`.`ClientBillId`) AS `LinkedInvoiceCount`,coalesce(sum(`v`.`BalanceDue`),0.00) AS `LinkedInvoicesPendingAmount`,`fu`.`ContactPersonSnapshot` AS `ContactPersonSnapshot`,`fu`.`ContactNumberSnapshot` AS `ContactNumberSnapshot`,`fu`.`DiscussionNotes` AS `DiscussionNotes` from (((`collection_follow_ups` `fu` join `clients` `cl` on((`cl`.`Id` = `fu`.`ClientId`))) left join `collection_follow_up_invoices` `cfui` on((`cfui`.`FollowUpId` = `fu`.`Id`))) left join `vw_client_bill_outstanding` `v` on((`v`.`ClientBillId` = `cfui`.`ClientBillId`))) group by `fu`.`Id`,`fu`.`CompanyId`,`fu`.`BranchId`,`fu`.`FinancialYearId`,`fu`.`ClientId`,`cl`.`Name`,`fu`.`FollowUpDate`,`fu`.`NextFollowUpDate`,`fu`.`Priority`,`fu`.`Status`,`fu`.`FollowUpMethod`,`fu`.`AssignedUserId`,`fu`.`AssignedUserName`,`fu`.`PromisedPaymentDate`,`fu`.`PromisedPaymentAmount`,`fu`.`ContactPersonSnapshot`,`fu`.`ContactNumberSnapshot`,`fu`.`DiscussionNotes` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_company_branch_directory`
--

/*!50001 DROP VIEW IF EXISTS `vw_company_branch_directory`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_company_branch_directory` AS select `c`.`Id` AS `CompanyId`,`c`.`Code` AS `CompanyCode`,`c`.`Name` AS `CompanyName`,`c`.`ShortName` AS `CompanyShortName`,`c`.`Gstin` AS `CompanyGstin`,`c`.`Pan` AS `CompanyPan`,`c`.`StateCode` AS `CompanyStateCode`,`c`.`DefaultFinancialYearId` AS `DefaultFinancialYearId`,`c`.`IsActive` AS `CompanyIsActive`,`b`.`Id` AS `BranchId`,`b`.`Code` AS `BranchCode`,`b`.`Name` AS `BranchName`,`b`.`BranchType` AS `BranchType`,`b`.`IsHeadOffice` AS `IsHeadOffice`,`b`.`IsDefault` AS `IsDefault`,coalesce(`b`.`Gstin`,`c`.`Gstin`) AS `EffectiveGstin`,coalesce(`b`.`StateCode`,`c`.`StateCode`) AS `EffectiveStateCode`,`b`.`CityName` AS `CityName`,`b`.`StateName` AS `StateName`,`b`.`IsActive` AS `BranchIsActive` from (`companies` `c` join `branches` `b` on((`b`.`CompanyId` = `c`.`Id`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_document_attachment_index`
--

/*!50001 DROP VIEW IF EXISTS `vw_document_attachment_index`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_document_attachment_index` AS select `al`.`EntityType` AS `EntityType`,`al`.`EntityId` AS `EntityId`,`al`.`LinkedAtUtc` AS `LinkedAtUtc`,`att`.`Id` AS `AttachmentId`,`att`.`CompanyId` AS `CompanyId`,`att`.`OriginalFileName` AS `OriginalFileName`,`att`.`Extension` AS `Extension`,`att`.`MimeType` AS `MimeType`,`att`.`SizeBytes` AS `SizeBytes`,`att`.`StorageProvider` AS `StorageProvider`,`att`.`StorageKey` AS `StorageKey`,`att`.`Sha256Hash` AS `Sha256Hash`,`att`.`UploadedBy` AS `UploadedBy`,`att`.`CreatedAtUtc` AS `UploadedAtUtc` from (`attachment_links` `al` join `attachments` `att` on((`att`.`Id` = `al`.`AttachmentId`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_employee_leave_balances`
--

/*!50001 DROP VIEW IF EXISTS `vw_employee_leave_balances`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_employee_leave_balances` AS select `ll`.`CompanyId` AS `CompanyId`,`ll`.`EmployeeId` AS `EmployeeId`,`e`.`Code` AS `EmployeeCode`,`e`.`Name` AS `EmployeeName`,`e`.`BranchId` AS `BranchId`,`e`.`DepartmentName` AS `DepartmentName`,`ll`.`PolicyPeriod` AS `PolicyPeriod`,`ll`.`LeaveTypeCode` AS `LeaveTypeCode`,`lp`.`LeaveTypeName` AS `LeaveTypeName`,sum((case when ((`ll`.`TransactionType` in ('ACCRUAL','CARRY_FORWARD','REVERSAL')) and (`ll`.`Days` > 0)) then `ll`.`Days` else 0.00 end)) AS `CreditedDays`,sum((case when (`ll`.`Days` < 0) then abs(`ll`.`Days`) else 0.00 end)) AS `UtilizedDays`,sum(`ll`.`Days`) AS `CurrentBalanceDays` from ((`leave_ledger` `ll` join `executives` `e` on((`e`.`Id` = `ll`.`EmployeeId`))) left join `leave_policies` `lp` on(((`lp`.`CompanyId` = `ll`.`CompanyId`) and (`lp`.`LeaveTypeCode` = `ll`.`LeaveTypeCode`) and (`lp`.`PolicyPeriod` = `ll`.`PolicyPeriod`)))) group by `ll`.`CompanyId`,`ll`.`EmployeeId`,`e`.`Code`,`e`.`Name`,`e`.`BranchId`,`e`.`DepartmentName`,`ll`.`PolicyPeriod`,`ll`.`LeaveTypeCode`,`lp`.`LeaveTypeName` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_executive_employee_directory`
--

/*!50001 DROP VIEW IF EXISTS `vw_executive_employee_directory`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_executive_employee_directory` AS select `e`.`Id` AS `EmployeeId`,`e`.`CompanyId` AS `CompanyId`,`e`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`b`.`Name` AS `BranchName`,`e`.`Code` AS `EmployeeCode`,`e`.`Name` AS `EmployeeName`,`e`.`Mobile` AS `Mobile`,`e`.`Email` AS `Email`,`e`.`DepartmentId` AS `DepartmentId`,coalesce(`d`.`Name`,`e`.`DepartmentName`) AS `DepartmentName`,`e`.`DesignationId` AS `DesignationId`,coalesce(`dg`.`Name`,`e`.`Designation`) AS `DesignationName`,`e`.`EmploymentType` AS `EmploymentType`,`e`.`JoiningDate` AS `JoiningDate`,`e`.`EmploymentEndDate` AS `EmploymentEndDate`,`e`.`ReportingManagerId` AS `ReportingManagerId`,`mgr`.`Name` AS `ReportingManagerName`,`e`.`ShiftId` AS `ShiftId`,`ws`.`Name` AS `ShiftName`,`ws`.`StartTime` AS `ShiftStartTime`,`ws`.`EndTime` AS `ShiftEndTime`,`e`.`OptionalHolidayEligible` AS `OptionalHolidayEligible`,`e`.`IsActive` AS `IsActive` from (((((`executives` `e` left join `branches` `b` on((`b`.`Id` = `e`.`BranchId`))) left join `departments` `d` on((`d`.`Id` = `e`.`DepartmentId`))) left join `designations` `dg` on((`dg`.`Id` = `e`.`DesignationId`))) left join `executives` `mgr` on((`mgr`.`Id` = `e`.`ReportingManagerId`))) left join `work_shifts` `ws` on((`ws`.`Id` = `e`.`ShiftId`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_gst_input_register`
--

/*!50001 DROP VIEW IF EXISTS `vw_gst_input_register`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_gst_input_register` AS select `sb`.`Id` AS `SupplierBillId`,`sb`.`CompanyId` AS `CompanyId`,`sb`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`sb`.`FinancialYearId` AS `FinancialYearId`,`sb`.`BillNumber` AS `SupplierInvoiceNumber`,`sb`.`InternalReferenceNumber` AS `InternalReferenceNumber`,`sb`.`TransactionDate` AS `InvoiceDate`,`sb`.`MediaType` AS `MediaType`,`sb`.`SupplierType` AS `SupplierType`,`sb`.`SupplierId` AS `SupplierId`,`sb`.`SupplierNameSnapshot` AS `SupplierName`,`sb`.`Gstin` AS `SupplierGstin`,`sb`.`StateCode` AS `StateCode`,`sb`.`PlaceOfSupply` AS `PlaceOfSupply`,`sb`.`TaxType` AS `TaxType`,`sb`.`TaxPct` AS `TaxPct`,`sb`.`TaxableAmount` AS `TaxableAmount`,`sb`.`CgstAmt` AS `CgstAmount`,`sb`.`SgstAmt` AS `SgstAmount`,`sb`.`IgstAmt` AS `IgstAmount`,`sb`.`CessAmt` AS `CessAmount`,`sb`.`TaxAmount` AS `TotalTaxAmount`,`sb`.`ReconciliationStatus` AS `ReconciliationStatus`,`sb`.`NetPayable` AS `NetPayable` from (`supplier_bills` `sb` left join `branches` `b` on((`b`.`Id` = `sb`.`BranchId`))) where (`sb`.`LifecycleStatus` in ('Recorded','Approved')) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_gst_output_register`
--

/*!50001 DROP VIEW IF EXISTS `vw_gst_output_register`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_gst_output_register` AS select `cb`.`Id` AS `ClientBillId`,`cb`.`CompanyId` AS `CompanyId`,`cb`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`cb`.`FinancialYearId` AS `FinancialYearId`,`cb`.`BillNumber` AS `BillNumber`,`cb`.`TransactionDate` AS `InvoiceDate`,`cb`.`MediaType` AS `MediaType`,`cb`.`ClientId` AS `ClientId`,`cb`.`ClientName` AS `ClientName`,`cb`.`ClientGstinSnapshot` AS `ClientGstin`,`cb`.`StateCode` AS `StateCode`,`cb`.`PlaceOfSupply` AS `PlaceOfSupply`,`cb`.`TaxType` AS `TaxType`,`cb`.`TaxPercentage` AS `TaxPercentage`,`cb`.`TaxableValue` AS `TaxableValue`,`cb`.`CgstRate` AS `CgstRate`,`cb`.`CgstAmount` AS `CgstAmount`,`cb`.`SgstRate` AS `SgstRate`,`cb`.`SgstAmount` AS `SgstAmount`,`cb`.`IgstRate` AS `IgstRate`,`cb`.`IgstAmount` AS `IgstAmount`,`cb`.`TaxAmount` AS `TotalTaxAmount`,`cb`.`RoundOff` AS `RoundOff`,`cb`.`GrandTotal` AS `GrandTotal` from (`client_bills` `cb` left join `branches` `b` on((`b`.`Id` = `cb`.`BranchId`))) where ((`cb`.`LifecycleStatus` = 'Issued') and (`cb`.`IsDummy` = 0)) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_location_hierarchy`
--

/*!50001 DROP VIEW IF EXISTS `vw_location_hierarchy`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_location_hierarchy` AS select `ar`.`Id` AS `AreaId`,`ar`.`Code` AS `AreaCode`,`ar`.`Name` AS `AreaName`,coalesce(`ar`.`PinCode`,`ct`.`PinCode`) AS `PinCode`,`ct`.`Id` AS `CityId`,`ct`.`Code` AS `CityCode`,`ct`.`Name` AS `CityName`,`d`.`Id` AS `DistrictId`,`d`.`Code` AS `DistrictCode`,`d`.`Name` AS `DistrictName`,`s`.`Id` AS `StateId`,`s`.`Code` AS `StateCode`,`s`.`Name` AS `StateName`,`s`.`GstStateCode` AS `GstStateCode`,`co`.`Id` AS `CountryId`,`co`.`Code` AS `CountryCode`,`co`.`Name` AS `CountryName`,`ar`.`IsActive` AS `AreaIsActive` from ((((`areas` `ar` join `cities` `ct` on((`ct`.`Id` = `ar`.`CityId`))) join `districts` `d` on((`d`.`Id` = `ar`.`DistrictId`))) join `states` `s` on((`s`.`Id` = `ar`.`StateId`))) join `countries` `co` on((`co`.`Id` = `ar`.`CountryId`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_media_diary_execution`
--

/*!50001 DROP VIEW IF EXISTS `vw_media_diary_execution`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_media_diary_execution` AS select `roe`.`Id` AS `ReleaseOrderEntryId`,`roe`.`ReleaseOrderId` AS `ReleaseOrderId`,`ro`.`CompanyId` AS `CompanyId`,`ro`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`ro`.`FinancialYearId` AS `FinancialYearId`,`ro`.`RoNumber` AS `RoNumber`,`ro`.`MediaType` AS `MediaType`,`ro`.`TransactionDate` AS `RoDate`,`ro`.`ScheduleDate` AS `ScheduleDate`,`roe`.`PublishDate` AS `PublishDate`,`roe`.`ActualExecutionDate` AS `ActualExecutionDate`,`roe`.`ActualExecutionTime` AS `ActualExecutionTime`,`roe`.`ActualDurationSeconds` AS `ActualDurationSeconds`,`roe`.`ExecutionStatus` AS `ExecutionStatus`,`roe`.`BillingStatus` AS `BillingStatus`,`roe`.`PublisherBillingStatus` AS `PublisherBillingStatus`,`roe`.`ClientBillId` AS `ClientBillId`,`roe`.`PublisherBillId` AS `PublisherBillId`,`ro`.`ClientId` AS `ClientId`,`ro`.`ClientName` AS `ClientName`,`ro`.`SupplierId` AS `SupplierId`,`ro`.`SupplierName` AS `SupplierName`,coalesce(`roe`.`PublicationName`,`ro`.`PublicationOrChannel`) AS `PublicationOrChannel`,coalesce(`roe`.`EditionName`,`ro`.`EditionOrProgramme`) AS `EditionOrProgramme`,`roe`.`PositionName` AS `PositionName`,`roe`.`LanguageName` AS `LanguageName`,`roe`.`Material` AS `Material`,`roe`.`Width` AS `Width`,`roe`.`Height` AS `Height`,`roe`.`ClientRate` AS `ClientRate`,`roe`.`ExtraPercentage` AS `ExtraPercentage`,`roe`.`DesignCharges` AS `DesignCharges`,`roe`.`ClientValue` AS `ClientValue`,`roe`.`SupplierValue` AS `SupplierValue`,(`roe`.`ClientValue` - `roe`.`SupplierValue`) AS `EntryMargin`,`roe`.`TelecastTimeFrom` AS `TelecastTimeFrom`,`roe`.`TelecastTimeTo` AS `TelecastTimeTo`,`roe`.`DurationSeconds` AS `DurationSeconds`,`roe`.`ExecutionRemarks` AS `ExecutionRemarks`,`ro`.`ExecutiveId` AS `ExecutiveId`,`ro`.`ExecutiveName` AS `ExecutiveName`,`ro`.`LifecycleStatus` AS `LifecycleStatus` from ((`release_order_entries` `roe` join `release_orders` `ro` on((`ro`.`Id` = `roe`.`ReleaseOrderId`))) left join `branches` `b` on((`b`.`Id` = `ro`.`BranchId`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_order_forms_summary`
--

/*!50001 DROP VIEW IF EXISTS `vw_order_forms_summary`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_order_forms_summary` AS select `ofm`.`Id` AS `OrderFormId`,`ofm`.`CompanyId` AS `CompanyId`,`ofm`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`ofm`.`FinancialYearId` AS `FinancialYearId`,`ofm`.`OrderNumber` AS `OrderNumber`,`ofm`.`OrderDate` AS `OrderDate`,`ofm`.`MediaType` AS `MediaType`,`ofm`.`ClientId` AS `ClientId`,`ofm`.`ClientNameSnapshot` AS `ClientNameSnapshot`,`ofm`.`SupplierAccountId` AS `SupplierAccountId`,`ofm`.`SupplierNameSnapshot` AS `SupplierNameSnapshot`,`ofm`.`PublicationId` AS `PublicationId`,`ofm`.`PublicationNameSnapshot` AS `PublicationNameSnapshot`,`ofm`.`ProgrammeId` AS `ProgrammeId`,`ofm`.`ProgrammeNameSnapshot` AS `ProgrammeNameSnapshot`,`ofm`.`ExecutiveId` AS `ExecutiveId`,`ofm`.`ExecutiveNameSnapshot` AS `ExecutiveNameSnapshot`,`ofm`.`Caption` AS `Caption`,`ofm`.`Status` AS `Status`,`ofm`.`TotalClientValue` AS `TotalClientValue`,`ofm`.`TotalSupplierValue` AS `TotalSupplierValue`,`ofm`.`EstimatedMargin` AS `EstimatedMargin`,(case when (`ofm`.`TotalClientValue` > 0) then round(((`ofm`.`EstimatedMargin` / `ofm`.`TotalClientValue`) * 100),2) else 0.00 end) AS `EstimatedMarginPct`,count(distinct `ofe`.`Id`) AS `EntryCount`,count(distinct `orl`.`ReleaseOrderId`) AS `ReleaseOrderCount`,`ofm`.`CreatedBy` AS `CreatedBy`,`ofm`.`CreatedAtUtc` AS `CreatedAtUtc` from (((`order_forms` `ofm` left join `branches` `b` on((`b`.`Id` = `ofm`.`BranchId`))) left join `order_form_entries` `ofe` on((`ofe`.`OrderFormId` = `ofm`.`Id`))) left join `order_release_links` `orl` on((`orl`.`OrderFormId` = `ofm`.`Id`))) group by `ofm`.`Id`,`ofm`.`CompanyId`,`ofm`.`BranchId`,`b`.`Code`,`ofm`.`FinancialYearId`,`ofm`.`OrderNumber`,`ofm`.`OrderDate`,`ofm`.`MediaType`,`ofm`.`ClientId`,`ofm`.`ClientNameSnapshot`,`ofm`.`SupplierAccountId`,`ofm`.`SupplierNameSnapshot`,`ofm`.`PublicationId`,`ofm`.`PublicationNameSnapshot`,`ofm`.`ProgrammeId`,`ofm`.`ProgrammeNameSnapshot`,`ofm`.`ExecutiveId`,`ofm`.`ExecutiveNameSnapshot`,`ofm`.`Caption`,`ofm`.`Status`,`ofm`.`TotalClientValue`,`ofm`.`TotalSupplierValue`,`ofm`.`EstimatedMargin`,`ofm`.`CreatedBy`,`ofm`.`CreatedAtUtc` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_payroll_batch_summary`
--

/*!50001 DROP VIEW IF EXISTS `vw_payroll_batch_summary`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_payroll_batch_summary` AS select `pb`.`Id` AS `BatchId`,`pb`.`RunNumber` AS `RunNumber`,`pb`.`CompanyId` AS `CompanyId`,`pb`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`b`.`Name` AS `BranchName`,`pb`.`DepartmentId` AS `DepartmentId`,`d`.`Name` AS `DepartmentName`,`pb`.`Year` AS `Year`,`pb`.`Month` AS `Month`,`pb`.`PeriodLabel` AS `PeriodLabel`,`pb`.`ProrationBasis` AS `ProrationBasis`,`pb`.`Status` AS `Status`,`pb`.`PaymentStatus` AS `PaymentStatus`,`pb`.`EligibleEmployees` AS `EligibleEmployees`,`pb`.`ConfiguredEmployees` AS `ConfiguredEmployees`,`pb`.`GrossEarnings` AS `GrossEarnings`,`pb`.`TotalDeductions` AS `TotalDeductions`,`pb`.`NetPayable` AS `NetPayable`,count(`pbl`.`Id`) AS `PayslipLineCount`,sum((case when (`pbl`.`HasAttendanceIssues` = 1) then 1 else 0 end)) AS `AttendanceIssueCount`,sum((case when (`pbl`.`IsNegativeNetPay` = 1) then 1 else 0 end)) AS `NegativeNetPayCount`,`pb`.`CreatedBy` AS `CreatedBy`,`pb`.`CreatedAtUtc` AS `CreatedAtUtc`,`pb`.`FinalizedBy` AS `FinalizedBy`,`pb`.`FinalizedAtUtc` AS `FinalizedAtUtc` from (((`payroll_batches` `pb` left join `branches` `b` on((`b`.`Id` = `pb`.`BranchId`))) left join `departments` `d` on((`d`.`Id` = `pb`.`DepartmentId`))) left join `payroll_batch_lines` `pbl` on((`pbl`.`BatchId` = `pb`.`Id`))) group by `pb`.`Id`,`pb`.`RunNumber`,`pb`.`CompanyId`,`pb`.`BranchId`,`b`.`Code`,`b`.`Name`,`pb`.`DepartmentId`,`d`.`Name`,`pb`.`Year`,`pb`.`Month`,`pb`.`PeriodLabel`,`pb`.`ProrationBasis`,`pb`.`Status`,`pb`.`PaymentStatus`,`pb`.`EligibleEmployees`,`pb`.`ConfiguredEmployees`,`pb`.`GrossEarnings`,`pb`.`TotalDeductions`,`pb`.`NetPayable`,`pb`.`CreatedBy`,`pb`.`CreatedAtUtc`,`pb`.`FinalizedBy`,`pb`.`FinalizedAtUtc` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_release_orders_master`
--

/*!50001 DROP VIEW IF EXISTS `vw_release_orders_master`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_release_orders_master` AS select `ro`.`Id` AS `ReleaseOrderId`,`ro`.`CompanyId` AS `CompanyId`,`ro`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`ro`.`FinancialYearId` AS `FinancialYearId`,`ro`.`RoNumber` AS `RoNumber`,`ro`.`MediaType` AS `MediaType`,`ro`.`SourceType` AS `SourceType`,`ro`.`SourceOrderId` AS `SourceOrderId`,`ro`.`SourceOrderNumber` AS `SourceOrderNumber`,`ro`.`TransactionDate` AS `TransactionDate`,`ro`.`ScheduleDate` AS `ScheduleDate`,`ro`.`ClientId` AS `ClientId`,`ro`.`ClientName` AS `ClientName`,`ro`.`SupplierId` AS `SupplierId`,`ro`.`SupplierName` AS `SupplierName`,`ro`.`PublicationOrChannel` AS `PublicationOrChannel`,`ro`.`EditionOrProgramme` AS `EditionOrProgramme`,`ro`.`ExecutiveId` AS `ExecutiveId`,`ro`.`ExecutiveName` AS `ExecutiveName`,`ro`.`Amount` AS `TotalClientAmount`,`ro`.`TotalSupplierValue` AS `TotalSupplierValue`,`ro`.`EstimatedMargin` AS `EstimatedMargin`,`ro`.`LifecycleStatus` AS `LifecycleStatus`,`ro`.`Status` AS `ExecutionStageStatus`,`ro`.`BilledToClient` AS `BilledToClient`,`ro`.`PublisherBillLogged` AS `PublisherBillLogged`,count(`roe`.`Id`) AS `TotalEntries`,sum((case when (`roe`.`ExecutionStatus` in ('Published','Telecast')) then 1 else 0 end)) AS `ExecutedEntries`,sum((case when (`roe`.`ExecutionStatus` = 'Pending') then 1 else 0 end)) AS `PendingEntries`,sum((case when (`roe`.`BillingStatus` = 'Billed to Client') then 1 else 0 end)) AS `ClientBilledEntries`,sum((case when (`roe`.`PublisherBillingStatus` = 'Billed') then 1 else 0 end)) AS `SupplierBilledEntries`,`ro`.`CreatedAtUtc` AS `CreatedAtUtc` from ((`release_orders` `ro` left join `branches` `b` on((`b`.`Id` = `ro`.`BranchId`))) left join `release_order_entries` `roe` on((`roe`.`ReleaseOrderId` = `ro`.`Id`))) group by `ro`.`Id`,`ro`.`CompanyId`,`ro`.`BranchId`,`b`.`Code`,`ro`.`FinancialYearId`,`ro`.`RoNumber`,`ro`.`MediaType`,`ro`.`SourceType`,`ro`.`SourceOrderId`,`ro`.`SourceOrderNumber`,`ro`.`TransactionDate`,`ro`.`ScheduleDate`,`ro`.`ClientId`,`ro`.`ClientName`,`ro`.`SupplierId`,`ro`.`SupplierName`,`ro`.`PublicationOrChannel`,`ro`.`EditionOrProgramme`,`ro`.`ExecutiveId`,`ro`.`ExecutiveName`,`ro`.`Amount`,`ro`.`TotalSupplierValue`,`ro`.`EstimatedMargin`,`ro`.`LifecycleStatus`,`ro`.`Status`,`ro`.`BilledToClient`,`ro`.`PublisherBillLogged`,`ro`.`CreatedAtUtc` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_supplier_bill_outstanding`
--

/*!50001 DROP VIEW IF EXISTS `vw_supplier_bill_outstanding`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_supplier_bill_outstanding` AS select `sb`.`Id` AS `SupplierBillId`,`sb`.`CompanyId` AS `CompanyId`,`sb`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`sb`.`FinancialYearId` AS `FinancialYearId`,`sb`.`BillNumber` AS `BillNumber`,`sb`.`InternalReferenceNumber` AS `InternalReferenceNumber`,`sb`.`MediaType` AS `MediaType`,`sb`.`SupplierType` AS `SupplierType`,`sb`.`SupplierId` AS `SupplierId`,`sb`.`SupplierNameSnapshot` AS `SupplierName`,`sb`.`TransactionDate` AS `BillDate`,`sb`.`DueDate` AS `DueDate`,`sb`.`LifecycleStatus` AS `LifecycleStatus`,`sb`.`Status` AS `Status`,`sb`.`ExpectedCost` AS `ExpectedCost`,`sb`.`ActualGrossAmount` AS `ActualGrossAmount`,`sb`.`CostVariance` AS `CostVariance`,`sb`.`TaxableAmount` AS `TaxableAmount`,`sb`.`TaxType` AS `TaxType`,`sb`.`TaxAmount` AS `TaxAmount`,`sb`.`NetPayable` AS `NetPayable`,`sb`.`ReconciliationStatus` AS `ReconciliationStatus`,coalesce(`pay`.`PaidAmount`,0.00) AS `PaidAmount`,(case when (`sb`.`LifecycleStatus` = 'Cancelled') then 0.00 else greatest(0.00,round((`sb`.`NetPayable` - coalesce(`pay`.`PaidAmount`,0.00)),2)) end) AS `BalancePayable`,(case when (`sb`.`LifecycleStatus` = 'Cancelled') then 0 when ((`sb`.`NetPayable` - coalesce(`pay`.`PaidAmount`,0.00)) <= 0.00) then 0 else greatest(0,(to_days(curdate()) - to_days(`sb`.`DueDate`))) end) AS `DaysOverdue`,(case when (`sb`.`LifecycleStatus` = 'Cancelled') then 'Cancelled' when ((`sb`.`NetPayable` - coalesce(`pay`.`PaidAmount`,0.00)) <= 0.00) then 'Settled' else `fn_aging_bucket`(`sb`.`DueDate`,curdate()) end) AS `AgingBucket`,(case when (`sb`.`LifecycleStatus` = 'Cancelled') then 'Cancelled' when ((`sb`.`NetPayable` - coalesce(`pay`.`PaidAmount`,0.00)) <= 0.00) then 'Paid' when (coalesce(`pay`.`PaidAmount`,0.00) > 0.00) then 'Partial' else 'Unpaid' end) AS `SettlementStatus` from ((`supplier_bills` `sb` left join `branches` `b` on((`b`.`Id` = `sb`.`BranchId`))) left join (select `pa`.`SupplierBillId` AS `SupplierBillId`,sum(`pa`.`Amount`) AS `PaidAmount` from (`payment_allocations` `pa` join `bank_payments` `bp` on((`bp`.`Id` = `pa`.`PaymentId`))) where (`bp`.`Status` = 'Posted') group by `pa`.`SupplierBillId`) `pay` on((`pay`.`SupplierBillId` = `sb`.`Id`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_supplier_media_catalog`
--

/*!50001 DROP VIEW IF EXISTS `vw_supplier_media_catalog`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_supplier_media_catalog` AS select `sup`.`Id` AS `SupplierId`,`sup`.`CompanyId` AS `CompanyId`,`sup`.`Code` AS `SupplierCode`,`sup`.`Name` AS `SupplierName`,`sup`.`MediaType` AS `MediaType`,`sup`.`Gstin` AS `SupplierGstin`,`sup`.`StateCode` AS `SupplierStateCode`,`sup`.`CreditDays` AS `CreditDays`,`sup`.`AccountId` AS `AccountId`,`pub`.`Id` AS `PublicationId`,`pub`.`Code` AS `PublicationCode`,`pub`.`Name` AS `PublicationName`,`ed`.`Id` AS `EditionId`,`ed`.`Code` AS `EditionCode`,`ed`.`Name` AS `EditionName`,`pos`.`Id` AS `PositionId`,`pos`.`Code` AS `PositionCode`,`pos`.`Name` AS `PositionName`,`sup`.`IsActive` AS `SupplierIsActive`,`pub`.`IsActive` AS `PublicationIsActive` from (((`publishers` `sup` left join `publications` `pub` on((`pub`.`SupplierId` = `sup`.`Id`))) left join `editions` `ed` on((`ed`.`PublicationId` = `pub`.`Id`))) left join `positions` `pos` on((`pos`.`PublicationId` = `pub`.`Id`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_supplier_payable_summary`
--

/*!50001 DROP VIEW IF EXISTS `vw_supplier_payable_summary`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_supplier_payable_summary` AS select `v`.`CompanyId` AS `CompanyId`,`v`.`BranchId` AS `BranchId`,`v`.`BranchCode` AS `BranchCode`,`v`.`FinancialYearId` AS `FinancialYearId`,`v`.`SupplierId` AS `SupplierId`,`v`.`SupplierName` AS `SupplierName`,`v`.`SupplierType` AS `SupplierType`,count(0) AS `TotalBills`,sum((case when (`v`.`BalancePayable` > 0) then 1 else 0 end)) AS `OpenBills`,sum(`v`.`NetPayable`) AS `TotalNetPayable`,sum(`v`.`PaidAmount`) AS `TotalPaidAmount`,sum(`v`.`BalancePayable`) AS `TotalOutstandingPayable`,sum(`v`.`CostVariance`) AS `TotalCostVariance`,sum((case when (`v`.`AgingBucket` = 'Not Due') then `v`.`BalancePayable` else 0.00 end)) AS `BucketNotDue`,sum((case when (`v`.`AgingBucket` = '0-30 Days') then `v`.`BalancePayable` else 0.00 end)) AS `Bucket0To30`,sum((case when (`v`.`AgingBucket` = '31-60 Days') then `v`.`BalancePayable` else 0.00 end)) AS `Bucket31To60`,sum((case when (`v`.`AgingBucket` = '61-90 Days') then `v`.`BalancePayable` else 0.00 end)) AS `Bucket61To90`,sum((case when (`v`.`AgingBucket` = '90+ Days') then `v`.`BalancePayable` else 0.00 end)) AS `Bucket90Plus` from `vw_supplier_bill_outstanding` `v` where (`v`.`LifecycleStatus` <> 'Cancelled') group by `v`.`CompanyId`,`v`.`BranchId`,`v`.`BranchCode`,`v`.`FinancialYearId`,`v`.`SupplierId`,`v`.`SupplierName`,`v`.`SupplierType` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_unbilled_executed_ro_entries`
--

/*!50001 DROP VIEW IF EXISTS `vw_unbilled_executed_ro_entries`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_unbilled_executed_ro_entries` AS select `vw_media_diary_execution`.`ReleaseOrderEntryId` AS `ReleaseOrderEntryId`,`vw_media_diary_execution`.`ReleaseOrderId` AS `ReleaseOrderId`,`vw_media_diary_execution`.`CompanyId` AS `CompanyId`,`vw_media_diary_execution`.`BranchId` AS `BranchId`,`vw_media_diary_execution`.`BranchCode` AS `BranchCode`,`vw_media_diary_execution`.`FinancialYearId` AS `FinancialYearId`,`vw_media_diary_execution`.`RoNumber` AS `RoNumber`,`vw_media_diary_execution`.`MediaType` AS `MediaType`,`vw_media_diary_execution`.`RoDate` AS `RoDate`,`vw_media_diary_execution`.`ScheduleDate` AS `ScheduleDate`,`vw_media_diary_execution`.`PublishDate` AS `PublishDate`,`vw_media_diary_execution`.`ActualExecutionDate` AS `ActualExecutionDate`,`vw_media_diary_execution`.`ActualExecutionTime` AS `ActualExecutionTime`,`vw_media_diary_execution`.`ActualDurationSeconds` AS `ActualDurationSeconds`,`vw_media_diary_execution`.`ExecutionStatus` AS `ExecutionStatus`,`vw_media_diary_execution`.`BillingStatus` AS `BillingStatus`,`vw_media_diary_execution`.`PublisherBillingStatus` AS `PublisherBillingStatus`,`vw_media_diary_execution`.`ClientBillId` AS `ClientBillId`,`vw_media_diary_execution`.`PublisherBillId` AS `PublisherBillId`,`vw_media_diary_execution`.`ClientId` AS `ClientId`,`vw_media_diary_execution`.`ClientName` AS `ClientName`,`vw_media_diary_execution`.`SupplierId` AS `SupplierId`,`vw_media_diary_execution`.`SupplierName` AS `SupplierName`,`vw_media_diary_execution`.`PublicationOrChannel` AS `PublicationOrChannel`,`vw_media_diary_execution`.`EditionOrProgramme` AS `EditionOrProgramme`,`vw_media_diary_execution`.`PositionName` AS `PositionName`,`vw_media_diary_execution`.`LanguageName` AS `LanguageName`,`vw_media_diary_execution`.`Material` AS `Material`,`vw_media_diary_execution`.`Width` AS `Width`,`vw_media_diary_execution`.`Height` AS `Height`,`vw_media_diary_execution`.`ClientRate` AS `ClientRate`,`vw_media_diary_execution`.`ExtraPercentage` AS `ExtraPercentage`,`vw_media_diary_execution`.`DesignCharges` AS `DesignCharges`,`vw_media_diary_execution`.`ClientValue` AS `ClientValue`,`vw_media_diary_execution`.`SupplierValue` AS `SupplierValue`,`vw_media_diary_execution`.`EntryMargin` AS `EntryMargin`,`vw_media_diary_execution`.`TelecastTimeFrom` AS `TelecastTimeFrom`,`vw_media_diary_execution`.`TelecastTimeTo` AS `TelecastTimeTo`,`vw_media_diary_execution`.`DurationSeconds` AS `DurationSeconds`,`vw_media_diary_execution`.`ExecutionRemarks` AS `ExecutionRemarks`,`vw_media_diary_execution`.`ExecutiveId` AS `ExecutiveId`,`vw_media_diary_execution`.`ExecutiveName` AS `ExecutiveName`,`vw_media_diary_execution`.`LifecycleStatus` AS `LifecycleStatus` from `vw_media_diary_execution` where ((`vw_media_diary_execution`.`LifecycleStatus` <> 'Cancelled') and (`vw_media_diary_execution`.`ExecutionStatus` in ('Published','Telecast')) and (`vw_media_diary_execution`.`BillingStatus` in ('Unbilled','Not Billed'))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_unbilled_supplier_ro_entries`
--

/*!50001 DROP VIEW IF EXISTS `vw_unbilled_supplier_ro_entries`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_unbilled_supplier_ro_entries` AS select `vw_media_diary_execution`.`ReleaseOrderEntryId` AS `ReleaseOrderEntryId`,`vw_media_diary_execution`.`ReleaseOrderId` AS `ReleaseOrderId`,`vw_media_diary_execution`.`CompanyId` AS `CompanyId`,`vw_media_diary_execution`.`BranchId` AS `BranchId`,`vw_media_diary_execution`.`BranchCode` AS `BranchCode`,`vw_media_diary_execution`.`FinancialYearId` AS `FinancialYearId`,`vw_media_diary_execution`.`RoNumber` AS `RoNumber`,`vw_media_diary_execution`.`MediaType` AS `MediaType`,`vw_media_diary_execution`.`RoDate` AS `RoDate`,`vw_media_diary_execution`.`ScheduleDate` AS `ScheduleDate`,`vw_media_diary_execution`.`PublishDate` AS `PublishDate`,`vw_media_diary_execution`.`ActualExecutionDate` AS `ActualExecutionDate`,`vw_media_diary_execution`.`ActualExecutionTime` AS `ActualExecutionTime`,`vw_media_diary_execution`.`ActualDurationSeconds` AS `ActualDurationSeconds`,`vw_media_diary_execution`.`ExecutionStatus` AS `ExecutionStatus`,`vw_media_diary_execution`.`BillingStatus` AS `BillingStatus`,`vw_media_diary_execution`.`PublisherBillingStatus` AS `PublisherBillingStatus`,`vw_media_diary_execution`.`ClientBillId` AS `ClientBillId`,`vw_media_diary_execution`.`PublisherBillId` AS `PublisherBillId`,`vw_media_diary_execution`.`ClientId` AS `ClientId`,`vw_media_diary_execution`.`ClientName` AS `ClientName`,`vw_media_diary_execution`.`SupplierId` AS `SupplierId`,`vw_media_diary_execution`.`SupplierName` AS `SupplierName`,`vw_media_diary_execution`.`PublicationOrChannel` AS `PublicationOrChannel`,`vw_media_diary_execution`.`EditionOrProgramme` AS `EditionOrProgramme`,`vw_media_diary_execution`.`PositionName` AS `PositionName`,`vw_media_diary_execution`.`LanguageName` AS `LanguageName`,`vw_media_diary_execution`.`Material` AS `Material`,`vw_media_diary_execution`.`Width` AS `Width`,`vw_media_diary_execution`.`Height` AS `Height`,`vw_media_diary_execution`.`ClientRate` AS `ClientRate`,`vw_media_diary_execution`.`ExtraPercentage` AS `ExtraPercentage`,`vw_media_diary_execution`.`DesignCharges` AS `DesignCharges`,`vw_media_diary_execution`.`ClientValue` AS `ClientValue`,`vw_media_diary_execution`.`SupplierValue` AS `SupplierValue`,`vw_media_diary_execution`.`EntryMargin` AS `EntryMargin`,`vw_media_diary_execution`.`TelecastTimeFrom` AS `TelecastTimeFrom`,`vw_media_diary_execution`.`TelecastTimeTo` AS `TelecastTimeTo`,`vw_media_diary_execution`.`DurationSeconds` AS `DurationSeconds`,`vw_media_diary_execution`.`ExecutionRemarks` AS `ExecutionRemarks`,`vw_media_diary_execution`.`ExecutiveId` AS `ExecutiveId`,`vw_media_diary_execution`.`ExecutiveName` AS `ExecutiveName`,`vw_media_diary_execution`.`LifecycleStatus` AS `LifecycleStatus` from `vw_media_diary_execution` where ((`vw_media_diary_execution`.`LifecycleStatus` <> 'Cancelled') and (`vw_media_diary_execution`.`ExecutionStatus` <> 'Cancelled') and (`vw_media_diary_execution`.`PublisherBillingStatus` = 'Unbilled')) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_user_effective_permissions`
--

/*!50001 DROP VIEW IF EXISTS `vw_user_effective_permissions`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_user_effective_permissions` AS select distinct `u`.`Id` AS `UserId`,`u`.`Username` AS `Username`,`u`.`FullName` AS `FullName`,`u`.`IsActive` AS `UserIsActive`,`r`.`Id` AS `RoleId`,`r`.`Name` AS `RoleName`,`p`.`Id` AS `PermissionId`,`p`.`Key` AS `PermissionKey`,`p`.`Description` AS `PermissionDescription` from ((((`users` `u` join `user_roles` `ur` on((`ur`.`UserId` = `u`.`Id`))) join `roles` `r` on((`r`.`Id` = `ur`.`RoleId`))) join `role_permissions` `rp` on((`rp`.`RoleId` = `r`.`Id`))) join `permissions` `p` on((`p`.`Id` = `rp`.`PermissionId`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_user_rbac_summary`
--

/*!50001 DROP VIEW IF EXISTS `vw_user_rbac_summary`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_user_rbac_summary` AS select `u`.`Id` AS `UserId`,`u`.`Username` AS `Username`,`u`.`FullName` AS `FullName`,`u`.`Email` AS `Email`,`u`.`AvatarInitials` AS `AvatarInitials`,`u`.`DefaultBranch` AS `DefaultBranch`,`u`.`AllowedBranchesJson` AS `AllowedBranchesJson`,`u`.`AllowedCompanyIdsJson` AS `AllowedCompanyIdsJson`,`u`.`IsActive` AS `IsActive`,`u`.`FailedLoginAttempts` AS `FailedLoginAttempts`,`u`.`LockoutEndUtc` AS `LockoutEndUtc`,`u`.`LastLoginUtc` AS `LastLoginUtc`,group_concat(distinct `r`.`Name` order by `r`.`Name` ASC separator ', ') AS `AssignedRoles`,count(distinct `r`.`Id`) AS `RoleCount` from ((`users` `u` left join `user_roles` `ur` on((`ur`.`UserId` = `u`.`Id`))) left join `roles` `r` on((`r`.`Id` = `ur`.`RoleId`))) group by `u`.`Id`,`u`.`Username`,`u`.`FullName`,`u`.`Email`,`u`.`AvatarInitials`,`u`.`DefaultBranch`,`u`.`AllowedBranchesJson`,`u`.`AllowedCompanyIdsJson`,`u`.`IsActive`,`u`.`FailedLoginAttempts`,`u`.`LockoutEndUtc`,`u`.`LastLoginUtc` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `vw_voucher_ledger_register`
--

/*!50001 DROP VIEW IF EXISTS `vw_voucher_ledger_register`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY INVOKER */
/*!50001 VIEW `vw_voucher_ledger_register` AS select `v`.`Id` AS `VoucherId`,`v`.`CompanyId` AS `CompanyId`,`v`.`BranchId` AS `BranchId`,`b`.`Code` AS `BranchCode`,`v`.`FinancialYearId` AS `FinancialYearId`,`v`.`VoucherType` AS `VoucherType`,`v`.`VoucherNumber` AS `VoucherNumber`,`v`.`TransactionDate` AS `TransactionDate`,`v`.`PrimaryAccountId` AS `PrimaryAccountId`,`v`.`PrimaryAccountName` AS `PrimaryAccountName`,`v`.`PartyAccountId` AS `PartyAccountId`,`v`.`PartyName` AS `PartyName`,`v`.`PaymentMode` AS `PaymentMode`,`v`.`ReferenceNumber` AS `ReferenceNumber`,`v`.`Narration` AS `Narration`,`v`.`GrandTotal` AS `GrandTotal`,`v`.`Status` AS `Status`,count(distinct `vr`.`Id`) AS `VoucherRowCount`,coalesce(`je_agg`.`TotalDrPaise`,0) AS `JournalDrPaise`,coalesce(`je_agg`.`TotalCrPaise`,0) AS `JournalCrPaise`,(case when (coalesce(`je_agg`.`TotalDrPaise`,0) = coalesce(`je_agg`.`TotalCrPaise`,0)) then 1 else 0 end) AS `IsBalanced`,`v`.`PostedBy` AS `PostedBy`,`v`.`PostedAtUtc` AS `PostedAtUtc` from (((`vouchers` `v` left join `branches` `b` on((`b`.`Id` = `v`.`BranchId`))) left join `voucher_rows` `vr` on((`vr`.`VoucherId` = `v`.`Id`))) left join (select `je`.`VoucherId` AS `VoucherId`,sum(`je`.`DebitPaise`) AS `TotalDrPaise`,sum(`je`.`CreditPaise`) AS `TotalCrPaise` from `journal_entries` `je` where ((`je`.`PostingStatus` = 'Posted') and (`je`.`VoucherId` is not null)) group by `je`.`VoucherId`) `je_agg` on((`je_agg`.`VoucherId` = `v`.`Id`))) group by `v`.`Id`,`v`.`CompanyId`,`v`.`BranchId`,`b`.`Code`,`v`.`FinancialYearId`,`v`.`VoucherType`,`v`.`VoucherNumber`,`v`.`TransactionDate`,`v`.`PrimaryAccountId`,`v`.`PrimaryAccountName`,`v`.`PartyAccountId`,`v`.`PartyName`,`v`.`PaymentMode`,`v`.`ReferenceNumber`,`v`.`Narration`,`v`.`GrandTotal`,`v`.`Status`,`je_agg`.`TotalDrPaise`,`je_agg`.`TotalCrPaise`,`v`.`PostedBy`,`v`.`PostedAtUtc` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-28 14:00:37

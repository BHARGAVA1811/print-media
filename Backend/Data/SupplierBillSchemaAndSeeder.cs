using Microsoft.EntityFrameworkCore;

namespace Printmedia.Data;

public static class SupplierBillSchemaAndSeeder
{
    private const string CreateBillEntriesTableSql = """
        CREATE TABLE IF NOT EXISTS `supplier_bill_entries` (
            `Id` varchar(64) NOT NULL,
            `SupplierBillId` varchar(64) NOT NULL,
            `ReleaseOrderEntryId` varchar(64) NOT NULL,
            `ReleaseOrderId` varchar(64) NOT NULL,
            `ReleaseOrderNumber` varchar(64) NOT NULL,
            `RoDate` date NULL,
            `SourceOrderId` varchar(64) NULL,
            `SourceOrderNumber` varchar(64) NULL,
            `ClientId` varchar(64) NULL,
            `ClientName` varchar(200) NULL,
            `MediaType` varchar(20) NOT NULL DEFAULT 'Print',
            `PublisherId` varchar(64) NULL,
            `MediaCompanyId` varchar(64) NULL,
            `PublicationId` varchar(64) NULL,
            `ChannelId` varchar(64) NULL,
            `PublicationSnapshot` varchar(200) NULL,
            `EditionSnapshot` varchar(200) NULL,
            `ChannelSnapshot` varchar(200) NULL,
            `ProgrammeSnapshot` varchar(200) NULL,
            `PositionSnapshot` varchar(160) NULL,
            `ExecutionDate` date NULL,
            `TimeFrom` varchar(16) NULL,
            `TimeTo` varchar(16) NULL,
            `IsNextDay` tinyint(1) NOT NULL DEFAULT 0,
            `AdvertisementSize` varchar(120) NULL,
            `Duration` decimal(10,2) NOT NULL DEFAULT 0.00,
            `RateBasis` varchar(32) NULL,
            `ExpectedSupplierRate` decimal(18,2) NOT NULL DEFAULT 0.00,
            `ExpectedSupplierCost` decimal(18,2) NOT NULL DEFAULT 0.00,
            `ActualSupplierCost` decimal(18,2) NOT NULL DEFAULT 0.00,
            `CostVariance` decimal(18,2) NOT NULL DEFAULT 0.00,
            `VarianceReason` varchar(500) NULL,
            `ExecutionStatus` varchar(32) NOT NULL DEFAULT 'Published',
            `TaxRate` decimal(8,2) NULL,
            `TaxTreatment` varchar(64) NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_supplier_bill_entries_SupplierBillId` (`SupplierBillId`),
            KEY `IX_supplier_bill_entries_ReleaseOrderEntryId` (`ReleaseOrderEntryId`),
            CONSTRAINT `FK_supplier_bill_entries_supplier_bills_SupplierBillId` FOREIGN KEY (`SupplierBillId`) REFERENCES `supplier_bills` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """;

    private const string CreateBillCounterTableSql = """
        CREATE TABLE IF NOT EXISTS `supplier_bill_number_counters` (
            `CounterKey` varchar(180) NOT NULL,
            `LastSequence` int NOT NULL DEFAULT 0,
            `UpdatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`CounterKey`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """;

    private const string CreateBillAttachmentsTableSql = """
        CREATE TABLE IF NOT EXISTS `supplier_bill_attachments` (
            `Id` varchar(64) NOT NULL,
            `CompanyId` varchar(32) NULL,
            `FileName` varchar(255) NOT NULL,
            `StoredFileName` varchar(120) NOT NULL,
            `ContentType` varchar(100) NOT NULL,
            `Extension` varchar(16) NOT NULL,
            `SizeBytes` bigint NOT NULL DEFAULT 0,
            `UploadedBy` varchar(100) NULL,
            `UploadedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """;

    private static readonly (string Table, string Column, string AlterSql)[] ColumnMigrations =
    [
        ("supplier_bills", "SupplierInvoiceFinancialYear", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierInvoiceFinancialYear` varchar(32) NULL;"),
        ("supplier_bills", "SupplierType", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierType` varchar(32) NULL;"),
        ("supplier_bills", "PublisherId", "ALTER TABLE `supplier_bills` ADD COLUMN `PublisherId` varchar(64) NULL;"),
        ("supplier_bills", "MediaCompanyId", "ALTER TABLE `supplier_bills` ADD COLUMN `MediaCompanyId` varchar(64) NULL;"),
        ("supplier_bills", "ClientId", "ALTER TABLE `supplier_bills` ADD COLUMN `ClientId` varchar(64) NULL;"),
        ("supplier_bills", "SupplierBillNumber", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierBillNumber` varchar(80) NULL;"),
        ("supplier_bills", "SupplierReferenceNumber", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierReferenceNumber` varchar(80) NULL;"),
        ("supplier_bills", "InternalReferenceNumber", "ALTER TABLE `supplier_bills` ADD COLUMN `InternalReferenceNumber` varchar(64) NULL;"),
        ("supplier_bills", "BillReceivedDate", "ALTER TABLE `supplier_bills` ADD COLUMN `BillReceivedDate` date NULL;"),
        ("supplier_bills", "SupplierNameSnapshot", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierNameSnapshot` varchar(200) NULL;"),
        ("supplier_bills", "SupplierAddressSnapshot", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierAddressSnapshot` varchar(500) NULL;"),
        ("supplier_bills", "SupplierGstinSnapshot", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierGstinSnapshot` varchar(20) NULL;"),
        ("supplier_bills", "SupplierState", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierState` varchar(120) NULL;"),
        ("supplier_bills", "StateCode", "ALTER TABLE `supplier_bills` ADD COLUMN `StateCode` varchar(16) NULL;"),
        ("supplier_bills", "PlaceOfSupply", "ALTER TABLE `supplier_bills` ADD COLUMN `PlaceOfSupply` varchar(150) NULL;"),
        ("supplier_bills", "ExpectedCost", "ALTER TABLE `supplier_bills` ADD COLUMN `ExpectedCost` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "ActualGrossAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `ActualGrossAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "CostVariance", "ALTER TABLE `supplier_bills` ADD COLUMN `CostVariance` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "TradeDiscountType", "ALTER TABLE `supplier_bills` ADD COLUMN `TradeDiscountType` varchar(20) NOT NULL DEFAULT 'NONE';"),
        ("supplier_bills", "TradeDiscountPercentage", "ALTER TABLE `supplier_bills` ADD COLUMN `TradeDiscountPercentage` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "TradeDiscountAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `TradeDiscountAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "AdditionalDiscountType", "ALTER TABLE `supplier_bills` ADD COLUMN `AdditionalDiscountType` varchar(20) NOT NULL DEFAULT 'NONE';"),
        ("supplier_bills", "AdditionalDiscountPercentage", "ALTER TABLE `supplier_bills` ADD COLUMN `AdditionalDiscountPercentage` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "AdditionalDiscountAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `AdditionalDiscountAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "AddlDiscountBase", "ALTER TABLE `supplier_bills` ADD COLUMN `AddlDiscountBase` varchar(20) NOT NULL DEFAULT 'AFTER_TRADE';"),
        ("supplier_bills", "DiscountAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `DiscountAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "BoxAndPostage", "ALTER TABLE `supplier_bills` ADD COLUMN `BoxAndPostage` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "MiscellaneousCharges", "ALTER TABLE `supplier_bills` ADD COLUMN `MiscellaneousCharges` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "OtherCharges", "ALTER TABLE `supplier_bills` ADD COLUMN `OtherCharges` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "BoldTickFlag", "ALTER TABLE `supplier_bills` ADD COLUMN `BoldTickFlag` varchar(32) NULL;"),
        ("supplier_bills", "TaxableAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `TaxableAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "TaxType", "ALTER TABLE `supplier_bills` ADD COLUMN `TaxType` varchar(20) NOT NULL DEFAULT 'GST';"),
        ("supplier_bills", "TaxPercentage", "ALTER TABLE `supplier_bills` ADD COLUMN `TaxPercentage` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "CgstRate", "ALTER TABLE `supplier_bills` ADD COLUMN `CgstRate` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "SgstRate", "ALTER TABLE `supplier_bills` ADD COLUMN `SgstRate` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "IgstRate", "ALTER TABLE `supplier_bills` ADD COLUMN `IgstRate` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "CgstAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `CgstAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "SgstAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `SgstAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "IgstAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `IgstAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "TaxAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `TaxAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "LegacyCessEnabled", "ALTER TABLE `supplier_bills` ADD COLUMN `LegacyCessEnabled` tinyint(1) NOT NULL DEFAULT 0;"),
        ("supplier_bills", "LegacyCessRate", "ALTER TABLE `supplier_bills` ADD COLUMN `LegacyCessRate` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "LegacyCessAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `LegacyCessAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "RoundOffEnabled", "ALTER TABLE `supplier_bills` ADD COLUMN `RoundOffEnabled` tinyint(1) NOT NULL DEFAULT 1;"),
        ("supplier_bills", "RoundOff", "ALTER TABLE `supplier_bills` ADD COLUMN `RoundOff` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "SupplierInvoiceStatedTotal", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierInvoiceStatedTotal` decimal(18,2) NULL;"),
        ("supplier_bills", "SupplierStatedTaxAmount", "ALTER TABLE `supplier_bills` ADD COLUMN `SupplierStatedTaxAmount` decimal(18,2) NULL;"),
        ("supplier_bills", "ReconciliationDifference", "ALTER TABLE `supplier_bills` ADD COLUMN `ReconciliationDifference` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("supplier_bills", "ReconciliationStatus", "ALTER TABLE `supplier_bills` ADD COLUMN `ReconciliationStatus` varchar(32) NOT NULL DEFAULT 'NOT_ENTERED';"),
        ("supplier_bills", "ReconciliationReason", "ALTER TABLE `supplier_bills` ADD COLUMN `ReconciliationReason` varchar(500) NULL;"),
        ("supplier_bills", "AttachmentIdsJson", "ALTER TABLE `supplier_bills` ADD COLUMN `AttachmentIdsJson` json NULL;"),
        ("supplier_bills", "Remarks", "ALTER TABLE `supplier_bills` ADD COLUMN `Remarks` varchar(1000) NULL;"),
        ("supplier_bills", "CreatedBy", "ALTER TABLE `supplier_bills` ADD COLUMN `CreatedBy` varchar(100) NULL;"),
        ("supplier_bills", "RecordedBy", "ALTER TABLE `supplier_bills` ADD COLUMN `RecordedBy` varchar(100) NULL;"),
        ("supplier_bills", "RecordedAtUtc", "ALTER TABLE `supplier_bills` ADD COLUMN `RecordedAtUtc` datetime(6) NULL;"),
        ("supplier_bills", "UpdatedAtUtc", "ALTER TABLE `supplier_bills` ADD COLUMN `UpdatedAtUtc` datetime(6) NULL;"),
        ("supplier_bills", "CancelledAtUtc", "ALTER TABLE `supplier_bills` ADD COLUMN `CancelledAtUtc` datetime(6) NULL;"),
        ("supplier_bills", "CancellationReason", "ALTER TABLE `supplier_bills` ADD COLUMN `CancellationReason` varchar(500) NULL;"),
        ("supplier_bills", "RowVersion", "ALTER TABLE `supplier_bills` ADD COLUMN `RowVersion` varchar(64) NULL;")
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        await db.Database.ExecuteSqlRawAsync(CreateBillEntriesTableSql, ct);
        await db.Database.ExecuteSqlRawAsync(CreateBillCounterTableSql, ct);
        await db.Database.ExecuteSqlRawAsync(CreateBillAttachmentsTableSql, ct);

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

        logger.LogInformation("Supplier Bills extended schema columns, entries, attachments & counters verified.");
    }
}

using Microsoft.EntityFrameworkCore;

namespace Printmedia.Data;

public static class ClientBillSchemaAndSeeder
{
    private const string CreateBillEntriesTableSql = """
        CREATE TABLE IF NOT EXISTS `client_bill_entries` (
            `Id` varchar(64) NOT NULL,
            `ClientBillId` varchar(64) NOT NULL,
            `ReleaseOrderEntryId` varchar(64) NOT NULL,
            `ReleaseOrderId` varchar(64) NOT NULL,
            `ReleaseOrderNumber` varchar(64) NOT NULL,
            `RoDate` date NULL,
            `SourceOrderId` varchar(64) NULL,
            `SourceOrderNumber` varchar(64) NULL,
            `SupplierAccountId` varchar(64) NULL,
            `SupplierName` varchar(200) NULL,
            `MediaType` varchar(20) NOT NULL DEFAULT 'Print',
            `PublicationOrChannelSnapshot` varchar(200) NULL,
            `EditionOrProgrammeSnapshot` varchar(200) NULL,
            `PositionOrSpotSnapshot` varchar(160) NULL,
            `AdvertisementDescription` varchar(300) NULL,
            `ExecutionDate` date NULL,
            `TimeFrom` varchar(16) NULL,
            `TimeTo` varchar(16) NULL,
            `IsNextDay` tinyint(1) NOT NULL DEFAULT 0,
            `Category` varchar(120) NULL,
            `AdvertisementDimensions` varchar(120) NULL,
            `Duration` decimal(10,2) NOT NULL DEFAULT 0.00,
            `RateBasis` varchar(32) NULL,
            `Rate` decimal(18,2) NOT NULL DEFAULT 0.00,
            `AdvertisementBaseValue` decimal(18,2) NOT NULL DEFAULT 0.00,
            `ExtraCharges` decimal(18,2) NOT NULL DEFAULT 0.00,
            `DesignCharges` decimal(18,2) NOT NULL DEFAULT 0.00,
            `LineValue` decimal(18,2) NOT NULL DEFAULT 0.00,
            `ExecutionStatus` varchar(32) NOT NULL DEFAULT 'Published',
            `TaxRate` decimal(8,2) NULL,
            `TaxTreatment` varchar(64) NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_client_bill_entries_ClientBillId` (`ClientBillId`),
            KEY `IX_client_bill_entries_ReleaseOrderEntryId` (`ReleaseOrderEntryId`),
            CONSTRAINT `FK_client_bill_entries_client_bills_ClientBillId` FOREIGN KEY (`ClientBillId`) REFERENCES `client_bills` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """;

    private const string CreateBillCounterTableSql = """
        CREATE TABLE IF NOT EXISTS `client_bill_number_counters` (
            `CounterKey` varchar(180) NOT NULL,
            `LastSequence` int NOT NULL DEFAULT 0,
            `UpdatedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`CounterKey`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """;

    private static readonly (string Table, string Column, string AlterSql)[] ColumnMigrations =
    [
        ("client_bills", "BillToClient", "ALTER TABLE `client_bills` ADD COLUMN `BillToClient` varchar(200) NULL;"),
        ("client_bills", "BillingAddressSnapshot", "ALTER TABLE `client_bills` ADD COLUMN `BillingAddressSnapshot` varchar(500) NULL;"),
        ("client_bills", "City", "ALTER TABLE `client_bills` ADD COLUMN `City` varchar(120) NULL;"),
        ("client_bills", "BillingState", "ALTER TABLE `client_bills` ADD COLUMN `BillingState` varchar(120) NULL;"),
        ("client_bills", "StateCode", "ALTER TABLE `client_bills` ADD COLUMN `StateCode` varchar(16) NULL;"),
        ("client_bills", "PlaceOfSupply", "ALTER TABLE `client_bills` ADD COLUMN `PlaceOfSupply` varchar(150) NULL;"),
        ("client_bills", "ClientGstinSnapshot", "ALTER TABLE `client_bills` ADD COLUMN `ClientGstinSnapshot` varchar(20) NULL;"),
        ("client_bills", "ClientMobileSnapshot", "ALTER TABLE `client_bills` ADD COLUMN `ClientMobileSnapshot` varchar(32) NULL;"),
        ("client_bills", "ClientEmailSnapshot", "ALTER TABLE `client_bills` ADD COLUMN `ClientEmailSnapshot` varchar(200) NULL;"),
        ("client_bills", "AdvertisementBaseValue", "ALTER TABLE `client_bills` ADD COLUMN `AdvertisementBaseValue` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "ExtraCharges", "ALTER TABLE `client_bills` ADD COLUMN `ExtraCharges` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "BillValue", "ALTER TABLE `client_bills` ADD COLUMN `BillValue` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "DesignCharges", "ALTER TABLE `client_bills` ADD COLUMN `DesignCharges` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "OtherCharges", "ALTER TABLE `client_bills` ADD COLUMN `OtherCharges` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "OtherChargesDescription", "ALTER TABLE `client_bills` ADD COLUMN `OtherChargesDescription` varchar(300) NULL;"),
        ("client_bills", "GrossAmount", "ALTER TABLE `client_bills` ADD COLUMN `GrossAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "DiscountType", "ALTER TABLE `client_bills` ADD COLUMN `DiscountType` varchar(20) NOT NULL DEFAULT 'NONE';"),
        ("client_bills", "DiscountPercentage", "ALTER TABLE `client_bills` ADD COLUMN `DiscountPercentage` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "DiscountAmount", "ALTER TABLE `client_bills` ADD COLUMN `DiscountAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "DiscountPreTax", "ALTER TABLE `client_bills` ADD COLUMN `DiscountPreTax` tinyint(1) NOT NULL DEFAULT 1;"),
        ("client_bills", "AdjustmentReason", "ALTER TABLE `client_bills` ADD COLUMN `AdjustmentReason` varchar(500) NULL;"),
        ("client_bills", "TaxableValue", "ALTER TABLE `client_bills` ADD COLUMN `TaxableValue` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "TaxType", "ALTER TABLE `client_bills` ADD COLUMN `TaxType` varchar(20) NOT NULL DEFAULT 'GST';"),
        ("client_bills", "TaxPercentage", "ALTER TABLE `client_bills` ADD COLUMN `TaxPercentage` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "CgstRate", "ALTER TABLE `client_bills` ADD COLUMN `CgstRate` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "SgstRate", "ALTER TABLE `client_bills` ADD COLUMN `SgstRate` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "IgstRate", "ALTER TABLE `client_bills` ADD COLUMN `IgstRate` decimal(8,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "CgstAmount", "ALTER TABLE `client_bills` ADD COLUMN `CgstAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "SgstAmount", "ALTER TABLE `client_bills` ADD COLUMN `SgstAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "IgstAmount", "ALTER TABLE `client_bills` ADD COLUMN `IgstAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "TaxAmount", "ALTER TABLE `client_bills` ADD COLUMN `TaxAmount` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "RoundOffEnabled", "ALTER TABLE `client_bills` ADD COLUMN `RoundOffEnabled` tinyint(1) NOT NULL DEFAULT 1;"),
        ("client_bills", "RoundOff", "ALTER TABLE `client_bills` ADD COLUMN `RoundOff` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "GrandTotal", "ALTER TABLE `client_bills` ADD COLUMN `GrandTotal` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "PreviousDueSnapshot", "ALTER TABLE `client_bills` ADD COLUMN `PreviousDueSnapshot` decimal(18,2) NOT NULL DEFAULT 0.00;"),
        ("client_bills", "BillDoneBy", "ALTER TABLE `client_bills` ADD COLUMN `BillDoneBy` varchar(100) NULL;"),
        ("client_bills", "CreatedBy", "ALTER TABLE `client_bills` ADD COLUMN `CreatedBy` varchar(100) NULL;"),
        ("client_bills", "IssuedBy", "ALTER TABLE `client_bills` ADD COLUMN `IssuedBy` varchar(100) NULL;"),
        ("client_bills", "IssuedAtUtc", "ALTER TABLE `client_bills` ADD COLUMN `IssuedAtUtc` datetime(6) NULL;"),
        ("client_bills", "UpdatedAtUtc", "ALTER TABLE `client_bills` ADD COLUMN `UpdatedAtUtc` datetime(6) NULL;"),
        ("client_bills", "CancelledAtUtc", "ALTER TABLE `client_bills` ADD COLUMN `CancelledAtUtc` datetime(6) NULL;"),
        ("client_bills", "CancellationReason", "ALTER TABLE `client_bills` ADD COLUMN `CancellationReason` varchar(500) NULL;"),
        ("client_bills", "RowVersion", "ALTER TABLE `client_bills` ADD COLUMN `RowVersion` varchar(64) NULL;")
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        await db.Database.ExecuteSqlRawAsync(CreateBillEntriesTableSql, ct);
        await db.Database.ExecuteSqlRawAsync(CreateBillCounterTableSql, ct);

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

        logger.LogInformation("Client Bills extended schema columns, entries table & counters verified.");
    }
}

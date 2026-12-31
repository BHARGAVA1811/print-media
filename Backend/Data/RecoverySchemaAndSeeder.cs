using Microsoft.EntityFrameworkCore;

namespace Printmedia.Data;

public static class RecoverySchemaAndSeeder
{
    private const string CreateFollowUpActivitiesTableSql = """
        CREATE TABLE IF NOT EXISTS `follow_up_activities` (
            `Id` varchar(64) NOT NULL,
            `FollowUpId` varchar(64) NOT NULL,
            `ActivityType` varchar(64) NOT NULL,
            `PreviousStatus` varchar(32) NULL,
            `NewStatus` varchar(32) NULL,
            `PreviousFollowUpDate` date NULL,
            `NewFollowUpDate` date NULL,
            `Notes` varchar(2000) NULL,
            `PerformedBy` varchar(100) NULL,
            `PerformedAtUtc` datetime(6) NOT NULL,
            PRIMARY KEY (`Id`),
            KEY `IX_follow_up_activities_FollowUpId_PerformedAtUtc` (`FollowUpId`, `PerformedAtUtc`),
            CONSTRAINT `FK_follow_up_activities_collection_follow_ups_FollowUpId` FOREIGN KEY (`FollowUpId`) REFERENCES `collection_follow_ups` (`Id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """;

    private static readonly (string Table, string Column, string AlterSql)[] ColumnMigrations =
    [
        ("collection_follow_ups", "InvoiceIdsJson", "ALTER TABLE `collection_follow_ups` ADD COLUMN `InvoiceIdsJson` json NULL;"),
        ("collection_follow_ups", "AssignedUserId", "ALTER TABLE `collection_follow_ups` ADD COLUMN `AssignedUserId` varchar(64) NULL;"),
        ("collection_follow_ups", "AssignedUserName", "ALTER TABLE `collection_follow_ups` ADD COLUMN `AssignedUserName` varchar(150) NULL;"),
        ("collection_follow_ups", "FollowUpTime", "ALTER TABLE `collection_follow_ups` ADD COLUMN `FollowUpTime` varchar(16) NULL;"),
        ("collection_follow_ups", "FollowUpMethod", "ALTER TABLE `collection_follow_ups` ADD COLUMN `FollowUpMethod` varchar(64) NULL;"),
        ("collection_follow_ups", "ContactPersonSnapshot", "ALTER TABLE `collection_follow_ups` ADD COLUMN `ContactPersonSnapshot` varchar(150) NULL;"),
        ("collection_follow_ups", "ContactNumberSnapshot", "ALTER TABLE `collection_follow_ups` ADD COLUMN `ContactNumberSnapshot` varchar(40) NULL;"),
        ("collection_follow_ups", "DiscussionNotes", "ALTER TABLE `collection_follow_ups` ADD COLUMN `DiscussionNotes` varchar(2000) NULL;"),
        ("collection_follow_ups", "PromisedPaymentDate", "ALTER TABLE `collection_follow_ups` ADD COLUMN `PromisedPaymentDate` date NULL;"),
        ("collection_follow_ups", "NextFollowUpDate", "ALTER TABLE `collection_follow_ups` ADD COLUMN `NextFollowUpDate` date NULL;"),
        ("collection_follow_ups", "PreviousScheduledDatesJson", "ALTER TABLE `collection_follow_ups` ADD COLUMN `PreviousScheduledDatesJson` json NULL;"),
        ("collection_follow_ups", "Remarks", "ALTER TABLE `collection_follow_ups` ADD COLUMN `Remarks` varchar(1000) NULL;"),
        ("collection_follow_ups", "CreatedBy", "ALTER TABLE `collection_follow_ups` ADD COLUMN `CreatedBy` varchar(100) NULL;"),
        ("collection_follow_ups", "CreatedAtUtc", "ALTER TABLE `collection_follow_ups` ADD COLUMN `CreatedAtUtc` datetime(6) NULL;"),
        ("collection_follow_ups", "UpdatedBy", "ALTER TABLE `collection_follow_ups` ADD COLUMN `UpdatedBy` varchar(100) NULL;"),
        ("collection_follow_ups", "UpdatedAtUtc", "ALTER TABLE `collection_follow_ups` ADD COLUMN `UpdatedAtUtc` datetime(6) NULL;"),
        ("collection_follow_ups", "CompletedBy", "ALTER TABLE `collection_follow_ups` ADD COLUMN `CompletedBy` varchar(100) NULL;"),
        ("collection_follow_ups", "CompletedAtUtc", "ALTER TABLE `collection_follow_ups` ADD COLUMN `CompletedAtUtc` datetime(6) NULL;"),
        ("collection_follow_ups", "CancelledAtUtc", "ALTER TABLE `collection_follow_ups` ADD COLUMN `CancelledAtUtc` datetime(6) NULL;"),
        ("collection_follow_ups", "CancellationReason", "ALTER TABLE `collection_follow_ups` ADD COLUMN `CancellationReason` varchar(500) NULL;"),

        ("cash_receipts", "PaymentMethod", "ALTER TABLE `cash_receipts` ADD COLUMN `PaymentMethod` varchar(64) NULL;"),
        ("cash_receipts", "TransactionReference", "ALTER TABLE `cash_receipts` ADD COLUMN `TransactionReference` varchar(120) NULL;"),
        ("cash_receipts", "ReversedAtUtc", "ALTER TABLE `cash_receipts` ADD COLUMN `ReversedAtUtc` datetime(6) NULL;"),

        ("receipt_allocations", "IsReversed", "ALTER TABLE `receipt_allocations` ADD COLUMN `IsReversed` tinyint(1) NOT NULL DEFAULT 0;"),
        ("receipt_allocations", "ReversedAtUtc", "ALTER TABLE `receipt_allocations` ADD COLUMN `ReversedAtUtc` datetime(6) NULL;")
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        await db.Database.ExecuteSqlRawAsync(CreateFollowUpActivitiesTableSql, ct);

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

        logger.LogInformation("Recovery extended schema columns & follow_up_activities table verified.");
    }
}

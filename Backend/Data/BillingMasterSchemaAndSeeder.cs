using Microsoft.EntityFrameworkCore;

namespace Printmedia.Data;

public static class BillingMasterSchemaAndSeeder
{
    private static readonly (string Table, string Column, string AlterSql)[] ColumnMigrations =
    [
        ("publications", "Description", "ALTER TABLE `publications` ADD COLUMN `Description` varchar(1000) NULL;"),
        ("publications", "CreatedAtUtc", "ALTER TABLE `publications` ADD COLUMN `CreatedAtUtc` datetime(6) NULL;"),
        ("publications", "UpdatedAtUtc", "ALTER TABLE `publications` ADD COLUMN `UpdatedAtUtc` datetime(6) NULL;"),

        ("editions", "SupplierId", "ALTER TABLE `editions` ADD COLUMN `SupplierId` varchar(64) NULL;"),
        ("editions", "Description", "ALTER TABLE `editions` ADD COLUMN `Description` varchar(1000) NULL;"),
        ("editions", "CreatedAtUtc", "ALTER TABLE `editions` ADD COLUMN `CreatedAtUtc` datetime(6) NULL;"),
        ("editions", "UpdatedAtUtc", "ALTER TABLE `editions` ADD COLUMN `UpdatedAtUtc` datetime(6) NULL;"),

        ("positions", "SupplierId", "ALTER TABLE `positions` ADD COLUMN `SupplierId` varchar(64) NULL;"),
        ("positions", "Description", "ALTER TABLE `positions` ADD COLUMN `Description` varchar(1000) NULL;"),
        ("positions", "CreatedAtUtc", "ALTER TABLE `positions` ADD COLUMN `CreatedAtUtc` datetime(6) NULL;"),
        ("positions", "UpdatedAtUtc", "ALTER TABLE `positions` ADD COLUMN `UpdatedAtUtc` datetime(6) NULL;"),

        ("languages", "CreatedAtUtc", "ALTER TABLE `languages` ADD COLUMN `CreatedAtUtc` datetime(6) NULL;"),
        ("languages", "UpdatedAtUtc", "ALTER TABLE `languages` ADD COLUMN `UpdatedAtUtc` datetime(6) NULL;")
    ];

    public static async Task EnsureSchemaAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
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

        logger.LogInformation("Billing Masters extended schema columns verified.");
    }
}

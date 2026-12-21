using Microsoft.EntityFrameworkCore;
using Printmedia.Models.Entities;

namespace Printmedia.Data;

public sealed class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<AppRole> Roles => Set<AppRole>();
    public DbSet<AppPermission> Permissions => Set<AppPermission>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<LoginAuditLog> LoginAuditLogs => Set<LoginAuditLog>();

    // ERP & Executive Dashboard entities
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<FinancialYear> FinancialYears => Set<FinancialYear>();
    public DbSet<Country> Countries => Set<Country>();
    public DbSet<State> States => Set<State>();
    public DbSet<District> Districts => Set<District>();
    public DbSet<City> Cities => Set<City>();
    public DbSet<Area> Areas => Set<Area>();
    public DbSet<ClientAccount> Clients => Set<ClientAccount>();
    public DbSet<ReleaseOrder> ReleaseOrders => Set<ReleaseOrder>();
    public DbSet<ReleaseOrderEntry> ReleaseOrderEntries => Set<ReleaseOrderEntry>();
    public DbSet<ClientBill> ClientBills => Set<ClientBill>();
    public DbSet<ReceiptAllocation> ReceiptAllocations => Set<ReceiptAllocation>();
    public DbSet<SupplierBill> SupplierBills => Set<SupplierBill>();
    public DbSet<PaymentAllocation> PaymentAllocations => Set<PaymentAllocation>();
    public DbSet<CashReceipt> CashReceipts => Set<CashReceipt>();
    public DbSet<CollectionFollowUp> CollectionFollowUps => Set<CollectionFollowUp>();
    public DbSet<LeaveApplication> LeaveApplications => Set<LeaveApplication>();
    public DbSet<OptionalHolidayApplication> OptionalHolidayApplications => Set<OptionalHolidayApplication>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<AppUser>(entity =>
        {
            entity.ToTable("users");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.Username).HasMaxLength(100).IsRequired();
            entity.Property(x => x.NormalizedUsername).HasMaxLength(100).IsRequired();
            entity.Property(x => x.PasswordHash).HasMaxLength(512).IsRequired();
            entity.Property(x => x.FullName).HasMaxLength(150).IsRequired();
            entity.Property(x => x.Email).HasMaxLength(200).IsRequired();
            entity.Property(x => x.NormalizedEmail).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Department).HasMaxLength(150);
            entity.Property(x => x.AvatarInitials).HasMaxLength(8);
            entity.Property(x => x.DefaultBranch).HasMaxLength(100);
            entity.Property(x => x.AllowedBranchesJson).HasColumnType("json");
            entity.Property(x => x.AllowedCompanyIdsJson).HasColumnType("json");
            entity.Property(x => x.LockoutEndUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.PasswordChangedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.LastLoginUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.ConcurrencyStamp).HasMaxLength(64).IsConcurrencyToken();

            entity.HasIndex(x => x.NormalizedUsername).IsUnique();
            entity.HasIndex(x => x.NormalizedEmail).IsUnique();
        });

        modelBuilder.Entity<AppRole>(entity =>
        {
            entity.ToTable("roles");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(100).IsRequired();
            entity.Property(x => x.NormalizedName).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(250);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => x.NormalizedName).IsUnique();
        });

        modelBuilder.Entity<AppPermission>(entity =>
        {
            entity.ToTable("permissions");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Key).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(250);
            entity.HasIndex(x => x.Key).IsUnique();
        });

        modelBuilder.Entity<UserRole>(entity =>
        {
            entity.ToTable("user_roles");
            entity.HasKey(x => new { x.UserId, x.RoleId });
            entity.HasOne(x => x.User)
                .WithMany(u => u.UserRoles)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(x => x.Role)
                .WithMany(r => r.UserRoles)
                .HasForeignKey(x => x.RoleId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RolePermission>(entity =>
        {
            entity.ToTable("role_permissions");
            entity.HasKey(x => new { x.RoleId, x.PermissionId });
            entity.HasOne(x => x.Role)
                .WithMany(r => r.RolePermissions)
                .HasForeignKey(x => x.RoleId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(x => x.Permission)
                .WithMany(p => p.RolePermissions)
                .HasForeignKey(x => x.PermissionId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.ToTable("refresh_tokens");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.UserId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.TokenHash).HasMaxLength(128).IsRequired();
            entity.Property(x => x.FamilyId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ExpiresAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.RevokedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CreatedByIp).HasMaxLength(64);
            entity.Property(x => x.RevokedByIp).HasMaxLength(64);
            entity.Property(x => x.UserAgent).HasMaxLength(512);
            entity.Property(x => x.ReplacedByTokenHash).HasMaxLength(128);
            entity.Property(x => x.RevocationReason).HasMaxLength(200);

            entity.HasIndex(x => x.TokenHash).IsUnique();
            entity.HasIndex(x => new { x.UserId, x.FamilyId });

            entity.HasOne(x => x.User)
                .WithMany(u => u.RefreshTokens)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PasswordResetToken>(entity =>
        {
            entity.ToTable("password_reset_tokens");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.UserId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.TokenHash).HasMaxLength(128).IsRequired();
            entity.Property(x => x.ExpiresAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UsedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.RequestedByIp).HasMaxLength(64);

            entity.HasIndex(x => x.TokenHash).IsUnique();
            entity.HasOne(x => x.User)
                .WithMany(u => u.PasswordResetTokens)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<LoginAuditLog>(entity =>
        {
            entity.ToTable("login_audit_logs");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.UserId).HasMaxLength(64);
            entity.Property(x => x.UsernameAttempted).HasMaxLength(150).IsRequired();
            entity.Property(x => x.EventType).HasMaxLength(40).IsRequired();
            entity.Property(x => x.FailureReason).HasMaxLength(250);
            entity.Property(x => x.IpAddress).HasMaxLength(64);
            entity.Property(x => x.UserAgent).HasMaxLength(512);
            entity.Property(x => x.CorrelationId).HasMaxLength(100);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");

            entity.HasIndex(x => new { x.UserId, x.CreatedAtUtc });
            entity.HasIndex(x => x.CreatedAtUtc);
        });

        ConfigureErpDashboardEntities(modelBuilder);
    }

    private static void ConfigureErpDashboardEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Company>(entity =>
        {
            entity.ToTable("companies");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(32);
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.ShortName).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Initials).HasMaxLength(8).IsRequired();
            entity.Property(x => x.CompanyType).HasMaxLength(64).IsRequired();
            entity.Property(x => x.LogoDataUrl).HasColumnType("longtext");
            entity.Property(x => x.Location).HasMaxLength(200);
            entity.Property(x => x.ContactPerson).HasMaxLength(150);
            entity.Property(x => x.Mobile).HasMaxLength(32);
            entity.Property(x => x.AlternateMobile).HasMaxLength(32);
            entity.Property(x => x.Email).HasMaxLength(200);
            entity.Property(x => x.Website).HasMaxLength(250);
            entity.Property(x => x.AddressLine1).HasMaxLength(250);
            entity.Property(x => x.AddressLine2).HasMaxLength(250);
            entity.Property(x => x.CountryId).HasMaxLength(64);
            entity.Property(x => x.CountryName).HasMaxLength(120);
            entity.Property(x => x.StateId).HasMaxLength(64);
            entity.Property(x => x.StateName).HasMaxLength(120);
            entity.Property(x => x.DistrictId).HasMaxLength(64);
            entity.Property(x => x.DistrictName).HasMaxLength(120);
            entity.Property(x => x.CityId).HasMaxLength(64);
            entity.Property(x => x.CityName).HasMaxLength(120);
            entity.Property(x => x.PinCode).HasMaxLength(16);
            entity.Property(x => x.GstRegistrationStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.IsGstRegistered);
            entity.Property(x => x.Gstin).HasMaxLength(20);
            entity.Property(x => x.Pan).HasMaxLength(16);
            entity.Property(x => x.Cin).HasMaxLength(32);
            entity.Property(x => x.StateCode).HasMaxLength(8);
            entity.Property(x => x.DefaultFinancialYearId).HasMaxLength(32);
            entity.Property(x => x.DefaultBranch).HasMaxLength(100);
            entity.Property(x => x.Remarks).HasMaxLength(500);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedBy).HasMaxLength(100);
            entity.Property(x => x.RowVersion).HasMaxLength(64).IsConcurrencyToken();
            entity.HasIndex(x => x.Code).IsUnique();
        });

        modelBuilder.Entity<Branch>(entity =>
        {
            entity.ToTable("branches");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.ShortName).HasMaxLength(80);
            entity.Property(x => x.BranchType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ManagerName).HasMaxLength(150);
            entity.Property(x => x.ContactPerson).HasMaxLength(150);
            entity.Property(x => x.Mobile).HasMaxLength(32);
            entity.Property(x => x.AlternateMobile).HasMaxLength(32);
            entity.Property(x => x.Email).HasMaxLength(200);
            entity.Property(x => x.Landline).HasMaxLength(32);
            entity.Property(x => x.AddressLine1).HasMaxLength(250);
            entity.Property(x => x.AddressLine2).HasMaxLength(250);
            entity.Property(x => x.CountryId).HasMaxLength(64);
            entity.Property(x => x.CountryName).HasMaxLength(120);
            entity.Property(x => x.StateId).HasMaxLength(64);
            entity.Property(x => x.StateName).HasMaxLength(120);
            entity.Property(x => x.DistrictId).HasMaxLength(64);
            entity.Property(x => x.DistrictName).HasMaxLength(120);
            entity.Property(x => x.CityId).HasMaxLength(64);
            entity.Property(x => x.CityName).HasMaxLength(120);
            entity.Property(x => x.PinCode).HasMaxLength(16);
            entity.Property(x => x.Location).HasMaxLength(200);
            entity.Property(x => x.GstRegistrationStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Gstin).HasMaxLength(20);
            entity.Property(x => x.Pan).HasMaxLength(16);
            entity.Property(x => x.StateCode).HasMaxLength(8);
            entity.Property(x => x.OpeningDate).HasColumnType("date");
            entity.Property(x => x.Remarks).HasMaxLength(500);
            entity.Property(x => x.LegacyBranchKey).HasMaxLength(100);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedBy).HasMaxLength(100);
            entity.Property(x => x.RowVersion).HasMaxLength(64).IsConcurrencyToken();
            entity.HasIndex(x => new { x.CompanyId, x.Code }).IsUnique();
            entity.HasOne(x => x.Company)
                .WithMany(c => c.Branches)
                .HasForeignKey(x => x.CompanyId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Country>(entity =>
        {
            entity.ToTable("countries");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(32);
            entity.Property(x => x.Code).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => x.Code).IsUnique();
        });

        modelBuilder.Entity<State>(entity =>
        {
            entity.ToTable("states");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(32);
            entity.Property(x => x.Code).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.CountryId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.GstStateCode).HasMaxLength(8);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CountryId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<District>(entity =>
        {
            entity.ToTable("districts");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(32);
            entity.Property(x => x.Code).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.CountryId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.StateId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.StateId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<City>(entity =>
        {
            entity.ToTable("cities");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(32);
            entity.Property(x => x.Code).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.CountryId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.StateId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.DistrictId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.PinCode).HasMaxLength(16);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => x.Code).IsUnique();
        });

        modelBuilder.Entity<Area>(entity =>
        {
            entity.ToTable("areas");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(32);
            entity.Property(x => x.Code).HasMaxLength(24).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.CountryId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.StateId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.DistrictId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.CityId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.PinCode).HasMaxLength(16);
            entity.Property(x => x.Description).HasMaxLength(300);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => x.Code).IsUnique();
        });

        modelBuilder.Entity<FinancialYear>(entity =>
        {
            entity.ToTable("financial_years");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(32);
            entity.Property(x => x.Code).HasMaxLength(16).IsRequired();
            entity.Property(x => x.YearRange).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Label).HasMaxLength(80).IsRequired();
            entity.Property(x => x.ShortLabel).HasMaxLength(32).IsRequired();
            entity.Property(x => x.StartDate).HasColumnType("date");
            entity.Property(x => x.EndDate).HasColumnType("date");
            entity.HasIndex(x => x.Code).IsUnique();
        });

        modelBuilder.Entity<ClientAccount>(entity =>
        {
            entity.ToTable("clients");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.City).HasMaxLength(100);
            entity.Property(x => x.Gstin).HasMaxLength(20);
            entity.HasIndex(x => new { x.CompanyId, x.BranchId });
        });

        modelBuilder.Entity<ReleaseOrder>(entity =>
        {
            entity.ToTable("release_orders");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ClientId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ClientName).HasMaxLength(200).IsRequired();
            entity.Property(x => x.SupplierId).HasMaxLength(64);
            entity.Property(x => x.PublicationOrChannel).HasMaxLength(160).IsRequired();
            entity.Property(x => x.EditionOrProgramme).HasMaxLength(160).IsRequired();
            entity.Property(x => x.RoNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.MediaType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.TransactionDate).HasColumnType("date");
            entity.Property(x => x.ScheduleDate).HasColumnType("date");
            entity.Property(x => x.TelecastTime).HasMaxLength(32);
            entity.Property(x => x.Amount).HasPrecision(18, 2);
            entity.Property(x => x.LifecycleStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.TransactionDate });
            entity.HasIndex(x => x.RoNumber).IsUnique();
            entity.HasOne(x => x.Client)
                .WithMany()
                .HasForeignKey(x => x.ClientId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ReleaseOrderEntry>(entity =>
        {
            entity.ToTable("release_order_entries");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.ReleaseOrderId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ExecutionStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BillingStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ClientBillId).HasMaxLength(64);
            entity.Property(x => x.PublisherBillId).HasMaxLength(64);
            entity.Property(x => x.PublisherBillingStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ClientValue).HasPrecision(18, 2);
            entity.Property(x => x.SupplierValue).HasPrecision(18, 2);
            entity.HasIndex(x => x.ReleaseOrderId);
            entity.HasOne(x => x.ReleaseOrder)
                .WithMany(r => r.Entries)
                .HasForeignKey(x => x.ReleaseOrderId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ClientBill>(entity =>
        {
            entity.ToTable("client_bills");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ClientId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ClientName).HasMaxLength(200).IsRequired();
            entity.Property(x => x.ReleaseOrderId).HasMaxLength(64);
            entity.Property(x => x.BillNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.MediaType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.TransactionDate).HasColumnType("date");
            entity.Property(x => x.DueDate).HasColumnType("date");
            entity.Property(x => x.TotalAmount).HasPrecision(18, 2);
            entity.Property(x => x.LifecycleStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.TransactionDate });
            entity.HasIndex(x => x.BillNumber).IsUnique();
            entity.HasOne(x => x.Client)
                .WithMany()
                .HasForeignKey(x => x.ClientId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ReceiptAllocation>(entity =>
        {
            entity.ToTable("receipt_allocations");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.ReceiptId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ClientBillId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.AllocationDate).HasColumnType("date");
            entity.Property(x => x.Amount).HasPrecision(18, 2);
            entity.HasIndex(x => new { x.ClientBillId, x.AllocationDate });
            entity.HasOne(x => x.ClientBill)
                .WithMany(b => b.ReceiptAllocations)
                .HasForeignKey(x => x.ClientBillId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<SupplierBill>(entity =>
        {
            entity.ToTable("supplier_bills");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.SupplierId).HasMaxLength(64);
            entity.Property(x => x.BillNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.MediaType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.TransactionDate).HasColumnType("date");
            entity.Property(x => x.DueDate).HasColumnType("date");
            entity.Property(x => x.NetPayable).HasPrecision(18, 2);
            entity.Property(x => x.LifecycleStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.TransactionDate });
            entity.HasIndex(x => x.BillNumber).IsUnique();
        });

        modelBuilder.Entity<PaymentAllocation>(entity =>
        {
            entity.ToTable("payment_allocations");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.PaymentId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.BillType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.SupplierBillId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.AllocationDate).HasColumnType("date");
            entity.Property(x => x.Amount).HasPrecision(18, 2);
            entity.HasIndex(x => new { x.SupplierBillId, x.AllocationDate });
            entity.HasOne(x => x.SupplierBill)
                .WithMany(b => b.PaymentAllocations)
                .HasForeignKey(x => x.SupplierBillId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CashReceipt>(entity =>
        {
            entity.ToTable("cash_receipts");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ClientId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.VoucherNo).HasMaxLength(64).IsRequired();
            entity.Property(x => x.TransactionDate).HasColumnType("date");
            entity.Property(x => x.Amount).HasPrecision(18, 2);
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.TransactionDate });
            entity.HasIndex(x => x.VoucherNo).IsUnique();
        });

        modelBuilder.Entity<CollectionFollowUp>(entity =>
        {
            entity.ToTable("collection_follow_ups");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32);
            entity.Property(x => x.ClientId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FollowUpDate).HasColumnType("date");
            entity.Property(x => x.NextFollowUpDateRaw).HasMaxLength(20);
            entity.Property(x => x.Priority).HasMaxLength(20).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.PromisedPaymentAmount).HasPrecision(18, 2);
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.Status });
        });

        modelBuilder.Entity<LeaveApplication>(entity =>
        {
            entity.ToTable("leave_applications");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.EmployeeName).HasMaxLength(150).IsRequired();
            entity.Property(x => x.LeaveType).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FromDate).HasColumnType("date");
            entity.Property(x => x.ToDate).HasColumnType("date");
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.Status });
        });

        modelBuilder.Entity<OptionalHolidayApplication>(entity =>
        {
            entity.ToTable("optional_holiday_applications");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.EmployeeName).HasMaxLength(150).IsRequired();
            entity.Property(x => x.HolidayName).HasMaxLength(150).IsRequired();
            entity.Property(x => x.HolidayDate).HasColumnType("date");
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.Status });
        });
    }
}

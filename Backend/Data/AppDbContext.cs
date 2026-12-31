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
    public DbSet<ClientBillEntry> ClientBillEntries => Set<ClientBillEntry>();
    public DbSet<ClientBillNumberCounter> ClientBillNumberCounters => Set<ClientBillNumberCounter>();
    public DbSet<ReceiptAllocation> ReceiptAllocations => Set<ReceiptAllocation>();
    public DbSet<SupplierBill> SupplierBills => Set<SupplierBill>();
    public DbSet<SupplierBillEntry> SupplierBillEntries => Set<SupplierBillEntry>();
    public DbSet<SupplierBillNumberCounter> SupplierBillNumberCounters => Set<SupplierBillNumberCounter>();
    public DbSet<SupplierBillAttachment> SupplierBillAttachments => Set<SupplierBillAttachment>();
    public DbSet<PaymentAllocation> PaymentAllocations => Set<PaymentAllocation>();
    public DbSet<CashReceipt> CashReceipts => Set<CashReceipt>();
    public DbSet<CollectionFollowUp> CollectionFollowUps => Set<CollectionFollowUp>();
    public DbSet<FollowUpActivity> FollowUpActivities => Set<FollowUpActivity>();
    public DbSet<LeaveApplication> LeaveApplications => Set<LeaveApplication>();
    public DbSet<OptionalHolidayApplication> OptionalHolidayApplications => Set<OptionalHolidayApplication>();

    // Print Media Order Forms & Billing Masters entities
    public DbSet<PublisherAccount> Publishers => Set<PublisherAccount>();
    public DbSet<PublicationMaster> Publications => Set<PublicationMaster>();
    public DbSet<ExecutiveMaster> Executives => Set<ExecutiveMaster>();
    public DbSet<EditionMaster> Editions => Set<EditionMaster>();
    public DbSet<PositionMaster> Positions => Set<PositionMaster>();
    public DbSet<LanguageMaster> Languages => Set<LanguageMaster>();
    public DbSet<OrderForm> OrderForms => Set<OrderForm>();
    public DbSet<OrderFormEntry> OrderFormEntries => Set<OrderFormEntry>();
    public DbSet<OrderNumberCounter> OrderNumberCounters => Set<OrderNumberCounter>();
    public DbSet<RoNumberCounter> RoNumberCounters => Set<RoNumberCounter>();
    public DbSet<OrderReleaseLink> OrderReleaseLinks => Set<OrderReleaseLink>();
    public DbSet<OrderAttachment> OrderAttachments => Set<OrderAttachment>();

    // Accounts & Vouchers entities
    public DbSet<AccountGroup> AccountGroups => Set<AccountGroup>();
    public DbSet<AccountMaster> AccountMasters => Set<AccountMaster>();
    public DbSet<AccountOpeningBalance> AccountOpeningBalances => Set<AccountOpeningBalance>();
    public DbSet<AccountingMapping> AccountingMappings => Set<AccountingMapping>();
    public DbSet<AccountingVoucher> AccountingVouchers => Set<AccountingVoucher>();
    public DbSet<AccountingVoucherRow> AccountingVoucherRows => Set<AccountingVoucherRow>();
    public DbSet<JournalEntryLine> JournalEntries => Set<JournalEntryLine>();
    public DbSet<GstinUpdateHistory> GstinUpdateHistories => Set<GstinUpdateHistory>();

    // Payroll, Attendance, Leave & Employee entities
    public DbSet<PayrollConfig> PayrollConfigs => Set<PayrollConfig>();
    public DbSet<HrDepartment> HrDepartments => Set<HrDepartment>();
    public DbSet<HrDesignation> HrDesignations => Set<HrDesignation>();
    public DbSet<HrWorkShift> HrWorkShifts => Set<HrWorkShift>();
    public DbSet<HrEmployee> HrEmployees => Set<HrEmployee>();
    public DbSet<HrAttendanceRecord> HrAttendanceRecords => Set<HrAttendanceRecord>();
    public DbSet<HrHoliday> HrHolidays => Set<HrHoliday>();

    // Legacy / Leave & Holiday entities
    public DbSet<DepartmentMaster> Departments => Set<DepartmentMaster>();
    public DbSet<EmployeeProfile> Employees => Set<EmployeeProfile>();
    public DbSet<LeavePolicy> LeavePolicies => Set<LeavePolicy>();
    public DbSet<LeaveLedgerEntry> LeaveLedger => Set<LeaveLedgerEntry>();
    public DbSet<HolidayCalendarItem> HolidayCalendar => Set<HolidayCalendarItem>();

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
        ConfigurePrintMediaOrderEntities(modelBuilder);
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
            entity.Property(x => x.SourceType).HasMaxLength(20);
            entity.Property(x => x.SourceOrderId).HasMaxLength(64);
            entity.Property(x => x.SourceOrderNumber).HasMaxLength(64);
            entity.Property(x => x.PublicationId).HasMaxLength(64);
            entity.Property(x => x.ProgrammeId).HasMaxLength(64);
            entity.Property(x => x.ProgrammeName).HasMaxLength(200);
            entity.Property(x => x.Product).HasMaxLength(150);
            entity.Property(x => x.KeyNumber).HasMaxLength(100);
            entity.Property(x => x.ExecutiveId).HasMaxLength(64);
            entity.Property(x => x.ExecutiveName).HasMaxLength(150);
            entity.Property(x => x.SupplierName).HasMaxLength(200);
            entity.Property(x => x.Caption).HasMaxLength(300);
            entity.Property(x => x.Scheme).HasMaxLength(150);
            entity.Property(x => x.Request).HasMaxLength(200);
            entity.Property(x => x.SpecialInstructions).HasMaxLength(1000);
            entity.Property(x => x.RoDoneBy).HasMaxLength(100);
            entity.Property(x => x.TotalSupplierValue).HasPrecision(18, 2);
            entity.Property(x => x.EstimatedMargin).HasPrecision(18, 2);
            entity.Property(x => x.IssuedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancelledAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancellationReason).HasMaxLength(500);
            entity.Property(x => x.EditReason).HasMaxLength(500);
            entity.Property(x => x.RowVersion).HasMaxLength(64);
            entity.Property(x => x.AttachmentIdsJson).HasColumnType("json");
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
            entity.Property(x => x.SourceOrderEntryId).HasMaxLength(64);
            entity.Property(x => x.PublishDate).HasColumnType("date");
            entity.Property(x => x.PublicationId).HasMaxLength(64);
            entity.Property(x => x.PublicationName).HasMaxLength(200);
            entity.Property(x => x.EditionId).HasMaxLength(64);
            entity.Property(x => x.EditionName).HasMaxLength(160);
            entity.Property(x => x.PositionId).HasMaxLength(64);
            entity.Property(x => x.PositionName).HasMaxLength(160);
            entity.Property(x => x.LanguageId).HasMaxLength(64);
            entity.Property(x => x.LanguageName).HasMaxLength(80);
            entity.Property(x => x.Material).HasMaxLength(200);
            entity.Property(x => x.Width).HasPrecision(10, 2);
            entity.Property(x => x.Height).HasPrecision(10, 2);
            entity.Property(x => x.ClientRate).HasPrecision(18, 2);
            entity.Property(x => x.ExtraPercentage).HasPrecision(8, 2);
            entity.Property(x => x.DesignCharges).HasPrecision(18, 2);
            entity.Property(x => x.PublisherWidth).HasPrecision(10, 2);
            entity.Property(x => x.PublisherHeight).HasPrecision(10, 2);
            entity.Property(x => x.PublisherColumnCm).HasPrecision(10, 2);
            entity.Property(x => x.PublisherRate).HasPrecision(18, 2);
            entity.Property(x => x.OriginalClientValue).HasPrecision(18, 2);
            entity.Property(x => x.OriginalPublisherValue).HasPrecision(18, 2);
            entity.Property(x => x.TelecastTimeFrom).HasMaxLength(16);
            entity.Property(x => x.TelecastTimeTo).HasMaxLength(16);
            entity.Property(x => x.Category).HasMaxLength(120);
            entity.Property(x => x.DurationSeconds).HasPrecision(10, 2);
            entity.Property(x => x.ClientRateBasis).HasMaxLength(32);
            entity.Property(x => x.MediaCompanyDurationSeconds).HasPrecision(10, 2);
            entity.Property(x => x.MediaCompanyRateBasis).HasMaxLength(32);
            entity.Property(x => x.MediaCompanyRate).HasPrecision(18, 2);
            entity.Property(x => x.ActualExecutionDate).HasColumnType("date");
            entity.Property(x => x.ActualExecutionTime).HasMaxLength(16);
            entity.Property(x => x.ActualDurationSeconds).HasPrecision(10, 2);
            entity.Property(x => x.ExecutionRemarks).HasMaxLength(500);
            entity.Property(x => x.CancellationReason).HasMaxLength(500);
            entity.Property(x => x.ProofAttachmentIdsJson).HasColumnType("json");
            entity.Property(x => x.RescheduleHistoryJson).HasColumnType("json");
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
            entity.Property(x => x.BillToClient).HasMaxLength(200);
            entity.Property(x => x.BillingAddressSnapshot).HasMaxLength(500);
            entity.Property(x => x.City).HasMaxLength(120);
            entity.Property(x => x.BillingState).HasMaxLength(120);
            entity.Property(x => x.StateCode).HasMaxLength(16);
            entity.Property(x => x.PlaceOfSupply).HasMaxLength(150);
            entity.Property(x => x.ClientGstinSnapshot).HasMaxLength(20);
            entity.Property(x => x.ClientMobileSnapshot).HasMaxLength(32);
            entity.Property(x => x.ClientEmailSnapshot).HasMaxLength(200);
            entity.Property(x => x.AdvertisementBaseValue).HasPrecision(18, 2);
            entity.Property(x => x.ExtraCharges).HasPrecision(18, 2);
            entity.Property(x => x.BillValue).HasPrecision(18, 2);
            entity.Property(x => x.DesignCharges).HasPrecision(18, 2);
            entity.Property(x => x.OtherCharges).HasPrecision(18, 2);
            entity.Property(x => x.OtherChargesDescription).HasMaxLength(300);
            entity.Property(x => x.GrossAmount).HasPrecision(18, 2);
            entity.Property(x => x.DiscountType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.DiscountPercentage).HasPrecision(8, 2);
            entity.Property(x => x.DiscountAmount).HasPrecision(18, 2);
            entity.Property(x => x.AdjustmentReason).HasMaxLength(500);
            entity.Property(x => x.TaxableValue).HasPrecision(18, 2);
            entity.Property(x => x.TaxType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.TaxPercentage).HasPrecision(8, 2);
            entity.Property(x => x.CgstRate).HasPrecision(8, 2);
            entity.Property(x => x.SgstRate).HasPrecision(8, 2);
            entity.Property(x => x.IgstRate).HasPrecision(8, 2);
            entity.Property(x => x.CgstAmount).HasPrecision(18, 2);
            entity.Property(x => x.SgstAmount).HasPrecision(18, 2);
            entity.Property(x => x.IgstAmount).HasPrecision(18, 2);
            entity.Property(x => x.TaxAmount).HasPrecision(18, 2);
            entity.Property(x => x.RoundOff).HasPrecision(18, 2);
            entity.Property(x => x.GrandTotal).HasPrecision(18, 2);
            entity.Property(x => x.PreviousDueSnapshot).HasPrecision(18, 2);
            entity.Property(x => x.BillDoneBy).HasMaxLength(100);
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.Property(x => x.IssuedBy).HasMaxLength(100);
            entity.Property(x => x.IssuedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancelledAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancellationReason).HasMaxLength(500);
            entity.Property(x => x.RowVersion).HasMaxLength(64);
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.TransactionDate });
            entity.HasIndex(x => x.BillNumber).IsUnique();
            entity.HasOne(x => x.Client)
                .WithMany()
                .HasForeignKey(x => x.ClientId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ClientBillEntry>(entity =>
        {
            entity.ToTable("client_bill_entries");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.ClientBillId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ReleaseOrderEntryId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ReleaseOrderId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ReleaseOrderNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.RoDate).HasColumnType("date");
            entity.Property(x => x.SourceOrderId).HasMaxLength(64);
            entity.Property(x => x.SourceOrderNumber).HasMaxLength(64);
            entity.Property(x => x.SupplierAccountId).HasMaxLength(64);
            entity.Property(x => x.SupplierName).HasMaxLength(200);
            entity.Property(x => x.MediaType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.PublicationOrChannelSnapshot).HasMaxLength(200);
            entity.Property(x => x.EditionOrProgrammeSnapshot).HasMaxLength(200);
            entity.Property(x => x.PositionOrSpotSnapshot).HasMaxLength(160);
            entity.Property(x => x.AdvertisementDescription).HasMaxLength(300);
            entity.Property(x => x.ExecutionDate).HasColumnType("date");
            entity.Property(x => x.TimeFrom).HasMaxLength(16);
            entity.Property(x => x.TimeTo).HasMaxLength(16);
            entity.Property(x => x.Category).HasMaxLength(120);
            entity.Property(x => x.AdvertisementDimensions).HasMaxLength(120);
            entity.Property(x => x.Duration).HasPrecision(10, 2);
            entity.Property(x => x.RateBasis).HasMaxLength(32);
            entity.Property(x => x.Rate).HasPrecision(18, 2);
            entity.Property(x => x.AdvertisementBaseValue).HasPrecision(18, 2);
            entity.Property(x => x.ExtraCharges).HasPrecision(18, 2);
            entity.Property(x => x.DesignCharges).HasPrecision(18, 2);
            entity.Property(x => x.LineValue).HasPrecision(18, 2);
            entity.Property(x => x.ExecutionStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.TaxRate).HasPrecision(8, 2);
            entity.Property(x => x.TaxTreatment).HasMaxLength(64);
            entity.HasIndex(x => x.ClientBillId);
            entity.HasIndex(x => x.ReleaseOrderEntryId);
            entity.HasOne(x => x.ClientBill)
                .WithMany(b => b.Entries)
                .HasForeignKey(x => x.ClientBillId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ClientBillNumberCounter>(entity =>
        {
            entity.ToTable("client_bill_number_counters");
            entity.HasKey(x => x.CounterKey);
            entity.Property(x => x.CounterKey).HasMaxLength(180);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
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
            entity.Property(x => x.ReversedAtUtc).HasColumnType("datetime(6)");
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
            entity.Property(x => x.SupplierInvoiceFinancialYear).HasMaxLength(32);
            entity.Property(x => x.SupplierType).HasMaxLength(32);
            entity.Property(x => x.PublisherId).HasMaxLength(64);
            entity.Property(x => x.MediaCompanyId).HasMaxLength(64);
            entity.Property(x => x.ClientId).HasMaxLength(64);
            entity.Property(x => x.SupplierBillNumber).HasMaxLength(80);
            entity.Property(x => x.SupplierReferenceNumber).HasMaxLength(80);
            entity.Property(x => x.InternalReferenceNumber).HasMaxLength(64);
            entity.Property(x => x.BillReceivedDate).HasColumnType("date");
            entity.Property(x => x.SupplierNameSnapshot).HasMaxLength(200);
            entity.Property(x => x.SupplierAddressSnapshot).HasMaxLength(500);
            entity.Property(x => x.SupplierGstinSnapshot).HasMaxLength(20);
            entity.Property(x => x.SupplierState).HasMaxLength(120);
            entity.Property(x => x.StateCode).HasMaxLength(16);
            entity.Property(x => x.PlaceOfSupply).HasMaxLength(150);
            entity.Property(x => x.ExpectedCost).HasPrecision(18, 2);
            entity.Property(x => x.ActualGrossAmount).HasPrecision(18, 2);
            entity.Property(x => x.CostVariance).HasPrecision(18, 2);
            entity.Property(x => x.TradeDiscountType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.TradeDiscountPercentage).HasPrecision(8, 2);
            entity.Property(x => x.TradeDiscountAmount).HasPrecision(18, 2);
            entity.Property(x => x.AdditionalDiscountType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.AdditionalDiscountPercentage).HasPrecision(8, 2);
            entity.Property(x => x.AdditionalDiscountAmount).HasPrecision(18, 2);
            entity.Property(x => x.AddlDiscountBase).HasMaxLength(20).IsRequired();
            entity.Property(x => x.DiscountAmount).HasPrecision(18, 2);
            entity.Property(x => x.BoxAndPostage).HasPrecision(18, 2);
            entity.Property(x => x.MiscellaneousCharges).HasPrecision(18, 2);
            entity.Property(x => x.OtherCharges).HasPrecision(18, 2);
            entity.Property(x => x.BoldTickFlag).HasMaxLength(32);
            entity.Property(x => x.TaxableAmount).HasPrecision(18, 2);
            entity.Property(x => x.TaxType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.TaxPercentage).HasPrecision(8, 2);
            entity.Property(x => x.CgstRate).HasPrecision(8, 2);
            entity.Property(x => x.SgstRate).HasPrecision(8, 2);
            entity.Property(x => x.IgstRate).HasPrecision(8, 2);
            entity.Property(x => x.CgstAmount).HasPrecision(18, 2);
            entity.Property(x => x.SgstAmount).HasPrecision(18, 2);
            entity.Property(x => x.IgstAmount).HasPrecision(18, 2);
            entity.Property(x => x.TaxAmount).HasPrecision(18, 2);
            entity.Property(x => x.LegacyCessRate).HasPrecision(8, 2);
            entity.Property(x => x.LegacyCessAmount).HasPrecision(18, 2);
            entity.Property(x => x.RoundOff).HasPrecision(18, 2);
            entity.Property(x => x.SupplierInvoiceStatedTotal).HasPrecision(18, 2);
            entity.Property(x => x.SupplierStatedTaxAmount).HasPrecision(18, 2);
            entity.Property(x => x.ReconciliationDifference).HasPrecision(18, 2);
            entity.Property(x => x.ReconciliationStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ReconciliationReason).HasMaxLength(500);
            entity.Property(x => x.AttachmentIdsJson).HasColumnType("json");
            entity.Property(x => x.Remarks).HasMaxLength(1000);
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.Property(x => x.RecordedBy).HasMaxLength(100);
            entity.Property(x => x.RecordedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancelledAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancellationReason).HasMaxLength(500);
            entity.Property(x => x.RowVersion).HasMaxLength(64);
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.TransactionDate });
            entity.HasIndex(x => x.BillNumber).IsUnique();
        });

        modelBuilder.Entity<SupplierBillEntry>(entity =>
        {
            entity.ToTable("supplier_bill_entries");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.SupplierBillId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ReleaseOrderEntryId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ReleaseOrderId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ReleaseOrderNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.RoDate).HasColumnType("date");
            entity.Property(x => x.SourceOrderId).HasMaxLength(64);
            entity.Property(x => x.SourceOrderNumber).HasMaxLength(64);
            entity.Property(x => x.ClientId).HasMaxLength(64);
            entity.Property(x => x.ClientName).HasMaxLength(200);
            entity.Property(x => x.MediaType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.PublisherId).HasMaxLength(64);
            entity.Property(x => x.MediaCompanyId).HasMaxLength(64);
            entity.Property(x => x.PublicationId).HasMaxLength(64);
            entity.Property(x => x.ChannelId).HasMaxLength(64);
            entity.Property(x => x.PublicationSnapshot).HasMaxLength(200);
            entity.Property(x => x.EditionSnapshot).HasMaxLength(200);
            entity.Property(x => x.ChannelSnapshot).HasMaxLength(200);
            entity.Property(x => x.ProgrammeSnapshot).HasMaxLength(200);
            entity.Property(x => x.PositionSnapshot).HasMaxLength(160);
            entity.Property(x => x.ExecutionDate).HasColumnType("date");
            entity.Property(x => x.TimeFrom).HasMaxLength(16);
            entity.Property(x => x.TimeTo).HasMaxLength(16);
            entity.Property(x => x.AdvertisementSize).HasMaxLength(120);
            entity.Property(x => x.Duration).HasPrecision(10, 2);
            entity.Property(x => x.RateBasis).HasMaxLength(32);
            entity.Property(x => x.ExpectedSupplierRate).HasPrecision(18, 2);
            entity.Property(x => x.ExpectedSupplierCost).HasPrecision(18, 2);
            entity.Property(x => x.ActualSupplierCost).HasPrecision(18, 2);
            entity.Property(x => x.CostVariance).HasPrecision(18, 2);
            entity.Property(x => x.VarianceReason).HasMaxLength(500);
            entity.Property(x => x.ExecutionStatus).HasMaxLength(32).IsRequired();
            entity.Property(x => x.TaxRate).HasPrecision(8, 2);
            entity.Property(x => x.TaxTreatment).HasMaxLength(64);
            entity.HasIndex(x => x.SupplierBillId);
            entity.HasIndex(x => x.ReleaseOrderEntryId);
            entity.HasOne(x => x.SupplierBill)
                .WithMany(b => b.Entries)
                .HasForeignKey(x => x.SupplierBillId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<SupplierBillNumberCounter>(entity =>
        {
            entity.ToTable("supplier_bill_number_counters");
            entity.HasKey(x => x.CounterKey);
            entity.Property(x => x.CounterKey).HasMaxLength(180);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
        });

        modelBuilder.Entity<SupplierBillAttachment>(entity =>
        {
            entity.ToTable("supplier_bill_attachments");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32);
            entity.Property(x => x.FileName).HasMaxLength(255).IsRequired();
            entity.Property(x => x.StoredFileName).HasMaxLength(120).IsRequired();
            entity.Property(x => x.ContentType).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Extension).HasMaxLength(16).IsRequired();
            entity.Property(x => x.UploadedBy).HasMaxLength(100);
            entity.Property(x => x.UploadedAtUtc).HasColumnType("datetime(6)");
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
            entity.Property(x => x.PaymentMethod).HasMaxLength(64);
            entity.Property(x => x.TransactionReference).HasMaxLength(120);
            entity.Property(x => x.ReversedAtUtc).HasColumnType("datetime(6)");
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
            entity.Property(x => x.InvoiceIdsJson).HasColumnType("json");
            entity.Property(x => x.AssignedUserId).HasMaxLength(64);
            entity.Property(x => x.AssignedUserName).HasMaxLength(150);
            entity.Property(x => x.FollowUpTime).HasMaxLength(16);
            entity.Property(x => x.FollowUpMethod).HasMaxLength(64);
            entity.Property(x => x.ContactPersonSnapshot).HasMaxLength(150);
            entity.Property(x => x.ContactNumberSnapshot).HasMaxLength(40);
            entity.Property(x => x.DiscussionNotes).HasMaxLength(2000);
            entity.Property(x => x.PromisedPaymentDate).HasColumnType("date");
            entity.Property(x => x.NextFollowUpDate).HasColumnType("date");
            entity.Property(x => x.PreviousScheduledDatesJson).HasColumnType("json");
            entity.Property(x => x.Remarks).HasMaxLength(1000);
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedBy).HasMaxLength(100);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CompletedBy).HasMaxLength(100);
            entity.Property(x => x.CompletedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancelledAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancellationReason).HasMaxLength(500);
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.Status });
        });

        modelBuilder.Entity<FollowUpActivity>(entity =>
        {
            entity.ToTable("follow_up_activities");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.FollowUpId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ActivityType).HasMaxLength(64).IsRequired();
            entity.Property(x => x.PreviousStatus).HasMaxLength(32);
            entity.Property(x => x.NewStatus).HasMaxLength(32);
            entity.Property(x => x.PreviousFollowUpDate).HasColumnType("date");
            entity.Property(x => x.NewFollowUpDate).HasColumnType("date");
            entity.Property(x => x.Notes).HasMaxLength(2000);
            entity.Property(x => x.PerformedBy).HasMaxLength(100);
            entity.Property(x => x.PerformedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.FollowUpId, x.PerformedAtUtc });
            entity.HasOne(x => x.FollowUp)
                .WithMany(f => f.Activities)
                .HasForeignKey(x => x.FollowUpId)
                .OnDelete(DeleteBehavior.Cascade);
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
            entity.Property(x => x.ApplicationNumber).HasMaxLength(64);
            entity.Property(x => x.DepartmentId).HasMaxLength(64);
            entity.Property(x => x.EmployeeId).HasMaxLength(64);
            entity.Property(x => x.LeaveTypeCode).HasMaxLength(16);
            entity.Property(x => x.RequestedDays).HasPrecision(6, 2);
            entity.Property(x => x.Reason).HasMaxLength(500);
            entity.Property(x => x.ApprovedDate).HasColumnType("date");
            entity.Property(x => x.ApprovedBy).HasMaxLength(100);
            entity.Property(x => x.ApprovalRemarks).HasMaxLength(500);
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
            entity.Property(x => x.DepartmentId).HasMaxLength(64);
            entity.Property(x => x.EmployeeId).HasMaxLength(64);
            entity.Property(x => x.HolidayId).HasMaxLength(64);
            entity.Property(x => x.Remarks).HasMaxLength(500);
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.Status });
        });
    }

    private static void ConfigurePrintMediaOrderEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<PublisherAccount>(entity =>
        {
            entity.ToTable("publishers");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.MediaType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Gstin).HasMaxLength(20);
            entity.HasIndex(x => new { x.CompanyId, x.MediaType, x.Code });
        });

        modelBuilder.Entity<PublicationMaster>(entity =>
        {
            entity.ToTable("publications");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.SupplierId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.MediaType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(1000);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.SupplierId, x.MediaType });
        });

        modelBuilder.Entity<ExecutiveMaster>(entity =>
        {
            entity.ToTable("executives");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.BranchId });
        });

        modelBuilder.Entity<EditionMaster>(entity =>
        {
            entity.ToTable("editions");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.SupplierId).HasMaxLength(64);
            entity.Property(x => x.PublicationId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(160).IsRequired();
            entity.Property(x => x.MediaType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(1000);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.PublicationId, x.MediaType });
        });

        modelBuilder.Entity<PositionMaster>(entity =>
        {
            entity.ToTable("positions");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.SupplierId).HasMaxLength(64);
            entity.Property(x => x.PublicationId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(160).IsRequired();
            entity.Property(x => x.MediaType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(1000);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.PublicationId, x.MediaType });
        });

        modelBuilder.Entity<LanguageMaster>(entity =>
        {
            entity.ToTable("languages");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(80).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
        });

        modelBuilder.Entity<OrderForm>(entity =>
        {
            entity.ToTable("order_forms");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.OrderNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.OrderDate).HasColumnType("date");
            entity.Property(x => x.MediaType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.ClientId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ClientNameSnapshot).HasMaxLength(200).IsRequired();
            entity.Property(x => x.SupplierAccountId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.SupplierNameSnapshot).HasMaxLength(200).IsRequired();
            entity.Property(x => x.PublicationId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.PublicationNameSnapshot).HasMaxLength(200).IsRequired();
            entity.Property(x => x.ProgrammeId).HasMaxLength(64);
            entity.Property(x => x.ProgrammeNameSnapshot).HasMaxLength(200);
            entity.Property(x => x.ExecutiveId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ExecutiveNameSnapshot).HasMaxLength(150).IsRequired();
            entity.Property(x => x.Caption).HasMaxLength(300);
            entity.Property(x => x.Scheme).HasMaxLength(150);
            entity.Property(x => x.Request).HasMaxLength(200);
            entity.Property(x => x.Product).HasMaxLength(150);
            entity.Property(x => x.KeyNumber).HasMaxLength(100);
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.TotalClientValue).HasPrecision(18, 2);
            entity.Property(x => x.TotalSupplierValue).HasPrecision(18, 2);
            entity.Property(x => x.EstimatedMargin).HasPrecision(18, 2);
            entity.Property(x => x.CancelledAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CancellationReason).HasMaxLength(500);
            entity.Property(x => x.AttachmentIdsJson).HasColumnType("json");
            entity.Property(x => x.CreatedBy).HasMaxLength(100).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.RowVersion).HasMaxLength(64).IsConcurrencyToken();

            entity.HasIndex(x => new { x.CompanyId, x.FinancialYearId, x.OrderNumber }).IsUnique();
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.MediaType, x.OrderDate });
            entity.HasIndex(x => new { x.CompanyId, x.Status });
        });

        modelBuilder.Entity<OrderFormEntry>(entity =>
        {
            entity.ToTable("order_form_entries");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.OrderFormId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.PublishDate).HasColumnType("date");
            entity.Property(x => x.PublicationId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.PublicationName).HasMaxLength(200).IsRequired();
            entity.Property(x => x.EditionId).HasMaxLength(64);
            entity.Property(x => x.EditionName).HasMaxLength(160);
            entity.Property(x => x.PositionId).HasMaxLength(64);
            entity.Property(x => x.PositionName).HasMaxLength(160);
            entity.Property(x => x.LanguageId).HasMaxLength(64);
            entity.Property(x => x.LanguageName).HasMaxLength(80);
            entity.Property(x => x.Material).HasMaxLength(200);
            entity.Property(x => x.Width).HasPrecision(10, 2);
            entity.Property(x => x.Height).HasPrecision(10, 2);
            entity.Property(x => x.ClientRate).HasPrecision(18, 2);
            entity.Property(x => x.ExtraPercentage).HasPrecision(8, 2);
            entity.Property(x => x.DesignCharges).HasPrecision(18, 2);
            entity.Property(x => x.ClientValue).HasPrecision(18, 2);
            entity.Property(x => x.PublisherColumnCm).HasPrecision(10, 2);
            entity.Property(x => x.PublisherRate).HasPrecision(18, 2);
            entity.Property(x => x.SupplierValue).HasPrecision(18, 2);
            entity.Property(x => x.TelecastTime).HasMaxLength(16);
            entity.Property(x => x.Category).HasMaxLength(120);
            entity.Property(x => x.DurationSeconds).HasPrecision(10, 2);
            entity.Property(x => x.ClientRateBasis).HasMaxLength(32);
            entity.Property(x => x.MediaCompanyDurationSeconds).HasPrecision(10, 2);
            entity.Property(x => x.MediaCompanyRateBasis).HasMaxLength(32);
            entity.Property(x => x.MediaCompanyRate).HasPrecision(18, 2);

            entity.HasIndex(x => x.OrderFormId);
            entity.HasOne(x => x.OrderForm)
                .WithMany(o => o.Entries)
                .HasForeignKey(x => x.OrderFormId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<OrderNumberCounter>(entity =>
        {
            entity.ToTable("order_number_counters");
            entity.HasKey(x => x.CounterKey);
            entity.Property(x => x.CounterKey).HasMaxLength(180);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
        });

        modelBuilder.Entity<RoNumberCounter>(entity =>
        {
            entity.ToTable("ro_number_counters");
            entity.HasKey(x => x.CounterKey);
            entity.Property(x => x.CounterKey).HasMaxLength(180);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
        });

        modelBuilder.Entity<OrderReleaseLink>(entity =>
        {
            entity.ToTable("order_release_links");
            entity.HasKey(x => new { x.OrderFormId, x.ReleaseOrderId });
            entity.Property(x => x.OrderFormId).HasMaxLength(64);
            entity.Property(x => x.ReleaseOrderId).HasMaxLength(64);
            entity.Property(x => x.SourceOrderEntryId).HasMaxLength(64);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");

            entity.HasOne(x => x.OrderForm)
                .WithMany(o => o.ReleaseLinks)
                .HasForeignKey(x => x.OrderFormId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<OrderAttachment>(entity =>
        {
            entity.ToTable("order_attachments");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32);
            entity.Property(x => x.FileName).HasMaxLength(255).IsRequired();
            entity.Property(x => x.StoredFileName).HasMaxLength(128).IsRequired();
            entity.Property(x => x.ContentType).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Extension).HasMaxLength(16).IsRequired();
            entity.Property(x => x.UploadedBy).HasMaxLength(100).IsRequired();
            entity.Property(x => x.UploadedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => x.StoredFileName).IsUnique();
        });

        ConfigureAccountingEntities(modelBuilder);
    }

    private static void ConfigureAccountingEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AccountGroup>(entity =>
        {
            entity.ToTable("account_groups");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.Property(x => x.ParentGroupId).HasMaxLength(64);
            entity.Property(x => x.Nature).HasMaxLength(32).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<AccountMaster>(entity =>
        {
            entity.ToTable("account_masters");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.AccountGroupId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.AccountCategory).HasMaxLength(40).IsRequired();
            entity.Property(x => x.MediaType).HasMaxLength(40);
            entity.Property(x => x.TaxType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.PermissionMode).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Gstin).HasMaxLength(20);
            entity.Property(x => x.Pan).HasMaxLength(16);
            entity.Property(x => x.HsnSac).HasMaxLength(16);
            entity.Property(x => x.MaskedAccountRef).HasMaxLength(80);
            entity.Property(x => x.CityName).HasMaxLength(100);
            entity.Property(x => x.StateName).HasMaxLength(100);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.Code }).IsUnique();
            entity.HasIndex(x => new { x.CompanyId, x.AccountCategory });
        });

        modelBuilder.Entity<AccountOpeningBalance>(entity =>
        {
            entity.ToTable("account_opening_balances");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.AccountId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.OpeningBalance).HasPrecision(18, 2);
            entity.Property(x => x.DrCr).HasMaxLength(4).IsRequired();
            entity.Property(x => x.EffectiveDate).HasColumnType("date");
            entity.HasIndex(x => new { x.CompanyId, x.AccountId, x.BranchId, x.FinancialYearId });
        });

        modelBuilder.Entity<AccountingMapping>(entity =>
        {
            entity.ToTable("accounting_mappings");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.DefaultCashAccountId).HasMaxLength(64);
            entity.Property(x => x.DefaultBankAccountId).HasMaxLength(64);
            entity.Property(x => x.AdvertisingRevenueAccountId).HasMaxLength(64);
            entity.Property(x => x.ElectronicRevenueAccountId).HasMaxLength(64);
            entity.Property(x => x.PublisherExpenseAccountId).HasMaxLength(64);
            entity.Property(x => x.ChannelExpenseAccountId).HasMaxLength(64);
            entity.Property(x => x.AdminExpenseAccountId).HasMaxLength(64);
            entity.Property(x => x.OutputGstAccountId).HasMaxLength(64);
            entity.Property(x => x.InputGstAccountId).HasMaxLength(64);
            entity.Property(x => x.CapitalAccountId).HasMaxLength(64);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => x.CompanyId).IsUnique();
        });

        modelBuilder.Entity<AccountingVoucher>(entity =>
        {
            entity.ToTable("accounting_vouchers");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.VoucherNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.VoucherType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.TransactionDate).HasColumnType("date");
            entity.Property(x => x.PrimaryAccountId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.PrimaryAccountName).HasMaxLength(200).IsRequired();
            entity.Property(x => x.PaymentMode).HasMaxLength(32).IsRequired();
            entity.Property(x => x.DepositType).HasMaxLength(32);
            entity.Property(x => x.ReferenceNumber).HasMaxLength(100);
            entity.Property(x => x.ChequeDate).HasColumnType("date");
            entity.Property(x => x.BankName).HasMaxLength(120);
            entity.Property(x => x.ExecutiveId).HasMaxLength(64);
            entity.Property(x => x.ExecutiveName).HasMaxLength(150);
            entity.Property(x => x.PartyName).HasMaxLength(200);
            entity.Property(x => x.GrandTotal).HasPrecision(18, 2);
            entity.Property(x => x.Narration).HasMaxLength(500);
            entity.Property(x => x.Status).HasMaxLength(24).IsRequired();
            entity.Property(x => x.PostedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.PostedBy).HasMaxLength(100);
            entity.Property(x => x.ReversedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.ReversedBy).HasMaxLength(100);
            entity.Property(x => x.ReversalReason).HasMaxLength(300);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedBy).HasMaxLength(100);
            entity.Property(x => x.RowVersion).HasMaxLength(64).IsConcurrencyToken();
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.TransactionDate });
            entity.HasIndex(x => new { x.CompanyId, x.VoucherNumber }).IsUnique();
        });

        modelBuilder.Entity<AccountingVoucherRow>(entity =>
        {
            entity.ToTable("accounting_voucher_rows");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.VoucherId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.AccountId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.AccountName).HasMaxLength(200).IsRequired();
            entity.Property(x => x.AccountCategory).HasMaxLength(40).IsRequired();
            entity.Property(x => x.Particulars).HasMaxLength(300);
            entity.Property(x => x.Amount).HasPrecision(18, 2);
            entity.Property(x => x.LinkedDocId).HasMaxLength(64);
            entity.Property(x => x.LinkedDocNumber).HasMaxLength(64);
            entity.HasIndex(x => x.VoucherId);
            entity.HasOne(x => x.Voucher)
                .WithMany(v => v.Rows)
                .HasForeignKey(x => x.VoucherId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<JournalEntryLine>(entity =>
        {
            entity.ToTable("journal_entries");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.FinancialYearId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.VoucherId).HasMaxLength(64);
            entity.Property(x => x.SourceDocumentType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.SourceDocumentId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.SourceDocumentNumber).HasMaxLength(64).IsRequired();
            entity.Property(x => x.TransactionDate).HasColumnType("date");
            entity.Property(x => x.AccountId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.AccountName).HasMaxLength(200).IsRequired();
            entity.Property(x => x.AccountCategory).HasMaxLength(40).IsRequired();
            entity.Property(x => x.DrCr).HasMaxLength(4).IsRequired();
            entity.Property(x => x.Amount).HasPrecision(18, 2);
            entity.Property(x => x.Narration).HasMaxLength(500);
            entity.Property(x => x.PostingStatus).HasMaxLength(24).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.FinancialYearId, x.TransactionDate });
            entity.HasIndex(x => new { x.CompanyId, x.SourceDocumentId, x.PostingStatus });
            entity.HasIndex(x => x.AccountId);
        });

        modelBuilder.Entity<GstinUpdateHistory>(entity =>
        {
            entity.ToTable("gstin_update_history");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.AccountId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.EntityName).HasMaxLength(200).IsRequired();
            entity.Property(x => x.EntityType).HasMaxLength(40).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.PreviousGstin).HasMaxLength(20).IsRequired();
            entity.Property(x => x.UpdatedGstin).HasMaxLength(20).IsRequired();
            entity.Property(x => x.HsnSac).HasMaxLength(16);
            entity.Property(x => x.EffectiveDate).HasColumnType("date");
            entity.Property(x => x.Remarks).HasMaxLength(300);
            entity.Property(x => x.UpdatedBy).HasMaxLength(100).IsRequired();
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.UpdatedAtUtc });
        });

        ConfigurePayrollEntities(modelBuilder);
        ConfigurePayrollLeaveEntities(modelBuilder);
    }

    private static void ConfigurePayrollEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<PayrollConfig>(entity =>
        {
            entity.ToTable("payroll_configs");
            entity.HasKey(x => x.CompanyId);
            entity.Property(x => x.CompanyId).HasMaxLength(32);
            entity.Property(x => x.DefaultProrationBasis).HasMaxLength(32).IsRequired();
            entity.Property(x => x.WeeklyOffDaysJson).HasColumnType("json").IsRequired();
            entity.Property(x => x.LeavePolicyPeriod).HasMaxLength(32).IsRequired();
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<HrDepartment>(entity =>
        {
            entity.ToTable("hr_departments");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<HrDesignation>(entity =>
        {
            entity.ToTable("hr_designations");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.Name });
        });

        modelBuilder.Entity<HrWorkShift>(entity =>
        {
            entity.ToTable("hr_work_shifts");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.Property(x => x.StartTime).HasMaxLength(16).IsRequired();
            entity.Property(x => x.EndTime).HasMaxLength(16).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<HrEmployee>(entity =>
        {
            entity.ToTable("hr_employees");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.Property(x => x.DepartmentId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.DepartmentName).HasMaxLength(150).IsRequired();
            entity.Property(x => x.Designation).HasMaxLength(120);
            entity.Property(x => x.EmploymentType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.JoiningDate).HasColumnType("date");
            entity.Property(x => x.ShiftId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ReportingManagerId).HasMaxLength(64);
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ExitDate).HasColumnType("date");
            entity.Property(x => x.Email).HasMaxLength(200);
            entity.Property(x => x.Mobile).HasMaxLength(32);
            entity.Property(x => x.Address).HasMaxLength(500);
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedBy).HasMaxLength(100);
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.RowVersion).HasMaxLength(64).IsConcurrencyToken();
            entity.HasIndex(x => new { x.CompanyId, x.Code }).IsUnique();
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.DepartmentId, x.Status });
        });

        modelBuilder.Entity<HrAttendanceRecord>(entity =>
        {
            entity.ToTable("hr_attendance_records");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.EmployeeId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.AttendanceDate).HasColumnType("date");
            entity.Property(x => x.Status).HasMaxLength(32).IsRequired();
            entity.Property(x => x.CheckInTime).HasMaxLength(16);
            entity.Property(x => x.CheckOutTime).HasMaxLength(16);
            entity.Property(x => x.Remarks).HasMaxLength(500);
            entity.Property(x => x.CreatedBy).HasMaxLength(100);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedAtUtc).HasColumnType("datetime(6)");
            entity.Property(x => x.UpdatedBy).HasMaxLength(100);
            entity.HasIndex(x => new { x.EmployeeId, x.AttendanceDate }).IsUnique();
            entity.HasIndex(x => new { x.CompanyId, x.BranchId, x.AttendanceDate });
            entity.HasOne(x => x.Employee)
                .WithMany()
                .HasForeignKey(x => x.EmployeeId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<HrHoliday>(entity =>
        {
            entity.ToTable("hr_holidays");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(180).IsRequired();
            entity.Property(x => x.HolidayDate).HasColumnType("date");
            entity.Property(x => x.HolidayType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.ApplicableBranchesJson).HasColumnType("json").IsRequired();
            entity.Property(x => x.Description).HasMaxLength(500);
            entity.HasIndex(x => new { x.CompanyId, x.HolidayDate });
        });
    }

    private static void ConfigurePayrollLeaveEntities(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DepartmentMaster>(entity =>
        {
            entity.ToTable("departments");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<EmployeeProfile>(entity =>
        {
            entity.ToTable("employees");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Code).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.Property(x => x.DepartmentId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.DepartmentName).HasMaxLength(150).IsRequired();
            entity.Property(x => x.Designation).HasMaxLength(150).IsRequired();
            entity.Property(x => x.EmploymentType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.JoiningDate).HasColumnType("date");
            entity.HasIndex(x => new { x.CompanyId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<LeavePolicy>(entity =>
        {
            entity.ToTable("leave_policies");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.LeaveTypeCode).HasMaxLength(16).IsRequired();
            entity.Property(x => x.LeaveTypeName).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.PolicyPeriod).HasMaxLength(32).IsRequired();
            entity.Property(x => x.AnnualEntitlement).HasPrecision(6, 2);
            entity.Property(x => x.AccrualFrequency).HasMaxLength(24).IsRequired();
            entity.HasIndex(x => new { x.CompanyId, x.LeaveTypeCode, x.PolicyPeriod });
        });

        modelBuilder.Entity<LeaveLedgerEntry>(entity =>
        {
            entity.ToTable("leave_ledger");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.EmployeeId).HasMaxLength(64).IsRequired();
            entity.Property(x => x.LeaveTypeCode).HasMaxLength(16).IsRequired();
            entity.Property(x => x.PolicyPeriod).HasMaxLength(32).IsRequired();
            entity.Property(x => x.TransactionDate).HasColumnType("date");
            entity.Property(x => x.TransactionType).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Days).HasPrecision(6, 2);
            entity.Property(x => x.ApplicationId).HasMaxLength(64);
            entity.Property(x => x.Remarks).HasMaxLength(300);
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.EmployeeId, x.LeaveTypeCode });
        });

        modelBuilder.Entity<HolidayCalendarItem>(entity =>
        {
            entity.ToTable("holiday_calendar");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasMaxLength(64);
            entity.Property(x => x.CompanyId).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(150).IsRequired();
            entity.Property(x => x.Date).HasColumnType("date");
            entity.Property(x => x.HolidayType).HasMaxLength(40).IsRequired();
            entity.Property(x => x.ApplicableBranches).HasMaxLength(200).IsRequired();
            entity.Property(x => x.CreatedAtUtc).HasColumnType("datetime(6)");
            entity.HasIndex(x => new { x.CompanyId, x.Date });
        });
    }
}

using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Printmedia.Common;
using Printmedia.Configuration;
using Printmedia.Data;
using Printmedia.Models.Entities;
using Printmedia.Services;

var builder = WebApplication.CreateBuilder(args);

// --- Configuration Options ---
builder.Services.AddOptions<JwtOptions>()
    .Bind(builder.Configuration.GetSection(JwtOptions.SectionName))
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services.AddOptions<AuthCookieOptions>()
    .Bind(builder.Configuration.GetSection(AuthCookieOptions.SectionName));

builder.Services.AddOptions<SeedAdminOptions>()
    .Bind(builder.Configuration.GetSection(SeedAdminOptions.SectionName));

// --- Database (MySQL via Pomelo EF Core) ---
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured.");
var mysqlVersionText = builder.Configuration["MySql:ServerVersion"] ?? "8.0.36";
var mysqlServerVersion = new MySqlServerVersion(Version.Parse(mysqlVersionText));

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(connectionString, mysqlServerVersion, mySqlOptions =>
    {
        mySqlOptions.EnableRetryOnFailure(maxRetryCount: 3);
    }));

// --- Application Services ---
builder.Services.AddScoped<IPasswordHasher<AppUser>, PasswordHasher<AppUser>>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<ICompanyService, CompanyService>();
builder.Services.AddScoped<IBranchService, BranchService>();
builder.Services.AddScoped<IPlacesService, PlacesService>();
builder.Services.AddScoped<IAccountsService, AccountsService>();
builder.Services.AddScoped<IPayrollLeaveService, PayrollLeaveService>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<IBillingMasterService, BillingMasterService>();
builder.Services.AddScoped<IPrintMediaOrderService, PrintMediaOrderService>();
builder.Services.AddScoped<IElectronicMediaOrderService, ElectronicMediaOrderService>();
builder.Services.AddScoped<IPrintReleaseOrderService, PrintReleaseOrderService>();
builder.Services.AddScoped<IElectronicReleaseOrderService, ElectronicReleaseOrderService>();
builder.Services.AddScoped<IRoDiaryService, RoDiaryService>();
builder.Services.AddScoped<IPayrollService, PayrollService>();
builder.Services.AddScoped<IRoReportService, RoReportService>();
<<<<<<< HEAD
builder.Services.AddScoped<IClientBillService, ClientBillService>();
builder.Services.AddScoped<IClientBillReportService, ClientBillReportService>();
builder.Services.AddScoped<ISupplierBillService, SupplierBillService>();
builder.Services.AddScoped<ISupplierBillReportService, SupplierBillReportService>();
builder.Services.AddScoped<IRecoveryService, RecoveryService>();
=======
builder.Services.AddScoped<IAttendanceService, AttendanceService>();
builder.Services.AddScoped<IAdminUserService, AdminUserService>();
>>>>>>> 43a5f0a4bc3ff714799c94fb660434a453bd8491

// --- Controllers & Consistent ProblemDetails Validation Responses ---
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var problem = new ValidationProblemDetails(context.ModelState)
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "One or more validation errors occurred.",
                Detail = "Check the highlighted fields and try again.",
                Instance = context.HttpContext.Request.Path,
                Type = "https://httpstatuses.com/400"
            };
            problem.Extensions["code"] = "VALIDATION_ERROR";
            problem.Extensions["traceId"] =
                context.HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString()
                ?? context.HttpContext.TraceIdentifier;

            return new BadRequestObjectResult(problem)
            {
                ContentTypes = { "application/problem+json" }
            };
        };
    });

// --- Exception Handling ---
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

// --- Authentication (JWT Bearer) ---
var jwtSection = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()
    ?? throw new InvalidOperationException("Jwt configuration section is missing.");

if (string.IsNullOrWhiteSpace(jwtSection.SigningKey) || jwtSection.SigningKey.Length < 32)
{
    throw new InvalidOperationException(
        "Jwt:SigningKey must be configured and at least 32 characters long. " +
        "Set it via appsettings.Development.json, user-secrets, or the Jwt__SigningKey environment variable.");
}

var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSection.SigningKey));

builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = true;
        options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtSection.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtSection.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = signingKey,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorization();

// --- Rate Limiting for Auth Endpoints ---
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/problem+json";
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status429TooManyRequests,
            Title = "Too Many Requests",
            Detail = "Too many authentication attempts. Please wait a minute before retrying.",
            Instance = context.HttpContext.Request.Path,
            Type = "https://httpstatuses.com/429"
        };
        problem.Extensions["code"] = "RATE_LIMITED";
        problem.Extensions["traceId"] =
            context.HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString()
            ?? context.HttpContext.TraceIdentifier;

        await context.HttpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
    };

    options.AddPolicy("auth", httpContext =>
    {
        var ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ip,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });
});

// --- CORS (matches Vite frontend & API interceptor headers) ---
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "https://localhost:5173", "http://localhost:3000"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyMethod()
            .WithHeaders(
                "Authorization",
                "Content-Type",
                "Accept",
                "Idempotency-Key",
                "If-Match",
                "X-Correlation-Id",
                "X-Company-Id",
                "X-Branch-Id",
                "X-Financial-Year-Id")
            .WithExposedHeaders("X-Correlation-Id", "ETag")
            .AllowCredentials();
    });
});

// --- Swagger / OpenAPI with Bearer Auth ---
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Print Media Billing ERP API",
        Version = "v1",
        Description = "ASP.NET Core Web API for Billing Software for Print Media (Authentication, Billing, Accounts, Payroll)."
    });

    var securityScheme = new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Description = "Paste ONLY the JWT accessToken (do NOT include the 'Bearer ' prefix — Swagger adds it automatically).",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Reference = new OpenApiReference
        {
            Type = ReferenceType.SecurityScheme,
            Id = JwtBearerDefaults.AuthenticationScheme
        }
    };

    options.AddSecurityDefinition(JwtBearerDefaults.AuthenticationScheme, securityScheme);
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { securityScheme, Array.Empty<string>() }
    });
});

var app = builder.Build();

// --- Initialize Database Schema & Seed Default Roles / Admin ---
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("StartupSeeder");
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AppUser>>();
        var seedOptions = scope.ServiceProvider.GetRequiredService<IOptions<SeedAdminOptions>>();

        await db.Database.EnsureCreatedAsync();
        await DatabaseSeeder.SeedAsync(db, passwordHasher, seedOptions, logger);
        await DashboardSchemaAndSeeder.EnsureSchemaAsync(db, logger);
        await OrderSchemaAndSeeder.EnsureSchemaAsync(db, logger);
        await ReleaseOrderSchemaAndSeeder.EnsureSchemaAsync(db, logger);
<<<<<<< HEAD
        await ClientBillSchemaAndSeeder.EnsureSchemaAsync(db, logger);
        await SupplierBillSchemaAndSeeder.EnsureSchemaAsync(db, logger);
        await RecoverySchemaAndSeeder.EnsureSchemaAsync(db, logger);
=======
        await PayrollSchemaAndSeeder.EnsureSchemaAsync(db, logger);
>>>>>>> 43a5f0a4bc3ff714799c94fb660434a453bd8491
        if (app.Environment.IsDevelopment())
        {
            await DashboardSchemaAndSeeder.SeedSampleDataIfEmptyAsync(db, logger);
            await OrderSchemaAndSeeder.SeedSampleDataIfEmptyAsync(db, logger);
            await ReleaseOrderSchemaAndSeeder.SeedSamplePrintRosIfEmptyAsync(db, logger);
            await ReleaseOrderSchemaAndSeeder.SeedSampleElectronicRosIfEmptyAsync(db, logger);
            await PayrollSchemaAndSeeder.SeedSampleDataIfEmptyAsync(db, logger);
        }
    }
    catch (Exception ex)
    {
        logger.LogError(ex,
            "Database initialization or seeding failed. Ensure MySQL is running and " +
            "ConnectionStrings:DefaultConnection is configured correctly.");
    }
}

// --- HTTP Pipeline ---
app.UseMiddleware<CorrelationIdMiddleware>();
app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "Print Media Billing ERP API v1");
        options.EnablePersistAuthorization();
    });
}
else
{
    app.UseHttpsRedirection();
}

app.UseCors("FrontendPolicy");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();

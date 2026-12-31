using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Orders;
using Printmedia.Models.Entities;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/orders/attachments")]
[Produces("application/json")]
public sealed class OrderAttachmentsController : ControllerBase
{
    private const long MaxFileBytes = 5 * 1024 * 1024; // 5 MB

    private static readonly Dictionary<string, string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".png"] = "image/png"
    };

    private readonly AppDbContext _db;
    private readonly string _storageRoot;

    public OrderAttachmentsController(AppDbContext db, IWebHostEnvironment env)
    {
        _db = db;
        _storageRoot = Path.Combine(env.ContentRootPath, "App_Data", "OrderAttachments");
    }

    /// <summary>Uploads a creative artwork/design file (PDF, JPG, JPEG, PNG up to 5 MB) via multipart/form-data.</summary>
    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxFileBytes + 65536)]
    [ProducesResponseType(typeof(OrderAttachmentDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<OrderAttachmentDto>> Upload(
        IFormFile? file,
        [FromForm] string? companyId,
        CancellationToken ct)
    {
        if (file is null || file.Length == 0)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ATTACHMENT_EMPTY",
                "Select a non-empty file to upload.");
        }

        if (file.Length > MaxFileBytes)
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ATTACHMENT_TOO_LARGE",
                "File exceeds the 5.0 MB size limit.");
        }

        var safeOriginalName = Path.GetFileName(file.FileName ?? string.Empty).Trim();
        var ext = Path.GetExtension(safeOriginalName).ToLowerInvariant();
        if (!AllowedExtensions.TryGetValue(ext, out var canonicalMime))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ATTACHMENT_TYPE_NOT_ALLOWED",
                $"Unsupported file type '{ext}'. Allowed formats: PDF, JPG, JPEG, PNG.");
        }

        // Verify file magic bytes so disguised executables/SVGs are rejected
        await using var stream = file.OpenReadStream();
        var header = new byte[8];
        var read = await stream.ReadAsync(header.AsMemory(0, header.Length), ct);
        if (!MatchesMagicBytes(ext, header.AsSpan(0, read)))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "ATTACHMENT_INVALID_CONTENT",
                "File content does not match the declared PDF/JPG/PNG format.");
        }

        Directory.CreateDirectory(_storageRoot);
        var id = $"ATT-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds():X}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        var storedFileName = $"{id}{ext}";
        var fullPath = Path.Combine(_storageRoot, storedFileName);

        stream.Position = 0;
        await using (var outStream = System.IO.File.Create(fullPath))
        {
            await stream.CopyToAsync(outStream, ct);
        }

        var effectiveCompanyId = !string.IsNullOrWhiteSpace(companyId)
            ? companyId.Trim()
            : Request.Headers["X-Company-Id"].FirstOrDefault();

        var entity = new OrderAttachment
        {
            Id = id,
            CompanyId = string.IsNullOrWhiteSpace(effectiveCompanyId) ? null : effectiveCompanyId,
            FileName = string.IsNullOrWhiteSpace(safeOriginalName) ? storedFileName : Truncate(safeOriginalName, 255),
            StoredFileName = storedFileName,
            ContentType = canonicalMime,
            Extension = ext.TrimStart('.'),
            SizeBytes = file.Length,
            UploadedBy = GetCurrentUsername(),
            UploadedAtUtc = DateTime.UtcNow
        };

        _db.OrderAttachments.Add(entity);
        await _db.SaveChangesAsync(ct);

        var dto = MapDto(entity);
        return CreatedAtAction(nameof(Download), new { id = entity.Id }, dto);
    }

    /// <summary>Returns metadata for a comma-separated batch of attachment IDs.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<OrderAttachmentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<OrderAttachmentDto>>> GetByIds(
        [FromQuery] string? ids,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(ids))
        {
            return Ok(Array.Empty<OrderAttachmentDto>());
        }

        var idList = ids
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.Ordinal)
            .ToList();

        if (idList.Count == 0)
        {
            return Ok(Array.Empty<OrderAttachmentDto>());
        }

        var entities = await _db.OrderAttachments.AsNoTracking()
            .Where(a => idList.Contains(a.Id))
            .ToListAsync(ct);

        var byId = entities.ToDictionary(e => e.Id, MapDto, StringComparer.Ordinal);
        var ordered = idList
            .Where(byId.ContainsKey)
            .Select(id => byId[id])
            .ToList();

        return Ok(ordered);
    }

    /// <summary>Streams the uploaded attachment binary for preview or download.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(FileStreamResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Download(string id, CancellationToken ct)
    {
        var entity = await _db.OrderAttachments.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == id, ct);

        if (entity is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ATTACHMENT_NOT_FOUND",
                $"Attachment '{id}' was not found.");
        }

        var fullPath = ResolveSafePath(entity.StoredFileName);
        if (!System.IO.File.Exists(fullPath))
        {
            throw new AppException(StatusCodes.Status404NotFound, "ATTACHMENT_FILE_MISSING",
                "Attachment metadata exists, but the stored file could not be found on the server.");
        }

        Response.Headers["X-Content-Type-Options"] = "nosniff";
        var fileStream = System.IO.File.OpenRead(fullPath);
        return File(fileStream, entity.ContentType, enableRangeProcessing: true);
    }

    /// <summary>Deletes an uploaded attachment record and removes its stored file from disk.</summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(string id, CancellationToken ct)
    {
        var entity = await _db.OrderAttachments.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (entity is null)
        {
            throw new AppException(StatusCodes.Status404NotFound, "ATTACHMENT_NOT_FOUND",
                $"Attachment '{id}' was not found.");
        }

        var fullPath = ResolveSafePath(entity.StoredFileName);
        _db.OrderAttachments.Remove(entity);
        await _db.SaveChangesAsync(ct);

        if (System.IO.File.Exists(fullPath))
        {
            System.IO.File.Delete(fullPath);
        }

        return NoContent();
    }

    private string ResolveSafePath(string storedFileName)
    {
        var rootFull = Path.GetFullPath(_storageRoot);
        var candidate = Path.GetFullPath(Path.Combine(rootFull, Path.GetFileName(storedFileName)));
        if (!candidate.StartsWith(rootFull, StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STORAGE_PATH",
                "Invalid attachment storage path.");
        }
        return candidate;
    }

    private static bool MatchesMagicBytes(string ext, ReadOnlySpan<byte> header)
    {
        if (ext == ".pdf")
            return header.Length >= 4 && header[0] == 0x25 && header[1] == 0x50 && header[2] == 0x44 && header[3] == 0x46; // %PDF

        if (ext is ".jpg" or ".jpeg")
            return header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF;

        if (ext == ".png")
            return header.Length >= 8 &&
                   header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
                   header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A;

        return false;
    }

    private static OrderAttachmentDto MapDto(OrderAttachment entity) =>
        new()
        {
            Id = entity.Id,
            CompanyId = entity.CompanyId,
            Name = entity.FileName,
            FileName = entity.FileName,
            MimeType = entity.ContentType,
            ContentType = entity.ContentType,
            Extension = entity.Extension,
            Size = entity.SizeBytes,
            SizeBytes = entity.SizeBytes,
            StorageMode = "server",
            UploadedBy = entity.UploadedBy,
            CreatedAt = entity.UploadedAtUtc.ToString("O"),
            DownloadUrl = $"/api/v1/orders/attachments/{Uri.EscapeDataString(entity.Id)}"
        };

    private string GetCurrentUsername() =>
        User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue("unique_name")
        ?? User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? "admin";

    private static string Truncate(string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];
}

using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Printmedia.Common;
using Printmedia.Data;
using Printmedia.DTOs.Places;
using Printmedia.Models.Entities;

namespace Printmedia.Services;

public interface IPlacesService
{
    Task<IReadOnlyList<CountryDto>> GetCountriesAsync(string? status, CancellationToken ct = default);
    Task<CountryDto> CreateCountryAsync(UpsertCountryRequestDto request, CancellationToken ct = default);
    Task<CountryDto> UpdateCountryAsync(string id, UpsertCountryRequestDto request, CancellationToken ct = default);
    Task DeleteCountryAsync(string id, CancellationToken ct = default);

    Task<IReadOnlyList<StateDto>> GetStatesAsync(string? countryId, string? status, CancellationToken ct = default);
    Task<StateDto> CreateStateAsync(UpsertStateRequestDto request, CancellationToken ct = default);
    Task<StateDto> UpdateStateAsync(string id, UpsertStateRequestDto request, CancellationToken ct = default);
    Task DeleteStateAsync(string id, CancellationToken ct = default);

    Task<IReadOnlyList<DistrictDto>> GetDistrictsAsync(string? countryId, string? stateId, string? status, CancellationToken ct = default);
    Task<DistrictDto> CreateDistrictAsync(UpsertDistrictRequestDto request, CancellationToken ct = default);
    Task<DistrictDto> UpdateDistrictAsync(string id, UpsertDistrictRequestDto request, CancellationToken ct = default);
    Task DeleteDistrictAsync(string id, CancellationToken ct = default);

    Task<IReadOnlyList<CityDto>> GetCitiesAsync(string? countryId, string? stateId, string? districtId, string? status, CancellationToken ct = default);
    Task<CityDto> CreateCityAsync(UpsertCityRequestDto request, CancellationToken ct = default);
    Task<CityDto> UpdateCityAsync(string id, UpsertCityRequestDto request, CancellationToken ct = default);
    Task DeleteCityAsync(string id, CancellationToken ct = default);

    Task<IReadOnlyList<AreaDto>> GetAreasAsync(string? countryId, string? stateId, string? districtId, string? cityId, string? status, CancellationToken ct = default);
    Task<AreaDto> CreateAreaAsync(UpsertAreaRequestDto request, CancellationToken ct = default);
    Task<AreaDto> UpdateAreaAsync(string id, UpsertAreaRequestDto request, CancellationToken ct = default);
    Task DeleteAreaAsync(string id, CancellationToken ct = default);
}

public sealed partial class PlacesService : IPlacesService
{
    private readonly AppDbContext _db;

    public PlacesService(AppDbContext db)
    {
        _db = db;
    }

    // ---------------- COUNTRIES ----------------

    public async Task<IReadOnlyList<CountryDto>> GetCountriesAsync(string? status, CancellationToken ct = default)
    {
        var activeFilter = ParseStatusFilter(status);
        var query = _db.Countries.AsNoTracking();
        if (activeFilter.HasValue) query = query.Where(c => c.IsActive == activeFilter.Value);

        var countries = await query.OrderBy(c => c.Name).ToListAsync(ct);
        var stateCounts = await _db.States.AsNoTracking()
            .GroupBy(s => s.CountryId)
            .Select(g => new { CountryId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CountryId, x => x.Count, ct);

        return countries.Select(c => new CountryDto
        {
            Id = c.Id,
            Code = c.Code,
            Name = c.Name,
            Status = c.IsActive ? "Active" : "Inactive",
            IsActive = c.IsActive,
            StateCount = stateCounts.GetValueOrDefault(c.Id, 0),
            CreatedAt = c.CreatedAtUtc.ToString("O")
        }).ToList();
    }

    public async Task<CountryDto> CreateCountryAsync(UpsertCountryRequestDto request, CancellationToken ct = default)
    {
        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code)
            ? await GenerateNextCodeAsync("CTR", _db.Countries.Select(c => c.Code), ct)
            : request.Code.Trim().ToUpperInvariant();

        if (await _db.Countries.AnyAsync(c => c.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_COUNTRY", $"Country '{name}' already exists.");

        if (await _db.Countries.AnyAsync(c => c.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_COUNTRY_CODE", $"Country code '{code}' already exists.");

        var entity = new Country
        {
            Id = await GenerateUniqueIdAsync("CTR", code, _db.Countries.Select(c => c.Id), ct),
            Code = code,
            Name = name,
            IsActive = IsActiveStatus(request.Status),
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.Countries.Add(entity);
        await _db.SaveChangesAsync(ct);

        return new CountryDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            StateCount = 0,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task<CountryDto> UpdateCountryAsync(string id, UpsertCountryRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.Countries.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "COUNTRY_NOT_FOUND", $"Country '{id}' not found.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code) ? entity.Code : request.Code.Trim().ToUpperInvariant();

        if (await _db.Countries.AnyAsync(c => c.Id != id && c.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_COUNTRY", $"Country '{name}' already exists.");

        if (await _db.Countries.AnyAsync(c => c.Id != id && c.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_COUNTRY_CODE", $"Country code '{code}' already exists.");

        entity.Name = name;
        entity.Code = code;
        entity.IsActive = IsActiveStatus(request.Status);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        var stateCount = await _db.States.CountAsync(s => s.CountryId == entity.Id, ct);
        return new CountryDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            StateCount = stateCount,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task DeleteCountryAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Countries.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "COUNTRY_NOT_FOUND", $"Country '{id}' not found.");

        var stateCount = await _db.States.CountAsync(s => s.CountryId == id, ct);
        if (stateCount > 0)
            throw new AppException(StatusCodes.Status409Conflict, "COUNTRY_IN_USE", $"Cannot delete country: referenced by {stateCount} state(s).");

        _db.Countries.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    // ---------------- STATES ----------------

    public async Task<IReadOnlyList<StateDto>> GetStatesAsync(string? countryId, string? status, CancellationToken ct = default)
    {
        var activeFilter = ParseStatusFilter(status);
        var query = _db.States.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(countryId)) query = query.Where(s => s.CountryId == countryId.Trim());
        if (activeFilter.HasValue) query = query.Where(s => s.IsActive == activeFilter.Value);

        var states = await query.OrderBy(s => s.Name).ToListAsync(ct);
        var countryNames = await _db.Countries.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Name, ct);

        return states.Select(s => new StateDto
        {
            Id = s.Id,
            Code = s.Code,
            Name = s.Name,
            CountryId = s.CountryId,
            CountryName = countryNames.GetValueOrDefault(s.CountryId, "—"),
            GstStateCode = s.GstStateCode ?? string.Empty,
            Status = s.IsActive ? "Active" : "Inactive",
            IsActive = s.IsActive,
            CreatedAt = s.CreatedAtUtc.ToString("O")
        }).ToList();
    }

    public async Task<StateDto> CreateStateAsync(UpsertStateRequestDto request, CancellationToken ct = default)
    {
        var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CountryId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_COUNTRY", $"Country '{request.CountryId}' not found.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code)
            ? await GenerateNextCodeAsync("ST", _db.States.Select(s => s.Code), ct)
            : request.Code.Trim().ToUpperInvariant();

        if (await _db.States.AnyAsync(s => s.CountryId == country.Id && s.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_STATE", $"State '{name}' already exists in '{country.Name}'.");

        if (await _db.States.AnyAsync(s => s.CountryId == country.Id && s.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_STATE_CODE", $"State code '{code}' already exists in '{country.Name}'.");

        var entity = new State
        {
            Id = await GenerateUniqueIdAsync("ST", code, _db.States.Select(s => s.Id), ct),
            Code = code,
            Name = name,
            CountryId = country.Id,
            GstStateCode = request.GstStateCode?.Trim(),
            IsActive = IsActiveStatus(request.Status),
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.States.Add(entity);
        await _db.SaveChangesAsync(ct);

        return new StateDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            CountryId = entity.CountryId,
            CountryName = country.Name,
            GstStateCode = entity.GstStateCode ?? string.Empty,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task<StateDto> UpdateStateAsync(string id, UpsertStateRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.States.FirstOrDefaultAsync(s => s.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "STATE_NOT_FOUND", $"State '{id}' not found.");

        var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CountryId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_COUNTRY", $"Country '{request.CountryId}' not found.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code) ? entity.Code : request.Code.Trim().ToUpperInvariant();

        if (await _db.States.AnyAsync(s => s.Id != id && s.CountryId == country.Id && s.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_STATE", $"State '{name}' already exists in '{country.Name}'.");

        if (await _db.States.AnyAsync(s => s.Id != id && s.CountryId == country.Id && s.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_STATE_CODE", $"State code '{code}' already exists in '{country.Name}'.");

        entity.Name = name;
        entity.Code = code;
        entity.CountryId = country.Id;
        entity.GstStateCode = request.GstStateCode?.Trim();
        entity.IsActive = IsActiveStatus(request.Status);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return new StateDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            CountryId = entity.CountryId,
            CountryName = country.Name,
            GstStateCode = entity.GstStateCode ?? string.Empty,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task DeleteStateAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.States.FirstOrDefaultAsync(s => s.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "STATE_NOT_FOUND", $"State '{id}' not found.");

        var districtCount = await _db.Districts.CountAsync(d => d.StateId == id, ct);
        if (districtCount > 0)
            throw new AppException(StatusCodes.Status409Conflict, "STATE_IN_USE", $"Cannot delete state: referenced by {districtCount} district(s).");

        _db.States.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    // ---------------- DISTRICTS ----------------

    public async Task<IReadOnlyList<DistrictDto>> GetDistrictsAsync(string? countryId, string? stateId, string? status, CancellationToken ct = default)
    {
        var activeFilter = ParseStatusFilter(status);
        var query = _db.Districts.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(countryId)) query = query.Where(d => d.CountryId == countryId.Trim());
        if (!string.IsNullOrWhiteSpace(stateId)) query = query.Where(d => d.StateId == stateId.Trim());
        if (activeFilter.HasValue) query = query.Where(d => d.IsActive == activeFilter.Value);

        var districts = await query.OrderBy(d => d.Name).ToListAsync(ct);
        var countryNames = await _db.Countries.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        var stateNames = await _db.States.AsNoTracking().ToDictionaryAsync(s => s.Id, s => s.Name, ct);

        return districts.Select(d => new DistrictDto
        {
            Id = d.Id,
            Code = d.Code,
            Name = d.Name,
            CountryId = d.CountryId,
            CountryName = countryNames.GetValueOrDefault(d.CountryId, "—"),
            StateId = d.StateId,
            StateName = stateNames.GetValueOrDefault(d.StateId, "—"),
            Status = d.IsActive ? "Active" : "Inactive",
            IsActive = d.IsActive,
            CreatedAt = d.CreatedAtUtc.ToString("O")
        }).ToList();
    }

    public async Task<DistrictDto> CreateDistrictAsync(UpsertDistrictRequestDto request, CancellationToken ct = default)
    {
        var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CountryId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_COUNTRY", $"Country '{request.CountryId}' not found.");
        var state = await _db.States.AsNoTracking().FirstOrDefaultAsync(s => s.Id == request.StateId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATE", $"State '{request.StateId}' not found.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code)
            ? await GenerateNextCodeAsync("DST", _db.Districts.Select(d => d.Code), ct)
            : request.Code.Trim().ToUpperInvariant();

        if (await _db.Districts.AnyAsync(d => d.StateId == state.Id && d.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_DISTRICT", $"District '{name}' already exists in '{state.Name}'.");

        if (await _db.Districts.AnyAsync(d => d.StateId == state.Id && d.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_DISTRICT_CODE", $"District code '{code}' already exists in '{state.Name}'.");

        var entity = new District
        {
            Id = await GenerateUniqueIdAsync("DST", code, _db.Districts.Select(d => d.Id), ct),
            Code = code,
            Name = name,
            CountryId = country.Id,
            StateId = state.Id,
            IsActive = IsActiveStatus(request.Status),
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.Districts.Add(entity);
        await _db.SaveChangesAsync(ct);

        return new DistrictDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            CountryId = entity.CountryId,
            CountryName = country.Name,
            StateId = entity.StateId,
            StateName = state.Name,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task<DistrictDto> UpdateDistrictAsync(string id, UpsertDistrictRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.Districts.FirstOrDefaultAsync(d => d.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "DISTRICT_NOT_FOUND", $"District '{id}' not found.");

        var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CountryId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_COUNTRY", $"Country '{request.CountryId}' not found.");
        var state = await _db.States.AsNoTracking().FirstOrDefaultAsync(s => s.Id == request.StateId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATE", $"State '{request.StateId}' not found.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code) ? entity.Code : request.Code.Trim().ToUpperInvariant();

        if (await _db.Districts.AnyAsync(d => d.Id != id && d.StateId == state.Id && d.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_DISTRICT", $"District '{name}' already exists in '{state.Name}'.");

        if (await _db.Districts.AnyAsync(d => d.Id != id && d.StateId == state.Id && d.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_DISTRICT_CODE", $"District code '{code}' already exists in '{state.Name}'.");

        entity.Name = name;
        entity.Code = code;
        entity.CountryId = country.Id;
        entity.StateId = state.Id;
        entity.IsActive = IsActiveStatus(request.Status);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return new DistrictDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            CountryId = entity.CountryId,
            CountryName = country.Name,
            StateId = entity.StateId,
            StateName = state.Name,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task DeleteDistrictAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Districts.FirstOrDefaultAsync(d => d.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "DISTRICT_NOT_FOUND", $"District '{id}' not found.");

        var cityCount = await _db.Cities.CountAsync(c => c.DistrictId == id, ct);
        if (cityCount > 0)
            throw new AppException(StatusCodes.Status409Conflict, "DISTRICT_IN_USE", $"Cannot delete district: referenced by {cityCount} city(ies).");

        _db.Districts.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    // ---------------- CITIES ----------------

    public async Task<IReadOnlyList<CityDto>> GetCitiesAsync(string? countryId, string? stateId, string? districtId, string? status, CancellationToken ct = default)
    {
        var activeFilter = ParseStatusFilter(status);
        var query = _db.Cities.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(countryId)) query = query.Where(c => c.CountryId == countryId.Trim());
        if (!string.IsNullOrWhiteSpace(stateId)) query = query.Where(c => c.StateId == stateId.Trim());
        if (!string.IsNullOrWhiteSpace(districtId)) query = query.Where(c => c.DistrictId == districtId.Trim());
        if (activeFilter.HasValue) query = query.Where(c => c.IsActive == activeFilter.Value);

        var cities = await query.OrderBy(c => c.Name).ToListAsync(ct);
        var countryNames = await _db.Countries.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        var stateNames = await _db.States.AsNoTracking().ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var districtNames = await _db.Districts.AsNoTracking().ToDictionaryAsync(d => d.Id, d => d.Name, ct);

        return cities.Select(c => new CityDto
        {
            Id = c.Id,
            Code = c.Code,
            Name = c.Name,
            CountryId = c.CountryId,
            CountryName = countryNames.GetValueOrDefault(c.CountryId, "—"),
            StateId = c.StateId,
            StateName = stateNames.GetValueOrDefault(c.StateId, "—"),
            DistrictId = c.DistrictId,
            DistrictName = districtNames.GetValueOrDefault(c.DistrictId, "—"),
            PinCode = c.PinCode ?? string.Empty,
            Status = c.IsActive ? "Active" : "Inactive",
            IsActive = c.IsActive,
            CreatedAt = c.CreatedAtUtc.ToString("O")
        }).ToList();
    }

    public async Task<CityDto> CreateCityAsync(UpsertCityRequestDto request, CancellationToken ct = default)
    {
        var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CountryId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_COUNTRY", $"Country '{request.CountryId}' not found.");
        var state = await _db.States.AsNoTracking().FirstOrDefaultAsync(s => s.Id == request.StateId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATE", $"State '{request.StateId}' not found.");
        var district = await _db.Districts.AsNoTracking().FirstOrDefaultAsync(d => d.Id == request.DistrictId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DISTRICT", $"District '{request.DistrictId}' not found.");

        var pin = request.PinCode?.Trim();
        if (country.Id == "CTR-IN" && !string.IsNullOrEmpty(pin) && !PinCodeRegex().IsMatch(pin))
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR", "Indian PIN Code must be a 6-digit numeric string.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code)
            ? await GenerateNextCodeAsync("CTY", _db.Cities.Select(c => c.Code), ct)
            : request.Code.Trim().ToUpperInvariant();

        if (await _db.Cities.AnyAsync(c => c.DistrictId == district.Id && c.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CITY", $"City '{name}' already exists in '{district.Name}'.");

        if (await _db.Cities.AnyAsync(c => c.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CITY_CODE", $"City code '{code}' already exists.");

        var entity = new City
        {
            Id = await GenerateUniqueIdAsync("CTY", code, _db.Cities.Select(c => c.Id), ct),
            Code = code,
            Name = name,
            CountryId = country.Id,
            StateId = state.Id,
            DistrictId = district.Id,
            PinCode = pin,
            IsActive = IsActiveStatus(request.Status),
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.Cities.Add(entity);
        await _db.SaveChangesAsync(ct);

        return new CityDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            CountryId = entity.CountryId,
            CountryName = country.Name,
            StateId = entity.StateId,
            StateName = state.Name,
            DistrictId = entity.DistrictId,
            DistrictName = district.Name,
            PinCode = entity.PinCode ?? string.Empty,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task<CityDto> UpdateCityAsync(string id, UpsertCityRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.Cities.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "CITY_NOT_FOUND", $"City '{id}' not found.");

        var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CountryId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_COUNTRY", $"Country '{request.CountryId}' not found.");
        var state = await _db.States.AsNoTracking().FirstOrDefaultAsync(s => s.Id == request.StateId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATE", $"State '{request.StateId}' not found.");
        var district = await _db.Districts.AsNoTracking().FirstOrDefaultAsync(d => d.Id == request.DistrictId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DISTRICT", $"District '{request.DistrictId}' not found.");

        var pin = request.PinCode?.Trim();
        if (country.Id == "CTR-IN" && !string.IsNullOrEmpty(pin) && !PinCodeRegex().IsMatch(pin))
            throw new AppException(StatusCodes.Status400BadRequest, "VALIDATION_ERROR", "Indian PIN Code must be a 6-digit numeric string.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code) ? entity.Code : request.Code.Trim().ToUpperInvariant();

        if (await _db.Cities.AnyAsync(c => c.Id != id && c.DistrictId == district.Id && c.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CITY", $"City '{name}' already exists in '{district.Name}'.");

        if (await _db.Cities.AnyAsync(c => c.Id != id && c.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_CITY_CODE", $"City code '{code}' already exists.");

        entity.Name = name;
        entity.Code = code;
        entity.CountryId = country.Id;
        entity.StateId = state.Id;
        entity.DistrictId = district.Id;
        entity.PinCode = pin;
        entity.IsActive = IsActiveStatus(request.Status);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return new CityDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            CountryId = entity.CountryId,
            CountryName = country.Name,
            StateId = entity.StateId,
            StateName = state.Name,
            DistrictId = entity.DistrictId,
            DistrictName = district.Name,
            PinCode = entity.PinCode ?? string.Empty,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task DeleteCityAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Cities.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "CITY_NOT_FOUND", $"City '{id}' not found.");

        var areaCount = await _db.Areas.CountAsync(a => a.CityId == id, ct);
        if (areaCount > 0)
            throw new AppException(StatusCodes.Status409Conflict, "CITY_IN_USE", $"Cannot delete city: referenced by {areaCount} area(s).");

        _db.Cities.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    // ---------------- AREAS ----------------

    public async Task<IReadOnlyList<AreaDto>> GetAreasAsync(string? countryId, string? stateId, string? districtId, string? cityId, string? status, CancellationToken ct = default)
    {
        var activeFilter = ParseStatusFilter(status);
        var query = _db.Areas.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(countryId)) query = query.Where(a => a.CountryId == countryId.Trim());
        if (!string.IsNullOrWhiteSpace(stateId)) query = query.Where(a => a.StateId == stateId.Trim());
        if (!string.IsNullOrWhiteSpace(districtId)) query = query.Where(a => a.DistrictId == districtId.Trim());
        if (!string.IsNullOrWhiteSpace(cityId)) query = query.Where(a => a.CityId == cityId.Trim());
        if (activeFilter.HasValue) query = query.Where(a => a.IsActive == activeFilter.Value);

        var areas = await query.OrderBy(a => a.Name).ToListAsync(ct);
        var countryNames = await _db.Countries.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        var stateNames = await _db.States.AsNoTracking().ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var districtNames = await _db.Districts.AsNoTracking().ToDictionaryAsync(d => d.Id, d => d.Name, ct);
        var cityNames = await _db.Cities.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Name, ct);

        return areas.Select(a => new AreaDto
        {
            Id = a.Id,
            Code = a.Code,
            Name = a.Name,
            CountryId = a.CountryId,
            CountryName = countryNames.GetValueOrDefault(a.CountryId, "—"),
            StateId = a.StateId,
            StateName = stateNames.GetValueOrDefault(a.StateId, "—"),
            DistrictId = a.DistrictId,
            DistrictName = districtNames.GetValueOrDefault(a.DistrictId, "—"),
            CityId = a.CityId,
            CityName = cityNames.GetValueOrDefault(a.CityId, "—"),
            PinCode = a.PinCode ?? string.Empty,
            Description = a.Description ?? string.Empty,
            Status = a.IsActive ? "Active" : "Inactive",
            IsActive = a.IsActive,
            CreatedAt = a.CreatedAtUtc.ToString("O")
        }).ToList();
    }

    public async Task<AreaDto> CreateAreaAsync(UpsertAreaRequestDto request, CancellationToken ct = default)
    {
        var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CountryId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_COUNTRY", $"Country '{request.CountryId}' not found.");
        var state = await _db.States.AsNoTracking().FirstOrDefaultAsync(s => s.Id == request.StateId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATE", $"State '{request.StateId}' not found.");
        var district = await _db.Districts.AsNoTracking().FirstOrDefaultAsync(d => d.Id == request.DistrictId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DISTRICT", $"District '{request.DistrictId}' not found.");
        var city = await _db.Cities.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CityId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_CITY", $"City '{request.CityId}' not found.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code)
            ? await GenerateNextCodeAsync("ARE", _db.Areas.Select(a => a.Code), ct)
            : request.Code.Trim().ToUpperInvariant();

        if (await _db.Areas.AnyAsync(a => a.CityId == city.Id && a.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_AREA", $"Area '{name}' already exists in '{city.Name}'.");

        if (await _db.Areas.AnyAsync(a => a.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_AREA_CODE", $"Area code '{code}' already exists.");

        var entity = new Area
        {
            Id = await GenerateUniqueIdAsync("ARE", code, _db.Areas.Select(a => a.Id), ct),
            Code = code,
            Name = name,
            CountryId = country.Id,
            StateId = state.Id,
            DistrictId = district.Id,
            CityId = city.Id,
            PinCode = request.PinCode?.Trim(),
            Description = request.Description?.Trim(),
            IsActive = IsActiveStatus(request.Status),
            CreatedAtUtc = DateTime.UtcNow
        };
        _db.Areas.Add(entity);
        await _db.SaveChangesAsync(ct);

        return new AreaDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            CountryId = entity.CountryId,
            CountryName = country.Name,
            StateId = entity.StateId,
            StateName = state.Name,
            DistrictId = entity.DistrictId,
            DistrictName = district.Name,
            CityId = entity.CityId,
            CityName = city.Name,
            PinCode = entity.PinCode ?? string.Empty,
            Description = entity.Description ?? string.Empty,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task<AreaDto> UpdateAreaAsync(string id, UpsertAreaRequestDto request, CancellationToken ct = default)
    {
        var entity = await _db.Areas.FirstOrDefaultAsync(a => a.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "AREA_NOT_FOUND", $"Area '{id}' not found.");

        var country = await _db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CountryId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_COUNTRY", $"Country '{request.CountryId}' not found.");
        var state = await _db.States.AsNoTracking().FirstOrDefaultAsync(s => s.Id == request.StateId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATE", $"State '{request.StateId}' not found.");
        var district = await _db.Districts.AsNoTracking().FirstOrDefaultAsync(d => d.Id == request.DistrictId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_DISTRICT", $"District '{request.DistrictId}' not found.");
        var city = await _db.Cities.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CityId, ct)
            ?? throw new AppException(StatusCodes.Status400BadRequest, "INVALID_CITY", $"City '{request.CityId}' not found.");

        var name = request.Name.Trim();
        var code = string.IsNullOrWhiteSpace(request.Code) ? entity.Code : request.Code.Trim().ToUpperInvariant();

        if (await _db.Areas.AnyAsync(a => a.Id != id && a.CityId == city.Id && a.Name.ToLower() == name.ToLower(), ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_AREA", $"Area '{name}' already exists in '{city.Name}'.");

        if (await _db.Areas.AnyAsync(a => a.Id != id && a.Code == code, ct))
            throw new AppException(StatusCodes.Status409Conflict, "DUPLICATE_AREA_CODE", $"Area code '{code}' already exists.");

        entity.Name = name;
        entity.Code = code;
        entity.CountryId = country.Id;
        entity.StateId = state.Id;
        entity.DistrictId = district.Id;
        entity.CityId = city.Id;
        entity.PinCode = request.PinCode?.Trim();
        entity.Description = request.Description?.Trim();
        entity.IsActive = IsActiveStatus(request.Status);
        entity.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return new AreaDto
        {
            Id = entity.Id,
            Code = entity.Code,
            Name = entity.Name,
            CountryId = entity.CountryId,
            CountryName = country.Name,
            StateId = entity.StateId,
            StateName = state.Name,
            DistrictId = entity.DistrictId,
            DistrictName = district.Name,
            CityId = entity.CityId,
            CityName = city.Name,
            PinCode = entity.PinCode ?? string.Empty,
            Description = entity.Description ?? string.Empty,
            Status = entity.IsActive ? "Active" : "Inactive",
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAtUtc.ToString("O")
        };
    }

    public async Task DeleteAreaAsync(string id, CancellationToken ct = default)
    {
        var entity = await _db.Areas.FirstOrDefaultAsync(a => a.Id == id, ct)
            ?? throw new AppException(StatusCodes.Status404NotFound, "AREA_NOT_FOUND", $"Area '{id}' not found.");

        _db.Areas.Remove(entity);
        await _db.SaveChangesAsync(ct);
    }

    private static bool? ParseStatusFilter(string? status)
    {
        var s = (status ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(s) || s == "all") return null;
        if (s == "active") return true;
        if (s == "inactive") return false;
        throw new AppException(StatusCodes.Status400BadRequest, "INVALID_STATUS_FILTER", "Status filter must be all, Active, or Inactive.");
    }

    private static bool IsActiveStatus(string? status) =>
        !string.Equals((status ?? "Active").Trim(), "Inactive", StringComparison.OrdinalIgnoreCase);

    private static async Task<string> GenerateNextCodeAsync(string prefix, IQueryable<string> existingCodes, CancellationToken ct)
    {
        var count = await existingCodes.CountAsync(ct);
        return $"{prefix}-{(count + 1):D2}";
    }

    private static async Task<string> GenerateUniqueIdAsync(string prefix, string code, IQueryable<string> existingIds, CancellationToken ct)
    {
        var clean = Regex.Replace(code.ToUpperInvariant(), "[^A-Z0-9]", string.Empty);
        var candidate = $"{prefix}-{clean}";
        if (candidate.Length > 32) candidate = candidate[..32];
        var idList = await existingIds.ToListAsync(ct);
        var ids = new HashSet<string>(idList, StringComparer.OrdinalIgnoreCase);
        if (!ids.Contains(candidate)) return candidate;
        var i = 2;
        while (ids.Contains($"{candidate}-{i}")) i++;
        return $"{candidate}-{i}";
    }

    [GeneratedRegex(@"^[1-9][0-9]{5}$", RegexOptions.None, 200)]
    private static partial Regex PinCodeRegex();
}

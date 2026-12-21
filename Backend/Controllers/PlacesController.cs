using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printmedia.DTOs.Places;
using Printmedia.Services;

namespace Printmedia.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/places")]
[Route("api/v1/places")]
[Produces("application/json")]
public sealed class PlacesController : ControllerBase
{
    private readonly IPlacesService _placesService;

    public PlacesController(IPlacesService placesService)
    {
        _placesService = placesService;
    }

    // ---------------- COUNTRIES ----------------

    [HttpGet("countries")]
    [ProducesResponseType(typeof(IReadOnlyList<CountryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<CountryDto>>> GetCountries(
        [FromQuery] string? status = "all",
        CancellationToken ct = default) =>
        Ok(await _placesService.GetCountriesAsync(status, ct));

    [HttpPost("countries")]
    [ProducesResponseType(typeof(CountryDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CountryDto>> CreateCountry(
        [FromBody] UpsertCountryRequestDto request,
        CancellationToken ct = default)
    {
        var created = await _placesService.CreateCountryAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("countries/{id}")]
    [ProducesResponseType(typeof(CountryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CountryDto>> UpdateCountry(
        string id,
        [FromBody] UpsertCountryRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _placesService.UpdateCountryAsync(id, request, ct));

    [HttpDelete("countries/{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<object>> DeleteCountry(string id, CancellationToken ct = default)
    {
        await _placesService.DeleteCountryAsync(id, ct);
        return Ok(new { deleted = true });
    }

    // ---------------- STATES ----------------

    [HttpGet("states")]
    [ProducesResponseType(typeof(IReadOnlyList<StateDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<StateDto>>> GetStates(
        [FromQuery] string? countryId = null,
        [FromQuery] string? status = "all",
        CancellationToken ct = default) =>
        Ok(await _placesService.GetStatesAsync(countryId, status, ct));

    [HttpPost("states")]
    [ProducesResponseType(typeof(StateDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<StateDto>> CreateState(
        [FromBody] UpsertStateRequestDto request,
        CancellationToken ct = default)
    {
        var created = await _placesService.CreateStateAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("states/{id}")]
    [ProducesResponseType(typeof(StateDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<StateDto>> UpdateState(
        string id,
        [FromBody] UpsertStateRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _placesService.UpdateStateAsync(id, request, ct));

    [HttpDelete("states/{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> DeleteState(string id, CancellationToken ct = default)
    {
        await _placesService.DeleteStateAsync(id, ct);
        return Ok(new { deleted = true });
    }

    // ---------------- DISTRICTS ----------------

    [HttpGet("districts")]
    [ProducesResponseType(typeof(IReadOnlyList<DistrictDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<DistrictDto>>> GetDistricts(
        [FromQuery] string? countryId = null,
        [FromQuery] string? stateId = null,
        [FromQuery] string? status = "all",
        CancellationToken ct = default) =>
        Ok(await _placesService.GetDistrictsAsync(countryId, stateId, status, ct));

    [HttpPost("districts")]
    [ProducesResponseType(typeof(DistrictDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<DistrictDto>> CreateDistrict(
        [FromBody] UpsertDistrictRequestDto request,
        CancellationToken ct = default)
    {
        var created = await _placesService.CreateDistrictAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("districts/{id}")]
    [ProducesResponseType(typeof(DistrictDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DistrictDto>> UpdateDistrict(
        string id,
        [FromBody] UpsertDistrictRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _placesService.UpdateDistrictAsync(id, request, ct));

    [HttpDelete("districts/{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> DeleteDistrict(string id, CancellationToken ct = default)
    {
        await _placesService.DeleteDistrictAsync(id, ct);
        return Ok(new { deleted = true });
    }

    // ---------------- CITIES ----------------

    [HttpGet("cities")]
    [ProducesResponseType(typeof(IReadOnlyList<CityDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<CityDto>>> GetCities(
        [FromQuery] string? countryId = null,
        [FromQuery] string? stateId = null,
        [FromQuery] string? districtId = null,
        [FromQuery] string? status = "all",
        CancellationToken ct = default) =>
        Ok(await _placesService.GetCitiesAsync(countryId, stateId, districtId, status, ct));

    [HttpPost("cities")]
    [ProducesResponseType(typeof(CityDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<CityDto>> CreateCity(
        [FromBody] UpsertCityRequestDto request,
        CancellationToken ct = default)
    {
        var created = await _placesService.CreateCityAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("cities/{id}")]
    [ProducesResponseType(typeof(CityDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CityDto>> UpdateCity(
        string id,
        [FromBody] UpsertCityRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _placesService.UpdateCityAsync(id, request, ct));

    [HttpDelete("cities/{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> DeleteCity(string id, CancellationToken ct = default)
    {
        await _placesService.DeleteCityAsync(id, ct);
        return Ok(new { deleted = true });
    }

    // ---------------- AREAS ----------------

    [HttpGet("areas")]
    [ProducesResponseType(typeof(IReadOnlyList<AreaDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AreaDto>>> GetAreas(
        [FromQuery] string? countryId = null,
        [FromQuery] string? stateId = null,
        [FromQuery] string? districtId = null,
        [FromQuery] string? cityId = null,
        [FromQuery] string? status = "all",
        CancellationToken ct = default) =>
        Ok(await _placesService.GetAreasAsync(countryId, stateId, districtId, cityId, status, ct));

    [HttpPost("areas")]
    [ProducesResponseType(typeof(AreaDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<AreaDto>> CreateArea(
        [FromBody] UpsertAreaRequestDto request,
        CancellationToken ct = default)
    {
        var created = await _placesService.CreateAreaAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("areas/{id}")]
    [ProducesResponseType(typeof(AreaDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AreaDto>> UpdateArea(
        string id,
        [FromBody] UpsertAreaRequestDto request,
        CancellationToken ct = default) =>
        Ok(await _placesService.UpdateAreaAsync(id, request, ct));

    [HttpDelete("areas/{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> DeleteArea(string id, CancellationToken ct = default)
    {
        await _placesService.DeleteAreaAsync(id, ct);
        return Ok(new { deleted = true });
    }
}

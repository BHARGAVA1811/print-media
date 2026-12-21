using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Printmedia.Common;

public sealed class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;

    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
    {
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = httpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString()
                      ?? httpContext.TraceIdentifier;

        if (exception is AppException appEx)
        {
            var problem = new ProblemDetails
            {
                Status = appEx.StatusCode,
                Title = GetTitle(appEx.StatusCode),
                Detail = appEx.Message,
                Instance = httpContext.Request.Path,
                Type = $"https://httpstatuses.com/{appEx.StatusCode}"
            };
            problem.Extensions["code"] = appEx.ErrorCode;
            problem.Extensions["traceId"] = traceId;
            if (appEx.FieldErrors is { Count: > 0 })
            {
                problem.Extensions["errors"] = appEx.FieldErrors;
            }

            httpContext.Response.StatusCode = appEx.StatusCode;
            httpContext.Response.ContentType = "application/problem+json";
            await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
            return true;
        }

        _logger.LogError(exception, "Unhandled exception on {Method} {Path} (TraceId: {TraceId})",
            httpContext.Request.Method, httpContext.Request.Path, traceId);

        var serverProblem = new ProblemDetails
        {
            Status = StatusCodes.Status500InternalServerError,
            Title = "An unexpected server error occurred.",
            Detail = "Please try again later. If the problem persists, contact your administrator.",
            Instance = httpContext.Request.Path,
            Type = "https://httpstatuses.com/500"
        };
        serverProblem.Extensions["code"] = "SERVER_ERROR";
        serverProblem.Extensions["traceId"] = traceId;

        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        httpContext.Response.ContentType = "application/problem+json";
        await httpContext.Response.WriteAsJsonAsync(serverProblem, cancellationToken);
        return true;
    }

    private static string GetTitle(int statusCode) => statusCode switch
    {
        StatusCodes.Status400BadRequest => "Bad Request",
        StatusCodes.Status401Unauthorized => "Unauthorized",
        StatusCodes.Status403Forbidden => "Forbidden",
        StatusCodes.Status404NotFound => "Not Found",
        StatusCodes.Status409Conflict => "Conflict",
        StatusCodes.Status422UnprocessableEntity => "One or more validation errors occurred.",
        StatusCodes.Status423Locked => "Account Locked",
        StatusCodes.Status429TooManyRequests => "Too Many Requests",
        _ => "Request Error"
    };
}

namespace Printmedia.Common;

public sealed class ApiResponse<T>
{
    public bool Success { get; init; } = true;
    public string Message { get; init; } = "Operation completed successfully.";
    public T? Data { get; init; }
    public IDictionary<string, string[]>? Errors { get; init; }

    public static ApiResponse<T> Ok(T data, string message = "Operation completed successfully.") =>
        new()
        {
            Success = true,
            Message = message,
            Data = data,
            Errors = null
        };
}

public sealed class AppException : Exception
{
    public int StatusCode { get; }
    public string ErrorCode { get; }
    public IDictionary<string, string[]>? FieldErrors { get; }

    public AppException(
        int statusCode,
        string errorCode,
        string message,
        IDictionary<string, string[]>? fieldErrors = null)
        : base(message)
    {
        StatusCode = statusCode;
        ErrorCode = errorCode;
        FieldErrors = fieldErrors;
    }
}

/**
 * Centralized HTTP & ASP.NET Core ProblemDetails Error Normalizer (Phase 13).
 * Never exposes stack traces, SQL errors, or internal server diagnostics in UI messages.
 */

const STATUS_MESSAGES = {
  400: 'Invalid request or validation error. Check highlighted inputs.',
  401: 'Your session has expired or requires authentication.',
  403: 'Access denied. You do not have permission for this action.',
  404: 'The requested record could not be found.',
  409: 'Conflict or duplicate operation detected. Refresh to inspect latest state.',
  422: 'Submitted data failed business validation rules.',
  423: 'Account is temporarily locked due to repeated failed sign-in attempts. Please try again later.',
  429: 'Too many requests. Wait briefly before retrying.',
  500: 'An unexpected server error occurred. Please try again later.',
  502: 'Upstream service temporarily unavailable (502).',
  503: 'Service temporarily unavailable for maintenance (503).',
  504: 'Server gateway timed out (504). Verify whether the transaction completed before retrying.',
  530: 'Backend tunnel is temporarily unavailable (530). Confirm the Cloudflare tunnel is running and reachable.',
};

const STATUS_CODES = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'UNPROCESSABLE_ENTITY',
  423: 'ACCOUNT_LOCKED',
  429: 'RATE_LIMITED',
  500: 'SERVER_ERROR',
  502: 'BAD_GATEWAY',
  503: 'SERVICE_UNAVAILABLE',
  504: 'GATEWAY_TIMEOUT',
  530: 'CLOUDFLARE_TUNNEL_UNAVAILABLE',
};

function sanitizeFieldErrors(rawErrors) {
  if (!rawErrors || typeof rawErrors !== 'object') return {};
  const mapped = {};
  for (const [k, v] of Object.entries(rawErrors)) {
    const camelKey = k ? k.charAt(0).toLowerCase() + k.slice(1) : k;
    mapped[camelKey] = Array.isArray(v) ? v.map(String) : [String(v)];
  }
  return mapped;
}

export function normalizeApiError(error) {
  // Already normalized standard error object
  if (error && error.success === false && error.code && error.message) {
    return error;
  }

  // Request intentionally canceled via AbortController
  if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
    return {
      success: false,
      message: 'Request cancelled.',
      code: 'REQUEST_CANCELLED',
      errors: {},
      status: 0,
      isCanceled: true,
      isTimeout: false,
      isConflict: false,
      isUnauthorized: false,
    };
  }

  // Timeout before response (important: financial mutations must NOT auto-retry!)
  if (error?.code === 'ECONNABORTED' || String(error?.message || '').toLowerCase().includes('timeout')) {
    return {
      success: false,
      message: 'Request timed out. Verify record status before re-submitting financial entries.',
      code: 'REQUEST_TIMEOUT',
      errors: {},
      status: 408,
      isCanceled: false,
      isTimeout: true,
      isConflict: false,
      isUnauthorized: false,
    };
  }

  const response = error?.response;
  if (!response) {
    // Plain JS validation/domain Error or network offline failure
    const isNetwork = error?.isAxiosError || error?.code === 'ERR_NETWORK';
    return {
      success: false,
      message: isNetwork
        ? 'Network connection unavailable. Confirm API connectivity without repeating submitted payments.'
        : error?.message || 'Unexpected error occurred.',
      code: isNetwork ? 'NETWORK_ERROR' : error?.code || 'CLIENT_ERROR',
      errors: sanitizeFieldErrors(error?.fieldErrors || error?.errors),
      status: error?.status || (isNetwork ? 0 : 400),
      isCanceled: false,
      isTimeout: false,
      isConflict: false,
      isUnauthorized: false,
    };
  }

  const status = Number(response.status || 500);
  const rawBody = response.data;
  const contentType = String(response.headers?.['content-type'] || response.headers?.get?.('content-type') || '').toLowerCase();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    (typeof rawBody === 'string' && /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(rawBody));
  const body = rawBody && typeof rawBody === 'object' ? rawBody : {};

  // Parse ASP.NET Core ProblemDetails / ValidationProblemDetails OR standard wrapper
  const problemMessage = looksLikeHtml
    ? STATUS_MESSAGES[status] ||
      'Backend returned an unexpected HTML page instead of JSON. Check tunnel availability and API URL.'
    : body.detail ||
      body.message ||
      body.title ||
      STATUS_MESSAGES[status] ||
      'Unexpected API error.';

  const fieldErrors = sanitizeFieldErrors(body.errors);
  const firstFieldMsg = Object.values(fieldErrors).flat()[0];

  return {
    success: false,
    message: status === 400 && firstFieldMsg && body.title === 'One or more validation errors occurred.'
      ? firstFieldMsg
      : String(problemMessage),
    code: looksLikeHtml && !body.code ? (STATUS_CODES[status] || 'INVALID_RESPONSE') : body.code || STATUS_CODES[status] || `HTTP_${status}`,
    errors: fieldErrors,
    status,
    traceId: body.traceId || '',
    type: body.type || '',
    isCanceled: false,
    isTimeout: status === 504,
    isConflict: status === 409,
    isUnauthorized: status === 401,
  };
}

export function createNormalizedError(error) {
  const normalized = normalizeApiError(error);
  const err = new Error(normalized.message);
  err.normalized = normalized;
  err.status = normalized.status;
  err.code = normalized.code;
  err.errors = normalized.errors;
  err.fieldErrors = Object.fromEntries(
    Object.entries(normalized.errors || {}).map(([k, arr]) => [k, Array.isArray(arr) ? arr[0] : arr])
  );
  err.isCanceled = normalized.isCanceled;
  err.isTimeout = normalized.isTimeout;
  err.isConflict = normalized.isConflict;
  err.isUnauthorized = normalized.isUnauthorized;
  err.traceId = normalized.traceId;
  return err;
}

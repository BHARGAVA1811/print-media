import { useCallback, useEffect, useRef, useState } from 'react';
import { createAbortController } from '../api/apiClient';
import { normalizeApiError } from '../api/apiErrorHandler';

/**
 * Imperative API Invocation Hook with Cancellation & Normalized Errors (Phase 13).
 */
export function useApi(asyncFn) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);
  const fnRef = useRef(asyncFn);

  useEffect(() => {
    fnRef.current = asyncFn;
  }, [asyncFn]);

  const cancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => () => cancel(), [cancel]);

  const execute = useCallback(async (...args) => {
    cancel();
    const controller = createAbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const result = await fnRef.current(...args, { signal: controller.signal });
      setData(result);
      setLoading(false);
      return result;
    } catch (err) {
      const normalized = normalizeApiError(err);
      if (!normalized.isCanceled) {
        setError(normalized);
      }
      setLoading(false);
      throw normalized;
    }
  }, [cancel]);

  const reset = useCallback(() => {
    cancel();
    setData(null);
    setError(null);
    setLoading(false);
  }, [cancel]);

  return {
    data,
    loading,
    error,
    execute,
    cancel,
    reset,
  };
}

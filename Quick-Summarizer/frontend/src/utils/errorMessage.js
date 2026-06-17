/**
 * Extracts the best available human-readable message from a failed API
 * call. Checks, in order: a network-level friendly message (attached by
 * the response interceptor when the request never reached the server),
 * the server's own JSON error message, then a caller-provided fallback.
 */
export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return err?.friendlyMessage || err?.response?.data?.error || fallback
}

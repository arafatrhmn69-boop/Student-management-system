/**
 * Extracts the most useful message from an `apiFetch` failure.
 *
 * Laravel validation errors come back as:
 *   { error: "Invalid request data.", details: [{ path, message }] }
 * The field-level message is friendlier than the generic headline, so prefer it.
 */
export function apiErrorMessage(error: unknown, fallback = "Request failed."): string {
  if (error instanceof Error) {
    const details = (error as Error & { data?: { details?: { message?: string }[] } }).data?.details;
    if (Array.isArray(details) && details.length > 0 && details[0]?.message) {
      return String(details[0].message);
    }
    return error.message || fallback;
  }

  return fallback;
}

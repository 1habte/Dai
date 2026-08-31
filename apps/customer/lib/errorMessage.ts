// Raw error text (Java exception names, "fetch failed", AbortController
// messages) leaking straight into the UI reads as broken rather than as a
// network hiccup. Translate the common cases into something a user can
// actually act on; anything else (real API validation errors, etc.) passes
// through unchanged since it's already meaningful.
export function friendlyErrorMessage(raw: string | null | undefined): string {
  if (!raw) return "Something went wrong. Please try again.";
  const lower = raw.toLowerCase();

  if (
    lower.includes("unknownhostexception") ||
    lower.includes("unable to resolve host") ||
    lower.includes("network request failed") ||
    lower.includes("failed to connect")
  ) {
    return "Couldn't connect. Check your internet connection and try again.";
  }

  if (
    lower.includes("timed out") ||
    lower.includes("timeout") ||
    lower.includes("request has been canceled") ||
    lower.includes("request has been cancelled") ||
    lower.includes("aborterror")
  ) {
    return "That took too long. Please try again.";
  }

  if (lower.includes("fetch failed")) {
    return "Couldn't reach the server. Check your connection and try again.";
  }

  return raw;
}

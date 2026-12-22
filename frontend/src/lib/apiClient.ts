/**
 * Lightweight API fetch wrapper with timeout & Render free-tier cold-start messaging.
 * Never attaches secret keys; callers pass only the user's Supabase access token.
 */
export const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || ""
).replace(/\/$/, "");

export async function apiFetch(
  path: string,
  init: RequestInit = {},
  timeoutMs = 25_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: init.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "The server is waking up or took too long to respond. Please retry in a few seconds."
      );
    }
    throw new Error("Unable to reach the EventRanker API. Check your connection and retry.");
  } finally {
    window.clearTimeout(timer);
  }
}

/** Server-only Laravel origin for initial page loads and same-origin API rewrites. */
export const API_BASE = (
  process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

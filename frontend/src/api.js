// All backend calls go through here. By default the API is reached at the
// relative path /api, which Vite (dev) or Nginx (Docker/Kubernetes) proxies to
// the backend. Set VITE_API_BASE_URL at build time to call a different host.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const TIMEOUT_MS = 10000;

async function get(path, { signal } = {}) {
  // Never wait forever: give up after TIMEOUT_MS so the UI can offer "Try again".
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const combined = signal && AbortSignal.any ? AbortSignal.any([signal, timeout]) : signal || timeout;
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { signal: combined, headers: { Accept: 'application/json' } });
  } catch (err) {
    if (timeout.aborted) {
      throw new ApiError(0, 'The server is taking too long to respond. Please try again.');
    }
    if (err.name === 'AbortError') throw err; // the page navigated away: not an error
    throw new ApiError(0, 'Cannot reach the MangaVerse server. Check your connection and try again.');
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON response (e.g. proxy error page)
  }
  if (!res.ok) {
    const unavailable = [502, 503, 504].includes(res.status);
    throw new ApiError(
      res.status,
      body?.message ||
        (unavailable
          ? 'MangaVerse is temporarily unavailable (it may be restarting). Please try again in a few seconds.'
          : `Request failed (${res.status})`)
    );
  }
  return body;
}

export const api = {
  listManga: (params = {}, opts) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return get(`/manga${qs ? `?${qs}` : ''}`, opts);
  },
  getManga: (id, opts) => get(`/manga/${encodeURIComponent(id)}`, opts),
  getChapters: (id, opts) => get(`/manga/${encodeURIComponent(id)}/chapters`, opts),
  getChapter: (id, opts) => get(`/chapters/${encodeURIComponent(id)}`, opts),
  getGenres: (opts) => get('/genres', opts),
};

// Image URLs stored in the DB are relative to the site root ("/api/assets/...").
export function assetUrl(path) {
  if (!path || /^https?:\/\//.test(path)) return path;
  if (API_BASE.startsWith('http')) return new URL(path, API_BASE).toString();
  return path;
}

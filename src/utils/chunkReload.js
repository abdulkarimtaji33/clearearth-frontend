const CHUNK_RELOAD_COUNT = 'chunk_reload_count';
const CHUNK_RELOAD_AT = 'chunk_reload_at';
const MAX_AUTO_RELOADS = 2;
const RELOAD_QUIET_MS = 60000;

export function isChunkLoadError(error) {
  const message = String(error?.message || error || '');
  return (
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('Importing a module script failed') ||
    message.includes('error loading dynamically imported module') ||
    message.includes('Loading chunk') ||
    message.includes('Loading CSS chunk') ||
    error?.name === 'ChunkLoadError'
  );
}

export function isChunkReloadExhausted() {
  const count = parseInt(sessionStorage.getItem(CHUNK_RELOAD_COUNT) || '0', 10);
  return count >= MAX_AUTO_RELOADS;
}

/** Reload up to MAX_AUTO_RELOADS times after a deploy so the browser picks up new hashed assets. */
export function reloadOnceForStaleChunks() {
  const count = parseInt(sessionStorage.getItem(CHUNK_RELOAD_COUNT) || '0', 10);
  if (count >= MAX_AUTO_RELOADS) return false;
  sessionStorage.setItem(CHUNK_RELOAD_COUNT, String(count + 1));
  sessionStorage.setItem(CHUNK_RELOAD_AT, String(Date.now()));
  window.location.reload();
  return true;
}

/**
 * Reset the reload counter only after a quiet period. Every successful lazy import used to clear it, and the
 * layout always loads fine, so a screen file that kept failing made the whole app reload forever.
 */
export function clearChunkReloadFlag() {
  const last = parseInt(sessionStorage.getItem(CHUNK_RELOAD_AT) || '0', 10);
  if (last && Date.now() - last < RELOAD_QUIET_MS) return;
  sessionStorage.removeItem(CHUNK_RELOAD_COUNT);
  sessionStorage.removeItem(CHUNK_RELOAD_AT);
}

export function handleChunkLoadError(error) {
  if (!isChunkLoadError(error)) return false;
  return reloadOnceForStaleChunks();
}

export function installGlobalChunkReloadHandlers() {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    reloadOnceForStaleChunks();
  });

  window.addEventListener('unhandledrejection', (event) => {
    if (handleChunkLoadError(event.reason)) {
      event.preventDefault();
    }
  });
}

// ---- Deployment awareness -------------------------------------------------------------------------------------
// The page knows which build it is running (the hashed entry script). Asking the server for the current index.html
// tells us whether a deployment has happened, or is still in progress (server briefly unreachable).

const ENTRY_RE = /\/assets\/index-[A-Za-z0-9_-]+\.js/;

/** The build this page is running, e.g. "/assets/index-AbC123.js" (null in dev mode). */
export function runningBuildId() {
  const el = document.querySelector('script[type="module"][src*="/assets/index-"]');
  const m = el?.getAttribute('src')?.match(ENTRY_RE);
  return m ? m[0] : null;
}

/** The build the server serves right now. { ok: false } while the server is unreachable / mid-deploy. */
export async function fetchServerBuild() {
  try {
    const res = await fetch(`/?_=${Date.now()}`, { cache: 'no-store', headers: { Accept: 'text/html' } });
    if (!res.ok) return { ok: false, id: null };
    const m = (await res.text()).match(ENTRY_RE);
    return { ok: true, id: m ? m[0] : null };
  } catch (_) {
    return { ok: false, id: null };
  }
}

/** True when the server is serving a different build than the one this page is running. */
export async function newBuildAvailable() {
  const mine = runningBuildId();
  if (!mine) return false;
  const server = await fetchServerBuild();
  return Boolean(server.ok && server.id && server.id !== mine);
}

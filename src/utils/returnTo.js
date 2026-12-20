/**
 * Where to go after signing in: the page someone was opening (for example from a QR code scanned with a phone camera).
 * Only pages inside the app are accepted, never another site.
 */
export const safeNext = (search) => {
  try {
    const next = new URLSearchParams(search || '').get('next');
    if (next && next.startsWith('/erp/') && !next.startsWith('//') && !next.includes('\\')) return next;
  } catch (e) { /* ignore */ }
  return null;
};

export const loginUrlFor = (location) => {
  const target = `${location.pathname}${location.search || ''}`;
  return target.startsWith('/erp/') ? `/auth/login?next=${encodeURIComponent(target)}` : '/auth/login';
};

/**
 * Server-side "site down" switch. While it is on, the server answers every API call with HTTP 500 and the code
 * SITE_DOWN, and the whole app is covered by an error screen. Reloading after the switch is off restores it.
 */
export const isSiteDown = () => Boolean(window.__siteDown);

const showScreen = () => {
  if (window.__siteDown) return;
  window.__siteDown = true;
  // Nothing behind the screen can be clicked or reached with the keyboard.
  document.activeElement?.blur?.();
  Array.from(document.body.children).forEach((el) => el.setAttribute('inert', ''));
  const screen = document.createElement('div');
  screen.setAttribute('role', 'alert');
  screen.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;background:#fff;color:#2a3547;font-family:\'Plus Jakarta Sans\',system-ui,sans-serif';
  screen.innerHTML = '<div style="font-size:clamp(72px,18vw,140px);font-weight:800;line-height:1;color:#fa896b">500</div>'
    + '<div style="font-size:clamp(22px,5vw,32px);font-weight:700">Internal Server Error</div>'
    + '<div style="font-size:16px;color:#5a6a85">Something went wrong. Please try again later.</div>';
  document.body.appendChild(screen);
};

export const installSiteDownScreen = (apiBaseUrl) => {
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const response = await nativeFetch(...args);
    if (response.status === 500) {
      try {
        const body = await response.clone().json();
        if (body?.code === 'SITE_DOWN') showScreen();
      } catch { /* an ordinary server error, not the switch */ }
    }
    return response;
  };
  // Pages that make no request on load (such as sign in) still need to show the screen.
  window.fetch(`${apiBaseUrl}/health`, { cache: 'no-store' }).catch(() => {});
};

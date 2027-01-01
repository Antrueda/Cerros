const TRIED_KEY = 'cerros_ceniza_updated_to';

const mainScript = (page: Document) =>
  page.querySelector('script[type="module"][src]')?.getAttribute('src')?.split('/').pop();

/**
 * Una pestaña abierta sigue con el juego que cargó aunque se publique otro. Si pasó eso, recarga el
 * nuevo con la sala a la mano y devuelve true.
 */
export async function updateIfOutdated(roomCode: string): Promise<boolean> {
  try {
    const answer = await fetch(window.location.pathname, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    if (!answer.ok) return false;
    const latest = mainScript(new DOMParser().parseFromString(await answer.text(), 'text/html'));
    // Cada versión se intenta una vez: si una caché insiste con la vieja, no se recarga para siempre.
    if (!latest || latest === mainScript(document) || sessionStorage.getItem(TRIED_KEY) === latest) return false;
    sessionStorage.setItem(TRIED_KEY, latest);
    window.location.replace(`${window.location.pathname}?sala=${roomCode}&v=${encodeURIComponent(latest)}`);
    return true;
  } catch {
    return false;
  }
}

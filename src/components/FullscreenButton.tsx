import { useEffect, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';

/** iPhone no deja que una página se ponga en pantalla completa; ahí sirve instalarla en la pantalla de inicio. */
export const canFullscreen = () => document.fullscreenEnabled;

/** Gira la pantalla cuando el navegador lo permite; si no, se queda como está. */
async function toggleFullscreen(active: boolean) {
  if (active) return document.exitFullscreen();
  await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  const turn = screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> };
  await turn?.lock?.('landscape').catch(() => {});
}

/** No aparece donde el navegador no lo permite ni en la versión instalada, que ya ocupa toda la pantalla. */
export function FullscreenButton({ className, label: withLabel = false }: { className: string; label?: boolean }) {
  const [active, setActive] = useState(Boolean(document.fullscreenElement));

  useEffect(() => {
    const update = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  if (!canFullscreen() || (!active && window.matchMedia('(display-mode: fullscreen)').matches)) return null;
  const label = active ? 'Salir de pantalla completa' : 'Pantalla completa';
  const Icon = active ? Minimize : Maximize;
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={(e) => {
        e.currentTarget.blur();
        toggleFullscreen(active).catch((err) => console.warn('Pantalla completa rechazada:', err));
      }}
      aria-label={label}
      title={label}
      className={className}
    >
      <Icon className="w-4 h-4" />
      {withLabel && <span>{label}</span>}
    </button>
  );
}

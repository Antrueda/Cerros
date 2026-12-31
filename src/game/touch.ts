export type MobileActionType =
  | 'attack' | 'dodge' | 'crouch' | 'jump' | 'interact' | 'repair' | 'reload' | 'execute'
  | 'molotov' | 'brick' | 'smoke' | 'bottle' | 'spore' | 'trap';

/** Qué botón cumple lo que pide el aviso del juego; el texto va sin la tecla. */
export function touchPrompt(prompt: string | null): { action: MobileActionType | null; text: string; also?: { action: MobileActionType; text: string } } | null {
  if (!prompt) return null;
  const parts = prompt.split(' · ').map((p) => {
    const action: MobileActionType | null = /\[U\]/.test(p) ? 'repair' : /^\[F\]/.test(p) ? 'execute' : /^\[Espacio\]/.test(p) ? 'jump' : /\[(E|Clic \/ E|Espacio \/ E)\]/.test(p) ? 'interact' : null;
    return { action, text: p.replace(/\[[^\]]*\]( \/ )?/g, '').trim() };
  });
  return { ...parts[0], also: parts[1]?.action ? { action: parts[1].action, text: parts[1].text } : undefined };
}

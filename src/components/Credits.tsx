import React, { useRef } from 'react';

/** Modelos con licencia CC BY 4.0: el crédito es obligatorio mientras estén en el juego. */
const MODELS: Array<[title: string, author: string, path: string, use: string]> = [
  ['Marcopolo Torino VW17-230', 'FrankFkN', 'marcopolo-torino-vw17-230-dbb5b344102a493185d748f1e9be9bf8', 'TransMilenio'],
  ['Busscar Micruss', 'Red Fox / nokillnando', 'busscar-micruss-60c006be9a834849895438f15d4927c0', 'busetas'],
  ['2020 Hyundai Grand i10 NIOS', '@ShreyanshChaurasia_13', '2020-hyundai-grand-i10-nios-d6edc956ab774c30a9418bb994136cfa', 'taxis y carros'],
  ['Dacia Logan Low Poly', 'Dan (solidmodelsproject)', 'dacia-logan-low-poly-aedc2d2f43fb40639d17b77f3f5c8d47', 'taxis y carros'],
  ['Isuzu FFR', 'mekanismo', 'isuzu-ffr-29931659dfe84909a226a625cf5a8f75', 'camión'],
  ['125cc Naked Motorcycle', 'drydoctoregg', '125cc-naked-motorcycle-c8c2a4c00c464c99969b1fc7503b14d2', 'motos'],
  ['Beretta 92S (M9)', 'JacopoMurru', 'beretta-92s-m9-f189b350d16f4f4c86d88803f3ac6af3', 'pistola'],
  ['Remington 870 Shotgun', 'Milin Andrei (milinam2002)', 'remington-870-shotgun-6db0ad4764d14eee8f063eea3600071b', 'escopeta'],
];

const LINK = 'text-[#f5c156] underline underline-offset-2 hover:text-[#ffd98a]';

export const Credits: React.FC<{ className: string }> = ({ className }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={className}>
        Créditos
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="creditos-titulo"
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
        className="m-auto w-[min(40rem,92vw)] max-h-[86vh] overflow-y-auto hud-panel-solid rounded-lg p-0 text-[#e6dfd1] backdrop:bg-black/70"
      >
        <div className="p-6">
          <h2 id="creditos-titulo" className="font-display text-3xl font-bold tracking-wide text-[#f4efe3]">Créditos</h2>
          <p className="mt-2 text-sm text-[#c2bbb0]">
            Vehículos y armas de fuego de Sketchfab, con licencia{' '}
            <a className={LINK} href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer">CC BY 4.0</a>.
            Se modificaron para el juego: menos polígonos, otros colores y, en el bus, puertas abiertas, fuelle e interior nuevos.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {MODELS.map(([title, author, path, use]) => (
              <li key={path}>
                <a className={LINK} href={`https://sketchfab.com/3d-models/${path}`} target="_blank" rel="noreferrer">{title}</a>
                {' '}de {author} <span className="text-[#a9a294]">({use})</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-[#c2bbb0]">
            Personajes, animaciones, ciudad y naturaleza:{' '}
            <a className={LINK} href="https://quaternius.com" target="_blank" rel="noreferrer">Quaternius</a>, dominio público (CC0).
          </p>
          <p className="mt-4 text-sm text-[#c2bbb0]">
            Sonidos grabados, dominio público (CC0):{' '}
            <a className={LINK} href="https://kenney.nl" target="_blank" rel="noreferrer">Kenney</a> y autores de{' '}
            <a className={LINK} href="https://opengameart.org" target="_blank" rel="noreferrer">OpenGameArt</a> (Fantozzi, emopreben, StarNinjas y otros).
          </p>
          <form method="dialog" className="mt-5">
            <button type="submit" className="px-6 py-2.5 bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] font-semibold text-sm rounded cursor-pointer">Cerrar</button>
          </form>
        </div>
      </dialog>
    </>
  );
};

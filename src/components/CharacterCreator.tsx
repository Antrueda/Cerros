import React, { useState } from 'react';
import {
  AGE_MODIFIERS,
  CLOTH_COLORS,
  ETHNICITY_DEFAULT_SKIN,
  EYE_COLORS,
  GARMENTS,
  HAIR_COLORS,
  HEIGHT_RANGE,
  SKIN_TONES,
} from '../game/rules';
import type {
  AgeGroup,
  BodyBuild,
  CharacterEthnicity,
  CharacterProfile,
  CharacterSex,
  FaceShape,
  HairStyle,
  GarmentId,
  Outfit,
} from '../game/types';

interface CharacterCreatorProps {
  profile: CharacterProfile;
  onChange: (next: CharacterProfile) => void;
  onConfirm: () => void;
  onBack: () => void;
  /** Acerca la cámara al rostro. */
  onFocusFace: (close: boolean) => void;
}

const SEX_OPTIONS: Array<{ id: CharacterSex; label: string }> = [
  { id: 'female', label: 'Femenino' },
  { id: 'male', label: 'Masculino' },
  { id: 'nonbinary', label: 'No binario' },
];

const AGE_OPTIONS: AgeGroup[] = ['young', 'adult', 'elder'];

const ETHNICITY_OPTIONS: Array<{ id: CharacterEthnicity; label: string }> = [
  { id: 'mestizo', label: 'Mestizo/a' },
  { id: 'afro', label: 'Afrocolombiano/a' },
  { id: 'indigena', label: 'Indígena' },
  { id: 'blanco', label: 'Blanco/a' },
  { id: 'palenquero', label: 'Palenquero/a' },
];

const HAIR_OPTIONS: Array<{ id: HairStyle; label: string }> = [
  { id: 'corto_tactico', label: 'Corto táctico' },
  { id: 'recogido_alto', label: 'Recogido alto' },
  { id: 'trenzas_afro', label: 'Trenzas afro' },
  { id: 'largo_lacio', label: 'Largo lacio' },
  { id: 'rizado_volumen', label: 'Rizado volumen' },
  { id: 'rapado_militar', label: 'Rapado militar' },
];

type Option<T> = { id: T; label: string };
type Tab = 'perfil' | 'cuerpo' | 'rostro' | 'ropa';

const TABS: Option<Tab>[] = [
  { id: 'perfil', label: 'Perfil' },
  { id: 'cuerpo', label: 'Cuerpo' },
  { id: 'rostro', label: 'Rostro' },
  { id: 'ropa', label: 'Ropa' },
];
const BODY_OPTIONS: Option<'f' | 'm'>[] = [{ id: 'f', label: 'Silueta A' }, { id: 'm', label: 'Silueta B' }];
const BUILD_OPTIONS: Option<BodyBuild>[] = [
  { id: 'delgada', label: 'Delgada' }, { id: 'media', label: 'Media' }, { id: 'atletica', label: 'Atlética' }, { id: 'robusta', label: 'Robusta' },
];
const FACE_OPTIONS: Option<FaceShape>[] = [
  { id: 'ovalada', label: 'Ovalada' }, { id: 'redonda', label: 'Redonda' }, { id: 'cuadrada', label: 'Cuadrada' },
  { id: 'alargada', label: 'Alargada' }, { id: 'corazon', label: 'Corazón' },
];
const TOPS: Option<Outfit['top']>[] = [{ id: 'camiseta', label: 'Camiseta' }, { id: 'manga_larga', label: 'Manga larga' }];
const OUTERS: Option<Outfit['outer']>[] = [{ id: 'ninguna', label: 'Ninguno' }, { id: 'chaqueta', label: 'Chaqueta' }, { id: 'chaleco', label: 'Chaleco' }];
const LEGS: Option<Outfit['legs']>[] = [{ id: 'pantalon', label: 'Pantalón' }, { id: 'bermuda', label: 'Bermuda' }, { id: 'obra', label: 'De obra' }];
const SHOES: Option<Outfit['shoes']>[] = [{ id: 'botas', label: 'Botas' }, { id: 'tenis', label: 'Tenis' }];
const HATS: Option<Outfit['hat']>[] = [{ id: 'ninguno', label: 'Sin gorra' }, { id: 'gorra', label: 'Gorra' }];

function Choice<T extends string>({ label, options, value, onPick, cols = 3 }: {
  label: string; options: Option<T>[]; value: T; onPick: (id: T) => void; cols?: 2 | 3 | 4;
}) {
  return (
    <div role="group" aria-label={label}>
      <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">{label}</span>
      <div className={`grid gap-1.5 ${cols === 2 ? 'grid-cols-2' : cols === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onPick(o.id)}
            className={`py-1.5 px-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              value === o.id ? 'bg-[#d99f38] text-[#141512]' : 'bg-[#1c1f1c] text-[#dcd5c6] hover:bg-[#2a2e29]'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ClothColor({ label, value, onPick }: { label: string; value: string; onPick: (hex: string) => void }) {
  return (
    <div className="grid grid-cols-8 gap-1.5" role="group" aria-label={label}>
      {CLOTH_COLORS.map((c) => (
        <button
          key={c.hex}
          type="button"
          aria-label={`${label}: ${c.label}`}
          aria-pressed={value === c.hex}
          onClick={() => onPick(c.hex)}
          style={{ backgroundColor: c.hex }}
          className={`h-6 rounded cursor-pointer border border-white/15 ${value === c.hex ? 'ring-2 ring-[#f0c05e]' : 'opacity-85 hover:opacity-100'}`}
        />
      ))}
    </div>
  );
}

/** Qué aporta la prenda elegida y si ya se encontró su versión mejorada. */
function Perk({ id, found }: { id: string; found?: GarmentId[] }) {
  const g = GARMENTS[id as GarmentId];
  if (!g) return null;
  const has = found?.includes(id as GarmentId);
  return (
    <p className={`text-[11px] leading-snug ${has ? 'text-[#9fe08a]' : 'text-[#b8b1a2]'}`}>
      {has ? `${g.name}: ${g.perk}.` : `${g.name}, sin encontrar: ${g.perk}.`}
    </p>
  );
}

function OutfitPicker({ outfit, found, onChange }: { outfit: Outfit; found?: GarmentId[]; onChange: (next: Outfit) => void }) {
  const wear = (part: Partial<Outfit>) => onChange({ ...outfit, ...part });
  return (
    <>
      <Choice label="Camisa" cols={2} options={TOPS} value={outfit.top} onPick={(top) => wear({ top })} />
      <Perk id={outfit.top} found={found} />
      <ClothColor label="Color de la camisa" value={outfit.topColor} onPick={(topColor) => wear({ topColor })} />
      <Choice label="Abrigo" options={OUTERS} value={outfit.outer} onPick={(outer) => wear({ outer })} />
      <Perk id={outfit.outer} found={found} />
      {outfit.outer !== 'ninguna' && (
        <ClothColor label="Color del abrigo" value={outfit.outerColor} onPick={(outerColor) => wear({ outerColor })} />
      )}
      <Choice label="Piernas" cols={3} options={LEGS} value={outfit.legs} onPick={(legs) => wear({ legs })} />
      <Perk id={outfit.legs} found={found} />
      <ClothColor label="Color del pantalón" value={outfit.legsColor} onPick={(legsColor) => wear({ legsColor })} />
      <Choice label="Calzado" cols={2} options={SHOES} value={outfit.shoes} onPick={(shoes) => wear({ shoes })} />
      <Perk id={outfit.shoes} found={found} />
      <ClothColor label="Color del calzado" value={outfit.shoesColor} onPick={(shoesColor) => wear({ shoesColor })} />
      <Choice label="Cabeza" cols={2} options={HATS} value={outfit.hat} onPick={(hat) => wear({ hat })} />
      <Perk id={outfit.hat} found={found} />
      {outfit.hat !== 'ninguno' && (
        <ClothColor label="Color de la gorra" value={outfit.hatColor} onPick={(hatColor) => wear({ hatColor })} />
      )}
    </>
  );
}

/** Armario del refugio: solo ropa, con la partida en pausa. */
export function WardrobePanel({ profile, found, onChange, onClose }: {
  profile: CharacterProfile; found: GarmentId[]; onChange: (next: CharacterProfile) => void; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex justify-end p-4 md:p-6">
      <div className="w-full max-w-[430px] h-full hud-panel-solid rounded-lg pointer-events-auto flex flex-col overflow-hidden">
        <div className="px-5 pt-4 pb-2.5 border-b border-white/10">
          <h2 className="font-display text-2xl font-bold tracking-wide text-[#f2ece0]">Armario</h2>
          <p className="text-[11px] text-[#b8b1a2]">
            Ropa mejorada encontrada: {found.length} de {Object.keys(GARMENTS).length}. Búscala en azoteas, interiores y rincones de la ciudad.
          </p>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3 text-sm">
          <OutfitPicker outfit={profile.outfit} found={found} onChange={(outfit) => onChange({ ...profile, outfit })} />
        </div>
        <div className="px-5 py-3 border-t border-white/10">
          <button
            type="button"
            data-close="true"
            onClick={onClose}
            className="w-full px-4 py-2.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] text-sm font-semibold cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  profile,
  onChange,
  onConfirm,
  onBack,
  onFocusFace,
}) => {
  const update = <K extends keyof CharacterProfile>(key: K, val: CharacterProfile[K]) => {
    onChange({ ...profile, [key]: val });
  };

  const [tab, setTab] = useState<Tab>('perfil');

  const ageMod = AGE_MODIFIERS[profile.ageGroup];

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex justify-end p-4 md:p-6">
      <div className="w-full max-w-[430px] h-full hud-panel-solid rounded-lg pointer-events-auto flex flex-col overflow-hidden">
        <div className="px-5 pt-4 pb-2.5 border-b border-white/10">
          <h1 className="font-display text-2xl font-bold tracking-wide text-[#f2ece0]">
            Crear sobreviviente
          </h1>
          <p className="text-[11px] text-[#b8b1a2]">
            Personaliza tu apariencia y perfil antes de salir al refugio.
          </p>
        </div>

        <div role="tablist" className="grid grid-cols-4 px-5 pt-2 gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => { setTab(t.id); onFocusFace(t.id === 'rostro'); }}
              className={`py-2 text-xs font-semibold cursor-pointer border-b-2 ${
                tab === t.id ? 'border-[#d99f38] text-[#f2ece0]' : 'border-transparent text-[#b8b1a2] hover:text-[#f2ece0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3.5 text-sm">
          {tab === 'perfil' && (<>
          {/* Nombre */}
          <div>
            <label htmlFor="char-name" className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">
              Nombre
            </label>
            <input
              id="char-name"
              type="text"
              maxLength={22}
              value={profile.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="Ej. Camila, Mateo, Valeria..."
              className="w-full px-3 py-1.5 rounded bg-[#141614] border border-white/15 text-[#f2ece0] text-sm"
            />
          </div>

          {/* Sexo */}
          <div>
            <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">Sexo</span>
            <div className="grid grid-cols-3 gap-1.5">
              {SEX_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChange({ ...profile, sex: opt.id, body: opt.id === 'male' ? 'm' : opt.id === 'female' ? 'f' : profile.body })
                  }
                  className={`py-1.5 px-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    profile.sex === opt.id
                      ? 'bg-[#d99f38] text-[#141512]'
                      : 'bg-[#1c1f1c] text-[#dcd5c6] hover:bg-[#2a2e29]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grupo de edad */}
          <div>
            <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">Grupo de edad</span>
            <div className="grid grid-cols-3 gap-1.5">
              {AGE_OPTIONS.map((age) => (
                <button
                  key={age}
                  type="button"
                  onClick={() => update('ageGroup', age)}
                  className={`py-1.5 px-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    profile.ageGroup === age
                      ? 'bg-[#d99f38] text-[#141512]'
                      : 'bg-[#1c1f1c] text-[#dcd5c6] hover:bg-[#2a2e29]'
                  }`}
                >
                  {AGE_MODIFIERS[age].label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#d9a645] mt-1">{ageMod.perkText}</p>
          </div>

          </>)}
          {tab === 'cuerpo' && (<>
          <Choice label="Silueta" cols={2} options={BODY_OPTIONS} value={profile.body} onPick={(v) => update('body', v)} />
          <Choice label="Contextura" cols={4} options={BUILD_OPTIONS} value={profile.build} onPick={(v) => update('build', v)} />
          <div>
            <label htmlFor="char-height" className="flex justify-between text-[11px] text-[#c7bfb0] mb-1 font-medium">
              <span>Estatura</span>
              <span className="tabular-nums text-[#f2ece0]">{(profile.heightCm / 100).toFixed(2)} m</span>
            </label>
            <input
              id="char-height"
              type="range"
              min={HEIGHT_RANGE.min}
              max={HEIGHT_RANGE.max}
              value={profile.heightCm}
              onChange={(e) => update('heightCm', Number(e.target.value))}
              className="w-full accent-[#d99f38] cursor-pointer"
            />
          </div>
          {/* Raza / Etnia */}
          <div>
            <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">Raza / Etnia</span>
            <div className="flex flex-wrap gap-1.5">
              {ETHNICITY_OPTIONS.map((eth) => (
                <button
                  key={eth.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...profile,
                      ethnicity: eth.id,
                      skinTone: ETHNICITY_DEFAULT_SKIN[eth.id],
                    })
                  }
                  className={`py-1 px-2 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    profile.ethnicity === eth.id
                      ? 'bg-[#d99f38] text-[#141512]'
                      : 'bg-[#1c1f1c] text-[#dcd5c6] hover:bg-[#2a2e29]'
                  }`}
                >
                  {eth.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color de piel */}
          <div>
            <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">Color de piel</span>
            <div className="grid grid-cols-8 gap-1.5">
              {SKIN_TONES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  aria-label={`Piel ${st.label}`}
                  onClick={() => update('skinTone', st.hex)}
                  style={{ backgroundColor: st.hex }}
                  className={`h-7 rounded transition-transform cursor-pointer ${
                    profile.skinTone.toLowerCase() === st.hex.toLowerCase()
                      ? 'ring-2 ring-[#f0c05e] scale-105'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          </>)}
          {tab === 'rostro' && (<>
          <Choice label="Forma de cara" options={FACE_OPTIONS} value={profile.faceShape} onPick={(v) => update('faceShape', v)} />
          {/* Color de ojos */}
          <div>
            <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">Color de ojos</span>
            <div className="grid grid-cols-3 gap-1.5">
              {EYE_COLORS.map((ec) => (
                <button
                  key={ec.id}
                  type="button"
                  onClick={() => update('eyeColor', ec.hex)}
                  className={`py-1 px-2 rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                    profile.eyeColor.toLowerCase() === ec.hex.toLowerCase()
                      ? 'bg-[#2f332c] text-[#f4efe3] ring-1 ring-[#d99f38]'
                      : 'bg-[#1c1f1c] text-[#c7bfb0] hover:bg-[#262a25]'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full shrink-0 border border-white/25" style={{ backgroundColor: ec.hex }} />
                  <span className="truncate">{ec.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Peinado */}
          <div>
            <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">Peinado</span>
            <div className="grid grid-cols-2 gap-1.5">
              {HAIR_OPTIONS.map((hs) => (
                <button
                  key={hs.id}
                  type="button"
                  onClick={() => update('hairStyle', hs.id)}
                  className={`py-1.5 px-2.5 rounded text-xs font-medium transition-colors cursor-pointer text-left truncate ${
                    profile.hairStyle === hs.id
                      ? 'bg-[#d99f38] text-[#141512]'
                      : 'bg-[#1c1f1c] text-[#dcd5c6] hover:bg-[#2a2e29]'
                  }`}
                >
                  {hs.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color de cabello */}
          <div>
            <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">Color de cabello</span>
            <div className="grid grid-cols-6 gap-1.5">
              {HAIR_COLORS.map((hc) => (
                <button
                  key={hc.id}
                  type="button"
                  aria-label={`Cabello ${hc.label}`}
                  onClick={() => update('hairColor', hc.hex)}
                  style={{ backgroundColor: hc.hex }}
                  className={`h-6 rounded cursor-pointer border border-white/15 ${
                    profile.hairColor.toLowerCase() === hc.hex.toLowerCase()
                      ? 'ring-2 ring-[#f0c05e]'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>
          </>)}
          {tab === 'ropa' && <OutfitPicker outfit={profile.outfit} onChange={(outfit) => update('outfit', outfit)} />}
        </div>

        <div className="px-5 py-3 border-t border-white/10 flex items-center gap-2.5">
          <button
            type="button"
            data-back="true"
            onClick={onBack}
            className="px-4 py-2.5 rounded bg-[#232622] hover:bg-[#2e322d] text-[#e6dfd1] text-sm font-medium cursor-pointer"
          >
            Volver
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onConfirm}
            className="flex-1 px-4 py-2.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            Entrar al refugio
          </button>
        </div>
      </div>
    </div>
  );
};

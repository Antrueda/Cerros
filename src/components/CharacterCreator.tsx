import React from 'react';
import {
  AGE_MODIFIERS,
  ETHNICITY_DEFAULT_SKIN,
  EYE_COLORS,
  HAIR_COLORS,
  SKIN_TONES,
} from '../game/rules';
import type {
  AgeGroup,
  CharacterEthnicity,
  CharacterProfile,
  CharacterSex,
  HairStyle,
} from '../game/types';

interface CharacterCreatorProps {
  profile: CharacterProfile;
  onChange: (next: CharacterProfile) => void;
  onConfirm: () => void;
  onBack: () => void;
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

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  profile,
  onChange,
  onConfirm,
  onBack,
}) => {
  const update = <K extends keyof CharacterProfile>(key: K, val: CharacterProfile[K]) => {
    onChange({ ...profile, [key]: val });
  };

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

        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2.5 text-sm">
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
                  onClick={() => update('sex', opt.id)}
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
        </div>

        <div className="px-5 py-3 border-t border-white/10 flex items-center gap-2.5">
          <button
            type="button"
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

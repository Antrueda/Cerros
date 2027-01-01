import React, { useState } from 'react';
import { X } from 'lucide-react';
import { canAffordRecipe, canCraftAt, CRAFTING_RECIPES, recipePlace, RESOURCE_LABELS, WEAPON_META, WEAPON_SLOTS } from '../game/rules';
import type { HudSnapshot, RecipeId, ResourceId, WeaponId } from '../game/types';

interface CraftingPanelProps {
  hud: HudSnapshot;
  onEquip: (w: WeaponId) => void;
  onCraft: (id: RecipeId) => string;
  onGuide: () => void;
  onClose: () => void;
}

export const CraftingPanel: React.FC<CraftingPanelProps> = ({ hud, onEquip, onCraft, onGuide, onClose }) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tab, setTab] = useState<'all' | 'supervivencia' | 'armas' | 'accesorios' | 'refugio'>('all');

  const filtered = tab === 'all' ? CRAFTING_RECIPES : CRAFTING_RECIPES.filter((r) => r.category === tab);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div className="w-full max-w-3xl max-h-[88vh] short:max-h-full hud-panel-solid rounded-lg flex flex-col overflow-hidden short:block short:overflow-y-auto">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#f2ece0]">
              {hud.workbench ? 'Mesa de trabajo' : 'Fabricar'}
            </h2>
            <p className="text-xs text-[#b8b1a2]">
              {hud.workbench === 'refugio'
                ? 'Mejora tus armas, fabrica kits desplegables [B] o refuerza el refugio.'
                : hud.workbench === 'mesa'
                  ? 'Mejora tus armas y fabrica kits. Las obras del refugio se hacen allá.'
                  : 'Aquí solo haces vendajes, molotov y botellas. Lo demás se hace en una mesa de trabajo o en el refugio.'}
            </p>
            {!hud.workbench && (
              <button type="button" onClick={onGuide} className="mt-2 px-3 py-1.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] text-xs font-semibold cursor-pointer">
                Llévame a la mesa más cercana
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar mesa de trabajo"
            className="h-9 w-9 rounded bg-[#232622] hover:bg-[#31352f] flex items-center justify-center text-[#e6dfd1] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Resource inventory bar */}
        <div className="px-6 py-3 bg-[#141614] border-b border-white/10 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
          {(Object.keys(RESOURCE_LABELS) as ResourceId[]).map((rk) => (
            <div key={rk} className="flex items-center gap-1.5">
              <span className="text-[#a8a193]">{RESOURCE_LABELS[rk]}:</span>
              <span className="font-mono-num font-bold text-[#f0c05e]">{hud.inventory[rk]}</span>
            </div>
          ))}
        </div>

        {/* Lo que se lleva encima */}
        <div className="px-6 py-3 border-b border-white/10">
          <p className="text-xs text-[#b8b1a2] mb-2">
            {hud.atArmory
              ? 'Elige qué llevas en cada espacio. Lo demás queda guardado aquí.'
              : 'Llevas un arma por espacio. Para cambiarlas, vuelve al banco del refugio.'}
          </p>
          <div className="grid sm:grid-cols-3 gap-3">
            {WEAPON_SLOTS.map((slot) => (
              <div key={slot.id} role="group" aria-label={`Arma ${slot.label.toLowerCase()}`}>
                <span className="block text-[11px] text-[#c7bfb0] mb-1 font-medium">{slot.label}</span>
                <div className="flex flex-wrap gap-1.5">
                  {slot.weapons.map((w) => {
                    const on = hud.loadout[slot.id] === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        aria-pressed={on}
                        disabled={!hud.atArmory && !on}
                        title={WEAPON_META[w].role}
                        onClick={() => onEquip(w)}
                        className={`py-1.5 px-2 rounded text-xs font-medium whitespace-nowrap ${
                          on
                            ? 'bg-[#d99f38] text-[#141512]'
                            : hud.atArmory
                              ? 'bg-[#1c1f1c] text-[#dcd5c6] hover:bg-[#2a2e29] cursor-pointer'
                              : 'bg-[#1c1f1c] text-[#7c786e] cursor-not-allowed'
                        }`}
                      >
                        {WEAPON_META[w].name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Filter tabs */}
        <div className="px-6 pt-3 flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'Todo'],
              ['supervivencia', 'Supervivencia'],
              ['armas', 'Munición y bombas'],
              ['accesorios', 'Accesorios visibles'],
              ['refugio', 'Construcción y refugio'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                tab === id ? 'bg-[#d99f38] text-[#141512]' : 'bg-[#202420] text-[#d6cfc0] hover:bg-[#2c312b]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="mx-6 mt-3 px-3 py-1.5 rounded bg-[#2c3024] border border-[#d99f38]/40 text-xs text-[#f2e2b8]">
            {feedback}
          </div>
        )}

        {/* Recipe list */}
        <div className="flex-1 overflow-y-auto short:overflow-visible px-6 py-4 grid sm:grid-cols-2 gap-3">
          {filtered.map((recipe) => {
            const here = canCraftAt(recipe.id, hud.workbench);
            const affordable = here && canAffordRecipe(hud.inventory, recipe, hud.shelter);
            const installed =
              hud.shelter.zones.some((z) => recipe.id === `zona_${z}`) ||
              (recipe.id === 'turret_build' && hud.shelter.turretBuilt) ||
              (recipe.id === 'mod_pistol_silencer' && hud.inventory.weaponMods.pistolSilencer) ||
              (recipe.id === 'mod_pistol_laser' && hud.inventory.weaponMods.pistolLaser) ||
              (recipe.id === 'mod_shotgun_choke' && hud.inventory.weaponMods.shotgunChoke) ||
              (recipe.id === 'mod_bow_stabilizer' && hud.inventory.weaponMods.bowStabilizer);
            const maxed =
              (recipe.id === 'melee_upgrade' && hud.inventory.meleeLevel >= 4) ||
              (recipe.id === 'floodlight_upgrade' && hud.shelter.floodlightLevel >= 3);
            const costText = (Object.entries(recipe.cost) as Array<[ResourceId, number]>)
              .map(([res, amt]) => `${amt} ${RESOURCE_LABELS[res]}`)
              .join(' · ');

            return (
              <div
                key={recipe.id}
                className="p-3.5 rounded bg-[#181b18] border border-white/10 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[#f2ece0]">{recipe.name}</h3>
                  <p className="text-xs text-[#b8b1a2] mt-0.5">{recipe.description}</p>
                  <p className="text-[11px] font-mono-num text-[#d9a645] mt-2">{costText}</p>
                </div>
                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => setFeedback(onCraft(recipe.id))}
                  className={`w-full py-2 rounded text-xs font-semibold transition-colors ${
                    affordable
                      ? 'bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] cursor-pointer'
                      : 'bg-[#262925] text-[#7c786e] cursor-not-allowed'
                  }`}
                >
                  {installed ? 'Instalado' : maxed ? 'Nivel máximo' : !here ? (recipePlace(recipe.id) === 'refugio' ? 'Solo en el refugio' : 'En una mesa o en el refugio') : affordable ? 'Fabricar / Instalar' : 'Faltan materiales'}
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-6 py-3 border-t border-white/10 flex justify-between items-center text-xs text-[#b8b1a2]">
          <span>Integridad del Refugio: {Math.round(hud.shelter.integrity)}/{hud.shelter.maxIntegrity} · Barricada Nv.{hud.shelter.barricadeLevel}</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#2a2e29] hover:bg-[#383d36] text-[#f0ede6] font-medium cursor-pointer"
          >
            Volver al juego [Tab]
          </button>
        </div>
      </div>
    </div>
  );
};

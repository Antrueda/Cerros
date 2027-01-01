import React, { useState } from 'react';
import { Radio, Shield, Sparkles, UserCheck, Wrench, X, Crosshair, EyeOff } from 'lucide-react';
import { SKILL_TREE } from '../game/rules';
import type { HudSnapshot, SkillDef, SkillId } from '../game/types';

interface SkillsRadioModalProps {
  hud: HudSnapshot;
  onUnlockSkill: (id: SkillId) => string;
  onToggleAlly: () => void;
  onGuide: () => void;
  onClose: () => void;
}

const BRANCH_META: Record<
  SkillDef['branch'],
  { label: string; accent: string; badge: string; Icon: React.FC<{ className?: string }> }
> = {
  sigilo: {
    label: 'Sigilo',
    accent: 'text-[#87d6b3]',
    badge: 'bg-[#193026] border-[#4b9e7a]/50 text-[#a5ebd0]',
    Icon: EyeOff,
  },
  combate: {
    label: 'Combate',
    accent: 'text-[#f0a56b]',
    badge: 'bg-[#332218] border-[#c77542]/50 text-[#f5c095]',
    Icon: Crosshair,
  },
  ingenieria: {
    label: 'Ingeniería',
    accent: 'text-[#9ec5f5]',
    badge: 'bg-[#1a2636] border-[#5d8ec7]/50 text-[#bed9fa]',
    Icon: Wrench,
  },
};

export const SkillsRadioModal: React.FC<SkillsRadioModalProps> = ({
  hud,
  onUnlockSkill,
  onToggleAlly,
  onGuide,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tab, setTab] = useState<'skills' | 'radio'>('skills');

  const mission = hud.radioMission;
  const missionPct = Math.max(
    0,
    Math.min(100, (mission.progress / Math.max(1, mission.goal)) * 100)
  );
  const allyPct = Math.max(0, Math.min(100, (hud.ally.hp / Math.max(1, hud.ally.maxHp)) * 100));

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div className="w-full max-w-3xl max-h-[88vh] short:max-h-full hud-panel-solid rounded-lg flex flex-col overflow-hidden short:block short:overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#f2ece0]">
              Habilidades y radio
            </h2>
            <p className="text-xs text-[#b8b1a2]">
              Mejora tus talentos con puntos PH, revisa transmisiones de Bogotá y coordina a Mateo.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded bg-[#2a2518] border border-[#d99f38]/55 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#f0c05e]" />
              <span className="font-mono-num text-sm font-bold text-[#f5d27b]">
                {hud.skillPoints} PH
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar habilidades y radio"
              className="h-9 w-9 rounded bg-[#232622] hover:bg-[#31352f] flex items-center justify-center text-[#e6dfd1] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="px-6 pt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('skills')}
            className={`px-3.5 py-1.5 rounded text-xs font-semibold cursor-pointer flex items-center gap-1.5 ${
              tab === 'skills'
                ? 'bg-[#d99f38] text-[#141512]'
                : 'bg-[#202420] text-[#d6cfc0] hover:bg-[#2c312b]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Árbol de habilidades</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('radio')}
            className={`px-3.5 py-1.5 rounded text-xs font-semibold cursor-pointer flex items-center gap-1.5 ${
              tab === 'radio'
                ? 'bg-[#d99f38] text-[#141512]'
                : 'bg-[#202420] text-[#d6cfc0] hover:bg-[#2c312b]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Radio y Mateo</span>
          </button>
        </div>

        {feedback && (
          <div className="mx-6 mt-3 px-3 py-1.5 rounded bg-[#2c3024] border border-[#d99f38]/40 text-xs text-[#f2e2b8]">
            {feedback}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto short:overflow-visible px-6 py-4">
          {tab === 'skills' && !hud.workbench && (
            <div className="mb-3.5 p-3 rounded bg-[#2c3024] border border-[#d99f38]/40 flex flex-wrap items-center justify-between gap-3 text-xs text-[#f2e2b8]">
              <span>Las habilidades se aprenden en una mesa de trabajo o en el refugio.</span>
              <button type="button" onClick={onGuide} className="px-3 py-1.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] font-semibold cursor-pointer">
                Llévame a la mesa más cercana
              </button>
            </div>
          )}
          {tab === 'skills' ? (
            <div className="grid sm:grid-cols-3 gap-3.5">
              {(['sigilo', 'combate', 'ingenieria'] as const).map((branch) => {
                const meta = BRANCH_META[branch];
                const Icon = meta.Icon;
                const skills = SKILL_TREE.filter((s) => s.branch === branch);
                return (
                  <div key={branch} className="flex flex-col gap-2.5">
                    <div className={`flex items-center gap-1.5 text-sm font-bold ${meta.accent}`}>
                      <Icon className="w-4 h-4" />
                      <span>{meta.label}</span>
                    </div>
                    {skills.map((skill) => {
                      const unlocked = hud.unlockedSkills.includes(skill.id);
                      const enough = hud.skillPoints >= skill.cost;
                      const canBuy = !unlocked && enough && hud.workbench !== null;
                      return (
                        <div
                          key={skill.id}
                          className={`p-3.5 rounded border flex flex-col justify-between gap-3 ${
                            unlocked
                              ? 'bg-[#1f2920] border-[#6fb06d]/55'
                              : 'bg-[#181b18] border-white/10'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-semibold text-[#f2ece0] leading-tight">
                                {skill.name}
                              </h3>
                              <span
                                className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-mono-num border ${meta.badge}`}
                              >
                                {unlocked ? 'Activa' : `${skill.cost} PH`}
                              </span>
                            </div>
                            <p className="text-xs text-[#b8b1a2] mt-1.5 leading-relaxed">
                              {skill.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={unlocked || !canBuy}
                            onClick={() => setFeedback(onUnlockSkill(skill.id))}
                            className={`w-full py-2 rounded text-xs font-semibold transition-colors ${
                              unlocked
                                ? 'bg-[#2a3b2c] text-[#a5e6a3] cursor-default'
                                : canBuy
                                  ? 'bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] cursor-pointer'
                                  : 'bg-[#262925] text-[#7c786e] cursor-not-allowed'
                            }`}
                          >
                            {unlocked
                              ? 'Desbloqueada'
                              : canBuy
                                ? `Aprender (${skill.cost} PH)`
                                : enough ? 'En una mesa o en el refugio' : `Requiere ${skill.cost} PH`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Active Radio Mission Card */}
              <div className="p-4 rounded bg-[#181c18] border border-[#d99f38]/40">
                <div className="flex items-center justify-between gap-2 text-xs text-[#e0a63b]">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Radio className="w-4 h-4" />
                    Transmisión activa
                  </span>
                  <span className="font-mono-num text-[#b8b1a2]">
                    Completadas: {hud.radioMissionsDone}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#f4efe3] mt-1.5">{mission.title}</h3>
                <p className="text-xs italic text-[#d8c9a8] mt-1">{mission.radioQuote}</p>
                <p className="text-xs text-[#c7bfb0] mt-2">{mission.description}</p>
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] font-mono-num mb-1">
                    <span className="text-[#c7bfb0]">Progreso</span>
                    <span className="text-[#f0c05e]">
                      {mission.progress}/{mission.goal}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-black/60 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#d99f38] transition-all duration-150"
                      style={{ width: `${missionPct}%` }}
                    />
                  </div>
                </div>
                <div className="mt-3 text-xs text-[#9fd4a1] font-medium">
                  Recompensa: {mission.rewardText}
                </div>
              </div>

              {/* Companion Mateo Card */}
              <div className="p-4 rounded bg-[#161d1c] border border-[#4fa39a]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#74d1c7]" />
                    <h3 className="text-base font-bold text-[#f2ece0]">
                      Compañero: {hud.ally.name}
                    </h3>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#1e3532] text-[#9ee8e0]">
                      {hud.ally.doing}
                    </span>
                  </div>
                  <p className="text-xs text-[#b8b1a2] mt-1">
                    Mateo cuida el refugio: dispara desde el portón, lo repara y te avisa por radio si atacan. Llámalo si quieres que vaya contigo.
                  </p>
                  <div className="mt-2.5 max-w-xs">
                    <div className="flex justify-between text-[10px] font-mono-num text-[#a6ccc8] mb-0.5">
                      <span>Salud de Mateo</span>
                      <span>
                        {Math.round(hud.ally.hp)}/{hud.ally.maxHp}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-black/60 rounded-sm overflow-hidden">
                      <div className="h-full bg-[#58b8ad]" style={{ width: `${allyPct}%` }} />
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleAlly}
                  className="px-4 py-2 rounded bg-[#367a73] hover:bg-[#429189] text-[#f4efe3] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>
                    {hud.ally.mode === 'follow' ? 'Volver al refugio [K]' : 'Llamar a Mateo [K]'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-white/10 flex justify-between items-center text-xs text-[#b8b1a2]">
          <span>
            Desbloqueadas: {hud.unlockedSkills.length}/{SKILL_TREE.length} · Misiones de radio:{' '}
            {hud.radioMissionsDone}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#2a2e29] hover:bg-[#383d36] text-[#f0ede6] font-medium cursor-pointer"
          >
            Volver al juego [O]
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';
import { Cloud, Crosshair, Hand, Shield, Swords, Volume2, Wrench, ArrowUp } from 'lucide-react';

export type MobileActionType =
  | 'attack'
  | 'dodge'
  | 'crouch'
  | 'jump'
  | 'interact'
  | 'repair'
  | 'smoke'
  | 'bottle';

interface MobileTouchControlsProps {
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onAction: (action: MobileActionType) => void;
  bottles: number;
  smokeGrenades: number;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  onMove,
  onLook,
  onAction,
  bottles,
  smokeGrenades,
}) => {
  const stickRef = useRef<HTMLDivElement>(null);
  const activeStickId = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    const kx = dx * scale;
    const ky = dy * scale;
    setKnob({ x: kx, y: ky });
    onMove(kx / maxR, ky / maxR);
  };

  const resetStick = () => {
    activeStickId.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Right-side transparent camera look drag pad */}
      <div
        className="absolute right-0 top-24 bottom-36 w-[44%] pointer-events-auto touch-none"
        onPointerDown={(e) => {
          lookPointerId.current = e.pointerId;
          lastLook.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLook.current.x;
          const dy = e.clientY - lastLook.current.y;
          lastLook.current = { x: e.clientX, y: e.clientY };
          onLook(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
        aria-label="Área táctil para mover la cámara"
      />

      {/* Left Virtual Joystick */}
      <div
        ref={stickRef}
        className="absolute left-5 bottom-48 w-28 h-28 rounded-full bg-[#121512]/72 border-2 border-[#e0a63b]/45 flex items-center justify-center pointer-events-auto touch-none"
        onPointerDown={(e) => {
          activeStickId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activeStickId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activeStickId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={(e) => {
          if (activeStickId.current === e.pointerId) resetStick();
        }}
        aria-label="Palanca de movimiento"
      >
        <div
          className="w-11 h-11 rounded-full bg-[#d99f38]/90 border border-[#f5d27b]/80"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Thumb Action Cluster */}
      <div className="absolute right-5 bottom-32 pointer-events-auto grid grid-cols-4 gap-2">
        <button
          type="button"
          onPointerDown={() => onAction('bottle')}
          className="h-12 w-12 rounded-full bg-[#1b201c]/88 border border-white/25 text-[#f2ece0] flex flex-col items-center justify-center text-[9px] font-semibold active:scale-95"
        >
          <Volume2 className="w-4 h-4 text-[#e5b84b]" />
          <span>×{bottles}</span>
        </button>
        <button
          type="button"
          onPointerDown={() => onAction('smoke')}
          className="h-12 w-12 rounded-full bg-[#1b201c]/88 border border-white/25 text-[#f2ece0] flex flex-col items-center justify-center text-[9px] font-semibold active:scale-95"
        >
          <Cloud className="w-4 h-4 text-[#b8c4c9]" />
          <span>×{smokeGrenades}</span>
        </button>
        <button
          type="button"
          onPointerDown={() => onAction('repair')}
          className="h-12 w-12 rounded-full bg-[#1b201c]/88 border border-white/25 text-[#f2ece0] flex flex-col items-center justify-center text-[9px] font-semibold active:scale-95"
        >
          <Wrench className="w-4 h-4 text-[#9ec5f5]" />
          <span>Rep/Rec</span>
        </button>
        <button
          type="button"
          onPointerDown={() => onAction('interact')}
          className="h-12 w-12 rounded-full bg-[#243025]/90 border border-[#77c278]/55 text-[#eaf7e9] flex flex-col items-center justify-center text-[9px] font-semibold active:scale-95"
        >
          <Hand className="w-4 h-4" />
          <span>Usar</span>
        </button>

        <button
          type="button"
          onPointerDown={() => onAction('crouch')}
          className="h-12 w-12 rounded-full bg-[#1b201c]/88 border border-white/25 text-[#f2ece0] flex flex-col items-center justify-center text-[9px] font-semibold active:scale-95"
        >
          <Shield className="w-4 h-4 text-[#87d6b3]" />
          <span>Agach.</span>
        </button>
        <button
          type="button"
          onPointerDown={() => onAction('dodge')}
          className="h-12 w-12 rounded-full bg-[#1b201c]/88 border border-white/25 text-[#f2ece0] flex flex-col items-center justify-center text-[9px] font-semibold active:scale-95"
        >
          <Crosshair className="w-4 h-4 text-[#f0a56b]" />
          <span>Esquiv.</span>
        </button>
        <button
          type="button"
          onPointerDown={() => onAction('jump')}
          className="h-12 w-12 rounded-full bg-[#1b201c]/88 border border-[#e0a63b]/55 text-[#f5d27b] flex flex-col items-center justify-center text-[9px] font-semibold active:scale-95"
        >
          <ArrowUp className="w-4 h-4" />
          <span>Saltar</span>
        </button>
        <button
          type="button"
          onPointerDown={() => onAction('attack')}
          className="h-12 w-12 rounded-full bg-[#d99f38]/95 border border-[#ffe082] text-[#141512] flex flex-col items-center justify-center text-[9px] font-bold active:scale-95"
        >
          <Swords className="w-4 h-4" />
          <span>Golpe</span>
        </button>
      </div>
    </div>
  );
};

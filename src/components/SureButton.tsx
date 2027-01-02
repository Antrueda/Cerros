import React, { useEffect, useState } from 'react';

/** Botón que borra la partida guardada: pide un segundo toque. */
export const SureButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { ask: boolean; sure: string }> = ({ ask, sure, onClick, children, ...rest }) => {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(t);
  }, [armed]);
  return <button type="button" {...rest} onClick={(e) => (ask && !armed ? setArmed(true) : onClick?.(e))}>{armed ? sure : children}</button>;
};

import React, { useEffect, useRef } from 'react';
import { NovaLogo } from './NovaLogo';

interface SplashScreenProps {
  onDone: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const timer = window.setTimeout(() => onDoneRef.current(), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <button
      type="button"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950 text-white select-none cursor-pointer w-full h-full border-0"
      onClick={() => onDoneRef.current()}
      aria-label="NOVA"
    >
      <div className="relative flex items-center justify-center">
        <div className="absolute w-32 h-32 rounded-3xl border border-red-600/60 animate-nova-ring" />
        <div className="animate-nova-mark">
          <NovaLogo size="xl" />
        </div>
      </div>
      <div className="mt-6 text-center animate-nova-fade">
        <h1 className="text-3xl font-extrabold tracking-[0.22em] text-white">NOVA</h1>
        <p className="mt-2 text-xs text-zinc-400">Connect cultures · Share stories · Explore the world</p>
      </div>
    </button>
  );
};

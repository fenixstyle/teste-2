import React, { useEffect, useState } from 'react';

interface Props {
  onComplete: (roll: number) => void;
  modifier: number;
  attributeName: string;
}

export const DiceRoller: React.FC<Props> = ({ onComplete, modifier, attributeName }) => {
  const [currentValue, setCurrentValue] = useState(1);
  const [isRolling, setIsRolling] = useState(true);
  const [finalValue, setFinalValue] = useState<number | null>(null);

  useEffect(() => {
    // Determine final result immediately but show animation
    const result = Math.floor(Math.random() * 20) + 1;
    
    // Fast cycle animation
    const interval = setInterval(() => {
      setCurrentValue(Math.floor(Math.random() * 20) + 1);
    }, 80);

    // Stop and show result
    const timeout = setTimeout(() => {
      clearInterval(interval);
      setCurrentValue(result);
      setFinalValue(result);
      setIsRolling(false);
      
      // Close after showing result
      setTimeout(() => {
        onComplete(result);
      }, 2000);
    }, 1500);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, []);

  const total = (finalValue || 0) + modifier;
  const isCrit = finalValue === 20;
  const isFail = finalValue === 1;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="flex flex-col items-center justify-center pointer-events-none">
        
        {/* Dice Shape */}
        <div className={`relative w-32 h-32 flex items-center justify-center transition-all duration-300 ${isRolling ? 'animate-pulse scale-110' : 'scale-100'}`}>
          <svg viewBox="0 0 100 100" className={`w-full h-full drop-shadow-[0_0_15px_rgba(245,158,11,0.5)] ${isCrit ? 'text-purple-500' : isFail ? 'text-red-600' : 'text-amber-600'}`} fill="currentColor">
            <path d="M50 5 L95 25 L95 75 L50 95 L5 75 L5 25 Z" />
          </svg>
          <span className={`absolute text-5xl font-bold font-serif ${isCrit ? 'text-purple-100' : isFail ? 'text-red-100' : 'text-white'}`}>
            {currentValue}
          </span>
        </div>

        {/* Calculation Details (Only show when finished) */}
        {!isRolling && finalValue !== null && (
          <div className="mt-6 flex flex-col items-center animate-fade-in-up">
             <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg shadow-2xl flex items-center gap-4">
                <div className="text-center">
                    <span className="block text-xs uppercase text-slate-500 font-bold">Dado</span>
                    <span className={`text-xl font-bold ${isCrit ? 'text-purple-400' : isFail ? 'text-red-500' : 'text-white'}`}>{finalValue}</span>
                </div>
                <div className="text-slate-600 font-bold">+</div>
                <div className="text-center">
                    <span className="block text-xs uppercase text-slate-500 font-bold">{attributeName}</span>
                    <span className="text-xl font-bold text-blue-400">{modifier}</span>
                </div>
                <div className="text-slate-600 font-bold">=</div>
                <div className="text-center">
                    <span className="block text-xs uppercase text-amber-500 font-bold">Total</span>
                    <span className="text-3xl font-bold text-amber-100">{total}</span>
                </div>
             </div>
             
             {isCrit && <div className="mt-2 text-purple-400 font-bold uppercase tracking-widest text-lg animate-bounce">Crítico!</div>}
             {isFail && <div className="mt-2 text-red-500 font-bold uppercase tracking-widest text-lg animate-bounce">Falha Crítica!</div>}
          </div>
        )}
        
        {isRolling && (
            <div className="mt-4 text-amber-500 text-sm uppercase tracking-widest animate-pulse font-bold">
                Rolando Sorte...
            </div>
        )}

      </div>
    </div>
  );
};
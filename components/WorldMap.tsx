import React from 'react';

interface Props {
  locations: string[];
  currentLocation: string;
}

export const WorldMap: React.FC<Props> = ({ locations, currentLocation }) => {
  // Simple visualization: A vertical timeline/path map
  // We deduce a "path" based on the order of discovery in the locations array.
  
  // Ensure current location is in the list (deduped)
  const allLocs = Array.from(new Set([...locations, currentLocation]));

  return (
    <div className="bg-slate-900 border border-amber-900/50 rounded-lg p-4 h-full overflow-y-auto">
      <h3 className="text-amber-500 text-sm uppercase tracking-widest font-bold mb-4 border-b border-amber-900/30 pb-1">
        Mapa do Mundo
      </h3>
      
      <div className="relative pl-4 space-y-8 before:content-[''] before:absolute before:left-[19px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-700">
        {allLocs.map((loc, idx) => {
          const isCurrent = loc === currentLocation;
          
          return (
            <div key={idx} className="relative flex items-center group">
              {/* Node Dot */}
              <div 
                className={`z-10 w-3 h-3 rounded-full border-2 transition-all duration-500
                ${isCurrent 
                  ? 'bg-amber-500 border-amber-300 scale-125 shadow-[0_0_10px_rgba(245,158,11,0.8)]' 
                  : 'bg-slate-800 border-slate-500 group-hover:bg-slate-600'}`} 
              />
              
              {/* Location Name Card */}
              <div className={`ml-6 p-3 rounded border transition-all duration-300 w-full
                 ${isCurrent
                   ? 'bg-amber-950/40 border-amber-700 text-amber-100'
                   : 'bg-slate-800 border-slate-700 text-slate-400 opacity-70'
                 }`}
              >
                 <span className="font-serif block">{loc}</span>
                 {isCurrent && <span className="text-[10px] uppercase tracking-widest text-amber-500 font-bold">Local Atual</span>}
              </div>
            </div>
          );
        })}
      </div>
      
      {allLocs.length === 0 && (
         <p className="text-slate-500 text-center italic mt-10">O mapa ainda está em branco...</p>
      )}
    </div>
  );
};
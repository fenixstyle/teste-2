import React, { useState, useMemo } from 'react';
import { Character, EquipmentSlot, HistoryEntry, Equipment, InventoryItem } from '../types';
import { WorldMap } from './WorldMap';
import { generateCharacterPortrait } from '../services/geminiService';

interface Props {
  character: Character;
  visitedLocations: string[];
  currentLocation: string;
  onUnequip: (slot: EquipmentSlot) => void;
  onEquip?: (item: InventoryItem) => void; 
  onUpdatePortrait: (url: string) => void;
  onSaveGame: () => void;
  onExit: () => void;
  isCombat?: boolean;
  isLoading?: boolean; // New prop
}

export const CharacterSheet: React.FC<Props> = ({ 
  character, 
  visitedLocations, 
  currentLocation,
  onUnequip,
  onEquip,
  onUpdatePortrait,
  onSaveGame,
  onExit,
  isCombat = false,
  isLoading = false
}) => {
  const [activeTab, setActiveTab] = useState<'status' | 'map'>('status');
  const [isUpdatingPortrait, setIsUpdatingPortrait] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string>('');
  
  // Warning State for Save Protection
  const [showSaveWarning, setShowSaveWarning] = useState(false);
  
  // Legend States
  const [showReputationLegend, setShowReputationLegend] = useState(false);
  const [showGoldLegend, setShowGoldLegend] = useState(false);
  
  // Modal States
  const [selectedHistory, setSelectedHistory] = useState<HistoryEntry | null>(null);
  const [selectedSlotForEquip, setSelectedSlotForEquip] = useState<EquipmentSlot | null>(null);

  // --- Dynamic Stats Calculation ---
  const calculatedStats = useMemo(() => {
     let baseStr = 5, baseDef = 5, baseAgi = 5, baseSpi = 5;

     // Base stats by Class (simplified)
     if (['Guerreiro', 'Mercenário', 'Ex-Militar'].includes(character.classType)) { baseStr += 5; baseDef += 3; }
     if (['Ladino', 'Batedor', 'Street Samurai'].includes(character.classType)) { baseAgi += 6; baseStr += 2; }
     if (['Mago', 'Netrunner', 'Ocultista'].includes(character.classType)) { baseSpi += 7; }

     // Item Bonuses Helper
     const getBonus = (item: any) => {
         if (!item) return 0;
         const name = item.name.toLowerCase();
         if (name.match(/(lendári|mágico|brilhante|artefato|plasma)/)) return 10;
         if (name.match(/(raro|fino|titânio|laser|tático)/)) return 5;
         return 2; // Common
     };

     // Apply Equipment Bonuses
     const mh = character.equipment.mainHand;
     if (mh) {
         if (mh.name.match(/(espada|machado|faca|lâmina|taco)/i)) baseStr += getBonus(mh);
         else if (mh.name.match(/(cajado|varinha|deck)/i)) baseSpi += getBonus(mh);
         else baseAgi += getBonus(mh);
     }

     baseDef += getBonus(character.equipment.body);
     baseDef += getBonus(character.equipment.head);
     if (character.equipment.offHand?.name.match(/(escudo|barreira)/i)) baseDef += getBonus(character.equipment.offHand);
     else baseSpi += getBonus(character.equipment.offHand);

     baseAgi += getBonus(character.equipment.legs);

     return { strength: baseStr, defense: baseDef, agility: baseAgi, spirit: baseSpi };
  }, [character.equipment, character.classType]);

  // Stats Logic for Bars
  const hpPercent = Math.max(0, Math.min(100, (character.hp / character.maxHp) * 100));
  let hpColor = "bg-green-600";
  if (hpPercent < 50) hpColor = "bg-yellow-600";
  if (hpPercent < 25) hpColor = "bg-red-600";

  let sanityColor = "bg-purple-600";
  if (character.sanity < 50) sanityColor = "bg-purple-400";
  if (character.sanity < 25) sanityColor = "bg-purple-200 animate-pulse";

  let wantedColor = "bg-slate-700";
  if (character.wantedLevel > 20) wantedColor = "bg-orange-500";
  if (character.wantedLevel > 50) wantedColor = "bg-red-600";
  if (character.wantedLevel > 80) wantedColor = "bg-red-700 animate-pulse";

  const isTradingLocation = (loc: string) => {
      const lower = loc.toLowerCase();
      return lower.match(/(cidade|vila|mercado|posto|loja|taberna|porto)/);
  };

  const handlePortraitUpdate = async () => {
    setIsUpdatingPortrait(true);
    const newUrl = await generateCharacterPortrait(character);
    if (newUrl) onUpdatePortrait(newUrl);
    setIsUpdatingPortrait(false);
  };

  const handleSave = () => {
    if (isLoading) {
        setShowSaveWarning(true);
        setTimeout(() => setShowSaveWarning(false), 4000);
        return;
    }

    onSaveGame();
    setSaveMessage('Jogo Salvo!');
    setTimeout(() => setSaveMessage(''), 2000);
  };

  // --- Helper to match items to slots ---
  const getItemsForSlot = (slot: EquipmentSlot): InventoryItem[] => {
      return character.inventory.filter(item => {
        const lower = item.name.toLowerCase();
        if (slot === 'head' && lower.match(/(capacete|elmo|chapéu|capuz|visor|óculos|coroa)/)) return true;
        if (slot === 'body' && lower.match(/(armadura|veste|túnica|cota|manto|jaqueta|traje|kevlar|sobretudo|peitoral)/)) return true;
        if (slot === 'offHand' && lower.match(/(escudo|shield|barreira|orbe|totem|adaga de parry)/)) return true;
        if (slot === 'legs' && lower.match(/(calça|botas|pernas|grevas)/)) return true;
        if (slot === 'mainHand' && !lower.match(/(capacete|elmo|chapéu|armadura|veste|escudo|calça|botas|chave|poção|comida)/)) return true; 
        return false;
      });
  };

  const handleSlotClick = (slot: EquipmentSlot) => {
    if (isCombat) return; // Prevent interaction in combat
    setSelectedSlotForEquip(slot);
  };

  const renderEquipSlot = (slot: keyof Equipment, label: string) => {
      const item = character.equipment[slot];
      const rarityColor = item ? (
          item.name.match(/(lendári|mágico|brilhante)/i) ? 'border-purple-500 text-purple-200' :
          item.name.match(/(raro|tático|laser)/i) ? 'border-blue-500 text-blue-200' :
          'border-amber-600 text-amber-100'
      ) : 'border-slate-700 text-slate-600';

      const lockedClass = isCombat ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-amber-900/40 hover:border-amber-500';

      return (
          <div 
            onClick={() => handleSlotClick(slot as EquipmentSlot)}
            className={`
                relative p-1 border rounded flex flex-col items-center justify-center text-center h-14 transition-all
                ${item ? `bg-slate-900/80 ${rarityColor}` : 'bg-slate-900 border-slate-700'}
                ${lockedClass}
            `}
            title={isCombat ? "Troca bloqueada durante combate" : "Clique para trocar/equipar"}
          >
              <span className="text-[8px] uppercase tracking-widest font-bold mb-0.5 opacity-50">{label}</span>
              {item ? (
                  <span className="text-[9px] leading-tight font-serif line-clamp-2">{item.name}</span>
              ) : (
                  <span className="text-slate-700 text-lg">+</span>
              )}
              {isCombat && <span className="absolute top-0 right-0 text-[8px] text-red-500 p-0.5">🔒</span>}
          </div>
      );
  }

  return (
    <>
    <div className="flex flex-col h-full bg-slate-900 border-r border-slate-800 w-full md:w-80 flex-shrink-0 select-none pb-16 md:pb-0">
      
      {/* Header */}
      <div className="p-4 border-b border-slate-800 bg-slate-950 relative">
         <h2 className="text-xl text-amber-500 rpg-font text-center">{character.name}</h2>
         <p className="text-[10px] text-amber-200 uppercase tracking-widest text-center font-bold mt-1">
            {character.title}
         </p>
         <p className="text-[9px] text-slate-500 uppercase text-center">{character.classType} • {character.era || 'Medieval'}</p>
         
         <div className="mt-3 flex justify-center gap-2 relative">
            <button 
                onClick={handleSave}
                disabled={isLoading} // Optionally visually disable it too, but the check handles it.
                className={`text-[10px] border border-amber-800 text-amber-500 hover:bg-amber-900/50 px-3 py-1 rounded transition-colors uppercase tracking-wider ${isLoading ? 'opacity-50' : ''}`}
            >
                {saveMessage || "Salvar"}
            </button>
            <button 
                onClick={onExit}
                className="text-[10px] border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white px-3 py-1 rounded transition-colors uppercase tracking-wider"
            >
                Menu
            </button>

            {/* SAVE WARNING TOOLTIP/MODAL */}
            {showSaveWarning && (
                <div className="absolute top-10 left-0 right-0 z-50 animate-fade-in-up">
                    <div className="bg-red-900/90 border border-red-500 text-white text-[10px] p-2 rounded shadow-lg text-center">
                        <span className="font-bold block mb-1">⚠️ Ação Bloqueada</span>
                        Aguarde o Narrador terminar de escrever para salvar.
                    </div>
                </div>
            )}
         </div>
      </div>

      <div className="flex border-b border-slate-800 bg-slate-900">
        <button 
          onClick={() => setActiveTab('status')}
          className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${activeTab === 'status' ? 'text-amber-500 border-b-2 border-amber-500 bg-slate-800/50' : 'text-slate-500 hover:text-slate-300'}`}
        >
          Herói
        </button>
        <button 
          onClick={() => setActiveTab('map')}
          className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${activeTab === 'map' ? 'text-amber-500 border-b-2 border-amber-500 bg-slate-800/50' : 'text-slate-500 hover:text-slate-300'}`}
        >
          Mapa
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar relative">
        
        {activeTab === 'status' && (
          <div className="space-y-4 animate-fade-in pb-10">
            
            <div className="w-full aspect-[3/4] bg-black rounded border border-slate-700 overflow-hidden relative shadow-lg group mb-4">
                {character.portraitUrl ? (
                  <img src={character.portraitUrl} alt="Portrait" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-600 text-xs">Sem Imagem</div>
                )}
                <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={handlePortraitUpdate}
                      disabled={isUpdatingPortrait}
                      className="bg-black/80 text-amber-500 p-1.5 rounded border border-amber-900 hover:text-amber-200"
                      title="Atualizar Retrato"
                    >
                      {isUpdatingPortrait ? <span className="animate-spin block">↻</span> : <span>📷</span>}
                    </button>
                </div>
            </div>

            <div className="space-y-2">
                <div className="bg-slate-950/50 px-3 py-2 rounded border border-slate-800">
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span className="uppercase tracking-wide font-bold">Vitalidade</span>
                    <span className="text-amber-500">{character.hp} / {character.maxHp}</span>
                </div>
                <div className="w-full bg-black h-1.5 rounded-full overflow-hidden">
                    <div className={`h-full ${hpColor} transition-all duration-500`} style={{ width: `${hpPercent}%` }} />
                </div>
                </div>

                <div className="bg-slate-950/50 px-3 py-2 rounded border border-slate-800 group relative">
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span className="uppercase tracking-wide font-bold">Sanidade</span>
                        <span className="text-purple-400">{character.sanity}%</span>
                    </div>
                    <div className="w-full bg-black h-1.5 rounded-full overflow-hidden">
                        <div className={`h-full ${sanityColor} transition-all duration-500`} style={{ width: `${character.sanity}%` }} />
                    </div>
                </div>
            </div>

            <div className="bg-slate-950/80 p-3 rounded border border-slate-800">
                <h3 className="text-[10px] font-bold uppercase text-slate-500 mb-2 tracking-wider text-center border-b border-slate-800 pb-1">
                    Atributos
                </h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-bold" title="Influenciado por Armas">Força</span>
                        <span className="text-red-400 font-serif font-bold text-sm">{calculatedStats.strength}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-bold" title="Influenciado por Armaduras">Defesa</span>
                        <span className="text-blue-400 font-serif font-bold text-sm">{calculatedStats.defense}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-bold" title="Influenciado por Calçados">Agilidade</span>
                        <span className="text-green-400 font-serif font-bold text-sm">{calculatedStats.agility}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-bold" title="Influenciado por Acessórios/Mágica">Vigor/Int</span>
                        <span className="text-purple-400 font-serif font-bold text-sm">{calculatedStats.spirit}</span>
                    </div>
                </div>
            </div>

            <div className="bg-slate-950/50 p-2 rounded border border-slate-800">
               <h3 className="text-[10px] font-bold uppercase text-slate-500 mb-2 tracking-wider text-center">Equipamento Atual</h3>
               <div className="grid grid-cols-6 gap-2">
                   <div className="col-start-3 col-span-2">{renderEquipSlot('head', 'Cabeça')}</div>
                   <div className="col-start-1 col-span-2">{renderEquipSlot('mainHand', 'Mão P.')}</div>
                   <div className="col-span-2">{renderEquipSlot('body', 'Corpo')}</div>
                   <div className="col-span-2">{renderEquipSlot('offHand', 'Sec.')}</div>
                   <div className="col-start-3 col-span-2">{renderEquipSlot('legs', 'Pernas')}</div>
               </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div 
                  className="bg-slate-950/50 p-2 rounded border border-slate-800 flex flex-col items-center group relative cursor-pointer hover:bg-slate-900 transition-colors"
                  onClick={() => setShowGoldLegend(!showGoldLegend)}
              >
                 <div className="flex items-center gap-1 mb-1">
                    <span className="text-[9px] uppercase text-slate-500 tracking-wider font-bold">Ouro</span>
                    <span className="text-[9px] text-slate-600 border border-slate-700 rounded-full px-1">i</span>
                 </div>
                 <div className="flex items-center gap-2 text-amber-400 font-serif text-md">
                    {character.gold}
                 </div>
                 {isTradingLocation(currentLocation) && (
                     <div className="mt-1 w-full text-center">
                         <div className="text-[8px] bg-green-900/30 text-green-400 px-1 py-0.5 rounded border border-green-800 animate-pulse">
                             Zona Segura
                         </div>
                     </div>
                 )}
              </div>
              
              <div 
                 className="bg-slate-950/50 p-2 rounded border border-slate-800 flex flex-col items-center cursor-pointer hover:bg-slate-900 transition-colors"
                 onClick={() => setShowReputationLegend(!showReputationLegend)}
              >
                 <div className="flex items-center gap-1 mb-1">
                    <span className="text-[9px] uppercase text-slate-500 tracking-wider font-bold">Reputação</span>
                    <span className="text-[9px] text-slate-600">?</span>
                 </div>
                 <div className={`font-serif text-md ${character.reputation >= 0 ? 'text-blue-300' : 'text-red-400'}`}>
                    {character.reputation > 0 ? `+${character.reputation}` : character.reputation}
                 </div>
              </div>
            </div>

            <div className="bg-slate-950/50 p-3 rounded border border-slate-800">
               <h3 className="text-amber-600 text-[10px] font-bold uppercase mb-2 tracking-wider flex items-center gap-2">
                 <span>📜</span> Diário
               </h3>
               {(!character.history || character.history.length === 0) ? (
                 <p className="text-[10px] text-slate-600 italic">Nenhum feito registrado.</p>
               ) : (
                 <div className="flex flex-col gap-1 max-h-32 overflow-y-auto pr-1 custom-scrollbar">
                   {character.history.map((entry, i) => (
                     <button 
                        key={i} 
                        onClick={() => setSelectedHistory(entry)}
                        className="text-left text-[10px] bg-slate-900/80 text-slate-300 px-2 py-1.5 rounded border border-slate-800 hover:border-amber-500 hover:bg-slate-800 transition-colors"
                     >
                       <span className="font-bold text-amber-500/80">• {entry.title}</span>
                     </button>
                   ))}
                 </div>
               )}
            </div>
          </div>
        )}

        {activeTab === 'map' && (
           <WorldMap locations={visitedLocations} currentLocation={currentLocation} />
        )}
      </div>
    </div>

    {/* EQUIP SLOT SELECTION MODAL */}
    {selectedSlotForEquip && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in" onClick={() => setSelectedSlotForEquip(null)}>
            <div className="bg-[#1a1510] border-2 border-amber-800 max-w-sm w-full p-4 rounded shadow-2xl relative" onClick={e => e.stopPropagation()}>
                <h3 className="text-lg text-amber-500 rpg-font mb-4 text-center uppercase tracking-wider border-b border-amber-900/50 pb-2">
                    Equipar: {selectedSlotForEquip}
                </h3>
                
                <div className="flex flex-col gap-2 max-h-60 overflow-y-auto custom-scrollbar">
                    {character.equipment[selectedSlotForEquip] && (
                        <div className="mb-2 pb-2 border-b border-slate-800">
                            <p className="text-[10px] text-slate-500 mb-1">Equipado Atualmente:</p>
                            <button 
                                onClick={() => { onUnequip(selectedSlotForEquip); setSelectedSlotForEquip(null); }}
                                className="w-full bg-red-900/20 border border-red-900/50 text-red-200 p-2 rounded flex justify-between items-center hover:bg-red-900/40"
                            >
                                <span>{character.equipment[selectedSlotForEquip]?.name}</span>
                                <span className="text-[10px] uppercase font-bold">Remover</span>
                            </button>
                        </div>
                    )}

                    {getItemsForSlot(selectedSlotForEquip).length === 0 ? (
                        <p className="text-slate-500 text-sm text-center italic py-4">Nenhum item compatível na mochila.</p>
                    ) : (
                        getItemsForSlot(selectedSlotForEquip).map((item, idx) => (
                            <button 
                                key={idx}
                                onClick={() => { if(onEquip) onEquip(item); setSelectedSlotForEquip(null); }}
                                className="w-full bg-slate-900 border border-slate-700 text-slate-300 p-2 rounded flex justify-between items-center hover:border-amber-500 hover:text-white transition-all group"
                            >
                                <span>{item.name}</span>
                                <span className="text-[10px] uppercase font-bold text-amber-500 opacity-0 group-hover:opacity-100">Equipar</span>
                            </button>
                        ))
                    )}
                </div>

                <button 
                    onClick={() => setSelectedSlotForEquip(null)}
                    className="w-full mt-4 bg-slate-800 text-slate-400 py-2 rounded text-xs uppercase font-bold hover:bg-slate-700"
                >
                    Cancelar
                </button>
            </div>
        </div>
    )}

    {/* OTHER LEGENDS & MODALS */}
    {showReputationLegend && (
       <div className="fixed inset-0 z-[90] flex items-center justify-center bg-transparent" onClick={() => setShowReputationLegend(false)}>
           <div className="bg-black border border-slate-600 text-slate-300 p-4 rounded shadow-2xl max-w-xs text-center relative ml-0 md:ml-80 animate-fade-in">
               <h4 className="text-amber-500 font-bold mb-2 uppercase text-xs tracking-wider">Sistema de Reputação</h4>
               <p className="text-xs mb-2">Afeta a sorte no saque (loot) e a reação de NPCs.</p>
           </div>
       </div>
    )}

    {showGoldLegend && (
       <div className="fixed inset-0 z-[90] flex items-center justify-center bg-transparent" onClick={() => setShowGoldLegend(false)}>
           <div className="bg-black border border-amber-800 text-slate-300 p-4 rounded shadow-2xl max-w-xs text-center relative ml-0 md:ml-80 animate-fade-in">
               <h4 className="text-amber-500 font-bold mb-2 uppercase text-xs tracking-wider">Ouro & Créditos</h4>
               <p className="text-[10px] leading-relaxed text-slate-400">
                   Moeda de troca universal. Procure por Zonas de Comércio.
               </p>
           </div>
       </div>
    )}

    {selectedHistory && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in" onClick={() => setSelectedHistory(null)}>
            <div className="bg-[#1a1510] border-2 border-amber-900 max-w-md w-full p-6 rounded shadow-2xl relative" onClick={e => e.stopPropagation()}>
                <h3 className="text-2xl text-amber-500 rpg-font mb-4 text-center">{selectedHistory.title}</h3>
                <div className="max-h-60 overflow-y-auto custom-scrollbar mb-4">
                    <p className="text-slate-300 font-serif leading-relaxed text-lg">
                        {selectedHistory.description}
                    </p>
                </div>
                <button 
                    onClick={() => setSelectedHistory(null)}
                    className="w-full bg-amber-900/50 hover:bg-amber-800 text-amber-100 px-4 py-2 rounded text-sm uppercase font-bold transition-colors"
                >
                    Fechar
                </button>
            </div>
        </div>
    )}
    </>
  );
};
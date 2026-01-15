import React, { useState, useMemo } from 'react';
import { InventoryItem } from '../types';

interface Props {
  items: InventoryItem[];
  onEquip?: (item: InventoryItem) => void;
  onUse?: (item: InventoryItem) => void;
  isCombat?: boolean; // New Prop
}

type TabType = 'equipment' | 'consumable' | 'quest';

export const Inventory: React.FC<Props> = ({ items, onEquip, onUse, isCombat = false }) => {
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('equipment');

  // --- Helper Functions for Categorization ---

  const getItemCategory = (name: string): TabType => {
    const lower = name.toLowerCase();
    if (lower.match(/(chave|carta|mapa|artefato|documento|amuleto|cristal|fragmento|token|chip|dados)/)) return 'quest';
    if (lower.match(/(poção|frasco|comida|pão|carne|água|drink|injetor|medkit|curativo|erva|fruta|bandagem)/)) return 'consumable';
    return 'equipment';
  };

  const getItemSlot = (name: string): string => {
    const lower = name.toLowerCase();
    if (lower.match(/(espada|machado|faca|adaga|cajado|varinha|pistola|rifle|lâmina|arco|besta)/)) return 'Mão Principal';
    if (lower.match(/(escudo|totem|orbe|adaga de parry)/)) return 'Mão Secundária';
    if (lower.match(/(capacete|elmo|chapéu|capuz|coroa|visor|óculos|máscara)/)) return 'Cabeça';
    if (lower.match(/(armadura|veste|túnica|manto|cota|peitoral|jaqueta|traje|kevlar|sobretudo)/)) return 'Corpo';
    if (lower.match(/(calça|botas|grevas|perneiras|sapatos)/)) return 'Pernas';
    if (getItemCategory(name) === 'consumable') return 'Consumível';
    if (getItemCategory(name) === 'quest') return 'Item de Missão';
    return 'Geral';
  };

  const getRarityInfo = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.match(/(lendári|mágico|brilhante|sagrado|mítico|sombrio|artefato|dourado|cibernético|plasma|ancestral)/)) 
        return { color: 'text-purple-400', border: 'border-purple-500', bg: 'bg-purple-900/40', shadow: 'shadow-purple-500/50', label: 'Lendário' };
    
    if (lower.match(/(raro|fino|afiada|mestre|titânio|laser|tático|reforçado|polido|encantado)/)) 
        return { color: 'text-blue-400', border: 'border-blue-500', bg: 'bg-blue-900/40', shadow: 'shadow-blue-500/50', label: 'Raro' };
    
    if (lower.match(/(velh|enferrujad|simples|quebrad|sujo|rasgado|comum|iniciante)/)) 
        return { color: 'text-slate-400', border: 'border-slate-700', bg: 'bg-slate-900/80', shadow: 'shadow-none', label: 'Comum' };
    
    return { color: 'text-slate-200', border: 'border-slate-600', bg: 'bg-slate-800', shadow: 'shadow-none', label: 'Padrão' };
  };

  const getItemIcon = (itemName: string) => {
    const lower = itemName.toLowerCase();
    // Weapons
    if (lower.match(/(espada|lâmina|sword|machado|faca|adaga|sabre|katana)/)) return <path d="M14.5 17.5L3 6V3h3l11.5 11.5 M13 19l6-6 M16 16l4 4 M19 21l2-2" />;
    if (lower.match(/(pistola|rifle|arma|gun|blaster|laser)/)) return <path d="M4 14h6l2-2h8v4h-2v2h-2v-2h-4l-2 2H4v-4z" />;
    if (lower.match(/(cajado|varinha|staff|wand)/)) return <path d="M6 3l15 15 M17 7l3-3" />;
    // Armor
    if (lower.match(/(escudo|shield|barreira)/)) return <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />;
    if (lower.match(/(capa|armadura|veste|túnica|colete|jaqueta|traje|kevlar|sobretudo)/)) return <path d="M20.38 3.4a1.64 1.64 0 0 0-1.8-1.11l-2.1.63a8.41 8.41 0 0 0-4.08 3.07C11.59 7 11 8.87 11 8.87a6 6 0 0 0-1 3.51V19 M9.5 7.5L4 13s-1 1.5-1 3.5c0 2.5 1 4 3 4s3.5-1 3.5-1" />;
    if (lower.match(/(capacete|elmo|chapéu|visor|óculos)/)) return <path d="M2 12h20M12 2a10 10 0 0 0-10 10v8h20v-8a10 10 0 0 0-10-10z" />;
    if (lower.match(/(calça|botas|perneiras)/)) return <path d="M4 4h16v16H4z M9 20v-8 M15 20v-8" />; // Simplified generic for legs
    // Consumables
    if (lower.match(/(poção|frasco|comida|pão|carne|água|drink|injetor|medkit|curativo)/)) return <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-2.222-2.222-3-3 2.048 2.625 3 4.97 3 8.5z M4.5 13h15 M12 16v6 M12 8v3 M5 16a7 7 0 1 0 14 0" />;
    // Misc/Quest
    if (lower.match(/(chave|key|cartão|chip)/)) return <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />;
    if (lower.match(/(carta|mapa|documento|livro)/)) return <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />;
    
    // Default Bag
    return <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z M3 6h18 M16 10a4 4 0 0 1-8 0" />;
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => getItemCategory(item.name) === activeTab);
  }, [items, activeTab]);

  return (
    <>
      <div className="h-full bg-slate-900 border-l border-slate-800 flex flex-col w-full md:w-80 flex-shrink-0 pb-16 md:pb-0">
        
        {/* Inventory Header & Tabs */}
        <div className="p-2 bg-slate-950 border-b border-slate-800">
           <h3 className="text-amber-500 text-sm uppercase tracking-widest font-bold mb-3 text-center flex items-center justify-center gap-2">
             Mochila
             {isCombat && <span className="text-[9px] bg-red-600 text-white px-2 py-0.5 rounded animate-pulse">COMBATE</span>}
           </h3>
           <div className="flex gap-1">
              <button 
                onClick={() => setActiveTab('equipment')}
                className={`flex-1 py-1 text-[10px] uppercase font-bold rounded transition-colors ${activeTab === 'equipment' ? 'bg-amber-900 text-amber-100' : 'bg-slate-800 text-slate-500 hover:bg-slate-700'}`}
              >
                Equip
              </button>
              <button 
                onClick={() => setActiveTab('consumable')}
                className={`flex-1 py-1 text-[10px] uppercase font-bold rounded transition-colors ${activeTab === 'consumable' ? 'bg-green-900 text-green-100' : 'bg-slate-800 text-slate-500 hover:bg-slate-700'}`}
              >
                Consum
              </button>
              <button 
                onClick={() => setActiveTab('quest')}
                className={`flex-1 py-1 text-[10px] uppercase font-bold rounded transition-colors ${activeTab === 'quest' ? 'bg-purple-900 text-purple-100' : 'bg-slate-800 text-slate-500 hover:bg-slate-700'}`}
              >
                Missão
              </button>
           </div>
        </div>
        
        {/* Grid Area */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {filteredItems.length === 0 ? (
            <div className="text-slate-500 text-sm italic p-4 text-center bg-slate-950/50 rounded border border-slate-800 border-dashed mt-10">
              Nenhum item nesta categoria.
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-3">
              {filteredItems.map((item, idx) => {
                const rarity = getRarityInfo(item.name);
                return (
                  <div 
                    key={idx} 
                    onClick={() => setSelectedItem(item)}
                    className={`
                       group relative rounded-md flex items-center justify-center border transition-all duration-300 aspect-square cursor-pointer 
                       ${rarity.bg} ${rarity.border} 
                       hover:scale-110 hover:shadow-[0_0_15px_rgba(251,191,36,0.3)] hover:border-amber-400 z-10
                    `}
                    title={item.name}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={`w-6 h-6 ${rarity.color} group-hover:text-amber-200 transition-colors`}>
                       {getItemIcon(item.name)}
                    </svg>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        
        {/* Footer Capacity (Visual only for now) */}
        <div className="p-2 bg-slate-950 border-t border-slate-800 text-center">
            <span className="text-[10px] text-slate-500 uppercase tracking-widest">
                Capacidade: {items.length} / 20
            </span>
        </div>
      </div>

      {/* FIXED FLOATING DETAILS SCREEN (MODAL) */}
      {selectedItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" onClick={() => setSelectedItem(null)}>
            <div 
              className="bg-[#1e1b18] border-2 border-[#8b6c42] max-w-sm w-full p-6 rounded-lg shadow-[0_0_50px_rgba(0,0,0,0.8)] relative transform transition-all scale-100" 
              onClick={e => e.stopPropagation()}
            >
                {/* Background Texture Overlay */}
                <div className="absolute inset-0 opacity-5 bg-[url('https://www.transparenttextures.com/patterns/black-scales.png')] pointer-events-none rounded-lg"></div>

                <div className="relative z-10 flex flex-col items-center">
                    
                    {/* Item Rarity Badge */}
                    <div className={`absolute top-0 right-0 px-2 py-1 rounded-bl text-[9px] uppercase font-bold tracking-widest border-l border-b ${getRarityInfo(selectedItem.name).border} ${getRarityInfo(selectedItem.name).bg} ${getRarityInfo(selectedItem.name).color}`}>
                        {getRarityInfo(selectedItem.name).label}
                    </div>

                    {/* Icon Large */}
                    <div className={`w-24 h-24 rounded-full border-4 flex items-center justify-center mb-4 bg-slate-900 shadow-xl ${getRarityInfo(selectedItem.name).border} ${getRarityInfo(selectedItem.name).shadow}`}>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className={`w-12 h-12 ${getRarityInfo(selectedItem.name).color}`}>
                          {getItemIcon(selectedItem.name)}
                        </svg>
                    </div>

                    <h3 className="text-2xl text-amber-500 rpg-font mb-1 text-center w-full">
                      {selectedItem.name}
                    </h3>
                    
                    <div className="text-center mb-6 w-full">
                       {/* Category / Slot Chip */}
                       <span className="inline-block px-3 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px] uppercase tracking-wider font-bold mb-3 border border-slate-700">
                          {getItemSlot(selectedItem.name)}
                       </span>

                       <div className="bg-black/30 p-3 rounded border border-slate-800/50">
                          <p className="text-slate-300 font-serif italic text-sm leading-relaxed">
                            "{selectedItem.description || "Um objeto encontrado em sua jornada. Seus segredos aguardam para serem revelados."}"
                          </p>
                          <p className="text-[10px] text-[#8b6c42] uppercase tracking-widest font-bold mt-2 text-right">
                             Origem: {selectedItem.origin}
                          </p>
                       </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 w-full">
                       {getItemCategory(selectedItem.name) === 'equipment' && (
                           isCombat ? (
                             <button 
                                disabled
                                className="flex-1 bg-slate-800 text-slate-500 py-3 rounded border border-slate-700 uppercase font-bold tracking-wider cursor-not-allowed text-sm flex flex-col items-center justify-center"
                             >
                                <span>Bloqueado</span>
                                <span className="text-[8px] font-normal lowercase">(Em Combate)</span>
                             </button>
                           ) : (
                             <button 
                                onClick={() => { onEquip && onEquip(selectedItem); setSelectedItem(null); }}
                                className="flex-1 bg-gradient-to-r from-[#3d2e1e] to-[#5a4630] text-[#f5e6c8] py-3 rounded border border-[#8b6c42] hover:border-amber-400 hover:text-white uppercase font-bold tracking-wider transition-all shadow-lg text-sm"
                             >
                                Equipar
                             </button>
                           )
                       )}
                       
                       {getItemCategory(selectedItem.name) === 'consumable' && (
                          <button 
                             onClick={() => { onUse && onUse(selectedItem); setSelectedItem(null); }}
                             className="flex-1 bg-gradient-to-r from-green-900 to-green-800 text-green-100 py-3 rounded border border-green-700 hover:border-green-400 hover:text-white uppercase font-bold tracking-wider transition-all shadow-lg text-sm"
                          >
                             Usar
                          </button>
                       )}

                       {getItemCategory(selectedItem.name) === 'quest' && (
                          <div className="w-full text-center text-xs text-purple-400 italic py-2 bg-purple-900/10 rounded border border-purple-900/30">
                              Item de História (Não pode ser usado diretamente)
                          </div>
                       )}
                    </div>
                    
                    <button 
                      onClick={() => setSelectedItem(null)}
                      className="mt-4 text-xs text-slate-500 hover:text-slate-300 underline"
                    >
                      Fechar
                    </button>
                </div>
            </div>
        </div>
      )}
    </>
  );
};
import React, { useState, useEffect } from 'react';
import { Character, InventoryItem, GameState } from '../types';
import { Button } from './Button';
import { generateCharacterPortrait } from '../services/geminiService';

interface Props {
  onStart: (character: Character, enableMultimedia: boolean) => void;
  onLoad: (gameState: GameState) => void;
}

const ERAS = {
  'Fantasia Medieval': {
    classes: ['Guerreiro', 'Mago', 'Ladino', 'Clérigo'],
    items: ['Espada de Ferro', 'Poção de Vida', 'Tocha']
  },
  'Cyberpunk Distópico': {
    classes: ['Mercenário', 'Netrunner', 'Bioníco', 'Street Samurai'],
    items: ['Pistola Laser', 'Injetor de Adrenalina', 'Chip de Crédito']
  },
  'Terror Lovecraftiano': {
    classes: ['Investigador', 'Ocultista', 'Sobrevivente', 'Médico'],
    items: ['Revólver Velho', 'Lampião', 'Amuleto Estranho']
  },
  'Apocalipse Zumbi': {
    classes: ['Ex-Militar', 'Mecânico', 'Batedor', 'Médico'],
    items: ['Taco de Basebol', 'Bandagens', 'Garrafa de Água']
  }
};

const START_LOCATIONS = [
    { id: 'random', label: 'Aleatório (Surpreenda-me)' },
    { id: 'city', label: 'Cidade Grande / Capital' },
    { id: 'wilds', label: 'Floresta / Ermos' },
    { id: 'dungeon', label: 'Masmorra / Ruínas' },
    { id: 'tavern', label: 'Taverna / Bar' }
];

export const SetupScreen: React.FC<Props> = ({ onStart, onLoad }) => {
  const [name, setName] = useState('');
  const [selectedEra, setSelectedEra] = useState<string>('Fantasia Medieval');
  const [selectedClass, setSelectedClass] = useState<string>('Guerreiro');
  const [startLoc, setStartLoc] = useState<string>('random');
  const [appearance, setAppearance] = useState('');
  
  const [background, setBackground] = useState('Forasteiro');
  const [trait, setTrait] = useState('Corajoso');
  const [enableMultimedia, setEnableMultimedia] = useState(true);
  
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Multiple Saves State
  const [savedGames, setSavedGames] = useState<GameState[]>([]);

  const backgrounds = ['Nobre/Rico', 'Forasteiro/Nômade', 'Erudito/Cientista', 'Criminoso/Marginal', 'Soldado/Veterano'];
  const traits = ['Corajoso', 'Cauteloso', 'Ganancioso', 'Místico', 'Impulsivo', 'Frio', 'Carismático'];

  useEffect(() => {
    loadSaves();
  }, []);

  const loadSaves = () => {
    try {
        const savesStore = localStorage.getItem('rpg_saves_v2');
        if (savesStore) {
            const savesObj = JSON.parse(savesStore);
            const savesArray = Object.values(savesObj) as GameState[];
            // Sort by latest
            savesArray.sort((a, b) => (b.lastSavedTimestamp || 0) - (a.lastSavedTimestamp || 0));
            setSavedGames(savesArray);
        }
    } catch (e) {
        console.error("Saves corrupted", e);
    }
  };

  const deleteSave = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (window.confirm("Tem certeza que deseja apagar este herói para sempre?")) {
          const savesStore = localStorage.getItem('rpg_saves_v2');
          if (savesStore) {
              const savesObj = JSON.parse(savesStore);
              delete savesObj[id];
              localStorage.setItem('rpg_saves_v2', JSON.stringify(savesObj));
              loadSaves();
          }
      }
  }

  // Reset class when Era changes
  useEffect(() => {
    setSelectedClass(ERAS[selectedEra as keyof typeof ERAS].classes[0]);
  }, [selectedEra]);

  const createItem = (name: string, origin = 'Início'): InventoryItem => ({ name, origin });

  const handleStart = async () => {
    if (!name.trim()) return;
    setIsGenerating(true);

    const eraData = ERAS[selectedEra as keyof typeof ERAS];
    
    // Stats generation logic
    const isMagic = ['Mago', 'Netrunner', 'Ocultista', 'Médico'].includes(selectedClass);
    const isTank = ['Guerreiro', 'Bioníco', 'Ex-Militar'].includes(selectedClass);
    
    const hp = isTank ? 30 : isMagic ? 18 : 22;
    const gold = isMagic ? 50 : 20;

    const startItems = eraData.items.map(i => createItem(i, 'Equipamento Inicial'));

    // Basic procedural equipment based on Era
    let mainHandName = "Arma Básica";
    let bodyName = "Roupa Comum";

    if (selectedEra === 'Fantasia Medieval') {
        mainHandName = isMagic ? "Cajado" : "Espada Curta";
        bodyName = isTank ? "Cota de Malha" : "Túnica";
    } else if (selectedEra === 'Cyberpunk Distópico') {
        mainHandName = isMagic ? "Cyberdeck" : "Lâmina Mono";
        bodyName = "Jaqueta de Kevlar";
    } else if (selectedEra === 'Terror Lovecraftiano') {
        mainHandName = "Faca de Caça";
        bodyName = "Sobretudo";
    } else {
        mainHandName = "Pé de Cabra";
        bodyName = "Jaqueta de Couro";
    }

    const startEquip = {
        mainHand: createItem(mainHandName),
        offHand: null,
        body: createItem(bodyName),
        head: null,
        legs: null
    };

    const tempChar: Character = {
      name: name.trim(),
      classType: selectedClass,
      era: selectedEra,
      startLocation: startLoc,
      appearance: appearance || 'Aparência misteriosa',
      background,
      trait,
      hp: hp,
      maxHp: hp,
      gold: gold,
      sanity: 100,
      reputation: 0,
      wantedLevel: 0,
      attributes: {
          strength: isTank ? 12 : 8,
          defense: 10,
          agility: 10,
          spirit: isMagic ? 12 : 8
      },
      inventory: startItems,
      equipment: startEquip,
      title: 'Iniciante',
      history: [],
    };

    try {
      // Generate portrait only if multimedia is enabled
      let portraitUrl;
      if (enableMultimedia) {
         portraitUrl = await generateCharacterPortrait(tempChar);
      }
      onStart({
        ...tempChar,
        portraitUrl: portraitUrl || undefined
      }, enableMultimedia);
    } catch (e) {
      console.error("Failed to generate portrait", e);
      onStart(tempChar, enableMultimedia);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 relative overflow-hidden font-serif">
      {/* Dynamic Background with Overlay */}
      <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/80 to-slate-900/60 z-10"></div>
          <img 
            src="https://picsum.photos/1920/1080?grayscale&blur=4" 
            alt="Background" 
            className="w-full h-full object-cover opacity-40"
          />
      </div>

      {/* Main Container - Responsive: Flex Col on Mobile, Grid on Desktop */}
      <div className="relative z-20 w-full max-w-7xl p-4 flex flex-col md:grid md:grid-cols-12 gap-8 h-[95vh] md:h-[90vh]">
        
        {/* Left Column: Title & Saves List */}
        <div className="md:col-span-4 flex flex-col space-y-4 md:space-y-8 animate-fade-in-left h-auto md:h-full overflow-hidden order-1">
            <div className="text-center md:text-left">
                <h1 className="text-4xl md:text-6xl text-transparent bg-clip-text bg-gradient-to-b from-amber-300 to-amber-700 rpg-font mb-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                    Lendas do Éter
                </h1>
                <div className="h-1 w-24 bg-amber-600 rounded mx-auto md:mx-0"></div>
                <p className="text-slate-400 mt-4 text-sm md:text-lg italic leading-relaxed">
                    "Onde sua voz molda o destino."
                </p>
            </div>

            {/* SAVE SLOTS SCROLLABLE AREA */}
            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 max-h-[30vh] md:max-h-none bg-black/20 md:bg-transparent rounded-lg p-2 md:p-0">
                <h3 className="text-amber-500 font-bold uppercase tracking-widest text-xs mb-3 sticky top-0 bg-slate-950/80 p-2 z-10 backdrop-blur">
                   Jogos Salvos ({savedGames.length})
                </h3>
                
                {savedGames.length === 0 ? (
                    <p className="text-slate-600 text-sm italic p-2">Nenhum herói encontrado.</p>
                ) : (
                    <div className="space-y-3">
                        {savedGames.map((save) => (
                            <div 
                                key={save.saveId}
                                onClick={() => onLoad(save)}
                                className="relative p-4 bg-slate-900/80 border border-slate-700 hover:border-amber-500 rounded-lg backdrop-blur-md shadow-lg transform hover:scale-[1.02] transition-all cursor-pointer group flex items-center gap-3"
                            >
                                {save.character.portraitUrl ? (
                                    <img src={save.character.portraitUrl} className="w-10 h-10 md:w-12 md:h-12 rounded-full border border-amber-900 object-cover flex-shrink-0" />
                                ) : (
                                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-full border border-slate-700 bg-slate-800 flex items-center justify-center text-xs flex-shrink-0">?</div>
                                )}
                                
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm md:text-lg text-slate-200 rpg-font group-hover:text-amber-300 truncate">{save.character.name}</p>
                                    <p className="text-[10px] md:text-xs text-slate-500 truncate">{save.character.classType} • {save.location}</p>
                                    <p className="text-[9px] text-slate-600">{new Date(save.lastSavedTimestamp).toLocaleDateString()}</p>
                                </div>
                                
                                <button 
                                    onClick={(e) => deleteSave(save.saveId, e)}
                                    className="p-2 text-slate-600 hover:text-red-500 z-20"
                                    title="Excluir Save"
                                >
                                    🗑
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>

        {/* Right Column: Character Creation Form */}
        <div className="md:col-span-8 bg-slate-900/95 border border-slate-700 rounded-xl p-4 md:p-8 shadow-2xl backdrop-blur-md overflow-y-auto custom-scrollbar animate-fade-in-up order-2 flex-1">
            <h2 className="text-xl md:text-2xl text-amber-100 rpg-font mb-6 border-b border-slate-700 pb-2 flex items-center gap-2 sticky top-0 bg-slate-900 z-20">
                <span>⚔️</span> Novo Personagem
            </h2>

            <div className="grid md:grid-cols-2 gap-4 md:gap-8">
                {/* Column 1 */}
                <div className="space-y-4 md:space-y-6">
                    <div className="group">
                        <label className="block text-amber-500/80 mb-1 md:mb-2 font-bold uppercase text-[10px] md:text-xs tracking-widest group-focus-within:text-amber-400">Nome do Herói</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            maxLength={25}
                            placeholder="Digite seu nome..."
                            className="w-full bg-black/40 border border-slate-600 rounded p-3 md:p-4 text-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none transition-all placeholder:text-slate-600 text-base"
                            disabled={isGenerating}
                        />
                    </div>

                    <div>
                        <label className="block text-amber-500/80 mb-1 md:mb-2 font-bold uppercase text-[10px] md:text-xs tracking-widest">Era / Cenário</label>
                        <div className="grid grid-cols-2 gap-2 md:gap-3">
                            {Object.keys(ERAS).map((era) => (
                                 <button
                                    key={era}
                                    onClick={() => setSelectedEra(era)}
                                    disabled={isGenerating}
                                    className={`p-2 md:p-3 rounded border text-[10px] md:text-xs font-bold transition-all text-center relative overflow-hidden ${
                                        selectedEra === era
                                        ? 'bg-amber-900/80 border-amber-500 text-amber-100 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                                    }`}
                                 >
                                    {era}
                                 </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-amber-500/80 mb-1 md:mb-2 font-bold uppercase text-[10px] md:text-xs tracking-widest">Local de Início</label>
                        <select 
                            value={startLoc}
                            onChange={(e) => setStartLoc(e.target.value)}
                            className="w-full bg-black/40 border border-slate-600 rounded p-3 text-slate-200 focus:border-amber-500 outline-none text-base"
                        >
                            {START_LOCATIONS.map(loc => <option key={loc.id} value={loc.id}>{loc.label}</option>)}
                        </select>
                    </div>
                </div>

                {/* Column 2 */}
                <div className="space-y-4 md:space-y-6">
                    <div>
                        <label className="block text-amber-500/80 mb-1 md:mb-2 font-bold uppercase text-[10px] md:text-xs tracking-widest">Classe</label>
                        <div className="grid grid-cols-2 gap-2 md:gap-3">
                        {ERAS[selectedEra as keyof typeof ERAS].classes.map((c) => (
                            <button
                            key={c}
                            onClick={() => setSelectedClass(c)}
                            disabled={isGenerating}
                            className={`p-2 md:p-3 rounded border text-[10px] md:text-xs font-bold transition-all ${
                                selectedClass === c
                                ? 'bg-amber-900/80 border-amber-500 text-amber-100 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                            }`}
                            >
                            {c}
                            </button>
                        ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-amber-500/80 mb-1 md:mb-2 font-bold uppercase text-[10px] md:text-xs tracking-widest">Aparência</label>
                        <textarea
                            value={appearance}
                            onChange={(e) => setAppearance(e.target.value)}
                            placeholder="Descreva como você é..."
                            className="w-full bg-black/40 border border-slate-600 rounded p-3 text-slate-200 focus:border-amber-500 outline-none h-20 md:h-24 resize-none custom-scrollbar text-base"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-amber-500/80 mb-1 md:mb-2 font-bold uppercase text-[10px] md:text-xs tracking-widest">Origem</label>
                            <select 
                                value={background}
                                onChange={(e) => setBackground(e.target.value)}
                                className="w-full bg-black/40 border border-slate-600 rounded p-3 text-slate-200 focus:border-amber-500 outline-none text-base"
                            >
                                {backgrounds.map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-amber-500/80 mb-1 md:mb-2 font-bold uppercase text-[10px] md:text-xs tracking-widest">Traço</label>
                            <select 
                                value={trait}
                                onChange={(e) => setTrait(e.target.value)}
                                className="w-full bg-black/40 border border-slate-600 rounded p-3 text-slate-200 focus:border-amber-500 outline-none text-base"
                            >
                                {traits.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* Multimedia Toggle */}
            <div className="mt-4 md:mt-6 p-3 md:p-4 bg-slate-950/50 rounded border border-slate-800">
               <div className="flex items-center justify-between">
                   <div className="flex-1">
                       <h3 className="text-amber-500 font-bold uppercase text-[10px] md:text-xs tracking-widest mb-1">
                           Modo Narrado e Ilustrado
                       </h3>
                       <p className="text-[10px] md:text-xs text-slate-400 leading-relaxed">
                           Voz e Imagens IA. <span className="text-red-400">Pode causar lentidão.</span>
                       </p>
                   </div>
                   <div className="ml-4">
                       <button 
                         onClick={() => setEnableMultimedia(!enableMultimedia)}
                         className={`w-12 h-7 md:w-14 md:h-8 rounded-full p-1 transition-colors flex items-center ${enableMultimedia ? 'bg-amber-700' : 'bg-slate-700'}`}
                       >
                           <div className={`w-5 h-5 md:w-6 md:h-6 bg-white rounded-full shadow transform transition-transform ${enableMultimedia ? 'translate-x-5 md:translate-x-6' : 'translate-x-0'}`} />
                       </button>
                   </div>
               </div>
            </div>
            
            <div className="mt-6 md:mt-8 border-t border-slate-700 pt-4 md:pt-6 pb-20 md:pb-0">
                 <Button 
                    onClick={handleStart} 
                    disabled={!name.trim() || isGenerating}
                    className="w-full flex justify-center items-center py-4 md:py-5 text-lg md:text-xl tracking-widest hover:scale-[1.02] transition-transform shadow-amber-900/20"
                >
                    {isGenerating ? (
                        <span className="flex items-center gap-2">
                            <span className="animate-spin text-xl md:text-2xl">⚙️</span> Criando...
                        </span>
                    ) : "INICIAR AVENTURA"}
                </Button>
            </div>
        </div>

      </div>
    </div>
  );
};
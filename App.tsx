import React, { useState, useEffect, useRef } from 'react';
import { GameState, Character, ChatEntry, StoryResponse, EquipmentSlot, InventoryItem, StoryOption } from './types';
import { SetupScreen } from './components/SetupScreen';
import { CharacterSheet } from './components/CharacterSheet';
import { Inventory } from './components/Inventory';
import { Button } from './components/Button';
import { generateStorySegment, generateNarratorVoice, playAudioBuffer, generateSceneImage } from './services/geminiService';
import { playSFX } from './services/soundService';

type MobileTab = 'hero' | 'adventure' | 'bag';

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  
  // Mobile Layout State
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('adventure');
  
  // Retry / Fail Safety
  const [showRetry, setShowRetry] = useState(false);
  const [showThinkingMsg, setShowThinkingMsg] = useState(false);
  const [lastActionInput, setLastActionInput] = useState<string>('');
  
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Scroll effect
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [gameState?.history, gameState?.currentOptions, activeMobileTab]);

  // Loading Timeout Logic
  useEffect(() => {
    let thinkingTimer: ReturnType<typeof setTimeout>;
    let retryTimer: ReturnType<typeof setTimeout>;

    if (gameState?.isLoading) {
        setShowRetry(false);
        setShowThinkingMsg(false);

        // Show "Thinking" message after 10 seconds
        thinkingTimer = setTimeout(() => {
            setShowThinkingMsg(true);
        }, 10000);

        // Show "Retry" button after 60 seconds
        retryTimer = setTimeout(() => {
            setShowRetry(true);
        }, 60000); 
    } else {
        setShowRetry(false);
        setShowThinkingMsg(false);
    }
    return () => {
        clearTimeout(thinkingTimer);
        clearTimeout(retryTimer);
    };
  }, [gameState?.isLoading]);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'pt-BR';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText(prev => prev ? `${prev} ${transcript}` : transcript);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => setIsListening(false);
    }
  }, []);

  const determineSlot = (item: string): EquipmentSlot => {
    const lower = item.toLowerCase();
    if (lower.match(/(capacete|elmo|chapéu|capuz|visor|óculos|coroa)/)) return 'head';
    if (lower.match(/(armadura|veste|túnica|cota|manto|jaqueta|traje|kevlar|sobretudo|peitoral)/)) return 'body';
    if (lower.match(/(escudo|shield|barreira|orbe|totem|tocha|lampião)/)) return 'offHand';
    if (lower.match(/(calça|botas|pernas|grevas)/)) return 'legs';
    return 'mainHand';
  };

  const handleStartGame = async (character: Character, enableMultimedia: boolean) => {
    const newSaveId = crypto.randomUUID();
    const initialState: GameState = {
      saveId: newSaveId,
      lastSavedTimestamp: Date.now(),
      character,
      location: 'O Início',
      visitedLocations: ['O Início'],
      history: [],
      isLoading: true,
      isPlayingAudio: false,
      isGameOver: false,
      isInCombat: false, // Initial state
      turnCount: 0,
      enableMultimedia: enableMultimedia // Store user preference
    };
    setGameState(initialState);
    
    let startPrompt = `Inicie a aventura na era ${character.era}. `;
    if (character.startLocation === 'city') startPrompt += "Estou em uma grande cidade movimentada. ";
    else if (character.startLocation === 'wilds') startPrompt += "Estou perdido em uma floresta ou região selvagem. ";
    else if (character.startLocation === 'dungeon') startPrompt += "Acordo dentro de uma masmorra ou ruína antiga. ";
    else if (character.startLocation === 'tavern') startPrompt += "Estou bebendo em uma taverna local. ";
    else startPrompt += "Escolha um local inicial aleatório e interessante. ";
    
    startPrompt += "Descreva onde estou, o que vejo e qual é o meu objetivo imediato.";

    await processTurn(startPrompt, initialState);
  };

  const handleLoadGame = (savedState: GameState) => {
      setGameState(savedState);
  };

  const handleSaveGame = () => {
      if (gameState) {
          const updatedState = { ...gameState, lastSavedTimestamp: Date.now() };
          setGameState(updatedState);
          
          const savesStore = localStorage.getItem('rpg_saves_v2');
          let savesObj: Record<string, GameState> = {};
          
          if (savesStore) {
              try {
                  savesObj = JSON.parse(savesStore);
              } catch (e) { console.error("Save Parse Error"); }
          }
          
          savesObj[updatedState.saveId] = updatedState;
          localStorage.setItem('rpg_saves_v2', JSON.stringify(savesObj));
      }
  };

  const handleBackToMenu = () => {
    setGameState(null);
  };

  const handleToggleMic = () => {
    if (!recognitionRef.current) return alert("Seu navegador não suporta reconhecimento de voz.");
    if (isListening) recognitionRef.current.stop();
    else { setIsListening(true); recognitionRef.current.start(); }
  };

  // Direct Action Trigger - No Dice Rolling
  const handleOptionClick = (option: StoryOption) => {
    if (!gameState) return;
    playSFX('travel'); 
    handleAction(option.text);
  };

  const handleRetry = () => {
      if (lastActionInput && gameState) {
          setGameState(prev => prev ? { ...prev, isLoading: true } : null);
          processTurn(lastActionInput, gameState);
      }
  };

  const handleAction = async (forcedInput?: string, overrideState?: GameState) => {
    const currentState = overrideState || gameState;
    if (!currentState || (!inputText.trim() && !forcedInput) || currentState.isLoading || currentState.isGameOver) return;
    
    const currentInput = forcedInput || inputText;
    setInputText('');
    setLastActionInput(currentInput); // Save for retry
    
    const userMsg: ChatEntry = {
      id: Date.now().toString(),
      role: 'user',
      text: currentInput,
      timestamp: Date.now()
    };

    const newState = { 
        ...currentState, 
        history: [...currentState.history, userMsg], 
        isLoading: true,
        currentOptions: [] 
    };
    setGameState(newState);
    await processTurn(currentInput, newState);
  };

  const processTurn = async (input: string, currentState: GameState) => {
    // 1. Generate Text Content (The core logic)
    const recentHistory = currentState.history.slice(-5).map(e => `${e.role}: ${e.text}`).join('\n');
    let storyData: StoryResponse;

    try {
        // OPTIMIZATION: Pass enableMultimedia flag
        storyData = await generateStorySegment(input, currentState.character, recentHistory, currentState.enableMultimedia);
    } catch (e) {
        // Simple error handling to stop infinite loading
        setGameState(prev => prev ? { ...prev, isLoading: false } : null);
        return;
    }

    const updatedChar = { ...currentState.character };
    const currentLocationName = storyData.locationUpdate || currentState.location;
    let autoEquipMsg: ChatEntry | null = null;

    // --- AUTO EQUIP TORCH LOGIC ---
    const isDark = storyData.narrative.match(/(escur|breu|noite|caverna|masmorra|subterr|túnel|sombra|apagad)/i) || currentLocationName.match(/(caverna|masmorra|túnel|cripta)/i);
    const torchIndex = updatedChar.inventory.findIndex(i => i.name.match(/(tocha|lampião|lanterna)/i));
    
    if (isDark && torchIndex > -1 && !updatedChar.equipment.offHand) {
        const torchItem = updatedChar.inventory[torchIndex];
        updatedChar.equipment.offHand = torchItem;
        updatedChar.inventory.splice(torchIndex, 1);
        autoEquipMsg = {
            id: (Date.now() + 50).toString(),
            role: 'model',
            text: `💡 (Automático) O ambiente é escuro. Você equipou ${torchItem.name} na mão secundária.`,
            timestamp: Date.now()
        };
    }

    // --- APPLY STATS & ITEMS ---
    if (storyData.hpChange) updatedChar.hp = Math.max(0, Math.min(updatedChar.maxHp, updatedChar.hp + storyData.hpChange));
    if (storyData.statUpdates) {
        if (storyData.statUpdates.gold) updatedChar.gold += storyData.statUpdates.gold;
        if (storyData.statUpdates.sanity) updatedChar.sanity = Math.max(0, Math.min(100, updatedChar.sanity + storyData.statUpdates.sanity));
        if (storyData.statUpdates.reputation) updatedChar.reputation = Math.max(-100, Math.min(500, updatedChar.reputation + storyData.statUpdates.reputation)); 
        if (storyData.statUpdates.wantedLevel) updatedChar.wantedLevel = Math.max(0, Math.min(100, updatedChar.wantedLevel + storyData.statUpdates.wantedLevel));
    }
    if (storyData.titleUpdate) updatedChar.title = storyData.titleUpdate;
    if (storyData.historyUpdate) {
        updatedChar.history = [{
            title: storyData.historyUpdate.title,
            description: storyData.historyUpdate.description,
            turn: currentState.turnCount + 1
        }, ...updatedChar.history];
    }
    if (storyData.inventoryAdd) {
        const newItems: InventoryItem[] = storyData.inventoryAdd.map(name => ({
            name,
            origin: currentLocationName
        }));
        updatedChar.inventory = [...updatedChar.inventory, ...newItems];
    }
    if (storyData.inventoryRemove) {
        updatedChar.inventory = updatedChar.inventory.filter(item => !storyData.inventoryRemove?.includes(item.name));
        (Object.keys(updatedChar.equipment) as EquipmentSlot[]).forEach(slot => {
             if (updatedChar.equipment[slot] && storyData.inventoryRemove?.includes(updatedChar.equipment[slot]!.name)) {
                 updatedChar.equipment[slot] = null;
             }
        });
    }

    if (storyData.sfx) playSFX(storyData.sfx);

    const newVisited = currentLocationName !== currentState.location 
        ? [...currentState.visitedLocations, currentLocationName] 
        : currentState.visitedLocations;

    const aiMsgId = (Date.now() + 1).toString();
    const aiMsg: ChatEntry = {
      id: aiMsgId,
      role: 'model',
      text: storyData.narrative,
      // No Image/Audio yet - allows instant text rendering
      timestamp: Date.now()
    };

    const finalHistory = [...currentState.history, aiMsg];
    if (autoEquipMsg) finalHistory.push(autoEquipMsg);

    // 2. IMMEDIATE STATE UPDATE (Text is visible)
    setGameState(prev => {
        if (!prev) return null;
        return {
            ...prev,
            character: updatedChar,
            location: currentLocationName,
            visitedLocations: newVisited,
            history: finalHistory,
            currentOptions: storyData.options,
            isInCombat: storyData.isInCombat ?? prev.isInCombat,
            isGameOver: storyData.isGameOver || updatedChar.hp <= 0,
            isLoading: false, // Stop loading spinner immediately
            turnCount: prev.turnCount + 1
        };
    });

    // 3. ASYNC MEDIA LOADING (Background)
    // ONLY IF MULTIMEDIA IS ENABLED
    if (currentState.enableMultimedia) {
        // Audio Generation
        generateNarratorVoice(storyData.narrative).then(buffer => {
            if (buffer) playAudioBuffer(buffer);
        });

        // Image Generation
        generateSceneImage(storyData.visualDescription || storyData.narrative).then(imageUrl => {
            if (imageUrl) {
                // Update the specific history entry with the image when ready
                setGameState(prev => {
                    if (!prev) return null;
                    const newHistory = prev.history.map(entry => {
                        if (entry.id === aiMsgId) {
                            return { ...entry, imageUrl };
                        }
                        return entry;
                    });
                    return { ...prev, history: newHistory };
                });
            }
        });
    }
  };

  const handleEquip = (item: InventoryItem) => {
    if (!gameState) return;
    if (gameState.isInCombat) return; // Prevention Logic

    const char = { ...gameState.character };
    const slot = determineSlot(item.name);
    const currentEquipped = char.equipment[slot];
    
    char.equipment = { ...char.equipment, [slot]: item };
    char.inventory = char.inventory.filter(i => i.name !== item.name);
    if (currentEquipped) char.inventory.push(currentEquipped);

    const updatedState = { ...gameState, character: char };
    setGameState(updatedState);
    playSFX('travel');

    const isImportant = item.name.toLowerCase().match(/(lendári|mágico|brilhante|sagrado|mítico|artefato|raro|laser|titânio)/);
    
    if (isImportant) {
        handleAction(`EQUIPEI ${item.name}`, updatedState);
    }
  };

  const handleUseItem = (item: InventoryItem) => {
     if (!gameState) return;
     handleAction(`USAR ${item.name}`);
  };

  const handleUnequip = (slot: EquipmentSlot) => {
    if (!gameState) return;
    if (gameState.isInCombat) return; 

    const char = { ...gameState.character };
    const item = char.equipment[slot];
    if (!item) return;

    char.equipment = { ...char.equipment, [slot]: null };
    char.inventory = [...char.inventory, item];

    setGameState({ ...gameState, character: char });
  };

  const handlePortraitUpdate = (url: string) => {
    if (gameState) {
      setGameState({
        ...gameState,
        character: { ...gameState.character, portraitUrl: url }
      });
    }
  };

  if (!gameState) return <SetupScreen onStart={handleStartGame} onLoad={handleLoadGame} />;

  // --- MOBILE LAYOUT HELPER ---
  const isMobileHero = activeMobileTab === 'hero';
  const isMobileBag = activeMobileTab === 'bag';
  const isMobileAdv = activeMobileTab === 'adventure';

  return (
    // Updated h-screen to h-[100dvh] for mobile browsers
    <div className="h-[100dvh] flex flex-col md:flex-row bg-slate-950 text-slate-200 overflow-hidden relative">
      
      {/* LEFT COLUMN: Dashboard (Hidden on Mobile unless active) */}
      <div className={`${isMobileHero ? 'flex' : 'hidden'} md:flex md:w-auto w-full h-full md:relative absolute z-30 bg-slate-950`}>
         <CharacterSheet 
            character={gameState.character} 
            visitedLocations={gameState.visitedLocations}
            currentLocation={gameState.location}
            onUnequip={handleUnequip}
            onEquip={handleEquip}
            onUpdatePortrait={handlePortraitUpdate}
            onSaveGame={handleSaveGame}
            onExit={handleBackToMenu}
            isCombat={gameState.isInCombat}
            isLoading={gameState.isLoading}
        />
      </div>

      {/* CENTER COLUMN: Game Loop (Hidden on Mobile if not active) */}
      <div className={`${isMobileAdv ? 'flex' : 'hidden'} md:flex flex-1 flex-col relative bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')] border-r border-slate-800 w-full`}>
        <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 scroll-smooth pb-20 md:pb-8">
          {gameState.history.map((entry) => (
            <div key={entry.id} className={`flex flex-col ${entry.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[90%] p-3 md:p-4 rounded-lg shadow-md text-base md:text-lg leading-relaxed ${entry.role === 'user' ? 'bg-slate-800 border border-slate-700' : 'bg-amber-950/40 border border-amber-900/50 font-serif'}`}>
                {entry.role === 'model' && (
                  <>
                    <span className="text-amber-600 text-xs font-bold uppercase tracking-wider block mb-2">Narrador</span>
                    {entry.imageUrl ? (
                      <div className="mb-4 rounded-lg overflow-hidden border border-amber-900/30 shadow-lg">
                        <img src={entry.imageUrl} alt="Scene" className="w-full h-auto object-cover animate-fade-in"/>
                      </div>
                    ) : (
                      // Placeholder logic only if Multimedia is enabled and we are waiting for an image
                      gameState.enableMultimedia && entry.role === 'model' && !entry.text.includes('(Automático)') && (
                         <div className="mb-4 h-24 md:h-32 w-full bg-black/20 rounded flex items-center justify-center border border-dashed border-amber-900/30">
                            <span className="text-xs text-amber-900/50 animate-pulse">Gerando Visão...</span>
                         </div>
                      )
                    )}
                  </>
                )}
                {/* Visual diff for System/Auto messages */}
                {entry.text.includes('(Automático)') ? (
                    <p className="whitespace-pre-wrap text-yellow-300 italic text-sm md:text-base">{entry.text}</p>
                ) : (
                    <p className="whitespace-pre-wrap">{entry.text}</p>
                )}
              </div>
            </div>
          ))}
          
          {/* OPTIONS */}
          {!gameState.isLoading && gameState.currentOptions && gameState.currentOptions.length > 0 && !gameState.isGameOver && (
              <div className="w-full flex justify-center py-2 animate-fade-in">
                <div className="grid gap-2 w-full max-w-3xl px-1 md:px-4">
                  {gameState.currentOptions.map((opt, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleOptionClick(opt)}
                      className="text-left bg-slate-900/95 border border-amber-700/50 p-3 rounded hover:bg-slate-800 hover:border-amber-500 transition-all flex justify-between items-center group shadow-lg disabled:opacity-50"
                    >
                      <span className="font-serif text-amber-100 group-hover:text-amber-400 text-sm md:text-base">{opt.text}</span>
                      <span className={`text-[10px] md:text-xs font-bold px-2 py-1 rounded bg-black/50 ${
                        opt.successChance > 70 ? 'text-green-400' : opt.successChance > 40 ? 'text-yellow-400' : 'text-red-400'
                      }`}>
                        {opt.successChance}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
          )}

          {gameState.isLoading && (
            <div className="flex justify-start flex-col gap-2">
               <div className="bg-amber-950/20 p-4 rounded-lg flex items-center space-x-2">
                 <div className="w-2 h-2 bg-amber-500 rounded-full animate-bounce"></div>
                 <div className="w-2 h-2 bg-amber-500 rounded-full animate-bounce delay-75"></div>
                 <div className="w-2 h-2 bg-amber-500 rounded-full animate-bounce delay-150"></div>
                 {showThinkingMsg && <span className="text-xs text-amber-500/80 italic ml-2 animate-fade-in">O Narrador está pensando...</span>}
               </div>
               
               {/* RETRY BUTTON (Only after 60s) */}
               {showRetry && (
                   <button 
                     onClick={handleRetry}
                     className="text-xs text-red-400 bg-black/50 border border-red-900/50 px-3 py-1 rounded hover:bg-red-900/30 animate-pulse text-left w-fit"
                   >
                     ⚠ A resposta demorou muito (+60s). Clique para Tentar Novamente.
                   </button>
               )}
            </div>
          )}
        </div>

        <div className="p-2 md:p-4 bg-slate-900 border-t border-slate-800 pb-20 md:pb-4">
           <div className="max-w-3xl mx-auto flex gap-2 items-center">
             <button
               onClick={handleToggleMic}
               className={`p-3 md:p-4 rounded-full transition-all border ${isListening ? 'bg-red-600 animate-pulse' : 'bg-slate-800 border-slate-600 hover:border-amber-500'}`}
             >
               {isListening ? (
                 <svg className="h-5 w-5 md:h-6 md:w-6 text-white" fill="currentColor" viewBox="0 0 20 20"><path d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 002 0V8a1 1 0 00-1-1zm4 0a1 1 0 00-1 1v4a1 1 0 002 0V8a1 1 0 00-1-1z" /></svg>
               ) : (
                 <svg className="h-5 w-5 md:h-6 md:w-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
               )}
             </button>

             <input 
               type="text"
               value={inputText}
               onChange={(e) => setInputText(e.target.value)}
               onKeyDown={(e) => e.key === 'Enter' && handleAction()}
               placeholder={isListening ? "Ouvindo..." : gameState.isGameOver ? "Fim." : "Sua ação..."}
               disabled={gameState.isLoading || gameState.isGameOver}
               className="flex-1 bg-slate-950 border border-slate-700 rounded p-3 md:p-4 text-white focus:border-amber-500 outline-none text-base"
             />
             <Button onClick={() => handleAction()} disabled={gameState.isLoading || !inputText.trim() || gameState.isGameOver} className="h-auto px-4 py-2 md:px-6">Agir</Button>
           </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Inventory (Hidden on Mobile unless active) */}
      <div className={`${isMobileBag ? 'flex' : 'hidden'} md:flex md:w-auto w-full h-full md:relative absolute z-30 bg-slate-950`}>
         <Inventory 
            items={gameState.character.inventory} 
            onEquip={handleEquip} 
            onUse={handleUseItem}
            isCombat={gameState.isInCombat}
        />
      </div>

      {/* MOBILE BOTTOM NAVIGATION */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-slate-950 border-t border-slate-800 flex justify-around items-center z-50">
          <button 
             onClick={() => setActiveMobileTab('hero')}
             className={`flex flex-col items-center p-2 w-full ${activeMobileTab === 'hero' ? 'text-amber-500' : 'text-slate-500'}`}
          >
             <span className="text-xl">🛡️</span>
             <span className="text-[10px] uppercase font-bold">Herói</span>
          </button>
          <button 
             onClick={() => setActiveMobileTab('adventure')}
             className={`flex flex-col items-center p-2 w-full ${activeMobileTab === 'adventure' ? 'text-amber-500' : 'text-slate-500'}`}
          >
             <span className="text-xl">⚔️</span>
             <span className="text-[10px] uppercase font-bold">Aventura</span>
          </button>
          <button 
             onClick={() => setActiveMobileTab('bag')}
             className={`flex flex-col items-center p-2 w-full ${activeMobileTab === 'bag' ? 'text-amber-500' : 'text-slate-500'}`}
          >
             <span className="text-xl">🎒</span>
             <span className="text-[10px] uppercase font-bold">Mochila</span>
          </button>
      </div>

    </div>
  );
}
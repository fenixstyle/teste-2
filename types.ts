export type EquipmentSlot = 'head' | 'body' | 'mainHand' | 'offHand' | 'legs';

export interface InventoryItem {
  name: string;
  origin: string; // The location where this item was found
  description?: string;
}

export interface Equipment {
  head: InventoryItem | null;
  body: InventoryItem | null;
  mainHand: InventoryItem | null;
  offHand: InventoryItem | null;
  legs: InventoryItem | null;
}

export interface HistoryEntry {
  title: string;
  description: string;
  turn: number;
}

export interface Attributes {
  strength: number; // Força (Armas Principais)
  defense: number;  // Defesa (Armaduras)
  agility: number;  // Destreza (Pernas/Botas)
  spirit: number;   // Vigor/Magia (Cabeça/Acessórios)
}

export interface Character {
  name: string;
  classType: string;
  era: string;
  startLocation: string; // New: Selected starting location
  appearance: string;
  background: string;
  trait: string;
  hp: number;
  maxHp: number;
  
  // Stats
  attributes: Attributes; // New: Derived stats
  gold: number;
  sanity: number; 
  reputation: number;
  wantedLevel: number;
  
  inventory: InventoryItem[];
  equipment: Equipment;
  
  title: string; 
  history: HistoryEntry[];
  portraitUrl?: string;
}

export interface GameState {
  saveId: string; // New: Unique ID for the save slot
  lastSavedTimestamp: number; // New: For sorting saves
  character: Character;
  location: string;
  visitedLocations: string[];
  history: ChatEntry[];
  currentOptions?: StoryOption[]; 
  isLoading: boolean;
  isPlayingAudio: boolean;
  isGameOver: boolean;
  isInCombat: boolean; // New: Tracks if player is in danger/combat
  turnCount: number;
  enableMultimedia: boolean; // New: Toggle for Image/Voice generation
}

export interface ChatEntry {
  id: string;
  role: 'user' | 'model';
  text: string;
  audioUrl?: string;
  imageUrl?: string;
  timestamp: number;
}

export interface StoryOption {
  text: string;
  successChance: number; 
  type: 'aggressive' | 'diplomatic' | 'stealth' | 'intellectual' | 'neutral';
}

export interface StatUpdates {
  gold?: number;
  sanity?: number;
  reputation?: number;
  wantedLevel?: number;
}

export interface StoryResponse {
  narrative: string;
  visualDescription: string;
  locationUpdate?: string;
  hpChange?: number;
  statUpdates?: StatUpdates;
  titleUpdate?: string; 
  inventoryAdd?: string[];
  inventoryRemove?: string[];
  isInCombat?: boolean; // New: AI tells us if we are in combat
  
  historyUpdate?: { title: string; description: string };
  
  options: StoryOption[];
  isGameOver?: boolean;
  sfx?: 'attack' | 'defense' | 'magic' | 'damage' | 'heal' | 'travel';
}
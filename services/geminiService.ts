import { GoogleGenAI, Schema, Type, Modality } from "@google/genai";
import { Character, StoryResponse } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Constants for Models
const TEXT_MODEL = "gemini-3-flash-preview";
const TTS_MODEL = "gemini-2.5-flash-preview-tts";
const IMAGE_MODEL = "gemini-2.5-flash-image";

// Audio Context Singleton
let audioContext: AudioContext | null = null;

const getAudioContext = () => {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: 24000,
    });
  }
  return audioContext;
};

// Response Schema for Structured Output
const storySchema: Schema = {
  type: Type.OBJECT,
  properties: {
    narrative: {
      type: Type.STRING,
      description: "A narração da história.",
    },
    visualDescription: {
      type: Type.STRING,
      description: "Prompt em inglês para imagem. Vazio se não for solicitado.",
    },
    locationUpdate: { type: Type.STRING },
    hpChange: { type: Type.INTEGER },
    statUpdates: {
      type: Type.OBJECT,
      properties: {
        gold: { type: Type.INTEGER },
        sanity: { type: Type.INTEGER },
        reputation: { type: Type.INTEGER },
        wantedLevel: { type: Type.INTEGER }
      }
    },
    titleUpdate: {
      type: Type.STRING,
      description: "Novo Título se evoluiu."
    },
    historyUpdate: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        description: { type: Type.STRING }
      }
    },
    inventoryAdd: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    inventoryRemove: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    isInCombat: { type: Type.BOOLEAN },
    options: {
      type: Type.ARRAY,
      description: "3 opções de ação.",
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          successChance: { type: Type.INTEGER },
          type: { type: Type.STRING, enum: ['aggressive', 'diplomatic', 'stealth', 'intellectual', 'neutral'] }
        },
        required: ["text", "successChance", "type"]
      }
    },
    isGameOver: { type: Type.BOOLEAN },
    sfx: {
      type: Type.STRING,
      enum: ['attack', 'defense', 'magic', 'damage', 'heal', 'travel'],
    }
  },
  required: ["narrative", "options"],
};

export const generateStorySegment = async (
  action: string,
  character: Character,
  historySummary: string,
  enableMultimedia: boolean
): Promise<StoryResponse> => {
  
  const equipName = (item: any) => item ? item.name : 'Nada';
  const invNames = character.inventory.map(i => i.name).join(", ");
  const lootBonus = Math.floor(character.reputation / 100) * 10;
  
  // OPTIMIZATION: Drastically shorten prompt instructions
  const prompt = `
    Narrador RPG (${character.era || 'Medieval'}). 
    HERÓI: ${character.name} (${character.classType}). HP: ${character.hp}/${character.maxHp}. Equip: ${equipName(character.equipment.mainHand)}.
    
    AÇÃO: "${action}"
    
    REGRAS:
    1. Responda JSON.
    2. 'isInCombat': true se perigo.
    3. ${enableMultimedia ? 'Crie "visualDescription" detalhado em inglês.' : 'IGNORE "visualDescription" (retorne string vazia).'}
    4. Narração curta e direta (< 80 palavras).
    
    HISTÓRICO:
    ${historySummary}
  `;

  try {
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: storySchema,
      },
    });

    const text = response.text;
    if (!text) throw new Error("Sem resposta.");
    
    return JSON.parse(text) as StoryResponse;

  } catch (error) {
    console.error("Erro na história:", error);
    return {
      narrative: "O caos consome a realidade. (Erro de conexão)",
      visualDescription: "",
      options: [
        { text: "Tentar novamente", successChance: 100, type: "neutral" }
      ]
    };
  }
};

export const generateSceneImage = async (visualDescription: string): Promise<string | null> => {
  if (!visualDescription || visualDescription.length < 5) return null; // Skip if empty from optimization
  try {
    const prompt = `Concept art. ${visualDescription}`;
    
    const response = await ai.models.generateContent({
      model: IMAGE_MODEL,
      contents: { parts: [{ text: prompt }] },
      config: { imageConfig: { aspectRatio: "16:9" } },
    });

    const part = response.candidates?.[0]?.content?.parts?.[0];
    if (part?.inlineData) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    return null;
  } catch (error) {
    return null;
  }
};

export const generateCharacterPortrait = async (character: Character): Promise<string | null> => {
  try {
    const prompt = `Character portrait, ${character.classType}, ${character.era}. Name: ${character.name}. ${character.appearance}. Digital Art.`;

    const response = await ai.models.generateContent({
      model: IMAGE_MODEL,
      contents: { parts: [{ text: prompt }] },
      config: { imageConfig: { aspectRatio: "3:4" } },
    });

    const part = response.candidates?.[0]?.content?.parts?.[0];
    if (part?.inlineData) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    return null;

  } catch (error) {
    return null;
  }
}

export const generateNarratorVoice = async (text: string): Promise<AudioBuffer | null> => {
  try {
    const response = await ai.models.generateContent({
      model: TTS_MODEL,
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) return null;

    const ctx = getAudioContext();
    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
    
    return await decodeAudioData(bytes, ctx, 24000, 1);
  } catch (error) {
    return null;
  }
};

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let c = 0; c < numChannels; c++) {
    const chData = buffer.getChannelData(c);
    for (let i = 0; i < frameCount; i++) chData[i] = dataInt16[i * numChannels + c] / 32768.0;
  }
  return buffer;
}

export const playAudioBuffer = (buffer: AudioBuffer): void => {
  const ctx = getAudioContext();
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
};
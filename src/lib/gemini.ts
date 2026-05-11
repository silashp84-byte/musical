import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export interface TimedChord {
  chord: string;
  timestamp: number; // In seconds
}

export interface MusicAnalysis {
  key: string;
  bpm: number;
  chords: TimedChord[];
  vibe: string;
}

export async function analyzeMusic(audioBase64: string, mimeType: string): Promise<MusicAnalysis> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `Analyze this music track. 
  1. Identify the musical key (e.g. C Major).
  2. Identify the approximate BPM.
  3. Provide a timeline of chords (chord name and the exact second it starts).
  4. A brief description of its vibe.
  
  IMPORTANT: Return the chords as an array of objects with "chord" and "timestamp" (number of seconds).
  Return the result in JSON format.`;

  const audioPart = {
    inlineData: {
      data: audioBase64,
      mimeType: mimeType,
    },
  };

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        { text: prompt },
        audioPart
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          key: { type: Type.STRING },
          bpm: { type: Type.NUMBER },
          chords: { 
            type: Type.ARRAY,
            items: { 
              type: Type.OBJECT,
              properties: {
                chord: { type: Type.STRING },
                timestamp: { type: Type.NUMBER }
              },
              required: ["chord", "timestamp"]
            }
          },
          vibe: { type: Type.STRING }
        },
        required: ["key", "bpm", "chords", "vibe"]
      }
    }
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    throw new Error("Could not analyze music content");
  }
}

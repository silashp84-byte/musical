import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export interface MusicAnalysis {
  key: string;
  bpm: number;
  chords: string[];
  vibe: string;
}

export async function analyzeMusic(audioBase64: string, mimeType: string): Promise<MusicAnalysis> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `Analyze this music track. Identify the musical key (e.g. C Major, A Minor), the approximate BPM, the main chord progression used in the song, and a brief description of its vibe.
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
            items: { type: Type.STRING }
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

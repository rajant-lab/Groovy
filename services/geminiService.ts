
import { GoogleGenAI, Type } from "@google/genai";
import { AIRhythmResponse } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateGroove = async (genre: string): Promise<AIRhythmResponse | null> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Generate a 16-step rhythmic pattern for a groovebox in the genre: ${genre}. 
      Provide a patterns for 'kick', 'snare', 'hihat', 'perc', and 'synth'.
      The 'synth' track should represent melodic hits.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            genre: { type: Type.STRING },
            tracks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, description: "kick, snare, hihat, perc, or synth" },
                  steps: { 
                    type: Type.ARRAY, 
                    items: { type: Type.INTEGER },
                    description: "Indices from 0 to 15 where the trigger is active"
                  }
                },
                required: ["type", "steps"]
              }
            }
          },
          required: ["genre", "tracks"]
        }
      }
    });

    return JSON.parse(response.text.trim()) as AIRhythmResponse;
  } catch (error) {
    console.error("Gemini Error:", error);
    return null;
  }
};

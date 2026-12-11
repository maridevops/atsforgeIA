import { GoogleGenAI } from "@google/genai";

/** Primary economical, fast Gemini model for structured JSON career kit generation. */
export const GEMINI_MODEL = "gemini-3.5-flash-lite";

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

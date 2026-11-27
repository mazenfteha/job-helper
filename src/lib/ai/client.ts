import { GoogleGenAI } from "@google/genai";
import { getEnv } from "../env";

/**
 * Calls the Gemini model with a system instruction and user text.
 *
 * How it works:
 * - GoogleGenAI reads the API key. We pass it explicitly from our env helper.
 * - `ai.models.generateContent` sends a single request (no streaming yet — that's Sprint 2).
 * - `config.systemInstruction` holds persistent context (CV + analysis rules).
 * - `contents` is the user's input (the job description).
 * - We log token usage so you can track cost later (Sprint 6 makes this formal).
 *
 * @throws Error if the API call fails or the response text is empty.
 */
export async function callModel(
  systemInstruction: string,
  userText: string
): Promise<string> {
  const env = getEnv();

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const response = await ai.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: userText,
    config: {
      systemInstruction,
    },
  });

  // Log usage metadata for learning / debugging
  if (response.usageMetadata) {
    console.log("[callModel] Token usage:", {
      model: env.GEMINI_MODEL,
      promptTokens: response.usageMetadata.promptTokenCount,
      candidateTokens: response.usageMetadata.candidatesTokenCount,
      totalTokens: response.usageMetadata.totalTokenCount,
    });
  }

  const text = response.text;

  if (!text || text.trim().length === 0) {
    throw new Error("Model returned an empty response");
  }

  return text;
}

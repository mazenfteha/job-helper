import { GoogleGenAI } from "@google/genai";
import { getEnv } from "../env";

export interface CallModelOptions {
  responseMimeType?: string;
  responseJsonSchema?: Record<string, unknown>;
}

/**
 * Calls the Gemini model with a system instruction, user text, and optional
 * structured output settings.
 *
 * @throws Error if the API call fails or the response text is empty.
 */
export async function callModel(
  systemInstruction: string,
  userText: string,
  options?: CallModelOptions
): Promise<string> {
  const env = getEnv();

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const response = await ai.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: userText,
    config: {
      systemInstruction,
      ...(options?.responseMimeType
        ? { responseMimeType: options.responseMimeType }
        : {}),
      ...(options?.responseJsonSchema
        ? { responseJsonSchema: options.responseJsonSchema }
        : {}),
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

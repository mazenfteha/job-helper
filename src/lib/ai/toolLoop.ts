import {
  GoogleGenAI,
  type Content,
  type FunctionCall,
} from "@google/genai";
import { getEnv } from "../env";
import type { ChatMessage } from "./stream";
import {
  executeToolCall,
  toolDeclarations,
  type ToolDeps,
} from "./tools";

export const MAX_ITERATIONS = 5;

export interface ToolLoopResponse {
  text?: string;
  functionCalls?: FunctionCall[];
  modelContent?: Content;
}

export type ToolLoopCaller = (contents: Content[]) => Promise<ToolLoopResponse>;

export interface RunToolLoopOptions {
  signal?: AbortSignal;
  caller?: ToolLoopCaller;
  deps?: ToolDeps;
  maxIterations?: number;
}

function createDefaultCaller(
  systemInstruction: string,
  signal?: AbortSignal
): ToolLoopCaller {
  const env = getEnv();
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  return async (contents: Content[]) => {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: toolDeclarations }],
        abortSignal: signal,
      },
    });

    if (response.usageMetadata) {
      console.log("[runToolLoop] Token usage:", {
        model: env.GEMINI_MODEL,
        promptTokens: response.usageMetadata.promptTokenCount,
        candidateTokens: response.usageMetadata.candidatesTokenCount,
        totalTokens: response.usageMetadata.totalTokenCount,
      });
    }

    const functionCalls = response.functionCalls;
    const modelContent = response.candidates?.[0]?.content;

    return {
      // Only read response.text when there are no functionCalls to avoid SDK non-text part warning
      text: functionCalls?.length ? undefined : response.text,
      functionCalls,
      modelContent,
    };
  };
}

/**
 * Manual tool-calling loop:
 * 1. Sends conversation history + tool declarations to Gemini.
 * 2. If the model returns `functionCalls`, validates args with Zod and runs each tool.
 * 3. Appends the model's `functionCall` turn and our `functionResponse` turn, then loops.
 * 4. Stops when the model returns plain text or after `MAX_ITERATIONS`.
 */
export async function runToolLoop(
  systemInstruction: string,
  messages: ChatMessage[],
  options: RunToolLoopOptions = {}
): Promise<string> {
  const maxIterations = options.maxIterations ?? MAX_ITERATIONS;
  const caller =
    options.caller ?? createDefaultCaller(systemInstruction, options.signal);

  const contents: Content[] = messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    if (options.signal?.aborted) {
      throw new Error("Tool loop aborted by client");
    }

    const response = await caller(contents);
    const calls = response.functionCalls;

    if (!calls || calls.length === 0) {
      const text = response.text?.trim();
      if (!text) {
        throw new Error("Model returned an empty response");
      }
      return text;
    }

    // Preserve the exact model Content (including thoughtSignature on parts for Gemini 3.x)
    contents.push(
      response.modelContent ?? {
        role: "model",
        parts: calls.map((fc) => ({ functionCall: fc })),
      }
    );

    // Execute every requested tool call and send results back to the model
    const responseParts = await Promise.all(
      calls.map(async (fc) => {
        const name = fc.name ?? "unknown";
        console.log(`[runToolLoop] Executing tool "${name}" (iter ${iteration + 1})`);
        const result = await executeToolCall(name, fc.args, options.deps);
        return {
          functionResponse: {
            name,
            response: result,
          },
        };
      })
    );

    contents.push({
      role: "user",
      parts: responseParts,
    });
  }

  throw new Error(
    `Tool calling loop exceeded maximum iterations (${maxIterations})`
  );
}

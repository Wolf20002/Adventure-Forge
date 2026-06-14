import { openai } from "@workspace/integrations-openai-ai-server";

export const AI_TEXT_MODEL = "gpt-5.4";

export class AiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiError";
  }
}

/**
 * Calls the chat completions API requesting a strict JSON object and parses it.
 * Throws AiError on empty or malformed responses so routes can degrade gracefully.
 */
export async function generateJson<T>(
  systemPrompt: string,
  userPrompt: string,
): Promise<T> {
  let content: string | null | undefined;
  try {
    const response = await openai.chat.completions.create({
      model: AI_TEXT_MODEL,
      max_completion_tokens: 8192,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });
    content = response.choices[0]?.message?.content;
  } catch (err) {
    throw new AiError(
      err instanceof Error ? err.message : "AI request failed",
    );
  }
  if (!content) {
    throw new AiError("The AI returned an empty response. Please try again.");
  }
  try {
    return JSON.parse(content) as T;
  } catch {
    throw new AiError("The AI returned malformed data. Please try again.");
  }
}

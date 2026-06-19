type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type NebiusOptions = {
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
};

export async function nebiusChat(messages: ChatMessage[], options: NebiusOptions = {}) {
  const apiKey = process.env.NEBIUS_API_KEY;
  if (!apiKey) throw new Error("Missing NEBIUS_API_KEY");

  const baseUrl = process.env.NEBIUS_BASE_URL || "https://api.tokenfactory.nebius.com/v1";
  const model = process.env.NEBIUS_MODEL || "meta-llama/Llama-3.3-70B-Instruct";
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 700,
      ...(options.json ? { response_format: { type: "json_object" } } : {})
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Nebius request failed: ${response.status} ${detail}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Nebius returned an empty response");
  return content;
}

export function parseJsonObject<T>(content: string): T {
  const direct = tryParse<T>(content);
  if (direct) return direct;
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1];
  if (fenced) {
    const parsed = tryParse<T>(fenced);
    if (parsed) return parsed;
  }
  const firstBrace = content.indexOf("{");
  const lastBrace = content.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const parsed = tryParse<T>(content.slice(firstBrace, lastBrace + 1));
    if (parsed) return parsed;
  }
  throw new Error("Could not parse JSON response");
}

function tryParse<T>(value: string) {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

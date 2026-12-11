import type { GenerateInput } from "./atsforge";

/** Streams a generation from /api/generate; onProgress gets the characters received so far. */
export async function runGeneration<T>(
  input: GenerateInput,
  onProgress?: (chars: number) => void,
): Promise<T> {
  const res = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  });
  if (!res.ok || !res.body) {
    throw new Error((await res.text().catch(() => "")) || "Generation failed. Please try again.");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onProgress?.(text.length);
  }
  if (text.includes("\u0000ERROR")) {
    throw new Error("Generation was interrupted. Please try again.");
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("The AI returned an unexpected answer. Please try again.");
  }
}

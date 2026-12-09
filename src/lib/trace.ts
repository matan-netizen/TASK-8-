import { promises as fs } from "fs";
import path from "path";

/**
 * AI trace: a record of exactly what the model received and what came back.
 *
 * "No trace, no debugging": a wrong AI answer looks exactly like a right one,
 * so before judging an answer we must be able to read the instructions, the
 * knowledge excerpts and the question that produced it.
 *
 * Off by default. Turn it on with AI_TRACE=1. Lines are appended to
 * <DATA_DIR>/ai-trace.jsonl, next to db.json, so the trace stays on the
 * server, is never committed (data/ is in .gitignore) and is never sent to
 * the browser. It holds task content, including manager-only notes for the
 * manager's chat, so it is treated like the database itself.
 */

export interface AiTraceEntry {
  kind: "analyze" | "chat";
  channel?: "manager" | "employee";
  source: "anthropic" | "demo";
  model?: string;
  /** The project the knowledge search was limited to (null = whole base). */
  projectId?: string | null;
  /** Knowledge documents whose excerpts were put into the prompt. */
  knowledge: { docId: string; title: string; project: string; chars: number }[];
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  output: unknown;
  error?: string;
}

export function traceEnabled(): boolean {
  return process.env.AI_TRACE === "1" || process.env.AI_TRACE === "true";
}

export function traceFile(): string {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), "data");
  return path.join(dir, "ai-trace.jsonl");
}

/** Append one trace line. Tracing must never break the product. */
export async function traceAi(entry: AiTraceEntry): Promise<void> {
  if (!traceEnabled()) return;
  try {
    const file = traceFile();
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.appendFile(file, JSON.stringify({ time: new Date().toISOString(), ...entry }) + "\n", "utf8");
  } catch (err) {
    console.error("[trace] could not write the AI trace:", err);
  }
}

/** Read the trace back (used by tests and by the debug lab). */
export async function readTrace(): Promise<(AiTraceEntry & { time: string })[]> {
  try {
    const raw = await fs.readFile(traceFile(), "utf8");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

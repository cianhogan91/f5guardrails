import Anthropic from "@anthropic-ai/sdk";

/**
 * Claude integration for milestone suggestions and natural-language task entry.
 * Everything here is optional: if ANTHROPIC_API_KEY is unset, aiAvailable() is
 * false and callers fall back to manual flows — the app stays fully usable.
 */
const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export function aiAvailable(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export class AIUnavailableError extends Error {
  constructor() {
    super("AI is not configured. Add ANTHROPIC_API_KEY to .env to enable suggestions.");
    this.name = "AIUnavailableError";
  }
}

function client(): Anthropic {
  if (!aiAvailable()) throw new AIUnavailableError();
  return new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
}

/** Ask Claude for JSON and parse it robustly (tolerates ```json fences / prose). */
async function jsonCall<T>(
  system: string,
  user: string,
  maxTokens = 2000,
  effort: "low" | "medium" | "high" = "low",
): Promise<T> {
  const res = await client().messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system,
    output_config: { effort },
    messages: [{ role: "user", content: user }],
  });

  let text = "";
  for (const block of res.content) {
    if (block.type === "text") text += block.text;
  }
  return extractJson<T>(text);
}

function extractJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.search(/[[{]/);
  if (start === -1) throw new Error("No JSON found in model response");
  // Walk to the matching closing bracket.
  const open = candidate[start];
  const close = open === "[" ? "]" : "}";
  let depth = 0;
  let end = -1;
  for (let i = start; i < candidate.length; i++) {
    if (candidate[i] === open) depth++;
    else if (candidate[i] === close) {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const slice = end === -1 ? candidate.slice(start) : candidate.slice(start, end + 1);
  return JSON.parse(slice) as T;
}

export type GeneratedMilestone = { title: string; detail: string; estimatedMinutes: number };

export async function generateMilestones(task: {
  title: string;
  description?: string;
  section: string;
}): Promise<GeneratedMilestone[]> {
  const system = [
    "You are a planning assistant. Break a task into a short, ordered list of concrete milestones (steps) that complete it.",
    "Rules: 3 to 7 milestones. Each must be a single actionable step. Estimate realistic minutes per step.",
    'Respond with ONLY a JSON array: [{"title": string, "detail": string, "estimatedMinutes": number}]. No prose.',
  ].join("\n");
  const user = [
    `Section: ${task.section}`,
    `Task: ${task.title}`,
    task.description ? `Details: ${task.description}` : "",
    "Produce the milestone plan now.",
  ]
    .filter(Boolean)
    .join("\n");

  const raw = await jsonCall<GeneratedMilestone[]>(system, user, 1500, "low");
  return raw
    .filter((m) => m && typeof m.title === "string")
    .slice(0, 7)
    .map((m) => ({
      title: String(m.title).slice(0, 200),
      detail: typeof m.detail === "string" ? m.detail.slice(0, 500) : "",
      estimatedMinutes: Number.isFinite(m.estimatedMinutes) ? Math.max(1, Math.round(m.estimatedMinutes)) : 15,
    }));
}

export type ChatIntent =
  | {
      action: "create_task";
      title: string;
      section: "WORK" | "BUSINESS" | "PERSONAL";
      packageId?: string | null;
      description?: string;
      dueDate?: string | null;
      estimatedMinutes?: number | null;
      reply: string;
    }
  | {
      action: "update_progress";
      taskId: string;
      progress?: number | null;
      status?: "TODO" | "IN_PROGRESS" | "DONE" | null;
      reply: string;
    }
  | { action: "answer"; reply: string };

export async function parseChatIntent(
  message: string,
  context: {
    tasks: { id: string; title: string; section: string }[];
    packages: { id: string; name: string; section: string }[];
    defaultSection: string;
  },
): Promise<ChatIntent> {
  const system = [
    "You turn a user's message in a to-do app into one structured action.",
    "Sections are WORK, BUSINESS, PERSONAL. Choose the best fit.",
    "If the user is adding something to do -> action 'create_task'.",
    "For create_task, also pick the best matching package from the provided list for the chosen section, and return its id as 'packageId' (understand meaning, e.g. laundry/washing/dishes/cleaning belong to a 'House' package; errands/shopping to an 'Errands' package). If no package clearly fits, set packageId to null.",
    "If they report progress on an existing task (match by title to the provided list) -> action 'update_progress' with that task's id. progress is 0-100.",
    "Otherwise -> action 'answer'.",
    "Always include a short friendly 'reply' (max 1 sentence) confirming what you did.",
    "dueDate must be ISO 8601 or null. Respond with ONLY one JSON object.",
  ].join("\n");
  const user = [
    `Default section: ${context.defaultSection}`,
    "Packages (id — name — section):",
    context.packages.length
      ? context.packages.map((p) => `${p.id} — ${p.name} — ${p.section}`).join("\n")
      : "(none yet)",
    "Existing tasks (id — title — section):",
    context.tasks.length
      ? context.tasks.map((t) => `${t.id} — ${t.title} — ${t.section}`).join("\n")
      : "(none yet)",
    `\nUser message: ${message}`,
  ].join("\n");

  const intent = await jsonCall<ChatIntent>(system, user, 1000, "low");
  return intent;
}

#!/usr/bin/env node
/**
 * TaskPilot local review agent — a separate Claude instance that reviews your
 * code changes before you commit. Reviews staged changes if there are any,
 * otherwise the working tree vs HEAD.
 *
 *   npm run review            # review current changes
 *   npm run review -- main    # review this branch vs origin/main
 *
 * Needs ANTHROPIC_API_KEY in .env (same key the app uses).
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

// Load .env (plain node doesn't read it automatically).
function loadEnv() {
  try {
    const raw = readFileSync(path.join(root, ".env"), "utf8");
    for (const line of raw.split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    /* no .env — rely on the environment */
  }
}
loadEnv();

function sh(cmd) {
  return execSync(cmd, { cwd: root, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
}

function getDiff() {
  const base = process.argv[2];
  if (base) return sh(`git diff ${base}...HEAD`);
  const staged = sh("git diff --staged");
  if (staged.trim()) return staged;
  return sh("git diff HEAD");
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("✗ ANTHROPIC_API_KEY is not set (add it to .env). Cannot run the review agent.");
    process.exit(1);
  }

  let diff;
  try {
    diff = getDiff();
  } catch (err) {
    console.error("✗ Could not read git diff:", err.message);
    process.exit(1);
  }
  if (!diff.trim()) {
    console.log("No changes to review.");
    return;
  }
  if (diff.length > 180_000) diff = diff.slice(0, 180_000) + "\n…(diff truncated)…";

  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();
  const model = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

  console.log(`\n🔍 Reviewing changes with ${model}…\n`);
  const res = await client.messages.create({
    model,
    max_tokens: 4000,
    output_config: { effort: "medium" },
    system:
      "You are a senior engineer reviewing a git diff for a Next.js + Prisma + TypeScript app. " +
      "Report real problems only, most important first: correctness bugs, security issues (authz, injection, secret leaks), " +
      "data-model mistakes, and clear footguns. For each finding give: file, a one-line issue, and a concrete fix. " +
      "Be concise. If the change looks solid, say so briefly. Use Markdown with short sections.",
    messages: [{ role: "user", content: `Review this diff:\n\n\`\`\`diff\n${diff}\n\`\`\`` }],
  });

  for (const block of res.content) {
    if (block.type === "text") process.stdout.write(block.text);
  }
  process.stdout.write("\n");
}

main().catch((err) => {
  console.error("✗ Review failed:", err?.message ?? err);
  process.exit(1);
});

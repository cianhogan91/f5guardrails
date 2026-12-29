/**
 * Developer notification for bug reports. Always logs to the server console; if
 * BUG_WEBHOOK_URL is set (Slack/Discord/generic incoming webhook), it also posts
 * there. Email is left as a documented extension (needs an SMTP/provider choice).
 */
export async function notifyDeveloper(bug: {
  id: string;
  page: string;
  description: string;
  reporter?: string | null;
}): Promise<void> {
  const line = `🐞 Bug report on ${bug.page} by ${bug.reporter ?? "anonymous"}: ${bug.description}`;
  // eslint-disable-next-line no-console
  console.error(`[BUG ${bug.id}] ${line}`);

  const webhook = process.env.BUG_WEBHOOK_URL;
  if (webhook) {
    try {
      await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: line, bugId: bug.id }),
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("[BUG] webhook delivery failed:", err);
    }
  }

  const dev = process.env.DEVELOPER_EMAIL;
  if (dev) {
    // eslint-disable-next-line no-console
    console.error(`[BUG] (email target configured: ${dev} — wire up an SMTP/provider to deliver)`);
  }
}

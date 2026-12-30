import { google, calendar_v3 } from "googleapis";
import { prisma } from "./db";
import { defaultCategoryId } from "./tasks";
import { currentWorkspaceId } from "./workspace";

/**
 * Google Calendar two-way sync.
 * - Push: tasks with a due date become calendar events (tagged with the task id).
 * - Pull: changed events update their linked task; new external timed events import as tasks.
 * All optional: if GOOGLE_* env vars are unset, googleEnabled() is false and the app
 * runs without calendar features.
 */
const SCOPES = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/userinfo.email",
  "openid",
];

export function googleEnabled(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);
}

function oauthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI,
  );
}

export function getAuthUrl(state: string): string {
  return oauthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // force a refresh_token every time
    scope: SCOPES,
    state,
  });
}

export async function connectFromCode(userId: string, code: string): Promise<void> {
  const client = oauthClient();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);

  let email = "";
  try {
    const oauth2 = google.oauth2({ version: "v2", auth: client });
    const info = await oauth2.userinfo.get();
    email = info.data.email || "";
  } catch {
    /* email is best-effort */
  }

  const existing = await prisma.googleAccount.findUnique({ where: { userId } });
  const refreshToken = tokens.refresh_token || existing?.refreshToken;
  if (!refreshToken) {
    throw new Error("Google didn't return a refresh token. Disconnect, then reconnect and choose Allow.");
  }
  const data = {
    email,
    accessToken: tokens.access_token || "",
    refreshToken,
    expiryDate: tokens.expiry_date ? BigInt(tokens.expiry_date) : null,
  };
  await prisma.googleAccount.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}

export async function disconnect(userId: string): Promise<void> {
  await prisma.googleAccount.deleteMany({ where: { userId } });
}

async function calendarForUser(userId: string) {
  const account = await prisma.googleAccount.findUnique({ where: { userId } });
  if (!account) return null;
  const client = oauthClient();
  client.setCredentials({
    refresh_token: account.refreshToken,
    access_token: account.accessToken || undefined,
    expiry_date: account.expiryDate ? Number(account.expiryDate) : undefined,
  });
  const calendar = google.calendar({ version: "v3", auth: client });
  return { calendar, account };
}

function eventBodyForTask(task: {
  id: string;
  title: string;
  description: string;
  dueDate: Date | null;
  estimatedMinutes: number | null;
}): calendar_v3.Schema$Event {
  const start = new Date(task.dueDate as Date);
  const durMin = task.estimatedMinutes && task.estimatedMinutes > 0 ? task.estimatedMinutes : 30;
  const end = new Date(start.getTime() + durMin * 60000);
  return {
    summary: task.title,
    description: task.description || undefined,
    start: { dateTime: start.toISOString(), timeZone: "UTC" },
    end: { dateTime: end.toISOString(), timeZone: "UTC" },
    extendedProperties: { private: { taskpilotTaskId: task.id } },
  };
}

/** Create/update/remove the calendar event for one task (owner's calendar only). */
export async function pushTask(userId: string, taskId: string): Promise<void> {
  const ctx = await calendarForUser(userId);
  if (!ctx) return;
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || task.ownerId !== userId) return;
  const { calendar, account } = ctx;

  if (!task.dueDate) {
    if (task.googleEventId) {
      await calendar.events
        .delete({ calendarId: account.calendarId, eventId: task.googleEventId })
        .catch(() => {});
      await prisma.task.update({ where: { id: task.id }, data: { googleEventId: null } });
    }
    return;
  }

  const requestBody = eventBodyForTask(task);
  if (task.googleEventId) {
    await calendar.events.update({ calendarId: account.calendarId, eventId: task.googleEventId, requestBody });
  } else {
    const res = await calendar.events.insert({ calendarId: account.calendarId, requestBody });
    if (res.data.id) await prisma.task.update({ where: { id: task.id }, data: { googleEventId: res.data.id } });
  }
}

export async function deleteTaskEvent(userId: string, googleEventId: string | null): Promise<void> {
  if (!googleEventId) return;
  const ctx = await calendarForUser(userId);
  if (!ctx) return;
  await ctx.calendar.events
    .delete({ calendarId: ctx.account.calendarId, eventId: googleEventId })
    .catch(() => {});
}

/** Best-effort push that never throws into the caller (used from task routes). */
export async function syncTaskBestEffort(userId: string, taskId: string): Promise<void> {
  if (!googleEnabled()) return;
  try {
    await pushTask(userId, taskId);
  } catch (err) {
    console.error("[google] push failed:", err instanceof Error ? err.message : err);
  }
}

type SyncResult = { pushed: number; updated: number; created: number; unlinked: number };

async function applyPulledEvent(userId: string, ev: calendar_v3.Schema$Event, result: SyncResult): Promise<void> {
  const tag = ev.extendedProperties?.private?.taskpilotTaskId;
  let task =
    (tag ? await prisma.task.findFirst({ where: { id: tag, ownerId: userId } }) : null) ??
    (ev.id ? await prisma.task.findFirst({ where: { googleEventId: ev.id, ownerId: userId } }) : null);

  if (ev.status === "cancelled") {
    if (task) {
      await prisma.task.update({ where: { id: task.id }, data: { googleEventId: null } });
      result.unlinked++;
    }
    return;
  }

  const start = ev.start?.dateTime || ev.start?.date || null;

  if (task) {
    const data: { title?: string; dueDate?: Date; googleEventId?: string } = {};
    if (ev.summary && ev.summary !== task.title) data.title = ev.summary;
    if (start) {
      const d = new Date(start);
      if (!task.dueDate || new Date(task.dueDate).getTime() !== d.getTime()) data.dueDate = d;
    }
    if (!task.googleEventId && ev.id) data.googleEventId = ev.id;
    if (Object.keys(data).length) {
      await prisma.task.update({ where: { id: task.id }, data });
      result.updated++;
    }
    return;
  }

  // External event we haven't seen: import as a task in the workspace's default category.
  if (!start || !ev.id) return;
  const workspaceId = await currentWorkspaceId(userId);
  await prisma.task.create({
    data: {
      title: ev.summary || "(untitled event)",
      categoryId: await defaultCategoryId(workspaceId),
      workspaceId,
      ownerId: userId,
      dueDate: new Date(start),
      googleEventId: ev.id,
    },
  });
  result.created++;
}

/** Push unsynced tasks, then pull calendar changes (incremental via syncToken). */
export async function twoWaySync(userId: string): Promise<SyncResult> {
  const ctx = await calendarForUser(userId);
  if (!ctx) throw new Error("Google Calendar is not connected.");
  const { calendar, account } = ctx;
  const result: SyncResult = { pushed: 0, updated: 0, created: 0, unlinked: 0 };

  // PUSH new due-dated tasks that aren't linked yet.
  const toPush = await prisma.task.findMany({
    where: { ownerId: userId, dueDate: { not: null }, googleEventId: null, status: { not: "DONE" } },
  });
  for (const t of toPush) {
    try {
      await pushTask(userId, t.id);
      result.pushed++;
    } catch (err) {
      console.error("[google] push during sync failed:", err);
    }
  }

  // PULL.
  let pageToken: string | undefined;
  let newSyncToken: string | null | undefined;
  try {
    do {
      const params: calendar_v3.Params$Resource$Events$List = {
        calendarId: account.calendarId,
        singleEvents: true,
        showDeleted: true,
        maxResults: 250,
        pageToken,
      };
      if (account.syncToken) params.syncToken = account.syncToken;
      else params.timeMin = new Date(Date.now() - 30 * 86400000).toISOString();

      const res = await calendar.events.list(params);
      for (const ev of res.data.items || []) await applyPulledEvent(userId, ev, result);
      pageToken = res.data.nextPageToken || undefined;
      if (res.data.nextSyncToken) newSyncToken = res.data.nextSyncToken;
    } while (pageToken);
  } catch (err: unknown) {
    const code = (err as { code?: number; response?: { status?: number } })?.code ?? (err as { response?: { status?: number } })?.response?.status;
    if (code === 410) {
      await prisma.googleAccount.update({ where: { userId }, data: { syncToken: null } });
      throw new Error("Calendar sync cursor expired — please run Sync again for a full refresh.");
    }
    throw err;
  }

  if (newSyncToken) await prisma.googleAccount.update({ where: { userId }, data: { syncToken: newSyncToken } });
  return result;
}

export async function googleStatus(userId: string): Promise<{ enabled: boolean; connected: boolean; email: string | null }> {
  const account = googleEnabled() ? await prisma.googleAccount.findUnique({ where: { userId } }) : null;
  return { enabled: googleEnabled(), connected: !!account, email: account?.email || null };
}

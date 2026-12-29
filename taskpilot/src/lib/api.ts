// Client-side API helpers + shared types. Safe to import in Client Components
// (uses only fetch). Server code uses Prisma directly, not this file.

export type Section = "WORK" | "BUSINESS" | "PERSONAL";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type Priority = "LOW" | "MEDIUM" | "HIGH";

export type MiniUser = { id: string; name: string; email: string };

export type Milestone = {
  id: string;
  taskId: string;
  title: string;
  detail: string;
  order: number;
  done: boolean;
  estimatedMinutes: number | null;
};

export type Task = {
  id: string;
  title: string;
  description: string;
  section: Section;
  status: TaskStatus;
  priority: Priority;
  progress: number;
  dueDate: string | null;
  estimatedMinutes: number | null;
  timerEndsAt: string | null;
  timerDurationSec: number | null;
  packageId: string | null;
  ownerId: string;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
  milestones: Milestone[];
  package: { id: string; name: string } | null;
  assignee: MiniUser | null;
  owner: MiniUser;
};

export type Pkg = { id: string; name: string; section: Section; _count?: { tasks: number } };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  return data as T;
}

// Convenience wrappers used across pages.
export const getMe = () => api<{ user: MiniUser | null }>("/api/auth/me");
export const listTasks = (section?: Section, packageId?: string) =>
  api<{ tasks: Task[] }>(
    `/api/tasks${section || packageId ? "?" : ""}${section ? `section=${section}` : ""}${
      packageId ? `${section ? "&" : ""}packageId=${packageId}` : ""
    }`,
  );
export const getTask = (id: string) => api<{ task: Task }>(`/api/tasks/${id}`);
export const patchTask = (id: string, body: Record<string, unknown>) =>
  api<{ task: Task }>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(body) });
export const listPackages = (section?: Section) =>
  api<{ packages: Pkg[] }>(`/api/packages${section ? `?section=${section}` : ""}`);
export const listUsers = () => api<{ users: MiniUser[] }>("/api/users");

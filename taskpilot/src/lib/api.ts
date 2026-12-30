// Client-side API helpers + shared types. Safe to import in Client Components
// (uses only fetch). Server code uses Prisma directly, not this file.

export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type Priority = "LOW" | "MEDIUM" | "HIGH";

export type Category = {
  id: string;
  name: string;
  slug: string;
  builtin: boolean;
  order: number;
  _count?: { tasks: number };
};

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
  status: TaskStatus;
  priority: Priority;
  progress: number;
  dueDate: string | null;
  estimatedMinutes: number | null;
  timerEndsAt: string | null;
  timerDurationSec: number | null;
  categoryId: string | null;
  ownerId: string;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
  milestones: Milestone[];
  category: { id: string; name: string; slug: string } | null;
  assignee: MiniUser | null;
  owner: MiniUser;
};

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
export const listTasks = (categoryId?: string) =>
  api<{ tasks: Task[] }>(`/api/tasks${categoryId ? `?categoryId=${categoryId}` : ""}`);
export const getTask = (id: string) => api<{ task: Task }>(`/api/tasks/${id}`);
export const patchTask = (id: string, body: Record<string, unknown>) =>
  api<{ task: Task }>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(body) });

export const listCategories = () => api<{ categories: Category[] }>("/api/categories");
export const createCategory = (name: string) =>
  api<{ category: Category }>("/api/categories", { method: "POST", body: JSON.stringify({ name }) });
export const renameCategory = (id: string, name: string) =>
  api<{ category: Category }>(`/api/categories/${id}`, { method: "PATCH", body: JSON.stringify({ name }) });
export const deleteCategory = (id: string) =>
  api<{ ok: true }>(`/api/categories/${id}`, { method: "DELETE" });
export const generateCategoryTasks = (id: string) =>
  api<{ tasks: Task[]; aiError: string | null }>(`/api/categories/${id}/generate`, { method: "POST" });
export const listUsers = () => api<{ users: MiniUser[] }>("/api/users");

export type Workspace = { id: string; name: string; joinCode: string; members: MiniUser[] };
export const getWorkspace = () => api<{ workspace: Workspace; meId: string }>("/api/workspace");
export const joinWorkspace = (code: string) =>
  api<{ ok: true; workspace: { id: string; name: string } }>("/api/workspace/join", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
export const leaveWorkspace = () => api<{ ok: true }>("/api/workspace/leave", { method: "POST" });
export const renameWorkspace = (name: string) =>
  api<{ workspace: { id: string; name: string } }>("/api/workspace", {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });

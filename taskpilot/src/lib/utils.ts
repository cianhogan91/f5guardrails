export type Section = "WORK" | "BUSINESS" | "PERSONAL";

export const SECTIONS: Section[] = ["WORK", "BUSINESS", "PERSONAL"];

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function sectionSlug(section: string): string {
  return section.toLowerCase();
}

export function sectionFromSlug(slug: string): Section | null {
  const up = slug.toUpperCase();
  return (SECTIONS as string[]).includes(up) ? (up as Section) : null;
}

export function sectionLabel(section: string): string {
  switch (section) {
    case "WORK":
      return "Work";
    case "BUSINESS":
      return "Business";
    case "PERSONAL":
      return "Personal";
    default:
      return section;
  }
}

export function minutesLabel(mins?: number | null): string {
  if (!mins || mins <= 0) return "—";
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** Human "time left" until a date; negative -> "overdue". */
export function timeUntil(date: Date | string | null | undefined): string {
  if (!date) return "";
  const target = new Date(date).getTime();
  const diffMs = target - Date.now();
  const abs = Math.abs(diffMs);
  const mins = Math.round(abs / 60000);
  const label =
    mins < 60
      ? `${mins} min`
      : mins < 60 * 24
        ? `${Math.round(mins / 60)}h`
        : `${Math.round(mins / (60 * 24))}d`;
  return diffMs < 0 ? `${label} overdue` : `in ${label}`;
}

export function isToday(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  const d = new Date(date);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/** mm:ss from seconds remaining. */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}:${String(m % 60).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }
  return `${m}:${String(sec).padStart(2, "0")}`;
}

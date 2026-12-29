import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor wraps the deployed TaskPilot web app in a native iOS shell for the
 * App Store. The native WebView loads your hosted URL (so SSR, auth cookies, and
 * the API all keep working), while native plugins (Apple Calendar, local
 * notifications) become available to the same web code.
 *
 * Set CAP_SERVER_URL to your deployed HTTPS URL before running `npx cap sync`,
 * or edit the fallback below. It must be https (Apple blocks cleartext).
 */
const SERVER_URL = process.env.CAP_SERVER_URL || "https://taskpilot.onrender.com";

const config: CapacitorConfig = {
  appId: "ai.calyspo.taskpilot",
  appName: "TaskPilot",
  // A tiny local fallback page; the app actually loads SERVER_URL at runtime.
  webDir: "capacitor/www",
  server: {
    url: SERVER_URL,
    cleartext: false,
  },
  ios: {
    contentInset: "always",
  },
};

export default config;

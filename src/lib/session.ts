import { supabase } from "@/integrations/supabase/client";

export const SESSION_KEY = "staffhub_session_id";
const CLOSING_KEY = "staffhub_closing";
export const INACTIVITY_MS = 30 * 60 * 1000;

export function currentSessionId() {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
}

export async function startSession(userId: string) {
  const id = `session_${Date.now()}_${userId}`;
  sessionStorage.setItem(SESSION_KEY, id);
  localStorage.setItem(SESSION_KEY, id);

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Supabase timeout")), 1500),
    );
    const insertPromise = supabase
      .from("sessions")
      .insert({ user_id: userId })
      .select("id")
      .single();

    const res: any = await Promise.race([insertPromise, timeoutPromise]);
    if (res?.data?.id) {
      sessionStorage.setItem(SESSION_KEY, res.data.id);
      localStorage.setItem(SESSION_KEY, res.data.id);
    }
  } catch {
    // remote table might not exist or supabase offline
  }
}

export async function endSession(reason: "logout" | "inactivity") {
  const id = currentSessionId();
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(CLOSING_KEY);

  if (id) {
    try {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Supabase timeout")), 1500),
      );
      const updatePromise = supabase
        .from("sessions")
        .update({ logout_time: new Date().toISOString(), logout_reason: reason })
        .eq("id", id);
      await Promise.race([updatePromise, timeoutPromise]);
    } catch {
      // remote table might not exist
    }
  }

  try {
    await supabase.auth.signOut();
  } catch {
    // ignore
  }
}

/** Called on pagehide (tab close / reload). Uses keepalive so the request survives unload. */
export async function beaconCloseSession() {
  const id = currentSessionId();
  if (!id) return;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return;
  sessionStorage.setItem(CLOSING_KEY, "1");
  const url = `${import.meta.env["VITE_SUPABASE_URL"]}/rest/v1/sessions?id=eq.${id}`;
  fetch(url, {
    method: "PATCH",
    keepalive: true,
    headers: {
      apikey: import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({ logout_time: new Date().toISOString(), logout_reason: "tab_close" }),
  });
}

/** If the page was only reloaded (same tab), reopen the session that pagehide closed. */
export async function resumeAfterReload() {
  const id = currentSessionId();
  if (!id || !sessionStorage.getItem(CLOSING_KEY)) return;
  sessionStorage.removeItem(CLOSING_KEY);
  await supabase
    .from("sessions")
    .update({ logout_time: null, duration_seconds: null, logout_reason: null })
    .eq("id", id);
}

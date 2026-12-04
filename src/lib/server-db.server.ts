import { createClient } from "@supabase/supabase-js";
import { serverPublicCloudConfig } from "./cloud-public";

// Server code uses only the publishable key; private tables are reached through srv_* database
// functions that require this key, derived from the NextSMS token. No service role key is used.
export async function serverKey(env: Record<string, string | undefined> = process.env): Promise<string> {
  const token = env["NEXTSMS_AUTH_TOKEN"] ?? "";
  if (!token) throw new Error("NEXTSMS_AUTH_TOKEN haijawekwa kwenye server.");
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`chuokikuu-server:${token}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function publicServerClient() {
  const { url, key } = serverPublicCloudConfig(process.env);
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function srv<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (publicServerClient().rpc as any)(fn, { _key: await serverKey(), ...args });
  if (error) throw new Error(error.message);
  return data as T;
}

// Public Cloud configuration is safe to use in browsers and server functions.
// Service-role and SMS credentials must remain server-only environment variables.
export const PUBLIC_CLOUD_URL = "https://c--6c9fcf77-5ce3-4877-be92-91e70c7f6a25-prod.lovable.cloud";
export const PUBLIC_CLOUD_KEY = "sb_publishable_oN4nVpR20KqpgOcU6LO9vQ_PL6GiAPQ";

export function serverPublicCloudConfig(env: {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
}) {
  return {
    url: env.SUPABASE_URL || PUBLIC_CLOUD_URL,
    key: env.SUPABASE_PUBLISHABLE_KEY || PUBLIC_CLOUD_KEY,
  };
}

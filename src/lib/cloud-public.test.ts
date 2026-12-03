import { describe, expect, it } from "vitest";
import { PUBLIC_CLOUD_KEY, PUBLIC_CLOUD_URL, serverPublicCloudConfig } from "./cloud-public";

describe("public Cloud configuration", () => {
  it("keeps public sign-in available when Vercel has no server public variables", () => {
    expect(serverPublicCloudConfig({})).toEqual({ url: PUBLIC_CLOUD_URL, key: PUBLIC_CLOUD_KEY });
  });

  it("uses the deployment's public variables when provided", () => {
    expect(serverPublicCloudConfig({ SUPABASE_URL: "https://example.test", SUPABASE_PUBLISHABLE_KEY: "public-test" }))
      .toEqual({ url: "https://example.test", key: "public-test" });
  });
});

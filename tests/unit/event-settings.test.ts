import { describe, expect, it } from "vitest";
import { defaultEventSettings, eventSettingsSchema } from "@/modules/event/settings.schema";

describe("eventSettingsSchema", () => {
  it("varsayılan ayarlar geçerli", () => {
    expect(eventSettingsSchema.safeParse(defaultEventSettings).success).toBe(true);
  });
  it("kontenjanı aşan takım kuralını reddeder", () => {
    const s = structuredClone(defaultEventSettings);
    s.teams.designersPerTeam = 2; // 8*2 > 8
    expect(eventSettingsSchema.safeParse(s).success).toBe(false);
  });
  it("10 MB üstü transkript sınırını reddeder", () => {
    const s = structuredClone(defaultEventSettings);
    s.application.transcriptMaxMb = 20;
    expect(eventSettingsSchema.safeParse(s).success).toBe(false);
  });
});

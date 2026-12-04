import {
  EnvironmentId,
  ProviderDriverKind,
  type ServerProviderUsageLimits,
  type UsageLimitSourceSnapshot,
  UsageLimitSourceId,
} from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { summarizeUsageRing, usageRingRadii, usageRingTone } from "./ComposerUsageRing.logic";

const now = Date.parse("2026-12-04T12:00:00.000Z");
const checkedAt = "2026-12-04T11:59:00.000Z";
const claude = ProviderDriverKind.make("claudeAgent");
const codex = ProviderDriverKind.make("codex");

function limits(sessionUsed: number, weeklyUsed: number): ServerProviderUsageLimits {
  return {
    checkedAt,
    windows: [
      {
        id: "five_hour",
        kind: "session",
        label: "Session",
        usedPercent: sessionUsed,
        windowDurationMins: 300,
        resetsAt: "2026-12-04T14:00:00.000Z",
      },
      {
        id: "seven_day",
        kind: "weekly",
        label: "Weekly",
        usedPercent: weeklyUsed,
        windowDurationMins: 10_080,
        resetsAt: "2026-12-08T00:00:00.000Z",
      },
    ],
  };
}

function hub(
  accounts: ReadonlyArray<{
    id: string;
    driver: ProviderDriverKind;
    limits: ServerProviderUsageLimits;
  }>,
): UsageLimitSourceSnapshot {
  return {
    id: UsageLimitSourceId.make("hub"),
    kind: "cliproxy",
    label: "Hub",
    origin: "http://127.0.0.1:8317",
    checkedAt,
    accounts: accounts.map((account) => ({
      id: account.id,
      driver: account.driver,
      usageLimits: account.limits,
    })),
  };
}

function presentations(sources: readonly UsageLimitSourceSnapshot[]) {
  return new Map([
    [
      EnvironmentId.make("local"),
      {
        entry: { target: { label: "Local" } },
        serverConfig: { providers: [], usageLimitSources: sources },
      },
    ],
  ]);
}

describe("summarizeUsageRing", () => {
  it("gives each provider its tightest window, Claude first", () => {
    const summary = summarizeUsageRing(
      presentations([
        hub([
          { id: "codex.json", driver: codex, limits: limits(10, 45) },
          { id: "claude.json", driver: claude, limits: limits(62, 41) },
        ]),
      ]),
      now,
    );
    expect(summary.map((provider) => [provider.driver, provider.remainingPercent])).toEqual([
      [claude, 38],
      [codex, 55],
    ]);
    expect(summary[0]?.windows.map((window) => window.remainingPercent)).toEqual([38, 59]);
  });

  it("is empty when nothing reports limits", () => {
    expect(summarizeUsageRing(presentations([]), now)).toEqual([]);
  });
});

describe("usageRingTone", () => {
  it("warns at a quarter left and alarms at a tenth", () => {
    expect([usageRingTone(26), usageRingTone(25), usageRingTone(10)]).toEqual([
      null,
      "warning",
      "error",
    ]);
  });
});

describe("usageRingRadii", () => {
  it("nests at most three rings inside the icon", () => {
    const radii = usageRingRadii(5, 20, 2);
    expect(radii).toHaveLength(3);
    expect(radii[0]).toBe(9);
    expect(radii.every((radius) => radius > 0)).toBe(true);
  });
});

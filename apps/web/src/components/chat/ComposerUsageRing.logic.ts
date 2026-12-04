import type { ServerProvider } from "@t3tools/contracts";
import {
  collectLimitAccounts,
  collectLimitPools,
  displayLimitWindows,
  type LimitPresentations,
} from "@t3tools/shared/usageLimits";

import { nextPoolReset } from "./ThreadDetailsUsage.logic";

export interface UsageRingWindow {
  readonly key: string;
  readonly label: string;
  readonly remainingPercent: number;
  /** Epoch millis of the next reset that gives quota back, or null when unknown. */
  readonly resetsAt: number | null;
}

export interface UsageRingProvider {
  readonly driver: ServerProvider["driver"];
  readonly accountCount: number;
  /** The tightest window decides the ring: the provider is only as usable as its emptiest window. */
  readonly remainingPercent: number;
  readonly windows: readonly UsageRingWindow[];
}

export type UsageRingTone = "error" | "warning" | null;

// Fixed order keeps each provider on the same ring between refreshes.
const DRIVER_ORDER = ["claudeAgent", "codex", "antigravity", "grok", "cursor", "opencode"];

function driverRank(driver: string): number {
  const index = DRIVER_ORDER.indexOf(driver);
  return index === -1 ? DRIVER_ORDER.length : index;
}

export function usageRingTone(remainingPercent: number): UsageRingTone {
  if (remainingPercent <= 10) return "error";
  if (remainingPercent <= 25) return "warning";
  return null;
}

/** One entry per provider, pooled across accounts and environments the same way Usage → Limits pools them. */
export function summarizeUsageRing(
  presentations: LimitPresentations,
  now: number,
): readonly UsageRingProvider[] {
  const pools = collectLimitPools(collectLimitAccounts(presentations), now);
  return pools
    .flatMap((pool): UsageRingProvider[] => {
      const windows = displayLimitWindows(pool).map((window) => ({
        key: `${window.kind}:${window.id}`,
        label: window.label,
        remainingPercent: window.remainingPercent,
        resetsAt: nextPoolReset(window, now)?.at ?? null,
      }));
      if (windows.length === 0) return [];
      return [
        {
          driver: pool.driver,
          accountCount: pool.accounts.length,
          remainingPercent: Math.min(...windows.map((window) => window.remainingPercent)),
          windows,
        },
      ];
    })
    .sort((left, right) => driverRank(left.driver) - driverRank(right.driver));
}

/** Concentric ring geometry for a square icon: outermost ring first. */
export function usageRingRadii(count: number, size: number, stroke: number): readonly number[] {
  const rings = Math.max(1, Math.min(3, count));
  const gap = rings === 1 ? 0 : stroke * 0.6;
  const outer = size / 2 - stroke / 2;
  return Array.from({ length: rings }, (_, index) => outer - index * (stroke + gap));
}

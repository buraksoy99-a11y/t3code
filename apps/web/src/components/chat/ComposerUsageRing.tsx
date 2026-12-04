import { useAtomValue } from "@effect/atom-react";
import { formatDuration } from "@t3tools/shared/usageLimitsCopy";
import { Link } from "@tanstack/react-router";
import { T, useGT, useMessages } from "gt-react";
import { useState } from "react";

import { useNowMinute } from "../../hooks/useNowMinute";
import { cn } from "../../lib/utils";
import { environmentPresentations } from "../../state/presentation";
import { providerClients } from "../settings/providerDriverMeta";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { barColor } from "../usage/UsageLimits";
import { ComposerControl, type ComposerControlSize } from "./ComposerControl";
import {
  summarizeUsageRing,
  usageRingRadii,
  usageRingTone,
  type UsageRingProvider,
  type UsageRingTone,
} from "./ComposerUsageRing.logic";

const RING_SIZE = 20;
const RING_STROKE = 2.25;

function toneColor(tone: UsageRingTone, fallback: string): string {
  if (tone === "error") return "var(--destructive)";
  if (tone === "warning") return "var(--warning)";
  return fallback;
}

function providerLabel(driver: UsageRingProvider["driver"]): string {
  return providerClients.get(driver)?.label ?? String(driver);
}

function UsageRingIcon({ providers }: { readonly providers: readonly UsageRingProvider[] }) {
  const shown = providers.slice(0, 3);
  const radii = usageRingRadii(shown.length, RING_SIZE, RING_STROKE);
  const center = RING_SIZE / 2;
  return (
    <svg
      width={RING_SIZE}
      height={RING_SIZE}
      viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
      aria-hidden="true"
      data-composer-control-icon
      className="size-5 -rotate-90"
    >
      {radii.map((radius, index) => {
        const provider = shown[index];
        const circumference = 2 * Math.PI * radius;
        const left = provider ? provider.remainingPercent / 100 : 0;
        return (
          <g key={provider?.driver ?? index}>
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              strokeWidth={RING_STROKE}
              className="stroke-foreground/12"
            />
            {provider ? (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                stroke={toneColor(
                  usageRingTone(provider.remainingPercent),
                  barColor(provider.driver),
                )}
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - left)}
                className="transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

function UsageRingWindowRow({
  label,
  remainingPercent,
  color,
}: {
  readonly label: string;
  readonly remainingPercent: number;
  readonly color: string;
}) {
  const tone = usageRingTone(remainingPercent);
  return (
    <div className="grid grid-cols-[4.5rem_minmax(3rem,1fr)_2.5rem] items-center gap-2 text-xs">
      <span className="truncate text-muted-foreground">{label}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
        <span
          className="block h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${remainingPercent}%`, backgroundColor: toneColor(tone, color) }}
        />
      </span>
      <span
        className={cn(
          "text-right font-mono tabular-nums",
          tone === "error" ? "text-destructive" : tone === "warning" ? "text-warning" : "",
        )}
      >
        {remainingPercent}%
      </span>
    </div>
  );
}

/** Remaining subscription quota for every provider, next to the model picker. */
export function ComposerUsageRing({ size }: { readonly size: ComposerControlSize }) {
  const gt = useGT();
  const m = useMessages();
  const [open, setOpen] = useState(false);
  const presentations = useAtomValue(environmentPresentations.presentationsWithProvidersAtom);
  const nowMinute = useNowMinute();
  const now = Date.parse(`${nowMinute}:00Z`);
  const providers = summarizeUsageRing(presentations, now);
  const summary =
    providers.length === 0
      ? gt("No subscription limits reported")
      : providers
          .map((provider) => `${providerLabel(provider.driver)} ${provider.remainingPercent}%`)
          .join(" · ");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <ComposerControl
            size={size}
            aria-label={gt("Usage limits: {summary}", { summary })}
            title={summary}
            data-composer-usage-ring="true"
            className="size-8 shrink-0 px-0 sm:size-7"
          />
        }
      >
        <UsageRingIcon providers={providers} />
      </PopoverTrigger>
      <PopoverPopup side="top" align="start" width="md" padding="compact">
        <div className="flex flex-col gap-3 px-1">
          <div className="text-sm font-medium">
            <T>Usage left</T>
          </div>
          {providers.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              <T>
                No provider reports subscription limits yet. Connect your accounts or a CLIProxyAPI
                hub under Settings → Providers.
              </T>
            </p>
          ) : (
            providers.map((provider) => {
              const color = barColor(provider.driver);
              const nextReset = provider.windows
                .map((window) => window.resetsAt)
                .filter((at): at is number => at !== null && at > now)
                .sort((left, right) => left - right)[0];
              return (
                <section
                  key={provider.driver}
                  className="flex flex-col gap-1.5 border-t pt-2.5 first-of-type:border-t-0 first-of-type:pt-0"
                >
                  <div className="flex items-baseline gap-2 text-xs">
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 self-center rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-medium text-foreground">
                      {providerLabel(provider.driver)}
                    </span>
                    {provider.accountCount > 1 ? (
                      <span className="text-muted-foreground">
                        {gt("{count} accounts", { count: provider.accountCount })}
                      </span>
                    ) : null}
                  </div>
                  {provider.windows.map((window) => (
                    <UsageRingWindowRow
                      key={window.key}
                      label={window.label}
                      remainingPercent={window.remainingPercent}
                      color={color}
                    />
                  ))}
                  {nextReset !== undefined ? (
                    <div className="ps-20 text-xs text-muted-foreground">
                      {gt("Refills in {duration}", {
                        duration: formatDuration(nextReset - now, m),
                      })}
                    </div>
                  ) : null}
                </section>
              );
            })
          )}
          <div className="flex justify-end border-t pt-2 text-xs">
            <Link
              to="/usage"
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <T>Open Usage</T>
            </Link>
          </div>
        </div>
      </PopoverPopup>
    </Popover>
  );
}

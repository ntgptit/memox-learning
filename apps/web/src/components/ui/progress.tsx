"use client"

import { Progress as ProgressPrimitive } from "@base-ui/react/progress"
import { cn } from "@/shared/lib/utils"

function Progress({
  className,
  children,
  value,
  secondaryValue,
  size = "default",
  tone = "default",
  ...props
}: ProgressPrimitive.Root.Props & {
  secondaryValue?: number
  size?: "default" | "sm" | "xs"
  tone?: "default" | "story" | "success" | "destructive"
}) {
  const primary = typeof value === "number" ? Math.max(0, Math.min(100, value)) : 0
  const secondary =
    typeof secondaryValue === "number" ? Math.max(0, Math.min(100, secondaryValue)) : null
  const showSecondary = secondary !== null && secondary > primary
  return (
    <ProgressPrimitive.Root
      value={value}
      data-slot="progress"
      data-size={size}
      data-tone={tone}
      className={cn("flex flex-wrap gap-3 type-meta", className)}
      {...props}
    >
      {children}
      <ProgressTrack className={size === "xs" ? "h-1" : size === "sm" ? "h-1.5" : undefined}>
        {showSecondary ? (
          <span
            aria-hidden="true"
            data-slot="progress-secondary"
            className={cn(
              "absolute inset-y-0 start-0 bg-rail-fill-soft opacity-45 motion-safe:transition-all motion-reduce:transition-none",
              size !== "default" && "rounded-full"
            )}
            style={{ inlineSize: `${secondary}%` }}
          />
        ) : null}
        <ProgressIndicator
          className={cn(
            "relative",
            size !== "default" && "rounded-full",
            showSecondary && primary > 0 && "ring-2 ring-rail",
            tone === "story" && "bg-rail-fill-story",
            tone === "success" && "bg-success",
            tone === "destructive" && "bg-destructive"
          )}
        />
      </ProgressTrack>
    </ProgressPrimitive.Root>
  )
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
  return (
    <ProgressPrimitive.Track
      className={cn(
        "relative flex h-3 w-full items-center overflow-hidden rounded-full bg-rail",
        className
      )}
      data-slot="progress-track"
      {...props}
    />
  )
}

function ProgressIndicator({
  className,
  ...props
}: ProgressPrimitive.Indicator.Props) {
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      className={cn("h-full bg-rail-fill transition-all", className)}
      {...props}
    />
  )
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
  return (
    <ProgressPrimitive.Label
      className={cn("type-meta", className)}
      data-slot="progress-label"
      {...props}
    />
  )
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
  return (
    <ProgressPrimitive.Value
      className={cn(
        "ml-auto type-meta text-muted-foreground tabular-nums",
        className
      )}
      data-slot="progress-value"
      {...props}
    />
  )
}

export {
  Progress,
  ProgressTrack,
  ProgressIndicator,
  ProgressLabel,
  ProgressValue,
}

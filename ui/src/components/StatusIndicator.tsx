import { cn } from "@/lib/utils";

type Status = "idle" | "connecting" | "recording" | "stopping" | "error";

const STATUS_CONFIG: Record<Status, { label: string; dot: string; badge: string }> = {
  idle: {
    label: "Idle",
    dot: "bg-gray-400",
    badge: "border-gray-200 bg-gray-100 text-gray-700",
  },
  connecting: {
    label: "Connecting…",
    dot: "bg-yellow-400 animate-pulse",
    badge: "border-yellow-200 bg-yellow-100 text-yellow-700",
  },
  recording: {
    label: "Recording",
    dot: "bg-red-500 animate-pulse",
    badge: "border-red-200 bg-red-100 text-red-700",
  },
  stopping: {
    label: "Stopping…",
    dot: "bg-orange-400 animate-pulse",
    badge: "border-orange-200 bg-orange-100 text-orange-700",
  },
  error: {
    label: "Error",
    dot: "bg-red-700",
    badge: "border-red-300 bg-red-100 text-red-800",
  },
};

interface StatusIndicatorProps {
  status: Status;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const config = STATUS_CONFIG[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
        config.badge
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", config.dot)} />
      {config.label}
    </span>
  );
}

export type { Status };

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const SPEAKER_COLORS: string[] = [
  "bg-blue-100 text-blue-800 border-blue-200",
  "bg-emerald-100 text-emerald-800 border-emerald-200",
  "bg-violet-100 text-violet-800 border-violet-200",
  "bg-amber-100 text-amber-800 border-amber-200",
  "bg-rose-100 text-rose-800 border-rose-200",
  "bg-cyan-100 text-cyan-800 border-cyan-200",
  "bg-orange-100 text-orange-800 border-orange-200",
];

interface SpeakerBadgeProps {
  speaker: number | null;
  className?: string;
}

export function SpeakerBadge({ speaker, className }: SpeakerBadgeProps) {
  if (speaker === null || speaker === undefined) {
    return (
      <Badge variant="outline" className={cn("text-xs font-mono", className)}>
        Speaker ?
      </Badge>
    );
  }

  const color = SPEAKER_COLORS[speaker % SPEAKER_COLORS.length];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold",
        color,
        className
      )}
    >
      Speaker {speaker + 1}
    </span>
  );
}

import { Mic, Monitor, AudioLines } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AudioSource } from "@/lib/audioRecorder";

interface Option {
  value: AudioSource;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const OPTIONS: Option[] = [
  {
    value: "mic",
    label: "Microphone",
    description: "Capture your voice only",
    icon: <Mic className="h-4 w-4" />,
  },
  {
    value: "system",
    label: "System Audio",
    description: "Capture what plays through your speakers (videos, calls, meetings)",
    icon: <Monitor className="h-4 w-4" />,
  },
  {
    value: "both",
    label: "Mic + System",
    description: "Mix your voice with system audio — best for meetings where you also speak",
    icon: <AudioLines className="h-4 w-4" />,
  },
];

interface AudioSourceSelectorProps {
  value: AudioSource;
  onChange: (source: AudioSource) => void;
  disabled?: boolean;
}

export function AudioSourceSelector({ value, onChange, disabled = false }: AudioSourceSelectorProps) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Audio Source
      </p>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map((opt) => {
          const isSelected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              title={opt.description}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs transition-all",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "disabled:pointer-events-none disabled:opacity-50",
                isSelected
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
              )}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {OPTIONS.find((o) => o.value === value)?.description}
      </p>
    </div>
  );
}

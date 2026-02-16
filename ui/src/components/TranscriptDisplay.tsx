import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { SpeakerBadge } from "@/components/SpeakerBadge";
import { cn } from "@/lib/utils";
import type { TranscriptEntry } from "@/types";

interface TranscriptDisplayProps {
  entries: TranscriptEntry[];
  interimText: string;
  interimSpeaker: number | null;
}

export function TranscriptDisplay({ entries, interimText, interimSpeaker }: TranscriptDisplayProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries, interimText]);

  const isEmpty = entries.length === 0 && !interimText;

  return (
    <ScrollArea className="h-[420px] w-full rounded-md border bg-muted/20 p-1">
      <div className="space-y-1 p-4">
        {isEmpty && (
          <p className="text-center text-sm text-muted-foreground py-8">
            Start recording to see the live transcript here…
          </p>
        )}

        {entries.map((entry, idx) => (
          <div key={entry.id}>
            {/* Show badge only when the speaker changes */}
            {(idx === 0 || entries[idx - 1]?.speaker !== entry.speaker) && (
              <div className="flex items-center gap-2 mt-3 mb-1">
                <SpeakerBadge speaker={entry.speaker} />
                <span className="text-xs text-muted-foreground">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
              </div>
            )}
            <p
              className={cn(
                "text-sm leading-relaxed pl-1",
                !entry.isFinal && "text-muted-foreground italic"
              )}
            >
              {entry.text}
            </p>
            {entry.isFinal && idx < entries.length - 1 && (
              <Separator className="mt-2" />
            )}
          </div>
        ))}

        {/* Live interim result */}
        {interimText && (
          <div className="mt-3">
            <div className="flex items-center gap-2 mb-1">
              <SpeakerBadge speaker={interimSpeaker} />
              <span className="text-xs text-muted-foreground">live…</span>
            </div>
            <p className="text-sm leading-relaxed pl-1 text-muted-foreground italic animate-pulse">
              {interimText}
            </p>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}

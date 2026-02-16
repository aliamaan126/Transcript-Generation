import { Mic, MicOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { StatusIndicator, type Status } from "@/components/StatusIndicator";
import { AudioSourceSelector } from "@/components/AudioSourceSelector";
import type { AudioSource } from "@/lib/audioRecorder";

interface ControlPanelProps {
  status: Status;
  audioSource: AudioSource;
  onAudioSourceChange: (source: AudioSource) => void;
  onStart: () => void;
  onStop: () => void;
  onClear: () => void;
}

export function ControlPanel({
  status,
  audioSource,
  onAudioSourceChange,
  onStart,
  onStop,
  onClear,
}: ControlPanelProps) {
  const isRecording = status === "recording";
  const isBusy = status === "connecting" || status === "stopping";

  return (
    <div className="space-y-3">
      {/* Audio source selector — disabled while recording */}
      <AudioSourceSelector
        value={audioSource}
        onChange={onAudioSourceChange}
        disabled={isRecording || isBusy}
      />

      <Separator />

      {/* Record controls */}
      <div className="flex flex-wrap items-center gap-3">
        <StatusIndicator status={status} />

        <div className="flex gap-2 ml-auto">
          <Button onClick={onStart} disabled={isRecording || isBusy} className="gap-2">
            <Mic className="h-4 w-4" />
            Start Recording
          </Button>

          <Button
            onClick={onStop}
            disabled={!isRecording || isBusy}
            variant="destructive"
            className="gap-2"
          >
            <MicOff className="h-4 w-4" />
            Stop
          </Button>

          <Button onClick={onClear} variant="outline" size="icon" title="Clear transcript">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface SessionPanelProps {
  sessionId: string | null;
  transcriptCount: number;
  wsStatus: "disconnected" | "connected" | "connecting";
}

export function SessionPanel({ sessionId, transcriptCount, wsStatus }: SessionPanelProps) {
  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
          Session Info
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex justify-between items-center text-sm">
          <span className="text-muted-foreground">Session ID</span>
          <span className="font-mono text-xs truncate max-w-[180px]" title={sessionId ?? "—"}>
            {sessionId ? sessionId.slice(0, 8) + "…" : "—"}
          </span>
        </div>
        <Separator />
        <div className="flex justify-between items-center text-sm">
          <span className="text-muted-foreground">WebSocket</span>
          <Badge
            variant={
              wsStatus === "connected"
                ? "default"
                : wsStatus === "connecting"
                  ? "secondary"
                  : "outline"
            }
            className="text-xs"
          >
            {wsStatus}
          </Badge>
        </div>
        <Separator />
        <div className="flex justify-between items-center text-sm">
          <span className="text-muted-foreground">Transcripts</span>
          <span className="font-semibold tabular-nums">{transcriptCount}</span>
        </div>
      </CardContent>
    </Card>
  );
}

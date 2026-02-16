export type AudioSource = "mic" | "system" | "both";
export type AudioChunkCallback = (buffer: ArrayBuffer) => void;

// ------------------------------------------------------------------ //
//  Audio worklet — mono PCM only.                                      //
//                                                                      //
//  All three modes (mic / system / both) send mono linear16 to        //
//  Deepgram.  "both" mixes mic + system into one channel so that      //
//  Deepgram's diarisation sees all speakers in a single stream and     //
//  can cleanly separate them as Speaker 1, Speaker 2, etc.            //
//                                                                      //
//  Stereo / multichannel was removed because WASAPI loopback often    //
//  contains the local mic signal too (via meeting echo-return or      //
//  speaker spillover), causing the same person's words to appear on   //
//  both channels simultaneously.                                       //
// ------------------------------------------------------------------ //
const WORKLET_CODE = `
class AudioProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0]?.[0];
    if (!ch) return true;
    const int16 = new Int16Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      const s = Math.max(-1, Math.min(1, ch[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    this.port.postMessage(int16.buffer, [int16.buffer]);
    return true;
  }
}
registerProcessor('audio-processor', AudioProcessor);
`;

async function loadWorklet(ctx: AudioContext): Promise<void> {
  const blob = new Blob([WORKLET_CODE], { type: "application/javascript" });
  const url = URL.createObjectURL(blob);
  try {
    await ctx.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** All modes produce a single mono channel. */
export function channelCount(_source: AudioSource): number {
  return 1;
}

export class AudioRecorder {
  private streams: MediaStream[] = [];
  private audioContext: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;

  async start(source: AudioSource, onChunk: AudioChunkCallback): Promise<void> {
    const ctx = new AudioContext({ sampleRate: 16000 });
    this.audioContext = ctx;

    await loadWorklet(ctx);

    const worklet = new AudioWorkletNode(ctx, "audio-processor", {
      channelCount: 1,
      channelCountMode: "explicit",
      channelInterpretation: "discrete",
    });
    this.workletNode = worklet;

    worklet.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
      onChunk(event.data);
    };

    // ---- Mic only ---------------------------------------------------
    if (source === "mic") {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
        video: false,
      });
      this.streams.push(micStream);
      ctx.createMediaStreamSource(micStream).connect(worklet);
      return;
    }

    // ---- System only ------------------------------------------------
    if (source === "system") {
      const sysStream = await this._getSystemStream();
      const audioOnly = new MediaStream(sysStream.getAudioTracks());
      this.streams.push(audioOnly);
      ctx.createMediaStreamSource(audioOnly).connect(worklet);
      return;
    }

    // ---- Both: mix mic + system into mono ---------------------------
    // Web Audio sums multiple connections to the same node, so connecting
    // both sources (each through a 0.5 gain to prevent clipping) gives a
    // clean mono blend.  Deepgram then diarises all voices in one stream
    // and assigns them as Speaker 1, Speaker 2, etc.
    const micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
      video: false,
    });
    this.streams.push(micStream);

    const sysStream = await this._getSystemStream();
    const audioOnly = new MediaStream(sysStream.getAudioTracks());
    this.streams.push(audioOnly);

    const micGain = ctx.createGain();
    micGain.gain.value = 0.5;
    ctx.createMediaStreamSource(micStream).connect(micGain);
    micGain.connect(worklet);

    const sysGain = ctx.createGain();
    sysGain.gain.value = 0.5;
    ctx.createMediaStreamSource(audioOnly).connect(sysGain);
    sysGain.connect(worklet);
  }

  private async _getSystemStream(): Promise<MediaStream> {
    const displayStream = await navigator.mediaDevices.getDisplayMedia({
      audio: true,
      video: true, // Electron requires video; we discard the tracks immediately
    });
    displayStream.getVideoTracks().forEach((t) => t.stop());
    return displayStream;
  }

  stop(): void {
    this.workletNode?.disconnect();
    this.streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    void this.audioContext?.close();
    this.workletNode = null;
    this.streams = [];
    this.audioContext = null;
  }
}

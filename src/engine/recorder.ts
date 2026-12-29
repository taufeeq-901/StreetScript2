/**
 * Browser microphone recorder encoding directly to 16 kHz mono WAV (< 400 KB)
 * with local RMS silence gating and auto-stop on pause (6-second hard cap).
 */

export interface RecordingResult {
  audioBase64: string;
  byteLength: number;
  rms: number;
  silent: boolean;
  durationMs: number;
}

export interface RecorderSession {
  stop: () => void;
  cancel: () => void;
  promise: Promise<RecordingResult>;
}

const TARGET_SAMPLE_RATE = 16000;
const MAX_DURATION_MS = 6000;
const SILENCE_RMS_THRESHOLD = 0.012;
const PAUSE_STOP_MS = 1250; // Allow slow sounding-out before auto-stopping
const MIN_SPEECH_MS = 280;

function downsampleTo16k(buffer: Float32Array, inputRate: number): Float32Array {
  if (inputRate === TARGET_SAMPLE_RATE) return buffer;
  const ratio = inputRate / TARGET_SAMPLE_RATE;
  const newLength = Math.floor(buffer.length / ratio);
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), buffer.length);
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += buffer[j];
      count += 1;
    }
    result[i] = count > 0 ? sum / count : 0;
  }
  return result;
}

function encodeWav16BitMono(samples: Float32Array, sampleRate: number): Uint8Array {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sumSq += samples[i] * samples[i];
  }
  return Math.sqrt(sumSq / samples.length);
}

export function isMicrophoneSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

/**
 * Starts recording audio from the microphone.
 * Resolves automatically after a natural pause or 6 seconds, or when `stop()` is called.
 */
export function startRecording(onLevel?: (rms: number) => void): RecorderSession {
  let stopFn = () => {};
  let cancelFn = () => {};

  const promise = new Promise<RecordingResult>((resolve, reject) => {
    let finished = false;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let processor: ScriptProcessorNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let hardTimer: number | null = null;
    const chunks: Float32Array[] = [];
    const startedAt = Date.now();
    let sawSpeech = false;
    let speechMs = 0;
    let lastVoiceAt = startedAt;
    let inputRate = TARGET_SAMPLE_RATE;

    const cleanup = () => {
      if (hardTimer !== null) {
        window.clearTimeout(hardTimer);
        hardTimer = null;
      }
      if (processor) {
        processor.disconnect();
        processor.onaudioprocess = null;
        processor = null;
      }
      if (source) {
        source.disconnect();
        source = null;
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        stream = null;
      }
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    };

    const finalize = () => {
      if (finished) return;
      finished = true;
      const durationMs = Date.now() - startedAt;
      cleanup();

      if (cancelled) {
        reject(new Error('Recording cancelled'));
        return;
      }

      const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
      const merged = new Float32Array(totalLen);
      let pos = 0;
      for (const c of chunks) {
        merged.set(c, pos);
        pos += c.length;
      }

      const downsampled = downsampleTo16k(merged, inputRate);
      const overallRms = computeRms(downsampled);

      // Compute peak RMS over 200ms windows so short words like "టీ" aren't dropped
      const windowSize = Math.floor(TARGET_SAMPLE_RATE * 0.2);
      let peakWindowRms = overallRms;
      for (let i = 0; i + windowSize <= downsampled.length; i += Math.floor(windowSize / 2)) {
        const wRms = computeRms(downsampled.subarray(i, i + windowSize));
        if (wRms > peakWindowRms) peakWindowRms = wRms;
      }

      const silent = peakWindowRms < SILENCE_RMS_THRESHOLD || !sawSpeech;
      if (silent) {
        resolve({
          audioBase64: '',
          byteLength: 0,
          rms: peakWindowRms,
          silent: true,
          durationMs,
        });
        return;
      }

      const wavBytes = encodeWav16BitMono(downsampled, TARGET_SAMPLE_RATE);
      resolve({
        audioBase64: bytesToBase64(wavBytes),
        byteLength: wavBytes.byteLength,
        rms: peakWindowRms,
        silent: false,
        durationMs,
      });
    };

    stopFn = finalize;
    cancelFn = () => {
      cancelled = true;
      finalize();
    };

    navigator.mediaDevices
      .getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      .then((mediaStream) => {
        if (finished || cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          throw new Error('Audio recording unavailable in this browser');
        }
        ctx = new AudioCtx();
        inputRate = ctx.sampleRate;
        source = ctx.createMediaStreamSource(stream);
        processor = ctx.createScriptProcessor(4096, 1, 1);

        processor.onaudioprocess = (event) => {
          if (finished) return;
          const data = event.inputBuffer.getChannelData(0);
          chunks.push(new Float32Array(data));

          const chunkRms = computeRms(data);
          onLevel?.(chunkRms);

          const now = Date.now();
          const chunkDurationMs = (data.length / inputRate) * 1000;
          if (chunkRms >= SILENCE_RMS_THRESHOLD) {
            sawSpeech = true;
            speechMs += chunkDurationMs;
            lastVoiceAt = now;
          } else if (sawSpeech && speechMs >= MIN_SPEECH_MS && now - lastVoiceAt >= PAUSE_STOP_MS) {
            finalize();
          }
        };

        source.connect(processor);
        processor.connect(ctx.destination);

        hardTimer = window.setTimeout(() => finalize(), MAX_DURATION_MS);
      })
      .catch((err) => {
        cleanup();
        if (!finished) {
          finished = true;
          reject(err instanceof Error ? err : new Error('Microphone permission denied'));
        }
      });
  });

  return {
    stop: () => stopFn(),
    cancel: () => cancelFn(),
    promise,
  };
}

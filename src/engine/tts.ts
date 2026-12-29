/**
 * Telugu pronunciation playback helper.
 * Calls GET /api/sound?text=... (Sarvam Bulbul v4 Flash, cached server-side),
 * caching Object URLs in memory, with graceful fallback to Web Speech API (te-IN).
 */

const clipCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;

export function stopSpeaking(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}

function speakWithWebSpeech(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'te-IN';
      utterance.rate = 0.85;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

export async function playTeluguSound(text: string, muted: boolean): Promise<void> {
  if (muted) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  stopSpeaking();

  const cachedUrl = clipCache.get(trimmed);
  if (cachedUrl) {
    const audio = new Audio(cachedUrl);
    activeAudio = audio;
    await audio.play().catch(() => speakWithWebSpeech(trimmed));
    return;
  }

  try {
    const res = await fetch(`/api/sound?text=${encodeURIComponent(trimmed)}`);
    if (!res.ok) {
      await speakWithWebSpeech(trimmed);
      return;
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('audio/')) {
      await speakWithWebSpeech(trimmed);
      return;
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    clipCache.set(trimmed, objectUrl);
    const audio = new Audio(objectUrl);
    activeAudio = audio;
    await audio.play().catch(() => speakWithWebSpeech(trimmed));
  } catch {
    await speakWithWebSpeech(trimmed);
  }
}

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Mic, Square } from 'lucide-react';
import { prepareSignPhoto } from '../engine/imagePrep';
import { isMicrophoneSupported, startRecording, type RecorderSession } from '../engine/recorder';
import type { KnownLang } from '../engine/scriptRules';
import type { CustomSign } from '../engine/storage';

interface BringYourOwnProps {
  mode: 'photo' | 'say';
  lang: KnownLang;
  onSelectLesson: (lesson: CustomSign) => void;
  onBackToStreet: () => void;
}

interface PhotoResponse {
  status: 'ok' | 'no_words' | 'limit' | 'unavailable';
  lessons: CustomSign[];
  tip?: string;
}

interface SayResponse {
  status: 'ok' | 'no_words' | 'limit' | 'unavailable';
  lesson?: CustomSign;
  tip?: string;
}

export function BringYourOwn({
  mode,
  lang,
  onSelectLesson,
  onBackToStreet,
}: BringYourOwnProps) {
  // Photo scan state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [foundLessons, setFoundLessons] = useState<CustomSign[]>([]);
  const [errorTip, setErrorTip] = useState<string>('');

  // Say your name state
  const micSupported = useMemo(() => isMicrophoneSupported(), []);
  const recorderRef = useRef<RecorderSession | null>(null);
  const [recording, setRecording] = useState(false);
  const [sayBusy, setSayBusy] = useState(false);
  const [typedMode, setTypedMode] = useState(!micSupported);
  const [typedName, setTypedName] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);

  useEffect(() => {
    setErrorTip('');
    setFoundLessons([]);
    setPreviewUrl(null);
    setPhotoBusy(false);
    setRecording(false);
    setSayBusy(false);
    setTypedName('');
    setTypedMode(!micSupported);
    return () => {
      recorderRef.current?.cancel();
      recorderRef.current = null;
    };
  }, [mode, micSupported]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorTip('');
    setFoundLessons([]);
    setPhotoBusy(true);

    try {
      const prepared = await prepareSignPhoto(file);
      setPreviewUrl(prepared.previewUrl);

      const response = await fetch('/api/photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: prepared.imageBase64,
          mimeType: prepared.mimeType,
          fromLang: lang,
        }),
      });

      const data = (await response.json()) as PhotoResponse;
      if (data.status === 'ok' && Array.isArray(data.lessons) && data.lessons.length > 0) {
        setFoundLessons(data.lessons);
      } else {
        setErrorTip(data.tip || 'No readable Telugu sign found. Try another photo.');
      }
    } catch (err) {
      setErrorTip(err instanceof Error ? err.message : 'Could not scan that photo. Try another one.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRecordName = async () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }

    setErrorTip('');
    setRecording(true);

    try {
      const session = startRecording((rms) => {
        setAudioLevel(Math.min(1, rms * 14));
      });
      recorderRef.current = session;
      const result = await session.promise;
      recorderRef.current = null;
      setRecording(false);
      setAudioLevel(0);

      if (result.silent || !result.audioBase64) {
        setErrorTip("Didn't hear a voice. Try again or type it below.");
        return;
      }

      setSayBusy(true);
      const response = await fetch('/api/say', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: result.audioBase64 }),
      });
      const data = (await response.json()) as SayResponse;

      if (data.status === 'ok' && data.lesson) {
        onSelectLesson(data.lesson);
      } else {
        setErrorTip(data.tip || 'Could not catch that clearly. Try again or type it below.');
      }
    } catch {
      recorderRef.current = null;
      setRecording(false);
      setAudioLevel(0);
      setTypedMode(true);
      setErrorTip('Microphone is unavailable. Type your name or word below instead.');
    } finally {
      setSayBusy(false);
    }
  };

  const handleSubmitTyped = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = typedName.trim();
    if (!trimmed) return;

    setErrorTip('');
    setSayBusy(true);

    try {
      const response = await fetch('/api/say', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ typedText: trimmed }),
      });
      const data = (await response.json()) as SayResponse;
      if (data.status === 'ok' && data.lesson) {
        onSelectLesson(data.lesson);
      } else {
        setErrorTip(data.tip || 'Could not turn that into clean Telugu letters. Try another word.');
      }
    } catch {
      setErrorTip('Could not reach the server right now. Please try again in a moment.');
    } finally {
      setSayBusy(false);
    }
  };

  if (mode === 'photo') {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
        <section className="animate-board-reveal" aria-labelledby="scan-heading">
          <h1 id="scan-heading" className="text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold tracking-tight text-[#1A1918]">
            Scan a street sign
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#57524A]">
            Take or pick a clear photo of a Telugu signboard. We extract up to three words and turn them into the same letter-by-letter lesson.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            disabled={photoBusy}
            className="hidden"
            aria-label="Choose or capture a street sign photo"
          />

          <div className="mt-7 overflow-hidden border-2 border-[#1A1918] bg-[#FFFFFF] tin-board-shadow-strong">
            {previewUrl ? (
              <div className="relative flex max-h-80 w-full items-center justify-center overflow-hidden border-b border-[#D8CFC0] bg-[#EFE7D8]">
                <img
                  src={previewUrl}
                  alt="Selected street sign preview"
                  className="max-h-80 w-full object-contain"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center border-b border-[#D8CFC0] bg-[#FBF8F1] px-6 py-12 text-center">
                <Camera className="h-10 w-10 text-[#1B6B63]" strokeWidth={1.8} aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-[#1A1918]">
                  Stand close and straight-on to the Telugu letters
                </p>
                <p className="mt-1 text-xs text-[#57524A]">
                  JPEG or PNG. Resized automatically before upload.
                </p>
              </div>
            )}

            <div className="px-6 py-5">
              {photoBusy && (
                <p role="status" className="text-sm font-medium text-[#1B6B63]">
                  Reading sign...
                </p>
              )}

              {errorTip && !photoBusy && (
                <p
                  role="alert"
                  className="border border-[#C84B31] bg-[#FDF1EE] px-4 py-2.5 text-sm font-medium text-[#8C2B17]"
                >
                  {errorTip}
                </p>
              )}

              {foundLessons.length > 0 && !photoBusy && (
                <div>
                  <p className="text-sm font-semibold text-[#1A1918]">
                    {foundLessons.length === 1
                      ? 'One readable word found. Tap to open the lesson.'
                      : 'Pick which word to learn first.'}
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {foundLessons.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectLesson(item)}
                        className="flex min-h-[104px] flex-col items-center justify-center border-2 border-[#1A1918] bg-[#FFFFFF] px-4 py-4 text-center tin-board-shadow transition-colors duration-150 hover:border-[#1B6B63] hover:bg-[#F2F7F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                      >
                        <span className="max-w-full break-words py-1 font-telugu text-3xl font-bold leading-relaxed text-[#1A1918]">
                          {item.telugu}
                        </span>
                        <span className="mt-1.5 text-xs font-semibold text-[#1B6B63]">
                          {item.english}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!photoBusy && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex min-h-[50px] w-full items-center justify-center gap-2 px-6 py-3 font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap ${
                      foundLessons.length > 0
                        ? 'border border-[#1A1918] bg-[#FFFFFF] text-sm text-[#1A1918] hover:bg-[#F7F3EB]'
                        : 'border-2 border-[#1A1918] bg-[#C84B31] text-base text-[#FFFFFF] tin-board-shadow-strong hover:bg-[#A63B24]'
                    }`}
                  >
                    <Camera className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    <span>{previewUrl ? 'Try another photo' : 'Choose or take photo'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onBackToStreet}
                    className="min-h-[44px] px-3 text-sm font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                  >
                    Back to Street
                  </button>
                </div>
              )}

              <p className="mt-4 border-t border-[#EAE2D3] pt-3 text-xs text-[#57524A]">
                Photos are sent to Gemini to read the sign and are not stored on our server.
              </p>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const barScales = [0.35, 0.75, 1, 0.65, 0.4];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
      <section className="animate-board-reveal" aria-labelledby="say-heading">
        <h1 id="say-heading" className="text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold tracking-tight text-[#1A1918]">
          Read your own name
        </h1>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#57524A]">
          Say your name, a neighborhood, or any short word. We write it in Telugu and open it in the same letter-by-letter lesson.
        </p>

        <div className="mt-7 border-2 border-[#1A1918] bg-[#FFFFFF] p-6 tin-board-shadow-strong sm:p-8">
          {errorTip && (
            <p
              role="alert"
              className="mb-5 border border-[#C84B31] bg-[#FDF1EE] px-4 py-2.5 text-sm font-medium text-[#8C2B17]"
            >
              {errorTip}
            </p>
          )}

          {!typedMode ? (
            <div>
              <p className="text-sm font-semibold text-[#1A1918]">
                Tap and say one name or word clearly
              </p>
              <p className="mt-1 text-xs text-[#57524A]">
                Example: &ldquo;Ananya&rdquo;, &ldquo;Banjara&rdquo;, or &ldquo;Hyderabad&rdquo;.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleRecordName}
                  disabled={sayBusy}
                  className={`flex min-h-[54px] w-full items-center justify-center gap-2.5 border-2 border-[#1A1918] px-7 py-3 text-base font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap ${
                    recording
                      ? 'bg-[#1B6B63] hover:bg-[#14524C]'
                      : sayBusy
                        ? 'cursor-wait border-[#D8CFC0] bg-[#7B7468]'
                        : 'bg-[#C84B31] hover:bg-[#A63B24]'
                  }`}
                >
                  {recording ? (
                    <>
                      <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>Stop</span>
                    </>
                  ) : sayBusy ? (
                    <span>Writing in Telugu...</span>
                  ) : (
                    <>
                      <Mic className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
                      <span>Say your name</span>
                    </>
                  )}
                </button>

                {recording && (
                  <div className="flex items-center gap-3 text-sm text-[#1B6B63]" aria-live="polite">
                    <div className="flex h-6 items-end gap-1" aria-hidden="true">
                      {barScales.map((base, i) => (
                        <span
                          key={i}
                          className="w-1 bg-[#1B6B63] transition-transform duration-100"
                          style={{
                            height: '20px',
                            transformOrigin: 'bottom',
                            transform: `scaleY(${Math.max(0.2, Math.min(1, base * (0.35 + audioLevel)))})`,
                          }}
                        />
                      ))}
                    </div>
                    <span className="font-medium">Listening</span>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAE2D3] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    recorderRef.current?.cancel();
                    setRecording(false);
                    setTypedMode(true);
                  }}
                  className="min-h-[44px] text-sm font-semibold text-[#1A1918] underline decoration-[#D8CFC0] underline-offset-4 hover:text-[#C84B31] hover:decoration-[#C84B31] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                >
                  No mic? Type it instead
                </button>
                <button
                  type="button"
                  onClick={onBackToStreet}
                  className="min-h-[44px] px-2 text-sm font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                >
                  Back to Street
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitTyped}>
              <label htmlFor="typed-name-input" className="block text-sm font-semibold text-[#1A1918]">
                Type a name or short word
              </label>
              <input
                id="typed-name-input"
                type="text"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder="e.g. Ananya, Hyderabad"
                maxLength={40}
                className="mt-2 min-h-[50px] w-full border-2 border-[#1A1918] bg-[#FBF8F1] px-4 text-base text-[#1A1918] placeholder:text-[#7B7468] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
              />

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={!typedName.trim() || sayBusy}
                  className={`min-h-[50px] w-full border-2 border-[#1A1918] px-7 py-3 text-base font-semibold transition-colors duration-150 sm:w-auto whitespace-nowrap ${
                    typedName.trim() && !sayBusy
                      ? 'bg-[#C84B31] text-[#FFFFFF] tin-board-shadow-strong hover:bg-[#A63B24]'
                      : 'cursor-not-allowed border-[#D8CFC0] bg-[#E5DDD0] text-[#787166]'
                  }`}
                >
                  {sayBusy ? 'Writing in Telugu...' : 'Open Lesson'}
                </button>

                <div className="flex items-center gap-4">
                  {micSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorTip('');
                        setTypedMode(false);
                      }}
                      className="min-h-[44px] text-sm font-semibold text-[#1B6B63] hover:text-[#14524C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                    >
                      Use mic instead
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onBackToStreet}
                    className="min-h-[44px] px-2 text-sm font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                  >
                    Back to Street
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

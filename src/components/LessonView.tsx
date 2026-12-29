import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, Mic, Square, Volume2 } from 'lucide-react';
import type { LessonWord, StreetWord } from '../data/words';
import { getChoicesForWord, getNewSymbolsForLesson } from '../engine/lessons';
import { isMicrophoneSupported, startRecording, type RecorderSession } from '../engine/recorder';
import {
  bridge,
  bridgeWord,
  compactTwin,
  formatHeardDisplay,
  getContextualExample,
  split,
  type KnownLang,
} from '../engine/scriptRules';
import { playShutterOpenChime, playSoftMissTone } from '../engine/sound';
import { playTeluguSound, stopSpeaking } from '../engine/tts';
import { CustomSignArt, ShopArt, ShopkeeperAvatar } from './ShopArt';

type LessonStep = 'symbols' | 'read' | 'open';
type InputMode = 'voice' | 'tap';
type VoiceState = 'idle' | 'recording' | 'checking' | 'quiet' | 'wrong' | 'unavailable';

interface LessonViewProps {
  word: LessonWord;
  lang: KnownLang;
  doneIds: string[];
  quiet: boolean;
  isPractice?: boolean;
  nextUnreadWord: StreetWord | null;
  onComplete: (wordId: string, isPractice: boolean, aloud: boolean) => void;
  onMiss: (word: LessonWord) => void;
  onSlip: (word: LessonWord, slippedSymbols: string[]) => void;
  onSkip: () => void;
  onBackToStreet: () => void;
  onOpenWord: (word: StreetWord) => void;
}

const BOARD_HEADER_COLORS: Record<LessonWord['boardTone'], string> = {
  teal: 'bg-[#1B6B63] text-[#FFFFFF]',
  vermilion: 'bg-[#C84B31] text-[#FFFFFF]',
  ochre: 'bg-[#C88A1E] text-[#1A1918]',
  slate: 'bg-[#2F4245] text-[#FFFFFF]',
};

interface CheckApiResponse {
  status: 'right' | 'wrong' | 'quiet' | 'limit' | 'unavailable';
  transcript: string;
  slips: number[];
}

export function LessonView({
  word,
  lang,
  doneIds,
  quiet,
  isPractice = false,
  nextUnreadWord,
  onComplete,
  onMiss,
  onSlip,
  onSkip,
  onBackToStreet,
  onOpenWord,
}: LessonViewProps) {
  const newSymbols = useMemo(
    () => getNewSymbolsForLesson(word, doneIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [word.id]
  );

  const micSupported = useMemo(() => isMicrophoneSupported(), []);
  const wordSymbols = useMemo(() => split(word.telugu), [word.telugu]);

  const [step, setStep] = useState<LessonStep>(newSymbols.length > 0 ? 'symbols' : 'read');
  const [inputMode, setInputMode] = useState<InputMode>(micSupported ? 'voice' : 'tap');
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [voiceMessage, setVoiceMessage] = useState<string>('');
  const [slipIndices, setSlipIndices] = useState<number[]>([]);
  const [heardLabel, setHeardLabel] = useState<string>('');
  const [audioLevel, setAudioLevel] = useState<number>(0);

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'idle' | 'wrong'>('idle');
  const [wrongAttempts, setWrongAttempts] = useState<string[]>([]);
  const [completedAloud, setCompletedAloud] = useState(false);

  const completedRef = useRef(false);
  const recorderRef = useRef<RecorderSession | null>(null);

  const choices = useMemo(() => getChoicesForWord(word), [word]);
  const fullPairs = useMemo(() => bridgeWord(word.telugu, lang), [word.telugu, lang]);
  const boardColor = BOARD_HEADER_COLORS[word.boardTone];

  useEffect(() => {
    setStep(newSymbols.length > 0 ? 'symbols' : 'read');
    setInputMode(micSupported ? 'voice' : 'tap');
    setVoiceState('idle');
    setVoiceMessage('');
    setSlipIndices([]);
    setHeardLabel('');
    setAudioLevel(0);
    setSelectedOption(null);
    setShowHint(false);
    setFeedback('idle');
    setWrongAttempts([]);
    setCompletedAloud(false);
    completedRef.current = false;

    return () => {
      recorderRef.current?.cancel();
      recorderRef.current = null;
      stopSpeaking();
    };
  }, [word.id, newSymbols.length, micSupported]);

  const handleListen = (text: string) => {
    playTeluguSound(text, quiet);
  };

  const handleReadAloud = async () => {
    if (voiceState === 'recording') {
      recorderRef.current?.stop();
      return;
    }

    stopSpeaking();
    setVoiceMessage('');
    setSlipIndices([]);
    setHeardLabel('');
    setVoiceState('recording');

    try {
      const session = startRecording((rms) => {
        setAudioLevel(Math.min(1, rms * 14));
      });
      recorderRef.current = session;
      const result = await session.promise;
      recorderRef.current = null;
      setAudioLevel(0);

      // Mandatory browser-side silence gate before calling the API
      if (result.silent || !result.audioBase64) {
        setVoiceState('quiet');
        setVoiceMessage("Didn't hear a voice. Try again.");
        return;
      }

      setVoiceState('checking');
      const response = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: result.audioBase64,
          sign: word.telugu,
        }),
      });

      const data = (await response.json()) as CheckApiResponse;

      if (data.status === 'right') {
        setVoiceState('idle');
        setCompletedAloud(true);
        setStep('open');
        playShutterOpenChime(quiet);
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete(word.id, isPractice, true);
        }
        return;
      }

      if (data.status === 'quiet') {
        setVoiceState('quiet');
        setVoiceMessage("Didn't hear a voice. Try again.");
        return;
      }

      if (data.status === 'limit') {
        setVoiceState('unavailable');
        setVoiceMessage('Daily voice check limit reached. Tap the meaning below instead.');
        setInputMode('tap');
        return;
      }

      if (data.status === 'unavailable' || !response.ok) {
        setVoiceState('unavailable');
        setVoiceMessage('Voice check is offline right now. Tap the meaning below to continue.');
        setInputMode('tap');
        return;
      }

      // Wrong reading: show clean Telugu transcript (or matching English distractor) and circle slipped symbol(s)
      const displayHeard = formatHeardDisplay(data.transcript, word.distractors);
      const validSlips = Array.isArray(data.slips)
        ? data.slips.filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < wordSymbols.length)
        : [];

      setHeardLabel(displayHeard);
      setSlipIndices(validSlips);
      setVoiceState('wrong');
      playSoftMissTone(quiet);

      if (validSlips.length > 0) {
        const slippedChars = validSlips.map((idx) => wordSymbols[idx]);
        onSlip(word, slippedChars);
        setVoiceMessage(
          validSlips.length === 1
            ? 'Almost there. Check the circled letter and say it once more.'
            : 'Close. Check the circled letters and try again.'
        );
      } else {
        setVoiceMessage('Not quite this sign. Check the hint or try reading it again.');
      }
    } catch {
      recorderRef.current = null;
      setAudioLevel(0);
      setVoiceState('unavailable');
      setVoiceMessage('Microphone is unavailable. Choose the meaning below instead.');
      setInputMode('tap');
    }
  };

  const handleCheckReading = () => {
    if (!selectedOption) return;
    const matched = choices.find((c) => c.value === selectedOption);
    if (matched?.isCorrect) {
      setFeedback('idle');
      setCompletedAloud(false);
      setStep('open');
      playShutterOpenChime(quiet);
      if (!completedRef.current) {
        completedRef.current = true;
        onComplete(word.id, isPractice, false);
      }
    } else {
      setFeedback('wrong');
      setWrongAttempts((prev) => (prev.includes(selectedOption) ? prev : [...prev, selectedOption]));
      onMiss(word);
      playSoftMissTone(quiet);
    }
  };

  const hasSlips = voiceState === 'wrong' && slipIndices.length > 0;
  const slipSet = useMemo(() => new Set(slipIndices), [slipIndices]);

  // Visual equalizer bar heights scaled by RMS level (compositor-friendly transform)
  const barScales = [0.35, 0.75, 1, 0.65, 0.4];

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
      {/* Quiet step progress line */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-[#D8CFC0] pb-3 text-xs text-[#57524A]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={step === 'symbols' ? 'font-bold text-[#1A1918]' : ''}>
            1. New letters
          </span>
          <span aria-hidden="true">·</span>
          <span className={step === 'read' ? 'font-bold text-[#1A1918]' : ''}>
            2. Read the sign
          </span>
          <span aria-hidden="true">·</span>
          <span className={step === 'open' ? 'font-bold text-[#1A1918]' : ''}>
            3. Shutter open
          </span>
        </div>
        <span className="hidden sm:inline">
          {isPractice ? `Quick practice · ${word.streetNote}` : word.streetNote}
        </span>
      </div>

      {/* STEP A: New Symbols Only */}
      {step === 'symbols' && (
        <section className="animate-board-reveal" aria-labelledby="step-symbols-title">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <h1 id="step-symbols-title" className="text-2xl font-bold tracking-tight text-[#1A1918] sm:text-3xl">
              {newSymbols.length === 1
                ? 'One new letter for this sign'
                : `${newSymbols.length} new letters for this sign`}
            </h1>
            <p className="text-sm text-[#57524A]">
              Paired with {lang === 'hi' ? 'Hindi' : 'English'}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {newSymbols.map((sym) => {
              const info = bridge(sym, lang);
              const example = getContextualExample(word.telugu, sym, lang);

              return (
                <article
                  key={sym}
                  className="flex flex-col justify-between border-2 border-[#1A1918] bg-[#FFFFFF] p-5 tin-board-shadow"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#57524A]">
                      {info.kind === 'matra'
                        ? 'Vowel mark'
                        : info.kind === 'halant'
                          ? 'Silencing mark'
                          : info.kind === 'anusvara'
                            ? 'Nasal mark'
                            : info.kind === 'vowel'
                              ? 'Vowel'
                              : 'Consonant'}
                    </span>

                    <div className="flex items-center gap-2">
                      {!info.exact && (
                        <span className="border border-[#C88A1E] bg-[#FDF6E7] px-2 py-0.5 text-[11px] font-semibold text-[#7A520B]">
                          closest
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleListen(example ? example.joined : sym)}
                        disabled={quiet}
                        aria-label={`Listen to ${sym}`}
                        className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center border border-[#D8CFC0] bg-[#F7F3EB] text-[#1B6B63] transition-colors duration-150 hover:border-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Volume2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="my-4 flex items-baseline justify-center gap-4 py-2">
                    <span className="font-telugu py-1 text-6xl font-bold leading-relaxed text-[#1A1918]">
                      {sym}
                    </span>
                    <span className="text-sm text-[#57524A]">is</span>
                    <span
                      className={`py-1 text-5xl font-bold leading-relaxed text-[#C84B31] ${
                        lang === 'hi' ? 'font-devanagari' : ''
                      }`}
                    >
                      {info.twin}
                    </span>
                  </div>

                  <div className="border-t border-[#EAE2D3] pt-3 text-xs leading-relaxed text-[#57524A]">
                    {example ? (
                      <p className="font-medium text-[#1A1918]">
                        In this sign: <span className="font-telugu text-sm">{example.equation}</span>
                      </p>
                    ) : null}
                    {info.note ? (
                      <p className={example ? 'mt-1' : ''}>{info.note}</p>
                    ) : !example ? (
                      <p>Matches directly with the {lang === 'hi' ? 'Devanagari' : 'English'} sound.</p>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep('read')}
              className="min-h-[50px] w-full border-2 border-[#1A1918] bg-[#C84B31] px-7 py-3 text-base font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 hover:bg-[#A63B24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
            >
              Read the Sign
            </button>

            <button
              type="button"
              onClick={onSkip}
              className="min-h-[44px] px-3 text-sm font-semibold text-[#57524A] transition-colors duration-150 hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
            >
              Skip
            </button>
          </div>
        </section>
      )}

      {/* STEP B: Read the Sign */}
      {step === 'read' && (
        <section className="animate-board-reveal" aria-labelledby="step-read-title">
          {newSymbols.length === 0 && (
            <p className="mb-4 text-sm text-[#1B6B63]">
              You already know every letter in this sign.
            </p>
          )}

          {/* Poster-scale Telugu signboard with optional slip-circle highlight and Listen control */}
          <div className="overflow-hidden border-2 border-[#1A1918] bg-[#FFFFFF] tin-board-shadow-strong">
            <div className={`relative flex flex-col items-center justify-center px-4 pb-10 pt-16 sm:px-6 sm:py-14 ${boardColor}`}>
              <button
                type="button"
                onClick={() => handleListen(word.telugu)}
                disabled={quiet}
                aria-label={`Listen to ${word.telugu}`}
                className={`absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-45 ${
                  word.boardTone === 'ochre'
                    ? 'border-[#1A1918]/40 bg-[#FFFFFF]/75 text-[#1A1918] hover:border-[#1A1918] focus-visible:outline-[#1A1918]'
                    : 'border-[#FFFFFF]/50 bg-[#1A1918]/20 text-[#FFFFFF] hover:border-[#FFFFFF]'
                }`}
              >
                <Volume2 className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                <span>Listen</span>
              </button>

              {hasSlips ? (
                <h1
                  id="step-read-title"
                  className="font-telugu flex max-w-full flex-wrap items-center justify-center gap-2 py-2 text-[clamp(2.25rem,10vw,5.25rem)] font-bold leading-relaxed"
                  aria-label={word.telugu}
                >
                  {wordSymbols.map((sym, idx) => {
                    const isSlipped = slipSet.has(idx);
                    return (
                      <span
                        key={`${sym}-${idx}`}
                        className={
                          isSlipped
                            ? 'inline-flex min-h-[5.25rem] min-w-[4.25rem] items-center justify-center rounded-full border-4 border-[#C84B31] bg-[#FDF1EE] px-3 py-2 text-[#1A1918] sm:min-h-[6.5rem] sm:min-w-[5.25rem] sm:px-4'
                            : 'inline-flex items-center justify-center px-0.5 py-1'
                        }
                      >
                        {sym}
                      </span>
                    );
                  })}
                </h1>
              ) : (
                <h1
                  id="step-read-title"
                  className="font-telugu max-w-full break-words py-2 text-center text-[clamp(2.25rem,10vw,5.75rem)] font-bold leading-relaxed tracking-normal"
                >
                  {word.telugu}
                </h1>
              )}
            </div>

            {/* Optional Hint strip revealing twin letters underneath */}
            {showHint && (
              <div className="border-t-2 border-[#1A1918] bg-[#FBF8F1] px-4 py-4">
                <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
                  {fullPairs.map((pair, idx) => (
                    <div key={`${pair.symbol}-${idx}`} className="flex flex-col items-center">
                      <span className="font-telugu py-0.5 text-2xl font-bold leading-relaxed text-[#1A1918]">
                        {pair.symbol}
                      </span>
                      <span
                        className={`mt-1 text-xl font-bold text-[#C84B31] ${
                          lang === 'hi' ? 'font-devanagari' : ''
                        }`}
                      >
                        {compactTwin(pair.symbol, lang)}
                      </span>
                      {!pair.exact && (
                        <span className="mt-0.5 text-[10px] font-semibold text-[#7A520B]">
                          closest
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Prompt & Hint toggle */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
            <p className="text-base font-semibold text-[#1A1918]">
              {inputMode === 'voice' ? 'Read this sign aloud' : 'What does this sign say?'}
            </p>
            <button
              type="button"
              onClick={() => setShowHint((prev) => !prev)}
              aria-expanded={showHint}
              className="flex min-h-[44px] items-center gap-1.5 border border-[#D8CFC0] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#1A1918] transition-colors duration-150 hover:border-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
            >
              {showHint ? (
                <>
                  <EyeOff className="h-4 w-4 text-[#57524A]" strokeWidth={2} aria-hidden="true" />
                  <span>Hide Hint</span>
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4 text-[#1B6B63]" strokeWidth={2} aria-hidden="true" />
                  <span>Show Hint</span>
                </>
              )}
            </button>
          </div>

          {/* Voice-first primary mode */}
          {inputMode === 'voice' && (
            <div className="mt-5">
              {voiceMessage && (
                <div
                  role={voiceState === 'wrong' ? 'alert' : 'status'}
                  className={`mb-5 flex items-center gap-3.5 border px-4 py-3 ${
                    voiceState === 'wrong'
                      ? 'border-[#C84B31] bg-[#FDF1EE]'
                      : 'border-[#D8CFC0] bg-[#FFFFFF]'
                  }`}
                >
                  <ShopkeeperAvatar className="h-10 w-10 shrink-0" />
                  <div className="text-sm text-[#1A1918]">
                    <p className="font-medium">{voiceMessage}</p>
                    {voiceState === 'wrong' && heardLabel && (
                      <p className="mt-0.5 text-xs text-[#57524A]">
                        Heard: <span className="font-telugu text-sm font-semibold text-[#1A1918]">{heardLabel}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleReadAloud}
                  disabled={voiceState === 'checking'}
                  className={`flex min-h-[54px] w-full items-center justify-center gap-2.5 border-2 border-[#1A1918] px-7 py-3 text-base font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap ${
                    voiceState === 'recording'
                      ? 'bg-[#1B6B63] hover:bg-[#14524C]'
                      : voiceState === 'checking'
                        ? 'cursor-wait border-[#D8CFC0] bg-[#7B7468]'
                        : 'bg-[#C84B31] hover:bg-[#A63B24]'
                  }`}
                >
                  {voiceState === 'recording' ? (
                    <>
                      <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>Stop</span>
                    </>
                  ) : voiceState === 'checking' ? (
                    <span>Checking reading...</span>
                  ) : (
                    <>
                      <Mic className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
                      <span>{voiceState === 'wrong' || voiceState === 'quiet' ? 'Try again' : 'Read aloud'}</span>
                    </>
                  )}
                </button>

                {voiceState === 'recording' && (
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

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAE2D3] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    recorderRef.current?.cancel();
                    setVoiceState('idle');
                    setInputMode('tap');
                  }}
                  className="min-h-[44px] text-sm font-semibold text-[#1A1918] underline decoration-[#D8CFC0] underline-offset-4 hover:text-[#C84B31] hover:decoration-[#C84B31] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                >
                  No mic? Choose the meaning
                </button>

                <div className="flex flex-wrap items-center gap-3">
                  {newSymbols.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setStep('symbols')}
                      className="min-h-[44px] px-2 text-sm font-medium text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                    >
                      Review Letters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSkip}
                    className="min-h-[44px] px-3 text-sm font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                  >
                    Skip
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4-choice tap fallback mode */}
          {inputMode === 'tap' && (
            <>
              {voiceMessage && voiceState === 'unavailable' && (
                <p className="mt-3 text-xs font-medium text-[#57524A]">
                  {voiceMessage}
                </p>
              )}

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Possible sign readings">
                {choices.map((option) => {
                  const isSelected = selectedOption === option.value;
                  const isPreviouslyWrong = wrongAttempts.includes(option.value);

                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        setSelectedOption(option.value);
                        if (feedback === 'wrong') setFeedback('idle');
                      }}
                      className={`flex min-h-[56px] items-center justify-between border-2 px-5 py-3 text-left text-base font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] ${
                        isSelected
                          ? 'border-[#1B6B63] bg-[#FFFFFF] text-[#1A1918] tin-board-shadow-strong'
                          : isPreviouslyWrong
                            ? 'border-[#D8CFC0] bg-[#EFE9DD] text-[#6B645A]'
                            : 'border-[#D8CFC0] bg-[#FFFFFF] text-[#1A1918] hover:border-[#1A1918]'
                      }`}
                    >
                      <span>{option.value}</span>
                      {isPreviouslyWrong && !isSelected && (
                        <span className="text-xs font-medium text-[#A63B24]">Not this one</span>
                      )}
                      {isSelected && (
                        <span className="text-xs font-semibold text-[#1B6B63]">Selected</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {feedback === 'wrong' && (
                <p
                  role="alert"
                  className="mt-4 border border-[#C84B31] bg-[#FDF1EE] px-4 py-2.5 text-sm font-medium text-[#8C2B17]"
                >
                  Not quite. Check the hint to compare the letters, then try another reading.
                </p>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handleCheckReading}
                  disabled={!selectedOption}
                  className={`min-h-[50px] w-full border-2 border-[#1A1918] px-7 py-3 text-base font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap ${
                    selectedOption
                      ? 'bg-[#C84B31] text-[#FFFFFF] tin-board-shadow-strong hover:bg-[#A63B24]'
                      : 'cursor-not-allowed border-[#D8CFC0] bg-[#E5DDD0] text-[#787166]'
                  }`}
                >
                  Check Reading
                </button>

                <div className="flex flex-wrap items-center gap-4">
                  {micSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceState('idle');
                        setVoiceMessage('');
                        setInputMode('voice');
                      }}
                      className="min-h-[44px] px-2 text-sm font-semibold text-[#1B6B63] hover:text-[#14524C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                    >
                      Use mic instead
                    </button>
                  )}
                  {newSymbols.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setStep('symbols')}
                      className="min-h-[44px] px-2 text-sm font-medium text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                    >
                      Review Letters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSkip}
                    className="min-h-[44px] px-3 text-sm font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                  >
                    Skip
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* STEP C: Shutter Opens */}
      {step === 'open' && (
        <section className="animate-board-reveal" aria-labelledby="step-open-title">
          <div className="overflow-hidden border-2 border-[#1A1918] bg-[#FFFFFF] tin-board-shadow-strong">
            <div className={`flex flex-col items-center justify-center border-b-2 border-[#1A1918] px-4 py-6 sm:px-6 ${boardColor}`}>
              <p className="max-w-full break-words py-1 text-center font-telugu text-[clamp(2.25rem,9vw,3.75rem)] font-bold leading-relaxed">
                {word.telugu}
              </p>
            </div>

            <div className="relative h-52 w-full overflow-hidden border-b border-[#D8CFC0] bg-[#EFE7D8] sm:h-64">
              {word.artId ? (
                <ShopArt id={word.artId} className="h-full w-full" />
              ) : (
                <CustomSignArt
                  source={word.customSource ?? 'photo'}
                  telugu={word.telugu}
                  className="h-full w-full"
                />
              )}
              <div
                aria-hidden="true"
                className="shutter-slats animate-shutter-open pointer-events-none absolute inset-0 flex flex-col justify-end border-b-4 border-[#1A1918] pb-3"
              >
                <div className="mx-auto h-2 w-16 border border-[#7E7668] bg-[#B4AB9B]" />
              </div>
            </div>

            <div className="px-6 py-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center border border-[#1B6B63] bg-[#1B6B63] text-[#FFFFFF]">
                    <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <h1 id="step-open-title" className="text-2xl font-bold tracking-tight text-[#1A1918]">
                    {word.english}
                  </h1>
                  <span aria-hidden="true" className="text-[#57524A]">·</span>
                  <span className="font-devanagari text-xl font-semibold text-[#1B6B63]">
                    {word.hindi}
                  </span>
                </div>
                <span className="text-xs font-medium text-[#57524A]">
                  {completedAloud ? 'Read aloud · Saved' : 'Saved to your street'}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap gap-3 border-t border-[#EAE2D3] pt-4">
                {fullPairs.map((pair, idx) => (
                  <div
                    key={`${pair.symbol}-${idx}`}
                    className="flex items-baseline gap-2 border border-[#D8CFC0] bg-[#F7F3EB] px-3 py-1.5"
                  >
                    <span className="font-telugu py-0.5 text-xl font-bold leading-relaxed text-[#1A1918]">
                      {pair.symbol}
                    </span>
                    <span
                      className={`text-lg font-bold text-[#C84B31] ${
                        lang === 'hi' ? 'font-devanagari' : ''
                      }`}
                    >
                      {compactTwin(pair.symbol, lang)}
                    </span>
                    {!pair.exact && (
                      <span className="text-[10px] font-semibold text-[#7A520B]">
                        closest
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToStreet}
              className="min-h-[50px] w-full border-2 border-[#1A1918] bg-[#C84B31] px-7 py-3 text-base font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 hover:bg-[#A63B24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
            >
              Back to Street
            </button>

            {nextUnreadWord && nextUnreadWord.id !== word.id && (
              <button
                type="button"
                onClick={() => onOpenWord(nextUnreadWord)}
                className="min-h-[44px] border border-[#1A1918] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#1A1918] transition-colors duration-150 hover:bg-[#F7F3EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
              >
                Next: {nextUnreadWord.english}
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

import { useMemo, useState } from 'react';
import { UNSEEN_SIGNS } from '../data/unseen';
import { getChoicesForSign } from '../engine/lessons';
import { playShutterOpenChime } from '../engine/sound';

export type ChallengeMode = 'before' | 'after';

interface ChallengeViewProps {
  mode: ChallengeMode;
  quiet: boolean;
  onFinish: (mode: ChallengeMode, rightIds: string[]) => void;
  onSkipToStreet: () => void;
}

export function ChallengeView({
  mode,
  quiet,
  onFinish,
  onSkipToStreet,
}: ChallengeViewProps) {
  const [stage, setStage] = useState<'intro' | 'quiz' | 'beforeDone'>(
    mode === 'before' ? 'intro' : 'quiz'
  );
  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [beforeScore, setBeforeScore] = useState<number>(0);

  const currentSign = UNSEEN_SIGNS[index];
  const choices = useMemo(() => getChoicesForSign(currentSign), [currentSign]);

  const handleAdvance = () => {
    if (!selectedOption) return;
    const isCorrect = choices.some((c) => c.value === selectedOption && c.isCorrect);
    const nextAnswers = { ...answers, [currentSign.id]: isCorrect };
    setAnswers(nextAnswers);
    setSelectedOption(null);

    if (index + 1 < UNSEEN_SIGNS.length) {
      setIndex((prev) => prev + 1);
      return;
    }

    const rightIds = UNSEEN_SIGNS.filter((sign) => nextAnswers[sign.id]).map((sign) => sign.id);
    if (mode === 'before') {
      setBeforeScore(rightIds.length);
      setStage('beforeDone');
      onFinish('before', rightIds);
    } else {
      playShutterOpenChime(quiet);
      onFinish('after', rightIds);
    }
  };

  if (stage === 'intro') {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 lg:py-14">
        <section className="animate-board-reveal" aria-labelledby="pretest-heading">
          <h1
            id="pretest-heading"
            className="max-w-2xl text-[clamp(1.9rem,4vw,2.75rem)] font-bold leading-[1.14] tracking-tight text-[#1A1918] [text-wrap:balance]"
          >
            Six signs you have never been taught
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#57524A] sm:text-base">
            See what you recognize right now before any lessons. Answers stay hidden until you come back to this shop later.
          </p>

          {/* Preview grid of the 6 untaught Telugu signs */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {UNSEEN_SIGNS.map((sign, idx) => {
              const tone =
                idx % 3 === 0
                  ? 'bg-[#1B6B63] text-[#FFFFFF]'
                  : idx % 3 === 1
                    ? 'bg-[#C88A1E] text-[#1A1918]'
                    : 'bg-[#2F4245] text-[#FFFFFF]';

              return (
                <div
                  key={sign.id}
                  className={`flex min-h-[104px] items-center justify-center border-2 border-[#1A1918] px-4 py-5 tin-board-shadow ${tone}`}
                >
                  <span className="max-w-full break-words py-1 text-center font-telugu text-3xl font-bold leading-relaxed sm:text-5xl">
                    {sign.telugu}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setStage('quiz')}
              className="min-h-[50px] w-full border-2 border-[#1A1918] bg-[#C84B31] px-7 py-3 text-base font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 hover:bg-[#A63B24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
            >
              Let me try them
            </button>
            <button
              type="button"
              onClick={onSkipToStreet}
              className="min-h-[50px] w-full border border-[#1A1918] bg-[#FFFFFF] px-6 py-3 text-sm font-semibold text-[#1A1918] transition-colors duration-150 hover:bg-[#F7F3EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
            >
              Not yet, teach me
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (stage === 'beforeDone') {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <section className="animate-board-reveal border-2 border-[#1A1918] bg-[#FFFFFF] p-7 tin-board-shadow-strong sm:p-10">
          <h1 className="text-2xl font-bold tracking-tight text-[#1A1918] sm:text-3xl">
            Starting score saved
          </h1>
          <p className="mt-4 text-5xl font-bold tracking-tight text-[#1B6B63] tabular-nums">
            {beforeScore} of {UNSEEN_SIGNS.length}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#57524A]">
            The right answers stay tucked away until you unlock the ? ? ? shop on the street. Random guessing averages 1.5 of 6.
          </p>
          <div className="mt-8">
            <button
              type="button"
              onClick={onSkipToStreet}
              className="min-h-[50px] w-full border-2 border-[#1A1918] bg-[#C84B31] px-7 py-3 text-base font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 hover:bg-[#A63B24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
            >
              Walk the Street
            </button>
          </div>
        </section>
      </main>
    );
  }

  const isLast = index === UNSEEN_SIGNS.length - 1;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-[#D8CFC0] pb-3 text-xs text-[#57524A]">
        <span className="font-semibold text-[#1A1918]">
          {mode === 'before' ? 'Before check' : '? ? ? shop check'}
        </span>
        <span className="tabular-nums">
          Sign {index + 1} of {UNSEEN_SIGNS.length}
        </span>
      </div>

      <section className="animate-board-reveal" aria-labelledby="challenge-sign-title">
        {/* Signboard */}
        <div className="overflow-hidden border-2 border-[#1A1918] bg-[#2F4245] text-[#FFFFFF] tin-board-shadow-strong">
          <div className="flex flex-col items-center justify-center px-6 py-11 sm:py-14">
            <h1
              id="challenge-sign-title"
              className="max-w-full break-words py-2 text-center font-telugu text-[clamp(2.5rem,10vw,5.5rem)] font-bold leading-relaxed"
            >
              {currentSign.telugu}
            </h1>
          </div>
        </div>

        <p className="mt-7 text-base font-semibold text-[#1A1918]">
          What does this sign say?
        </p>
        <p className="mt-1 text-xs text-[#57524A]">
          No hints on the untaught check. Results appear once all six are done.
        </p>

        <div
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          role="radiogroup"
          aria-label="Possible sign readings"
        >
          {choices.map((option) => {
            const isSelected = selectedOption === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedOption(option.value)}
                className={`flex min-h-[56px] items-center justify-between border-2 px-5 py-3 text-left text-base font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] ${
                  isSelected
                    ? 'border-[#1B6B63] bg-[#FFFFFF] text-[#1A1918] tin-board-shadow-strong'
                    : 'border-[#D8CFC0] bg-[#FFFFFF] text-[#1A1918] hover:border-[#1A1918]'
                }`}
              >
                <span>{option.value}</span>
                {isSelected && (
                  <span className="text-xs font-semibold text-[#1B6B63]">Selected</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleAdvance}
            disabled={!selectedOption}
            className={`min-h-[50px] w-full border-2 border-[#1A1918] px-7 py-3 text-base font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap ${
              selectedOption
                ? 'bg-[#C84B31] text-[#FFFFFF] tin-board-shadow-strong hover:bg-[#A63B24]'
                : 'cursor-not-allowed border-[#D8CFC0] bg-[#E5DDD0] text-[#787166]'
            }`}
          >
            {isLast ? 'See Result' : 'Next Sign'}
          </button>

          {mode === 'before' && (
            <button
              type="button"
              onClick={onSkipToStreet}
              className="min-h-[44px] px-3 text-sm font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
            >
              Skip to Street
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

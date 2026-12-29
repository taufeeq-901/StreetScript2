import { useState } from 'react';
import { Camera, Lock, Mic } from 'lucide-react';
import type { StreetWord } from '../data/words';
import {
  getDuePractice,
  getKnownSymbols,
  getShopkeeperLine,
  getSignsRemainingForUnseen,
  orderLessons,
  unseenAfter,
} from '../engine/lessons';
import type { KnownLang } from '../engine/scriptRules';
import { getDoneIds, isSignDone, type CustomSign, type StreetProgress } from '../engine/storage';
import { MysteryShopArt, ShopArt, ShopkeeperAvatar, ShopkeeperCelebrating } from './ShopArt';
import { canUse3DStreet, Street3D } from './Street3D';

const VIEW_MODE_KEY = 'streetscript-view-mode';

interface StreetViewProps {
  lang: KnownLang;
  progress: StreetProgress;
  onOpenWord: (word: StreetWord, isPractice?: boolean) => void;
  onOpenCustom: (custom: CustomSign) => void;
  onOpenPhoto: () => void;
  onOpenSay: () => void;
  onOpenChallenge: () => void;
  onOpenResult: () => void;
  onDismissPractice: () => void;
  onChangeLanguage: () => void;
  onResetProgress: () => void;
}

const BOARD_HEADER_COLORS: Record<StreetWord['boardTone'], string> = {
  teal: 'bg-[#1B6B63] text-[#FFFFFF]',
  vermilion: 'bg-[#C84B31] text-[#FFFFFF]',
  ochre: 'bg-[#C88A1E] text-[#1A1918]',
  slate: 'bg-[#2F4245] text-[#FFFFFF]',
};

export function StreetView({
  lang,
  progress,
  onOpenWord,
  onOpenCustom,
  onOpenPhoto,
  onOpenSay,
  onOpenChallenge,
  onOpenResult,
  onDismissPractice,
  onChangeLanguage,
  onResetProgress,
}: StreetViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [dismissedFinale, setDismissedFinale] = useState(false);
  const [supports3D, setSupports3D] = useState<boolean>(() => canUse3DStreet());
  const [viewMode, setViewMode] = useState<'2d' | '3d'>(() => {
    if (!canUse3DStreet()) return '2d';
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_KEY);
      if (saved === '3d' || saved === '2d') return saved;
    } catch {
      // Ignore storage access errors
    }
    return '3d';
  });

  const handleSetViewMode = (mode: '2d' | '3d') => {
    if (mode === '3d' && !supports3D) return;
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  };

  const handleWebGLFailed = () => {
    setSupports3D(false);
    setViewMode('2d');
  };

  const lessons = orderLessons();
  const doneIds = getDoneIds(progress.done);
  const builtInDoneCount = lessons.filter((item) => Boolean(progress.done[item.word.id])).length;
  const allBuiltInDone = builtInDoneCount >= lessons.length;
  const customList = Object.values(progress.custom).sort((a, b) => b.createdAt - a.createdAt);
  const knownSymbols = getKnownSymbols(doneIds);
  const nextUnread = lessons.find((item) => !isSignDone(progress.done, item.word.id))?.word ?? null;

  const unlockThreshold = unseenAfter(lessons) ?? lessons.length;
  const signsToGo = getSignsRemainingForUnseen(doneIds, lessons);
  const challengeUnlocked = signsToGo === 0;
  const hasAfterCheck = Boolean(progress.checks.after);
  const duePractice = getDuePractice(progress, lessons);

  const shopkeeperText = getShopkeeperLine(
    doneIds.length,
    lessons.length,
    nextUnread,
    challengeUnlocked,
    hasAfterCheck
  );

  const renderChallengeCard = () => {
    const afterScore = progress.checks.after?.right.length;
    const isHighlight = challengeUnlocked && !hasAfterCheck;

    return (
      <article
        key="mystery-shop"
        className={`flex flex-col overflow-hidden border-2 bg-[#FFFFFF] transition-colors duration-150 ${
          isHighlight
            ? 'border-[#1A1918] tin-board-shadow-strong'
            : challengeUnlocked
              ? 'border-[#1B6B63]/70 tin-board-shadow'
              : 'border-[#CFC7B8]'
        }`}
      >
        <div
          className={`relative flex items-center justify-center border-b-2 border-[#1A1918] px-4 py-5 ${
            challengeUnlocked ? 'bg-[#2F4245] text-[#FFFFFF]' : 'bg-[#7B7468] text-[#F7F3EB]'
          }`}
        >
          <span className="absolute left-3 top-2 text-[11px] font-semibold tracking-wide opacity-85">
            Challenge
          </span>
          <p className="text-[2.35rem] font-bold leading-none tracking-[0.18em]">
            ? ? ?
          </p>
        </div>

        <div className="relative h-36 w-full overflow-hidden border-b border-[#D8CFC0] bg-[#EFE7D8]">
          <MysteryShopArt unlocked={challengeUnlocked} className="h-full w-full" />
        </div>

        <div className="flex flex-1 items-center justify-between gap-3 px-4 py-3.5">
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-[#1A1918]">
              Six untaught signs
            </p>
            <p className="mt-0.5 text-xs text-[#57524A] tabular-nums">
              {!challengeUnlocked ? (
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                  <span>
                    {signsToGo === 1 ? '1 sign to go' : `${signsToGo} signs to go`}
                  </span>
                </span>
              ) : hasAfterCheck ? (
                <span>
                  Last score: {afterScore} of 6
                  {progress.checks.before ? ` · Before: ${progress.checks.before.right.length}/6` : ''}
                </span>
              ) : (
                <span>Ready. Test what you can read</span>
              )}
            </p>
          </div>

          {!challengeUnlocked ? (
            <span className="shrink-0 text-xs font-semibold text-[#6B645A] whitespace-nowrap">
              Locked
            </span>
          ) : hasAfterCheck ? (
            <button
              type="button"
              onClick={onOpenResult}
              className="min-h-[44px] shrink-0 border border-[#1A1918] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#1A1918] transition-colors duration-150 hover:bg-[#F7F3EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
            >
              See Result
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenChallenge}
              className="min-h-[44px] shrink-0 border-2 border-[#1A1918] bg-[#1B6B63] px-3.5 text-xs font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#14524C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
            >
              Try 6 Signs
            </button>
          )}
        </div>
      </article>
    );
  };

  if (viewMode === '3d' && supports3D) {
    return (
      <Street3D
        lang={lang}
        progress={progress}
        completedCount={builtInDoneCount}
        onOpenWord={onOpenWord}
        onOpenCustom={onOpenCustom}
        onOpenPhoto={onOpenPhoto}
        onOpenSay={onOpenSay}
        onOpenChallenge={onOpenChallenge}
        onOpenResult={onOpenResult}
        onDismissPractice={onDismissPractice}
        onSwitchTo2D={() => handleSetViewMode('2d')}
        onWebGLFailed={handleWebGLFailed}
      />
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pt-8">
      {/* Street header + shopkeeper note */}
      <section className="flex flex-col gap-6 border-b border-[#D8CFC0] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[clamp(1.75rem,3vw,2.4rem)] font-bold leading-tight tracking-tight text-[#1A1918]">
              The Street
            </h1>
            {supports3D && (
              <button
                type="button"
                onClick={() => handleSetViewMode('3d')}
                aria-label="Switch to 3D street view"
                className="min-h-[44px] px-2 text-xs font-medium text-[#57524A] underline decoration-[#D8CFC0] underline-offset-4 transition-colors duration-150 hover:text-[#1B6B63] hover:decoration-[#1B6B63] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
              >
                3D street
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#57524A] tabular-nums">
            <span>
              {doneIds.length} of {lessons.length} signs read
            </span>
            <span aria-hidden="true">·</span>
            <span>{knownSymbols.size} symbols known</span>
            <span aria-hidden="true">·</span>
            <span>From {lang === 'hi' ? 'Hindi' : 'English'}</span>
            {progress.checks.before && !hasAfterCheck && (
              <>
                <span aria-hidden="true">·</span>
                <span>Before: {progress.checks.before.right.length}/6</span>
              </>
            )}
          </div>
        </div>

        {/* Friendly shopkeeper figure with calm one-line reaction */}
        <div className="flex max-w-xl items-center gap-3.5 border border-[#D8CFC0] bg-[#FFFFFF] px-4 py-3 tin-board-shadow">
          <ShopkeeperAvatar className="h-11 w-11 shrink-0" />
          <p className="text-sm leading-snug text-[#1A1918]">
            {shopkeeperText}
          </p>
        </div>
      </section>

      {/* Charminar Reached 12/12 completion banner & cheering shopkeeper */}
      {allBuiltInDone && (
        <section
          aria-label="Charminar reached completion status"
          className="mt-6 flex flex-col gap-4 border-2 border-[#1A1918] bg-[#FDF6E7] px-5 py-4 tin-board-shadow-strong"
        >
          <div className="inline-flex w-fit items-center border-2 border-[#1A1918] bg-[#FFFFFF] px-3 py-1 text-xs font-bold tracking-tight text-[#1A1918] tabular-nums">
            12 / 12 Signs Read · Charminar Reached!
          </div>

          {!dismissedFinale && (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <ShopkeeperCelebrating className="h-20 w-20 shrink-0" />
                <div className="border-2 border-[#1A1918] bg-[#FFFFFF] px-4 py-3">
                  <p className="text-sm font-bold leading-snug text-[#1A1918] sm:text-base">
                    Yayyy! You did it. Now you can read all these signs!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissedFinale(true)}
                aria-label="Close celebration and keep exploring"
                className="min-h-[44px] shrink-0 border border-[#1A1918] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#1A1918] transition-colors duration-150 hover:bg-[#F7F3EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
              >
                Keep exploring
              </button>
            </div>
          )}
        </section>
      )}

      {/* Non-blocking Quick Practice card (never replaces the primary next-sign CTA) */}
      {duePractice && (
        <section
          aria-label="Optional quick practice"
          className="mt-6 flex flex-col justify-between gap-4 border border-[#C88A1E] bg-[#FDF6E7] px-5 py-4 sm:flex-row sm:items-center"
        >
          <div>
            <p className="text-sm font-bold text-[#1A1918]">
              Quick practice: spot{' '}
              <span className="font-telugu text-base">{duePractice.symbols.join(' · ')}</span> on another sign
            </p>
            <p className="mt-0.5 text-xs text-[#57524A]">
              Optional warm-up on <span className="font-telugu text-sm font-semibold text-[#1A1918]">{duePractice.word.telugu}</span>. Your next street sign stays open.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenWord(duePractice.word, true)}
              className="min-h-[44px] border border-[#1A1918] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#1A1918] transition-colors duration-150 hover:bg-[#F7F3EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
            >
              Practice {duePractice.word.english}
            </button>
            <button
              type="button"
              onClick={onDismissPractice}
              className="min-h-[44px] px-3 text-xs font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
            >
              Later
            </button>
          </div>
        </section>
      )}

      {/* Scrollable Hyderabad street grid with ? ? ? shop inserted at unseenAfter() */}
      <section
        aria-label="Hyderabad street signs"
        className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        {lessons.flatMap((lesson, idx) => {
          const { word } = lesson;
          const doneRecord = progress.done[word.id];
          const isRead = Boolean(doneRecord);
          const isRecommended = nextUnread?.id === word.id;
          const boardColor = BOARD_HEADER_COLORS[word.boardTone];
          const orderNum = String(idx + 1).padStart(2, '0');

          const card = (
            <article
              key={word.id}
              className={`flex flex-col overflow-hidden border-2 bg-[#FFFFFF] transition-colors duration-150 ${
                isRecommended
                  ? 'border-[#1A1918] tin-board-shadow-strong'
                  : isRead
                    ? 'border-[#1B6B63]/60 tin-board-shadow'
                    : 'border-[#D8CFC0] hover:border-[#1A1918]'
              }`}
            >
              <div className={`relative flex items-center justify-center border-b-2 border-[#1A1918] px-4 py-5 ${boardColor}`}>
                <span
                  className={`absolute left-3 top-2 text-[11px] font-semibold tabular-nums opacity-80 ${
                    word.boardTone === 'ochre' ? 'text-[#1A1918]' : 'text-[#FFFFFF]'
                  }`}
                >
                  {orderNum}
                </span>
                <p className="max-w-full break-words py-2 text-center font-telugu text-[clamp(2.25rem,9vw,2.75rem)] font-bold leading-relaxed tracking-normal">
                  {word.telugu}
                </p>
              </div>

              <div className="relative h-36 w-full overflow-hidden border-b border-[#D8CFC0] bg-[#EFE7D8]">
                {isRead ? (
                  <ShopArt id={word.id} className="h-full w-full" />
                ) : (
                  <div className="shutter-slats flex h-full w-full flex-col items-center justify-end pb-3">
                    <div className="h-1.5 w-14 border border-[#7E7668] bg-[#B4AB9B]" aria-hidden="true" />
                    <div className="mt-2 h-2 w-full border-t border-[#9B9283] bg-[#C8BFB0]" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="flex flex-1 items-center justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  {isRead ? (
                    <>
                      <p className="truncate text-base font-bold text-[#1A1918]">
                        {word.english}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#57524A]">
                        {lang === 'hi' ? (
                          <>
                            <span className="font-devanagari text-sm text-[#1B6B63]">
                              {word.hindi}
                            </span>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{doneRecord?.aloud ? 'Read aloud' : 'Read'}</span>
                          </>
                        ) : (
                          <span>
                            {word.streetNote} · {doneRecord?.aloud ? 'Read aloud' : 'Read'}
                          </span>
                        )}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="truncate text-sm font-semibold text-[#1A1918]">
                        {word.streetNote}
                      </p>
                      <p className="mt-0.5 text-xs text-[#57524A]">
                        Shutter closed
                      </p>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenWord(word, false)}
                  className={`min-h-[44px] shrink-0 px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap ${
                    isRecommended
                      ? 'border-2 border-[#1A1918] bg-[#C84B31] text-[#FFFFFF] hover:bg-[#A63B24]'
                      : isRead
                        ? 'border border-[#D8CFC0] bg-[#F7F3EB] text-[#1A1918] hover:border-[#1A1918]'
                        : 'border border-[#1A1918] bg-[#FFFFFF] text-[#1A1918] hover:bg-[#F7F3EB]'
                  }`}
                >
                  {isRecommended ? word.actionLabel : isRead ? 'Review' : 'Open'}
                </button>
              </div>
            </article>
          );

          if (idx + 1 === unlockThreshold) {
            return [card, renderChallengeCard()];
          }
          return [card];
        })}
      </section>

      {/* Your own street: Scan a photo or say your own name */}
      <section
        aria-labelledby="own-street-heading"
        className="mt-12 border-t-2 border-[#1A1918] pt-8"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 id="own-street-heading" className="text-xl font-bold tracking-tight text-[#1A1918]">
            Your own street
          </h2>
          <p className="text-xs text-[#57524A]">
            Uses the same letter-by-letter lesson engine
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={onOpenPhoto}
            className="flex min-h-[82px] items-center gap-4 border-2 border-[#1A1918] bg-[#FFFFFF] px-5 py-4 text-left tin-board-shadow transition-colors duration-150 hover:border-[#1B6B63] hover:bg-[#F2F7F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#1B6B63] bg-[#E8F1F0] text-[#1B6B63]">
              <Camera className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-base font-bold text-[#1A1918]">
                Scan a street sign
              </span>
              <span className="mt-0.5 block text-xs text-[#57524A]">
                Photograph a real Telugu board nearby
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSay}
            className="flex min-h-[82px] items-center gap-4 border-2 border-[#1A1918] bg-[#FFFFFF] px-5 py-4 text-left tin-board-shadow transition-colors duration-150 hover:border-[#C84B31] hover:bg-[#FDF1EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#C84B31] bg-[#FDF1EE] text-[#C84B31]">
              <Mic className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-base font-bold text-[#1A1918]">
                Read your own name
              </span>
              <span className="mt-0.5 block text-xs text-[#57524A]">
                Say or type a name to spell it in Telugu
              </span>
            </span>
          </button>
        </div>

        {customList.length > 0 && (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {customList.map((item) => {
              const doneRec = progress.done[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenCustom(item)}
                  className="flex min-h-[56px] items-center justify-between gap-3 border border-[#D8CFC0] bg-[#FFFFFF] px-4 py-3 text-left transition-colors duration-150 hover:border-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
                >
                  <div className="min-w-0">
                    <p className="max-w-full break-words py-0.5 font-telugu text-xl font-bold leading-relaxed text-[#1A1918]">
                      {item.telugu}
                    </p>
                    <p className="truncate text-xs text-[#57524A]">
                      {item.english} · {item.source === 'photo' ? 'Scanned sign' : 'Your word'}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#1B6B63]">
                    {doneRec ? (doneRec.aloud ? 'Read aloud' : 'Read') : 'Open'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Quiet bottom utility actions */}
      <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#D8CFC0] pt-6 text-sm text-[#57524A]">
        <button
          type="button"
          onClick={onChangeLanguage}
          className="min-h-[44px] font-semibold text-[#1A1918] underline decoration-[#D8CFC0] underline-offset-4 transition-colors duration-150 hover:text-[#C84B31] hover:decoration-[#C84B31] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
        >
          Change known language ({lang === 'hi' ? 'Hindi' : 'English'})
        </button>

        {confirmReset ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#1A1918]">Reset all progress?</span>
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setDismissedFinale(false);
                setConfirmReset(false);
              }}
              className="min-h-[44px] border border-[#C84B31] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#C84B31] transition-colors duration-150 hover:bg-[#C84B31] hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[44px] px-3 text-xs font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[44px] px-2 text-xs font-medium text-[#57524A] underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:text-[#1A1918] hover:decoration-[#D8CFC0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
          >
            Start over
          </button>
        )}
      </footer>
    </main>
  );
}

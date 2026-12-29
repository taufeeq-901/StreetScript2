/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BringYourOwn } from './components/BringYourOwn';
import { ChallengeView, type ChallengeMode } from './components/ChallengeView';
import { LanguagePicker } from './components/LanguagePicker';
import { LessonView } from './components/LessonView';
import { ResultCard } from './components/ResultCard';
import { StreetView } from './components/StreetView';
import { TopBar } from './components/TopBar';
import { UNSEEN_SIGNS } from './data/unseen';
import { WORDS_BY_ID, type LessonWord, type StreetWord } from './data/words';
import {
  clearWeakOnSignRead,
  orderLessons,
  recordWeakForSign,
  recordWeakSymbols,
} from './engine/lessons';
import type { KnownLang } from './engine/scriptRules';
import {
  clearProgress,
  getDoneIds,
  isSignDone,
  loadProgress,
  saveProgress,
  type CustomSign,
  type StreetProgress,
} from './engine/storage';

type RouteState =
  | { screen: 'pick' }
  | { screen: 'pretest' }
  | { screen: 'street' }
  | { screen: 'lesson'; wordId: string; isPractice?: boolean }
  | { screen: 'custom'; customId: string }
  | { screen: 'photo' }
  | { screen: 'say' }
  | { screen: 'challenge' }
  | { screen: 'result' };

function routeToHash(route: RouteState): string {
  if (route.screen === 'pretest') return '#before';
  if (route.screen === 'street') return '#street';
  if (route.screen === 'photo') return '#photo';
  if (route.screen === 'say') return '#say';
  if (route.screen === 'challenge') return '#challenge';
  if (route.screen === 'result') return '#result';
  if (route.screen === 'custom') return `#custom/${encodeURIComponent(route.customId)}`;
  if (route.screen === 'lesson') {
    return route.isPractice
      ? `#practice/${encodeURIComponent(route.wordId)}`
      : `#lesson/${encodeURIComponent(route.wordId)}`;
  }
  return '#start';
}

function parseInitialRoute(progress: StreetProgress): RouteState {
  const hash = window.location.hash;
  if (progress.lang) {
    if (hash.startsWith('#lesson/')) {
      const wordId = decodeURIComponent(hash.slice('#lesson/'.length));
      if (WORDS_BY_ID[wordId]) {
        return { screen: 'lesson', wordId, isPractice: false };
      }
    }
    if (hash.startsWith('#practice/')) {
      const wordId = decodeURIComponent(hash.slice('#practice/'.length));
      if (WORDS_BY_ID[wordId]) {
        return { screen: 'lesson', wordId, isPractice: true };
      }
    }
    if (hash.startsWith('#custom/')) {
      const customId = decodeURIComponent(hash.slice('#custom/'.length));
      if (progress.custom[customId]) {
        return { screen: 'custom', customId };
      }
    }
    if (hash === '#photo') return { screen: 'photo' };
    if (hash === '#say') return { screen: 'say' };
    if (hash === '#before') return { screen: 'pretest' };
    if (hash === '#challenge') return { screen: 'challenge' };
    if (hash === '#result' && progress.checks.after) return { screen: 'result' };
    if (hash === '#start') return { screen: 'pick' };
    return { screen: 'street' };
  }
  return { screen: 'pick' };
}

function toLessonWord(word: StreetWord): LessonWord {
  return {
    id: word.id,
    telugu: word.telugu,
    english: word.english,
    hindi: word.hindi,
    distractors: word.distractors,
    boardTone: word.boardTone,
    streetNote: word.streetNote,
    artId: word.id,
  };
}

function customToLessonWord(custom: CustomSign): LessonWord {
  return {
    id: custom.id,
    telugu: custom.telugu,
    english: custom.english,
    hindi: custom.hindi,
    distractors: custom.distractors,
    boardTone: custom.source === 'photo' ? 'teal' : 'slate',
    streetNote: custom.source === 'photo' ? 'Scanned street sign' : 'Your own word',
    customSource: custom.source,
  };
}

export default function App() {
  const [progress, setProgress] = useState<StreetProgress>(() => loadProgress());
  const [route, setRoute] = useState<RouteState>(() => parseInitialRoute(loadProgress()));

  useEffect(() => {
    window.history.replaceState(route, '', routeToHash(route));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as RouteState | null;
      if (state && typeof state.screen === 'string') {
        const latest = loadProgress();
        if (state.screen === 'lesson' && !WORDS_BY_ID[state.wordId]) {
          setRoute({ screen: 'street' });
          return;
        }
        if (state.screen === 'custom' && !latest.custom[state.customId]) {
          setRoute({ screen: 'street' });
          return;
        }
        setRoute(state);
        return;
      }
      setRoute(parseInitialRoute(loadProgress()));
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: RouteState) => {
    setRoute(next);
    window.history.pushState(next, '', routeToHash(next));
    window.scrollTo({ top: 0 });
  }, []);

  const updateProgress = useCallback((updater: (prev: StreetProgress) => StreetProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const lessons = useMemo(() => orderLessons(), []);
  const doneIds = useMemo(() => getDoneIds(progress.done), [progress.done]);

  const activeLessonWord: LessonWord | null = useMemo(() => {
    if (route.screen === 'lesson') {
      const found = WORDS_BY_ID[route.wordId];
      return found ? toLessonWord(found) : null;
    }
    if (route.screen === 'custom') {
      const custom = progress.custom[route.customId];
      return custom ? customToLessonWord(custom) : null;
    }
    return null;
  }, [route, progress.custom]);

  const nextUnreadWord: StreetWord | null = useMemo(() => {
    const excludeId = activeLessonWord?.id;
    return (
      lessons.find(
        (item) => !isSignDone(progress.done, item.word.id) && item.word.id !== excludeId
      )?.word ?? null
    );
  }, [lessons, progress.done, activeLessonWord?.id]);

  const handleStart = (lang: KnownLang) => {
    updateProgress((prev) => ({ ...prev, lang }));
    if (!progress.checks.before && progress.reads === 0) {
      navigate({ screen: 'pretest' });
    } else {
      navigate({ screen: 'street' });
    }
  };

  const handleOpenWord = (word: StreetWord, isPractice = false) => {
    navigate({ screen: 'lesson', wordId: word.id, isPractice });
  };

  const handleSelectCustomLesson = (custom: CustomSign) => {
    updateProgress((prev) => ({
      ...prev,
      custom: {
        ...prev.custom,
        [custom.id]: custom,
      },
    }));
    navigate({ screen: 'custom', customId: custom.id });
  };

  const handleMissWord = (word: LessonWord) => {
    updateProgress((prev) => ({
      ...prev,
      weak: recordWeakForSign(prev.weak, word.id, word.telugu, prev.reads, 1),
    }));
  };

  const handleSlipSymbols = (word: LessonWord, slippedSymbols: string[]) => {
    updateProgress((prev) => ({
      ...prev,
      weak: recordWeakSymbols(prev.weak, word.id, slippedSymbols, prev.reads, 2),
    }));
  };

  const handleCompleteWord = (wordId: string, isPractice: boolean, aloud: boolean) => {
    const builtIn = WORDS_BY_ID[wordId];
    updateProgress((prev) => {
      const custom = prev.custom[wordId];
      const telugu = builtIn?.telugu ?? custom?.telugu ?? '';
      const existing = prev.done[wordId];
      const alreadyDone = Boolean(existing);
      const nextReads = alreadyDone ? prev.reads : prev.reads + 1;
      const nextWeak = telugu ? clearWeakOnSignRead(prev.weak, wordId, telugu) : prev.weak;
      return {
        ...prev,
        done: {
          ...prev.done,
          [wordId]: {
            aloud: Boolean(existing?.aloud || aloud),
            at: existing?.at || Date.now(),
          },
        },
        reads: nextReads,
        weak: nextWeak,
        lastPracticeAt: isPractice ? nextReads : prev.lastPracticeAt,
      };
    });
  };

  const handleFinishChallenge = (mode: ChallengeMode, rightIds: string[]) => {
    const rightSet = new Set(rightIds);
    updateProgress((prev) => {
      if (mode === 'before') {
        return {
          ...prev,
          checks: {
            ...prev.checks,
            before: { right: rightIds, at: Date.now() },
          },
        };
      }

      let nextWeak = prev.weak;
      for (const sign of UNSEEN_SIGNS) {
        if (!rightSet.has(sign.id)) {
          nextWeak = recordWeakForSign(nextWeak, sign.id, sign.telugu, prev.reads, 1);
        }
      }
      return {
        ...prev,
        weak: nextWeak,
        checks: {
          ...prev.checks,
          after: { right: rightIds, at: Date.now() },
        },
      };
    });

    if (mode === 'after') {
      navigate({ screen: 'result' });
    }
  };

  const handleDismissPractice = () => {
    updateProgress((prev) => ({ ...prev, lastPracticeAt: prev.reads }));
  };

  const handleSkipWord = () => {
    if (route.screen === 'lesson' && route.isPractice) {
      updateProgress((prev) => ({ ...prev, lastPracticeAt: prev.reads }));
      navigate({ screen: 'street' });
      return;
    }
    if (route.screen === 'custom') {
      navigate({ screen: 'street' });
      return;
    }
    if (nextUnreadWord) {
      navigate({ screen: 'lesson', wordId: nextUnreadWord.id, isPractice: false });
    } else {
      navigate({ screen: 'street' });
    }
  };

  const handleBack = () => {
    if (
      route.screen === 'lesson' ||
      route.screen === 'custom' ||
      route.screen === 'photo' ||
      route.screen === 'say' ||
      route.screen === 'challenge' ||
      route.screen === 'result'
    ) {
      navigate({ screen: 'street' });
      return;
    }
    if (route.screen === 'street' || route.screen === 'pretest') {
      navigate({ screen: 'pick' });
    }
  };

  const handleToggleQuiet = () => {
    updateProgress((prev) => ({ ...prev, quiet: !prev.quiet }));
  };

  const handleResetProgress = () => {
    const cleared = clearProgress();
    setProgress(cleared);
    navigate({ screen: 'pick' });
  };

  const activeLang: KnownLang = progress.lang ?? 'hi';
  const backLabel =
    route.screen === 'lesson' ||
    route.screen === 'custom' ||
    route.screen === 'photo' ||
    route.screen === 'say' ||
    route.screen === 'challenge' ||
    route.screen === 'result'
      ? 'Street'
      : 'Language';

  const hasAnyProgress =
    doneIds.length > 0 ||
    Boolean(progress.checks.before) ||
    Boolean(progress.checks.after) ||
    Object.keys(progress.custom).length > 0;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#F7F3EB] text-[#1A1918]">
      <TopBar
        showBack={route.screen !== 'pick'}
        backLabel={backLabel}
        onBack={handleBack}
        onHome={() => navigate(progress.lang ? { screen: 'street' } : { screen: 'pick' })}
        quiet={progress.quiet}
        onToggleQuiet={handleToggleQuiet}
      />

      {route.screen === 'pick' && (
        <LanguagePicker
          initialLang={progress.lang}
          hasProgress={hasAnyProgress}
          onStart={handleStart}
          onResetProgress={handleResetProgress}
        />
      )}

      {route.screen === 'pretest' && (
        <ChallengeView
          mode="before"
          quiet={progress.quiet}
          onFinish={handleFinishChallenge}
          onSkipToStreet={() => navigate({ screen: 'street' })}
        />
      )}

      {route.screen === 'street' && (
        <StreetView
          lang={activeLang}
          progress={progress}
          onOpenWord={handleOpenWord}
          onOpenCustom={(item) => navigate({ screen: 'custom', customId: item.id })}
          onOpenPhoto={() => navigate({ screen: 'photo' })}
          onOpenSay={() => navigate({ screen: 'say' })}
          onOpenChallenge={() => navigate({ screen: 'challenge' })}
          onOpenResult={() => navigate({ screen: 'result' })}
          onDismissPractice={handleDismissPractice}
          onChangeLanguage={() => navigate({ screen: 'pick' })}
          onResetProgress={handleResetProgress}
        />
      )}

      {(route.screen === 'lesson' || route.screen === 'custom') && activeLessonWord && (
        <LessonView
          key={`${activeLessonWord.id}-${route.screen === 'lesson' && route.isPractice ? 'p' : 'l'}`}
          word={activeLessonWord}
          lang={activeLang}
          doneIds={doneIds}
          quiet={progress.quiet}
          isPractice={route.screen === 'lesson' && Boolean(route.isPractice)}
          nextUnreadWord={nextUnreadWord}
          onComplete={handleCompleteWord}
          onMiss={handleMissWord}
          onSlip={handleSlipSymbols}
          onSkip={handleSkipWord}
          onBackToStreet={() => navigate({ screen: 'street' })}
          onOpenWord={(w) => handleOpenWord(w, false)}
        />
      )}

      {route.screen === 'photo' && (
        <BringYourOwn
          mode="photo"
          lang={activeLang}
          onSelectLesson={handleSelectCustomLesson}
          onBackToStreet={() => navigate({ screen: 'street' })}
        />
      )}

      {route.screen === 'say' && (
        <BringYourOwn
          mode="say"
          lang={activeLang}
          onSelectLesson={handleSelectCustomLesson}
          onBackToStreet={() => navigate({ screen: 'street' })}
        />
      )}

      {route.screen === 'challenge' && (
        <ChallengeView
          mode="after"
          quiet={progress.quiet}
          onFinish={handleFinishChallenge}
          onSkipToStreet={() => navigate({ screen: 'street' })}
        />
      )}

      {route.screen === 'result' && (
        <ResultCard
          checks={progress.checks}
          onBackToStreet={() => navigate({ screen: 'street' })}
          onRetake={() => navigate({ screen: 'challenge' })}
        />
      )}
    </div>
  );
}

import { useState } from 'react';
import { Check, Share2, X } from 'lucide-react';
import { UNSEEN_SIGNS } from '../data/unseen';
import type { ChecksState } from '../engine/storage';

interface ResultCardProps {
  checks: ChecksState;
  onBackToStreet: () => void;
  onRetake: () => void;
}

export function ResultCard({ checks, onBackToStreet, onRetake }: ResultCardProps) {
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'shared'>('idle');

  const afterRight = checks.after?.right ?? [];
  const afterSet = new Set(afterRight);
  const beforeRight = checks.before?.right;
  const hasBefore = Array.isArray(beforeRight);
  const beforeCount = hasBefore ? beforeRight.length : null;
  const afterCount = afterRight.length;
  const delta = beforeCount !== null ? afterCount - beforeCount : null;

  const shareText =
    beforeCount !== null
      ? `I learned to read ${afterCount} of ${UNSEEN_SIGNS.length} untaught Telugu street signs in Hyderabad using Streetscript (up from ${beforeCount}/${UNSEEN_SIGNS.length} before).`
      : `I read ${afterCount} of ${UNSEEN_SIGNS.length} untaught Telugu street signs in Hyderabad using Streetscript.`;

  const handleShare = async () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Streetscript: Telugu Street Signs',
          text: shareText,
        });
        setShareStatus('shared');
        return;
      }
    } catch {
      // User dismissed share sheet or share unavailable; fall back to clipboard
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        setShareStatus('copied');
        return;
      }
    } catch {
      // Fallback below
    }

    // Legacy copy fallback using a temporary textarea
    const textarea = document.createElement('textarea');
    textarea.value = shareText;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      setShareStatus('copied');
    } catch {
      setShareStatus('idle');
    }
    document.body.removeChild(textarea);
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
      <section className="animate-board-reveal" aria-labelledby="result-heading">
        {/* Main painted signboard result summary */}
        <div className="overflow-hidden border-2 border-[#1A1918] bg-[#FFFFFF] tin-board-shadow-strong">
          <div className="border-b-2 border-[#1A1918] bg-[#1B6B63] px-6 py-6 text-[#FFFFFF]">
            <h1 id="result-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
              Untaught signs result
            </h1>
            <p className="mt-1 text-sm text-[#E5F0EE]">
              Six signs you never practiced on the street.
            </p>
          </div>

          {/* Before / After Score Row */}
          <div className="grid grid-cols-1 divide-y divide-[#D8CFC0] border-b border-[#D8CFC0] bg-[#FBF8F1] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-6 py-5">
              <p className="text-xs font-medium text-[#57524A]">Before lessons</p>
              <p className="mt-1 text-4xl font-bold tracking-tight text-[#1A1918] tabular-nums">
                {beforeCount !== null ? `${beforeCount} / ${UNSEEN_SIGNS.length}` : 'Skipped'}
              </p>
            </div>
            <div className="px-6 py-5">
              <p className="text-xs font-medium text-[#57524A]">After lessons</p>
              <p className="mt-1 text-4xl font-bold tracking-tight text-[#1B6B63] tabular-nums">
                {afterCount} / {UNSEEN_SIGNS.length}
              </p>
            </div>
            <div className="px-6 py-5">
              <p className="text-xs font-medium text-[#57524A]">Change</p>
              <p className="mt-1 text-4xl font-bold tracking-tight text-[#C84B31] tabular-nums">
                {delta !== null ? (delta > 0 ? `+${delta}` : `${delta}`) : '-'}
              </p>
            </div>
          </div>

          {/* Per-sign breakdown */}
          <div className="px-6 py-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {UNSEEN_SIGNS.map((sign) => {
                const isRight = afterSet.has(sign.id);
                return (
                  <div
                    key={sign.id}
                    className={`flex items-center justify-between gap-3 border px-4 py-3 ${
                      isRight
                        ? 'border-[#1B6B63] bg-[#F2F7F6]'
                        : 'border-[#D8CFC0] bg-[#FFFFFF]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="py-0.5 font-telugu text-2xl font-bold leading-relaxed text-[#1A1918]">
                        {sign.telugu}
                      </p>
                      <p className="mt-0.5 text-xs text-[#57524A]">
                        {sign.english} · <span className="font-devanagari">{sign.hindi}</span>
                      </p>
                    </div>
                    <span
                      className={`flex shrink-0 items-center gap-1 text-xs font-semibold ${
                        isRight ? 'text-[#14524C]' : 'text-[#8C2B17]'
                      }`}
                    >
                      {isRight ? (
                        <>
                          <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                          <span>Read</span>
                        </>
                      ) : (
                        <>
                          <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                          <span>Missed</span>
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="mt-5 border-t border-[#EAE2D3] pt-4 text-xs text-[#57524A]">
              Random guessing averages 1.5 of 6. Any missed letters are queued on other street signs for light practice, never on these six.
            </p>
          </div>
        </div>

        {/* Action row */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <button
              type="button"
              onClick={handleShare}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 border-2 border-[#1A1918] bg-[#C84B31] px-6 py-3 text-base font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 hover:bg-[#A63B24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
            >
              <Share2 className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              <span>
                {shareStatus === 'copied'
                  ? 'Copied'
                  : shareStatus === 'shared'
                    ? 'Shared'
                    : 'Share my result'}
              </span>
            </button>

            <button
              type="button"
              onClick={onBackToStreet}
              className="min-h-[50px] w-full border border-[#1A1918] bg-[#FFFFFF] px-6 py-3 text-sm font-semibold text-[#1A1918] transition-colors duration-150 hover:bg-[#F7F3EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
            >
              Back to Street
            </button>
          </div>

          <button
            type="button"
            onClick={onRetake}
            className="min-h-[44px] px-2 text-sm font-medium text-[#57524A] underline decoration-transparent underline-offset-4 hover:text-[#1A1918] hover:decoration-[#D8CFC0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
          >
            Try check again
          </button>
        </div>
      </section>
    </main>
  );
}

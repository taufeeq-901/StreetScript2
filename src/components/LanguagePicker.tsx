import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { bridgeWord, type KnownLang } from '../engine/scriptRules';
import { Logo } from './Logo';
import { ShopArt } from './ShopArt';

interface LanguagePickerProps {
  initialLang: KnownLang | null;
  hasProgress: boolean;
  onStart: (lang: KnownLang) => void;
  onResetProgress?: () => void;
}

/**
 * Renders a combining vowel mark attached to a subtle muted base consonant
 * (no ugly Unicode dotted placeholder circles) with the vowel mark in terracotta.
 */
function AttachedMark({
  base,
  combined,
  fontClass,
  label,
}: {
  base: string;
  combined: string;
  fontClass: string;
  label: string;
}) {
  return (
    <span
      className={`relative inline-block font-bold leading-relaxed ${fontClass}`}
      aria-label={label}
    >
      <span className="text-[#C84B31]">{combined}</span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 select-none text-[#9E968A]"
      >
        {base}
      </span>
    </span>
  );
}

export function LanguagePicker({
  initialLang,
  hasProgress,
  onStart,
  onResetProgress,
}: LanguagePickerProps) {
  const [selected, setSelected] = useState<KnownLang>(initialLang ?? 'hi');
  const [confirmReset, setConfirmReset] = useState(false);
  const teaPairs = bridgeWord('టీ', selected);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 lg:py-8">
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Primary selection column */}
        <section className="animate-board-reveal lg:col-span-6">
          <div className="mb-4">
            <Logo size="lg" />
          </div>

          <h1 className="max-w-lg text-[clamp(1.85rem,4vw,2.85rem)] font-bold leading-[1.12] tracking-tight text-[#1A1918] [text-wrap:balance]">
            Read Telugu street signs using letters you already know.
          </h1>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[#57524A] sm:text-base">
            Twelve real Hyderabad shopboards and stops, starting with tea, auto, and bus. Works completely offline.
          </p>

          <fieldset className="mt-6">
            <legend className="text-sm font-semibold text-[#1A1918]">
              I can already read
            </legend>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSelected('hi')}
                aria-pressed={selected === 'hi'}
                className={`flex min-h-[68px] flex-col items-start justify-center border-2 px-4 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] ${
                  selected === 'hi'
                    ? 'border-[#1B6B63] bg-[#FFFFFF] tin-board-shadow-strong'
                    : 'border-[#D8CFC0] bg-[#FFFFFF] hover:border-[#1A1918]'
                }`}
              >
                <span className="flex w-full items-baseline justify-between gap-2">
                  <span className="text-base font-bold text-[#1A1918]">Hindi</span>
                  <span className="font-devanagari text-lg font-semibold leading-relaxed text-[#1B6B63]">
                    हिन्दी
                  </span>
                </span>
                <span className="mt-0.5 text-xs text-[#57524A]">
                  Letter-to-letter match
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelected('en')}
                aria-pressed={selected === 'en'}
                className={`flex min-h-[68px] flex-col items-start justify-center border-2 px-4 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] ${
                  selected === 'en'
                    ? 'border-[#1B6B63] bg-[#FFFFFF] tin-board-shadow-strong'
                    : 'border-[#D8CFC0] bg-[#FFFFFF] hover:border-[#1A1918]'
                }`}
              >
                <span className="flex w-full items-baseline justify-between gap-2">
                  <span className="text-base font-bold text-[#1A1918]">English</span>
                  <span className="text-sm font-semibold text-[#1B6B63]">
                    A–Z
                  </span>
                </span>
                <span className="mt-0.5 text-xs text-[#57524A]">
                  Sound-based pairing
                </span>
              </button>
            </div>
          </fieldset>

          <div className="mt-4 flex items-center gap-2 border-t border-[#D8CFC0] pt-3.5 text-sm text-[#57524A]">
            <span>Learn</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#1A1918]">Telugu</span>
            <span className="font-telugu text-base font-semibold leading-relaxed text-[#1B6B63]">
              తెలుగు
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onStart(selected)}
              className="min-h-[48px] w-full border-2 border-[#1A1918] bg-[#C84B31] px-7 py-2.5 text-base font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 hover:bg-[#A63B24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
            >
              {hasProgress ? 'Continue on the Street' : 'Walk the Street'}
            </button>
          </div>
        </section>

        {/* Live painted signboard preview, proportioned to fit comfortably on laptop viewports */}
        <aside className="lg:col-span-6" aria-label="Sample street sign preview">
          <div className="flex flex-col overflow-hidden border-2 border-[#1A1918] bg-[#FFFFFF] tin-board-shadow-strong">
            {/* Compact painted tin board header */}
            <div className="border-b-2 border-[#1A1918] bg-[#1B6B63] px-5 py-3 text-center sm:py-3.5">
              <p className="font-telugu text-5xl font-bold leading-[1.4] text-[#FFFFFF] sm:text-[3.5rem]">
                టీ
              </p>
            </div>

            {/* Compact live bridge strip with clean attached vowel marks (no dotted circles) */}
            <div className="grid grid-cols-2 divide-x divide-[#D8CFC0] border-b border-[#D8CFC0] bg-[#FFFFFF]">
              {teaPairs.map((pair, idx) => {
                const isMark = pair.kind !== 'consonant';
                return (
                  <div key={`${pair.symbol}-${idx}`} className="flex flex-col items-center px-3 py-3">
                    <div className="flex flex-wrap items-baseline justify-center gap-2 sm:gap-2.5">
                      {isMark ? (
                        <span className="text-[1.85rem] sm:text-3xl">
                          <AttachedMark
                            base="ట"
                            combined="టీ"
                            fontClass="font-telugu"
                            label="Long vowel mark attached to ట"
                          />
                        </span>
                      ) : (
                        <span className="font-telugu text-[1.85rem] font-bold leading-relaxed text-[#1A1918] sm:text-3xl">
                          {pair.symbol}
                        </span>
                      )}

                      <span className="text-xs font-medium text-[#57524A] sm:text-sm">is</span>

                      {isMark && selected === 'hi' ? (
                        <span className="text-[1.85rem] sm:text-3xl">
                          <AttachedMark
                            base="ट"
                            combined="टी"
                            fontClass="font-devanagari"
                            label="Hindi long vowel mark attached to ट"
                          />
                        </span>
                      ) : (
                        <span
                          className={`text-[1.85rem] font-bold leading-relaxed text-[#C84B31] sm:text-3xl ${
                            selected === 'hi' ? 'font-devanagari' : ''
                          }`}
                        >
                          {pair.twin}
                        </span>
                      )}
                    </div>
                    <span className="mt-0.5 text-xs text-[#57524A]">
                      {isMark ? 'long vowel mark' : 'consonant'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Shop illustration framed with generous vertical breathing room */}
            <div className="flex h-40 w-full items-center justify-center bg-[#F2EAD8] px-3 py-2 sm:h-44">
              <ShopArt id="tea" className="h-full w-full" />
            </div>

            {/* Unclipped bottom caption bar with generous padding for Devanagari matras */}
            <div className="flex min-h-[46px] items-center justify-between gap-3 border-t border-[#D8CFC0] bg-[#F7F3EB] px-4 py-2.5 text-xs leading-relaxed text-[#57524A]">
              <span>Tea · Irani chai counter</span>
              <span
                className={
                  selected === 'hi'
                    ? 'font-devanagari py-0.5 text-sm font-semibold leading-relaxed text-[#1A1918]'
                    : 'font-semibold leading-relaxed text-[#1A1918]'
                }
              >
                {selected === 'hi' ? 'टी' : 't + ee'}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* Developer credit section */}
      <section
        aria-labelledby="developer-heading"
        className="mt-10 border-t border-[#D8CFC0] pt-8 sm:mt-12"
      >
        <div className="flex flex-col gap-5 border-2 border-[#1A1918] bg-[#FFFFFF] p-5 tin-board-shadow sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full border-2 border-[#1A1918] bg-[#FFFFFF] sm:h-[84px] sm:w-[84px]">
              <img
                src="/assets/aistudio/Thumbs-Up_Avatar_with_HI_Cap__1__1952ddc3.png"
                alt="Taufeeq Ahmad Shaik portrait"
                className="h-full w-full scale-[1.07] object-cover"
              />
            </div>
            <div className="min-w-0">
              <h2
                id="developer-heading"
                className="text-xs font-semibold uppercase tracking-wider text-[#1B6B63]"
              >
                Developer who built this
              </h2>
              <p className="mt-1 text-xl font-bold tracking-tight text-[#1A1918] sm:text-2xl">
                Taufeeq Ahmad Shaik
              </p>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#57524A]">
                Built in Hyderabad. Teaching people to read real street signs from scripts they already know.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <a
              href="https://www.linkedin.com/in/taufeeqahmadshaik/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border-2 border-[#1A1918] bg-[#1B6B63] px-4 text-xs font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#14524C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
            >
              <span>LinkedIn</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
            </a>
            <a
              href="https://taufeeqahmad933.github.io/My-Portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border-2 border-[#1A1918] bg-[#F7F3EB] px-4 text-xs font-semibold text-[#1A1918] transition-colors duration-150 hover:bg-[#EAE2D3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
            >
              <span>Portfolio</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Quiet landing page footer */}
      <footer className="mt-8 flex flex-col gap-4 border-t border-[#D8CFC0] pt-6 pb-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Logo size="sm" />
          <span className="text-xs text-[#57524A]">Rules teach, models help.</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#57524A]">
          <span>Hyderabad</span>

          {hasProgress && onResetProgress && (
            confirmReset ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[#1A1918]">Reset all progress?</span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetProgress();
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
                className="min-h-[44px] px-1 text-xs font-medium text-[#57524A] underline decoration-[#D8CFC0] underline-offset-4 transition-colors duration-150 hover:text-[#1A1918] hover:decoration-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
              >
                Start over
              </button>
            )
          )}
        </div>
      </footer>
    </main>
  );
}

import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { Logo } from './Logo';

interface TopBarProps {
  showBack: boolean;
  backLabel?: string;
  onBack: () => void;
  onHome?: () => void;
  quiet: boolean;
  onToggleQuiet: () => void;
}

export function TopBar({
  showBack,
  backLabel = 'Back',
  onBack,
  onHome,
  quiet,
  onToggleQuiet,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-[56px] w-full border-b border-[#D8CFC0] bg-[#F7F3EB]">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {showBack ? (
            <>
              <button
                type="button"
                onClick={onBack}
                aria-label={`Back to ${backLabel}`}
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-1.5 px-2 text-sm font-semibold text-[#1A1918] transition-colors duration-150 hover:text-[#C84B31] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                <span>{backLabel}</span>
              </button>
              <button
                type="button"
                onClick={onHome ?? onBack}
                aria-label="Streetscript home"
                className="flex min-h-[44px] shrink-0 items-center px-1.5 transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
              >
                <Logo size="sm" hideWordmarkOnMobile />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onHome}
              aria-label="Streetscript home"
              className="flex min-h-[44px] shrink-0 items-center px-1 transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
            >
              <Logo size="md" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleQuiet}
          aria-pressed={quiet}
          aria-label={quiet ? 'Unmute chime sound' : 'Mute chime sound'}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 border border-[#D8CFC0] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#1A1918] transition-colors duration-150 hover:border-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
        >
          {quiet ? (
            <>
              <VolumeX className="h-4 w-4 text-[#57524A]" strokeWidth={2} aria-hidden="true" />
              <span>Muted</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4 text-[#1B6B63]" strokeWidth={2} aria-hidden="true" />
              <span>Sound</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Intentionally silent in UI; recovery button resets route cleanly
  }

  handleRecover = () => {
    try {
      window.history.replaceState({ screen: 'street' }, '', '#street');
    } catch {
      // Ignore history restrictions
    }
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-[#F7F3EB] px-4 py-12 text-[#1A1918]">
          <div className="w-full max-w-md border-2 border-[#1A1918] bg-[#FFFFFF] p-7 tin-board-shadow-strong">
            <h1 className="text-2xl font-bold tracking-tight text-[#1A1918]">
              Something interrupted this screen
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#57524A]">
              Your saved street progress is still in this browser. Head back to the street to continue.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={this.handleRecover}
                className="min-h-[48px] w-full border-2 border-[#1A1918] bg-[#C84B31] px-6 py-3 text-sm font-semibold text-[#FFFFFF] tin-board-shadow-strong transition-colors duration-150 hover:bg-[#A63B24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] sm:w-auto whitespace-nowrap"
              >
                Return to Street
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

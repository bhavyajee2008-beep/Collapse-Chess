import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {
      hasError: true,
      message: 'Something went wrong while syncing the game. Please return home and try again.',
    };
  }

  componentDidCatch(error: Error): void {
    if (import.meta.env.DEV) {
      console.error('App error boundary caught:', error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#302E2B] text-[#EDEDED] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#262522] rounded-lg p-6 text-center shadow-xl border border-white/[0.08]">
            <h1 className="text-xl font-extrabold text-white mb-2">Oops, connection interrupted</h1>
            <p className="text-sm text-[#B8B5AE] mb-5">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="btn-primary px-6 py-2.5 text-sm"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

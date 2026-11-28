// src/components/ErrorBoundary.tsx
import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    errorStack: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected UI runtime error',
      errorStack: error?.stack || '',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('DINU Crash-Shield caught error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleSafeReset = () => {
    try {
      sessionStorage.clear();
      localStorage.removeItem('dinu_zoom');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  private handleCopyLog = async () => {
    const details = `DINU NEET V2 Error:\n${this.state.errorMessage}\n\n${this.state.errorStack}`;
    try {
      await navigator.clipboard.writeText(details);
      alert('Error log copied!');
    } catch {
      alert(this.state.errorMessage);
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-5">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <span className="h-10 w-10 rounded-2xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center text-xl">
                🛡️
              </span>
              <div>
                <h2 className="text-sm font-black text-rose-400">DINU Crash-Shield Activated</h2>
                <p className="text-[11px] text-slate-400">Your offline study vault & progress remain safe.</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-black/50 border border-slate-800 font-mono text-[11px] text-amber-300 break-words">
              {this.state.errorMessage}
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs font-bold">
              <button
                onClick={this.handleReload}
                className="py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black"
              >
                ↻ Reload
              </button>
              <button
                onClick={this.handleSafeReset}
                className="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black"
              >
                🧹 Safe Reset
              </button>
              <button
                onClick={this.handleCopyLog}
                className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                📋 Copy Log
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

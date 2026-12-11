import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading this section.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Database access notice (${parsed.operationType}): ${parsed.error}`;
        }
      } catch {
        if (this.state.message) friendly = this.state.message;
      }

      return (
        <div className="min-h-screen bg-[#F7F7F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-[24px] p-6 border border-[#E8EAED] shadow-sm text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF1EB] text-[#FF6320] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-[#1C1D20] mb-2">
              Unable to complete request
            </h2>
            <p className="text-sm text-[#6B7280] mb-5 break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#FF6320] text-white text-sm font-semibold hover:brightness-95 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              Reload ReUse
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import React from 'react';
import { ShieldAlert, RefreshCw } from 'lucide-react';

export class ForgeErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error, info) {
    console.error('FORGE ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#131316] border border-white/10 rounded-3xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold">FORGE hit a snag</h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Your workout data is safely synced. Reload the interface to continue seamlessly.
            </p>
            <p className="text-[11px] font-mono text-zinc-500 bg-black/40 p-2 rounded-xl truncate">
              {this.state.errorMsg}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-2xl bg-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <RefreshCw className="w-4 h-4" /> Reload FORGE
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMsg: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMsg: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMsg: error.message || 'Beklenmeyen ekran hatası' };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Hata fallback UI'da gösterilir
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#FAFBF8] p-4 text-[#1A1C19]">
          <div className="brutal-card max-w-[380px] bg-white p-5 space-y-3">
            <h1 className="font-pixel text-2xl font-bold">BİR HATA OLUŞTU</h1>
            <p className="text-xs text-[#8A8F86]">{this.state.errorMsg}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="brutal-btn flex-1 bg-[#E2FA96] py-2 text-xs font-bold"
              >
                YENİLE
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('lala_lgs_state_v1');
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="brutal-btn flex-1 bg-[#1A1C19] py-2 text-xs font-bold text-[#E2FA96]"
              >
                VERİYİ SIFIRLA
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

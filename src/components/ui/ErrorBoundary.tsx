import React from 'react';
import { AlertTriangle, Home, RefreshCw, RotateCcw } from 'lucide-react';
import { logBoundaryError } from '../../utils/errorLogService';
import { isChunkLoadError, reloadOnceForChunkError } from '../../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
  onGoHome?: () => void;
  moduleLabel?: string;
  schoolId?: string;
  userRole?: string;
  componentName?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isChunkError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '',
      isChunkError: isChunkLoadError(error),
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    if (isChunkLoadError(error)) {
      // Yeni dağıtım sonrası eski chunk bulunamadığında sayfayı bir kez otomatik yenile
      // ve Süper Yönetici hata kayıtlarını uygulama dışı ağ/sürüm hatalarıyla kirletme
      reloadOnceForChunkError();
      return;
    }

    console.error('ErrorBoundary caught a runtime error:', error, errorInfo);
    const stackMatch = String(errorInfo?.componentStack || '').match(/^\s*at\s+([A-Za-z0-9_]+)/m);
    const inferredComponent =
      this.props.componentName ||
      stackMatch?.[1] ||
      this.props.moduleLabel ||
      this.props.resetKey ||
      'Uygulama';
    void logBoundaryError({
      componentName: inferredComponent,
      moduleLabel: this.props.moduleLabel,
      schoolId: this.props.schoolId,
      userRole: this.props.userRole,
      errorName: error?.name || 'Error',
      errorMessage: error?.message || 'Beklenmeyen çalışma zamanı hatası',
    });
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '', isChunkError: false });
    }
  }

  private handleRetry = (): void => {
    if (this.state.isChunkError && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, errorMessage: '', isChunkError: false });
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false, errorMessage: '', isChunkError: false });
    if (this.props.onGoHome) {
      this.props.onGoHome();
    }
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      const isChunk = this.state.isChunkError;
      return (
        <div className="min-h-[360px] w-full flex items-center justify-center p-4 sm:p-8 font-sans">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 text-center">
            <div
              className={`mx-auto w-12 h-12 rounded-2xl border flex items-center justify-center mb-4 ${
                isChunk
                  ? 'bg-blue-50 border-blue-100 text-blue-600'
                  : 'bg-rose-50 border-rose-100 text-rose-600'
              }`}
            >
              {isChunk ? <RefreshCw className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              {isChunk ? 'Yeni sürüm hazır' : 'Bir sorun oluştu'}
            </h2>

            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {isChunk
                ? 'Uygulama güncellendi veya bağlantınız anlık olarak kesildi. Güncel sürümü yüklemek için sayfayı yenileyin; verileriniz güvende.'
                : this.props.moduleLabel
                  ? `${this.props.moduleLabel} ekranı yüklenirken beklenmeyen bir hata meydana geldi. Verileriniz güvende; işlemi yeniden deneyebilir veya ana ekrana dönebilirsiniz.`
                  : 'Bu ekran görüntülenirken beklenmeyen bir hata meydana geldi. Verileriniz güvende; işlemi yeniden deneyebilir veya ana ekrana dönebilirsiniz.'}
            </p>

            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {isChunk ? <RefreshCw className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
                {isChunk ? 'Sayfayı Yenile' : 'Tekrar Dene'}
              </button>

              {this.props.onGoHome && (
                <button
                  type="button"
                  onClick={this.handleGoHome}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  Ana Ekrana Dön
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

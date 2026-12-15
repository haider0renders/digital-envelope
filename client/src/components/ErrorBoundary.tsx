import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Short label shown in the fallback, e.g. "the surprise" */
  label?: string;
  onReset?: () => void;
}

interface State {
  failed: boolean;
}

/**
 * Wraps every experience / animation. A broken animation must never crash the
 * page: we show a quiet, bilingual fallback with a retry button instead.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  reset = () => {
    this.setState({ failed: false });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.failed) return this.props.children;

    const urdu = typeof document !== 'undefined' && document.documentElement.lang === 'ur';
    return (
      <div
        role="alert"
        className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-[24px] border border-current/10 bg-white/55 p-6 text-center backdrop-blur"
      >
        <span className="text-3xl" aria-hidden="true">
          🫧
        </span>
        <p className="font-serif-display text-[18px] font-semibold">
          {urdu ? 'یہ چھوٹا سا حصہ رک گیا' : 'This little part paused'}
        </p>
        <p className="max-w-[280px] text-[12px] leading-snug opacity-60">
          {urdu
            ? 'باقی سب ٹھیک ہے۔ دوبارہ کوشش کریں یا آگے بڑھ جائیں۔'
            : 'Everything else is fine. Try again, or keep going.'}
        </p>
        <button
          type="button"
          onClick={this.reset}
          className="mt-1 inline-flex min-h-[40px] items-center rounded-full border border-current/20 px-4 text-[12px] font-semibold"
        >
          {urdu ? 'دوبارہ کوشش' : 'Try again'}
        </button>
        {this.props.label && (
          <p className="text-[10px] uppercase tracking-[0.14em] opacity-35">{this.props.label}</p>
        )}
      </div>
    );
  }
}

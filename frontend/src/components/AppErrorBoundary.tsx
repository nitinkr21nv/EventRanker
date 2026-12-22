import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Top-level runtime error boundary preventing white-screen crashes if a
 * route or lazy-loaded 3D chunk throws unexpectedly.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AppErrorBoundary caught error:", error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center px-6 text-center"
          style={{ backgroundColor: "var(--bg-ivory)", color: "var(--ink-primary)" }}
        >
          <div className="max-w-md er-surface p-8">
            <h1 className="er-display text-[2.2rem] leading-tight">Something went wrong.</h1>
            <p className="mt-3 text-[15px]" style={{ color: "var(--ink-secondary)" }}>
              EventRanker encountered a display error. Reloading usually restores the session.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 er-btn-forest"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

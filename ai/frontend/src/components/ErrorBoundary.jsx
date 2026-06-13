import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[ErrorBoundary]", error, info);
    this.setState({ info });
  }

  render() {
    if (this.state.error) {
      const e = this.state.error;
      const stack = (e && e.stack) ? e.stack : String(e);
      const compStack = this.state.info?.componentStack || "";
      return (
        <div className="card text-red-500 dark:text-red-300 text-sm space-y-2">
          <div className="font-semibold text-red-600 dark:text-red-200">
            {this.props.label || "Something went wrong rendering this page."}
          </div>
          <pre className="whitespace-pre-wrap break-words text-xs bg-[var(--input-bg)] p-3 rounded">
            {String(e?.message || e)}
          </pre>
          <details className="text-xs">
            <summary className="cursor-pointer text-[var(--text-muted)]">Stack trace</summary>
            <pre className="whitespace-pre-wrap break-words mt-1 bg-[var(--input-bg)] p-2 rounded">
{stack}
{compStack && "\n--- Component stack ---\n" + compStack}
            </pre>
          </details>
          <button
            className="btn-ghost px-3 py-1 rounded text-xs"
            onClick={() => this.setState({ error: null, info: null })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

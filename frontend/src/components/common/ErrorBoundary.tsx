import React from "react";

/** One broken screen must not take the whole system down. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const arabic = document.documentElement.lang === "ar";
    return (
      <div className="notice notice-danger row-between" role="alert">
        <span>{arabic ? "تعذر عرض هذه الشاشة." : "This screen could not be shown."}</span>
        <button className="strong" onClick={() => window.location.reload()}>
          {arabic ? "إعادة التحميل" : "Reload"}
        </button>
      </div>
    );
  }
}

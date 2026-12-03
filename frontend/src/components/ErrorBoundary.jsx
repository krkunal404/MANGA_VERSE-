import { Component } from 'react';

// Catches rendering errors so one broken component shows a message instead of
// blanking the whole site. Reset by giving it a new key (we use the URL path).
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ui] render error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="state state--error container" role="alert">
        <p className="state__title">This page hit a snag</p>
        <p>Something went wrong while showing this page. Reloading usually fixes it.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </div>
    );
  }
}

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Bodyverse render boundary caught error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="app-main" role="alert">
          <div className="panel-section">
            <h2>Something interrupted the twin view</h2>
            <p>
              {this.state.error.message || 'An unexpected rendering error occurred.'} Reload the page
              or reset the local demo state to recover.
            </p>
            <div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => this.setState({ error: null })}
              >
                Retry view
              </button>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

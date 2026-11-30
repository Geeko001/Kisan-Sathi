import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';


interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Top-level error boundary: a crash in one screen must not blank the whole app.
 * Honest — surfaces a real failure with a retry; never fabricates content.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Visible, non-swallowed: logged to console for debugging; UI stays honest.
    console.error('Kisan Sathi render error', error, info.componentStack);
  }

  reset = (): void => this.setState({ hasError: false });

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="app-main" id="main" role="alert">
          <div className="state state-error" style={{ marginTop: '2rem' }}>
            <AlertCircle className="icon" aria-hidden="true" />
            <p>
              कुछ गड़बड़ हो गई। पेज लोड नहीं हो पाया।
              <br />
              This view could not load. Retry to render it again; reload the page if it keeps failing.
            </p>
            <button type="button" className="btn btn-small" onClick={this.reset}>
              <RotateCcw className="icon icon-sm" aria-hidden="true" />
              दोबारा कोशिश करें · Retry
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

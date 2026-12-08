import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { CornerMarkers } from './TechnicalPrimitives';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = `${parsed.error} (${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'workspace'})`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('CampusMind UI Boundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen campus-backdrop flex items-center justify-center p-6">
          <div className="relative blueprint-panel max-w-lg w-full p-8 text-[#161816]">
            <CornerMarkers />
            <div className="flex items-center gap-3 text-[#8B1E1E] mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h1 className="text-xl font-display font-bold tracking-tight">
                Workspace Recovery Required
              </h1>
            </div>
            <p className="text-sm text-[#4A4A46] leading-relaxed mb-5">
              CampusMind encountered an unexpected data or rendering error. Your persisted Firestore
              records remain safe.
            </p>
            <div className="blueprint-inset p-3 text-xs font-mono-data text-[#161816] mb-6 break-words">
              {this.state.message || 'Unexpected workspace exception'}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="blueprint-btn-primary inline-flex items-center gap-2 px-4 py-2.5 font-mono-data text-xs uppercase tracking-[0.08em] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

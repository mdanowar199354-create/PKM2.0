import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'একটি অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
      if (this.state.errorMessage.includes('Quota exceeded')) {
        friendly = 'আজকের ফ্রি ডেটাবেস লিমিট শেষ হয়েছে। আগামীকাল আবার ব্যবহার করতে পারবেন।';
      } else if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendly = 'এই তথ্যটি দেখার বা পরিবর্তন করার অনুমতি নেই।';
      }
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F8F7] p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8E5] bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-[#13231D]">সমস্যা দেখা দিয়েছে</h2>
            <p className="mt-2 text-sm text-[#52665E]">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-[#0D6B4F] px-5 text-sm font-medium text-white hover:bg-[#09523C]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>আবার লোড করুন</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

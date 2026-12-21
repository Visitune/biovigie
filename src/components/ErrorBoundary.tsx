import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error) {
    console.error('BioVigie ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Une erreur inattendue est survenue dans l’interface.';
      if (this.state.errorMessage.toLowerCase().includes('quota')) {
        friendly =
          'Le stockage du navigateur est plein. Exportez vos données (Paramétrage › Données) puis libérez de l’espace.';
      }
      return (
        <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E4E7EC] rounded-lg p-8">
            <div className="flex items-center gap-3 text-[#B91C1C] mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-semibold text-[#111827]">Interruption de l’application</h1>
            </div>
            <p className="text-sm text-[#475467] leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Recharger BioVigie
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

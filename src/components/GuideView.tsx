import { useMemo } from 'react';
import { BookOpen } from 'lucide-react';
import { marked } from 'marked';
import guideMarkdown from '../../docs/GUIDE.md?raw';

/**
 * Guide d'utilisation intégré : le fichier docs/GUIDE.md (source unique,
 * visible aussi sur GitHub) est compilé en HTML au build et affiché ici,
 * sans appel réseau — disponible hors ligne comme le reste de l'application.
 */
export function GuideView() {
  const html = useMemo(
    () => marked.parse(guideMarkdown, { async: false, gfm: true }) as string,
    []
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#111827] flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-[#0F766E]" />
          Guide d’utilisation
        </h1>
        <p className="text-[13px] text-[#667085] mt-1">
          Prise en main : jeu de démonstration, météo réelle ou simulée, corrélations, prévision
          7 jours, sauvegarde et confidentialité.
        </p>
      </div>

      <article
        className="bg-white border border-[#E4E7EC] rounded-lg p-6 sm:p-8 guide-md"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

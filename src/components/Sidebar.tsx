import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Building2,
  ClipboardCheck,
  CloudRain,
  FileSpreadsheet,
  HardDrive,
  MapPin,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PROFILE_TYPE_LABELS,
  type ProfileType,
  type Site,
  type ViewId,
} from '../types/domain';

interface SidebarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  sites: Site[];
  activeSiteId: string;
  onSelectSite: (siteId: string) => void;
  openAlertsCount: number;
  profileType: ProfileType;
  isSampleData: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof BarChart3 }[] = [
  { id: 'overview', label: 'Tableau de bord', icon: BarChart3 },
  { id: 'correlation', label: 'Corrélation météo', icon: CloudRain },
  { id: 'import', label: 'Import relevés', icon: FileSpreadsheet },
  { id: 'zones', label: 'Zones & Pièges', icon: MapPin },
  { id: 'alerts', label: 'Alertes & CAPA', icon: AlertTriangle },
  { id: 'audit', label: 'Rapport d’audit', icon: ClipboardCheck },
  { id: 'guide', label: 'Guide d’utilisation', icon: BookOpen },
  { id: 'settings', label: 'Paramétrage', icon: Settings },
];

export function Sidebar({
  activeView,
  onSelectView,
  sites,
  activeSiteId,
  onSelectSite,
  openAlertsCount,
  profileType,
  isSampleData,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#112122] text-[#E6ECEC] w-[264px] shrink-0">
      {/* Brand mark */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
        <span className="text-[19px] font-bold tracking-tight text-white whitespace-nowrap">
          BioVigie
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer la navigation"
          className="lg:hidden p-1.5 text-white/70 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Site switcher */}
      <div className="px-4 py-4 border-b border-white/10">
        <label
          htmlFor="sidebar-site-select"
          className="flex items-center gap-1.5 text-[11px] font-medium text-[#9DB0B0] mb-1.5"
        >
          <Building2 className="w-3.5 h-3.5" />
          Site surveillé
        </label>
        {sites.length > 0 ? (
          <select
            id="sidebar-site-select"
            value={activeSiteId}
            onChange={(e) => onSelectSite(e.target.value)}
            className="w-full bg-[#193031] border border-white/15 rounded-md px-2.5 py-2 text-[13px] font-medium text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]/60 cursor-pointer"
          >
            {sites.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#112122] text-white">
                {s.name}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs text-[#9DB0B0]">Aucun site configuré</p>
        )}
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto" aria-label="Navigation principale">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0F766E] text-white'
                  : 'text-[#C2D0D0] hover:bg-white/8 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0 opacity-90" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'alerts' && openAlertsCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-[#FCD34D]">
                  {openAlertsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Storage indicator */}
      <div className="p-4 border-t border-white/10">
        <div className="flex items-start gap-2">
          {isSampleData ? (
            <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#9DB0B0]" />
          ) : (
            <HardDrive className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#9DB0B0]" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">
              {isSampleData ? 'Données d’exemple' : 'Vos données'}
            </p>
            <p className="text-[11px] text-[#9DB0B0] leading-snug mt-0.5">
              {isSampleData
                ? `Aperçu interactif · ${PROFILE_TYPE_LABELS[profileType]}`
                : `Enregistrées sur cet appareil · ${PROFILE_TYPE_LABELS[profileType]}`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex h-screen sticky top-0 no-print">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-2xl">{navContent}</div>
        </div>
      )}
    </>
  );
}

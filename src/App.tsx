import { useCallback, useEffect, useMemo, useState } from 'react';
import { Menu } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { CorrelationView } from './components/CorrelationView';
import { ImportView } from './components/ImportView';
import { ZonesTrapsView } from './components/ZonesTrapsView';
import { AlertsCapaView } from './components/AlertsCapaView';
import { AuditReportView } from './components/AuditReportView';
import { GuideView } from './components/GuideView';
import { SettingsView } from './components/SettingsView';
import {
  ACTIVITY_PRESETS,
  DEFAULT_IMPORT_TEMPLATES,
  DEFAULT_INSECT_GROUPS,
  generateDemoDataset,
} from './lib/presets';
import { addDaysISO, enrichReadings } from './lib/analyticsEngine';
import { fetchOpenMeteoWeather } from './lib/weatherService';
import {
  WORKSPACE_VERSION,
  downloadWorkspace,
  localStorageAdapter,
  parseWorkspace,
  type Workspace,
} from './lib/storage';
import type {
  AlertRecord,
  CapaAction,
  EnrichedReading,
  ImportProfile,
  InsectGroupConfig,
  ProfileType,
  Reading,
  Site,
  Trap,
  ViewId,
  WeatherDay,
  Zone,
} from './types/domain';

const VIEW_TITLES: Record<ViewId, string> = {
  overview: 'Tableau de bord',
  correlation: 'Corrélation météo',
  import: 'Import relevés',
  zones: 'Zones & Pièges',
  alerts: 'Alertes & CAPA',
  audit: 'Rapport d’audit',
  guide: 'Guide d’utilisation',
  settings: 'Paramétrage',
};

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function BioVigieApp() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileType, setProfileType] = useState<ProfileType>('quality_manager');
  const [pendingAnomaly, setPendingAnomaly] = useState<EnrichedReading | null>(null);

  const [appError, setAppError] = useState<string | null>(null);
  const [isSyncingWeather, setIsSyncingWeather] = useState(false);
  const [weatherSyncMessage, setWeatherSyncMessage] = useState<string | null>(null);

  // Core data state
  const [sites, setSites] = useState<Site[]>([]);
  const [activeSiteId, setActiveSiteId] = useState<string>('');
  const [zones, setZones] = useState<Zone[]>([]);
  const [traps, setTraps] = useState<Trap[]>([]);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [weatherBySite, setWeatherBySite] = useState<Record<string, WeatherDay[]>>({});
  // ISO date of the last REAL Open-Meteo sync, per site (absent = simulated demo weather)
  const [weatherSyncedAt, setWeatherSyncedAt] = useState<Record<string, string>>({});
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [capas, setCapas] = useState<CapaAction[]>([]);
  const [insectGroups, setInsectGroups] = useState<InsectGroupConfig[]>(DEFAULT_INSECT_GROUPS);
  const [importProfiles, setImportProfiles] = useState<ImportProfile[]>([]);

  // true = the built-in example dataset (not yet saved); false = the user's own data
  const [isSampleData, setIsSampleData] = useState(true);

  // Load demo dataset (used on first launch and after a reset)
  const loadDemoData = useCallback(() => {
    const demo = generateDemoDataset();
    setSites(demo.sites);
    setActiveSiteId(demo.sites[0].id);
    setZones(demo.zones);
    setTraps(demo.traps);
    setReadings(demo.readings);
    setWeatherBySite(demo.weatherBySite);
    setAlerts(demo.alerts);
    setCapas(demo.capas);
    setInsectGroups(demo.insectGroups);
    setImportProfiles(
      DEFAULT_IMPORT_TEMPLATES.map((tpl, idx) => ({
        ...tpl,
        id: `demo-tpl-${idx}`,
        ownerId: 'demo',
      }))
    );
    setProfileType('quality_manager');
  }, []);

  // Hydration: restore the saved workspace, or start from the demo dataset
  useEffect(() => {
    const saved = localStorageAdapter.load();
    if (saved) {
      setSites(saved.sites);
      setActiveSiteId(
        saved.activeSiteId && saved.sites.some((s) => s.id === saved.activeSiteId)
          ? saved.activeSiteId
          : saved.sites[0]?.id ?? ''
      );
      setZones(saved.zones);
      setTraps(saved.traps);
      setReadings(saved.readings);
      setWeatherBySite(saved.weatherBySite);
      setWeatherSyncedAt(saved.weatherSyncedAt ?? {});
      setAlerts(saved.alerts);
      setCapas(saved.capas);
      setInsectGroups(saved.insectGroups.length > 0 ? saved.insectGroups : DEFAULT_INSECT_GROUPS);
      setImportProfiles(saved.importProfiles);
      setProfileType(saved.profileType);
      setIsSampleData(false);
    } else {
      loadDemoData();
      setIsSampleData(true);
    }
    setIsHydrated(true);
  }, [loadDemoData]);

  // Auto-save (debounced) once the data belongs to the user
  useEffect(() => {
    if (!isHydrated || isSampleData) return;
    const timer = window.setTimeout(() => {
      try {
        const workspace: Workspace = {
          version: WORKSPACE_VERSION,
          updatedAt: new Date().toISOString(),
          profileType,
          activeSiteId,
          sites,
          zones,
          traps,
          readings,
          weatherBySite,
          weatherSyncedAt,
          alerts,
          capas,
          insectGroups,
          importProfiles,
        };
        localStorageAdapter.save(workspace);
      } catch (err) {
        console.error('BioVigie — sauvegarde impossible :', err);
        setAppError(
          'Enregistrement impossible : le stockage du navigateur est plein ou indisponible. Exportez vos données (Paramétrage › Données) avant de continuer.'
        );
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    isHydrated,
    isSampleData,
    profileType,
    activeSiteId,
    sites,
    zones,
    traps,
    readings,
    weatherBySite,
    weatherSyncedAt,
    alerts,
    capas,
    insectGroups,
    importProfiles,
  ]);

  const activeSite = useMemo(
    () => sites.find((s) => s.id === activeSiteId) ?? null,
    [sites, activeSiteId]
  );

  const siteZones = useMemo(
    () => zones.filter((z) => z.siteId === activeSiteId),
    [zones, activeSiteId]
  );
  const siteTraps = useMemo(
    () => traps.filter((t) => t.siteId === activeSiteId),
    [traps, activeSiteId]
  );
  const siteReadings = useMemo(
    () => readings.filter((r) => r.siteId === activeSiteId),
    [readings, activeSiteId]
  );
  const siteWeather = useMemo(
    () => weatherBySite[activeSiteId] ?? [],
    [weatherBySite, activeSiteId]
  );
  const siteAlerts = useMemo(
    () => alerts.filter((a) => a.siteId === activeSiteId),
    [alerts, activeSiteId]
  );
  const siteCapas = useMemo(
    () => capas.filter((c) => c.siteId === activeSiteId),
    [capas, activeSiteId]
  );

  const enrichedReadings = useMemo(
    () => enrichReadings(siteReadings, siteWeather, siteZones, siteTraps, insectGroups, activeSite),
    [siteReadings, siteWeather, siteZones, siteTraps, insectGroups, activeSite]
  );

  const openAlertsCount = useMemo(
    () => siteAlerts.filter((a) => a.status !== 'closed').length,
    [siteAlerts]
  );
  const openCapasCount = useMemo(
    () => siteCapas.filter((c) => c.status !== 'closed').length,
    [siteCapas]
  );

  // Handlers — every mutation transitions the example dataset into the user's own workspace
  const handleSyncWeather = async () => {
    if (!activeSite) return;
    setIsSyncingWeather(true);
    setWeatherSyncMessage(null);
    try {
      const dates = siteReadings.map((r) => r.date).sort();
      const today = new Date().toISOString().slice(0, 10);
      const startDate = dates.length > 0 ? addDaysISO(dates[0], -35) : addDaysISO(today, -120);
      const endDate = dates.length > 0 ? (dates[dates.length - 1] > today ? today : dates[dates.length - 1]) : today;

      const days = await fetchOpenMeteoWeather(
        activeSite.latitude,
        activeSite.longitude,
        startDate,
        endDate
      );
      if (days.length === 0) {
        setWeatherSyncMessage('Aucune donnée météo retournée pour cette plage.');
        return;
      }
      setWeatherBySite((prev) => ({ ...prev, [activeSite.id]: days }));
      setWeatherSyncedAt((prev) => ({ ...prev, [activeSite.id]: new Date().toISOString() }));
      setIsSampleData(false);
      setWeatherSyncMessage(
        `${days.length} jours de données météo réelles Open-Meteo synchronisés (${activeSite.city}).`
      );
    } catch (err) {
      setWeatherSyncMessage(
        err instanceof Error ? err.message : 'Échec de synchronisation Open-Meteo.'
      );
    } finally {
      setIsSyncingWeather(false);
    }
  };

  const handleCreateSite = async (
    input: Omit<Site, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    applyPresetZones: boolean
  ) => {
    const preset = ACTIVITY_PRESETS.find((p) => p.id === input.activityPresetId);
    const newSite: Site = { ...input, id: makeLocalId('site'), ownerId: 'demo' };
    setSites((prev) => [...prev, newSite]);
    if (applyPresetZones && preset) {
      const newZones: Zone[] = preset.defaultZones.map((z) => ({
        id: makeLocalId('zone'),
        ownerId: 'demo',
        siteId: newSite.id,
        ...z,
      }));
      setZones((prev) => [...prev, ...newZones]);
    }
    setActiveSiteId(newSite.id);
    setIsSampleData(false);
  };

  const handleUpdateSite = async (
    siteId: string,
    patch: Partial<Omit<Site, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => {
    setSites((prev) => prev.map((s) => (s.id === siteId ? { ...s, ...patch } : s)));
    setIsSampleData(false);
  };

  const handleDeleteSite = async (siteId: string) => {
    setSites((prev) => {
      const remaining = prev.filter((s) => s.id !== siteId);
      setActiveSiteId(remaining[0]?.id ?? '');
      return remaining;
    });
    setZones((prev) => prev.filter((z) => z.siteId !== siteId));
    setTraps((prev) => prev.filter((t) => t.siteId !== siteId));
    setReadings((prev) => prev.filter((r) => r.siteId !== siteId));
    setAlerts((prev) => prev.filter((a) => a.siteId !== siteId));
    setCapas((prev) => prev.filter((c) => c.siteId !== siteId));
    setWeatherBySite((prev) => {
      const next = { ...prev };
      delete next[siteId];
      return next;
    });
    setIsSampleData(false);
  };

  const handleImportReadings = async (
    rows: Omit<Reading, 'id' | 'ownerId' | 'siteId' | 'createdAt'>[]
  ) => {
    if (!activeSite) return;
    const localRows: Reading[] = rows.map((r) => ({
      ...r,
      id: makeLocalId('rdg'),
      ownerId: 'demo',
      siteId: activeSite.id,
    }));
    setReadings((prev) => [...localRows, ...prev]);
    setIsSampleData(false);
  };

  const handleSaveProfile = async (
    profile: Omit<ImportProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    setImportProfiles((prev) => [{ ...profile, id: makeLocalId('imp'), ownerId: 'demo' }, ...prev]);
    setIsSampleData(false);
  };

  const handleDeleteImportProfile = async (profileId: string) => {
    setImportProfiles((prev) => prev.filter((p) => p.id !== profileId));
    setIsSampleData(false);
  };

  const handleCreateZone = async (
    input: Omit<Zone, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!activeSite) return;
    setZones((prev) => [
      ...prev,
      { ...input, id: makeLocalId('zone'), ownerId: 'demo', siteId: activeSite.id },
    ]);
    setIsSampleData(false);
  };

  const handleDeleteZone = async (zoneId: string) => {
    if (!activeSite) return;
    setZones((prev) => prev.filter((z) => z.id !== zoneId));
    setTraps((prev) => prev.filter((t) => t.zoneId !== zoneId));
    setIsSampleData(false);
  };

  const handleCreateTrap = async (
    input: Omit<Trap, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!activeSite) return;
    setTraps((prev) => [
      ...prev,
      { ...input, id: makeLocalId('trap'), ownerId: 'demo', siteId: activeSite.id },
    ]);
    setIsSampleData(false);
  };

  const handleDeleteTrap = async (trapId: string) => {
    if (!activeSite) return;
    setTraps((prev) => prev.filter((t) => t.id !== trapId));
    setIsSampleData(false);
  };

  const handleCreateAlert = async (
    input: Omit<AlertRecord, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>
  ): Promise<AlertRecord> => {
    if (!activeSite) throw new Error('Aucun site actif');
    const local: AlertRecord = {
      ...input,
      id: makeLocalId('alrt'),
      ownerId: 'demo',
      siteId: activeSite.id,
    };
    setAlerts((prev) => [local, ...prev]);
    setIsSampleData(false);
    return local;
  };

  const handleUpdateAlert = async (
    alertId: string,
    patch: Partial<Pick<AlertRecord, 'status' | 'rootCause' | 'resolutionNote'>>
  ) => {
    if (!activeSite) return;
    setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, ...patch } : a)));
    setIsSampleData(false);
  };

  const handleCreateCapa = async (
    input: Omit<CapaAction, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!activeSite) return;
    setCapas((prev) => [
      ...prev,
      { ...input, id: makeLocalId('capa'), ownerId: 'demo', siteId: activeSite.id },
    ]);
    setIsSampleData(false);
  };

  const handleUpdateCapa = async (
    capaId: string,
    patch: Partial<Omit<CapaAction, 'id' | 'ownerId' | 'siteId' | 'createdAt' | 'updatedAt'>>
  ) => {
    if (!activeSite) return;
    setCapas((prev) => prev.map((c) => (c.id === capaId ? { ...c, ...patch } : c)));
    setIsSampleData(false);
  };

  const handleDeleteCapa = async (capaId: string) => {
    if (!activeSite) return;
    setCapas((prev) => prev.filter((c) => c.id !== capaId));
    setIsSampleData(false);
  };

  const handleSaveInsectGroup = async (
    group: Omit<InsectGroupConfig, 'ownerId' | 'updatedAt'>
  ) => {
    const next: InsectGroupConfig = { ...group, ownerId: 'demo' };
    setInsectGroups((prev) => {
      const exists = prev.some((g) => g.id === next.id);
      return exists ? prev.map((g) => (g.id === next.id ? next : g)) : [...prev, next];
    });
    setIsSampleData(false);
  };

  const handleDeleteInsectGroup = async (groupId: string) => {
    setInsectGroups((prev) => prev.filter((g) => g.id !== groupId));
    setIsSampleData(false);
  };

  // Adds a complete example factory on top of the user's own workspace
  const handleSeedDemoData = async () => {
    const demo = generateDemoDataset();
    const siteSrc = demo.sites[0];
    const newSiteId = makeLocalId('site');
    const newSite: Site = { ...siteSrc, id: newSiteId };

    const zoneIdMap = new Map<string, string>();
    const newZones: Zone[] = demo.zones
      .filter((z) => z.siteId === siteSrc.id)
      .map((z) => {
        const id = makeLocalId('zone');
        zoneIdMap.set(z.id, id);
        return { ...z, id, siteId: newSiteId };
      });

    const newTraps: Trap[] = demo.traps
      .filter((t) => t.siteId === siteSrc.id)
      .map((t) => ({
        ...t,
        id: makeLocalId('trap'),
        siteId: newSiteId,
        zoneId: zoneIdMap.get(t.zoneId) ?? '',
      }));

    const newReadings: Reading[] = demo.readings
      .filter((r) => r.siteId === siteSrc.id)
      .map((r) => ({
        ...r,
        id: makeLocalId('rdg'),
        siteId: newSiteId,
        zoneId: r.zoneId ? zoneIdMap.get(r.zoneId) : undefined,
      }));

    const alertIdMap = new Map<string, string>();
    const newAlerts: AlertRecord[] = demo.alerts
      .filter((a) => a.siteId === siteSrc.id)
      .map((a) => {
        const id = makeLocalId('alrt');
        alertIdMap.set(a.id, id);
        return { ...a, id, siteId: newSiteId };
      });

    const newCapas: CapaAction[] = demo.capas
      .filter((c) => c.siteId === siteSrc.id)
      .map((c) => ({
        ...c,
        id: makeLocalId('capa'),
        siteId: newSiteId,
        alertId: c.alertId ? alertIdMap.get(c.alertId) : undefined,
      }));

    setSites((prev) => [...prev, newSite]);
    setZones((prev) => [...prev, ...newZones]);
    setTraps((prev) => [...prev, ...newTraps]);
    setReadings((prev) => [...prev, ...newReadings]);
    setWeatherBySite((prev) => ({ ...prev, [newSiteId]: demo.weatherBySite[siteSrc.id] ?? [] }));
    setAlerts((prev) => [...prev, ...newAlerts]);
    setCapas((prev) => [...prev, ...newCapas]);
    if (insectGroups.length === 0) {
      setInsectGroups(DEFAULT_INSECT_GROUPS.slice(0, 6));
    }
    setActiveSiteId(newSiteId);
    setIsSampleData(false);
    setActiveView('overview');
  };

  const handleExportData = () => {
    const workspace: Workspace = {
      version: WORKSPACE_VERSION,
      updatedAt: new Date().toISOString(),
      profileType,
      activeSiteId,
      sites,
      zones,
      traps,
      readings,
      weatherBySite,
      weatherSyncedAt,
      alerts,
      capas,
      insectGroups,
      importProfiles,
    };
    downloadWorkspace(workspace);
  };

  const handleImportData = async (file: File) => {
    const text = await file.text();
    const ws = parseWorkspace(text);
    setSites(ws.sites);
    setActiveSiteId(
      ws.activeSiteId && ws.sites.some((s) => s.id === ws.activeSiteId)
        ? ws.activeSiteId
        : ws.sites[0]?.id ?? ''
    );
    setZones(ws.zones);
    setTraps(ws.traps);
    setReadings(ws.readings);
    setWeatherBySite(ws.weatherBySite);
    setWeatherSyncedAt(ws.weatherSyncedAt ?? {});
    setAlerts(ws.alerts);
    setCapas(ws.capas);
    setInsectGroups(ws.insectGroups.length > 0 ? ws.insectGroups : DEFAULT_INSECT_GROUPS);
    setImportProfiles(ws.importProfiles);
    setProfileType(ws.profileType);
    setIsSampleData(false);
    setAppError(null);
  };

  const handleResetData = async () => {
    localStorageAdapter.clear();
    loadDemoData();
    setWeatherSyncedAt({});
    setIsSampleData(true);
    setAppError(null);
  };

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <div className="text-sm text-[#475467]">Initialisation de BioVigie…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        sites={sites}
        activeSiteId={activeSiteId}
        onSelectSite={setActiveSiteId}
        openAlertsCount={openAlertsCount}
        profileType={profileType}
        isSampleData={isSampleData}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar — single row, clean contextual breadcrumb + storage indicator */}
        <header className="h-14 bg-white border-b border-[#E4E7EC] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir la navigation"
              className="lg:hidden p-1.5 -ml-1.5 text-[#344054] hover:text-[#111827] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="lg:hidden font-bold text-[#111827]">BioVigie</span>
              <span className="lg:hidden text-[#CBD5E1]">/</span>
              <span className="font-semibold text-[#111827] whitespace-nowrap">
                {VIEW_TITLES[activeView]}
              </span>
              {isSampleData && (
                <span className="hidden sm:inline text-xs text-[#667085] whitespace-nowrap">
                  · Aperçu interactif
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-[#667085] whitespace-nowrap hidden sm:inline">
              {isSampleData
                ? 'Données d’exemple'
                : activeSite
                  ? `${activeSite.primaryStandard} · sur cet appareil`
                  : 'Sauvegardé sur cet appareil'}
            </span>
          </div>
        </header>

        {/* Main content viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto space-y-5">
          {appError && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3 text-[13px] text-[#B91C1C]">
              {appError}
            </div>
          )}

          {/* Empty workspace onboarding */}
          {sites.length === 0 && activeView !== 'settings' && (
            <section className="bg-white border border-[#E4E7EC] rounded-lg p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#111827]">
                  Bienvenue sur BioVigie
                </h2>
                <p className="text-sm text-[#475467] mt-1 max-w-xl">
                  Vos données restent sur cet appareil. Chargez un site d’exemple pré-rempli pour
                  explorer immédiatement l’analyse météo, ou configurez votre premier site réel.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSeedDemoData}
                  className="px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] cursor-pointer whitespace-nowrap"
                >
                  Charger un site d’exemple
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('settings')}
                  className="px-4 py-2 text-[13px] font-medium bg-white border border-[#D0D5DD] text-[#111827] rounded-md hover:bg-[#F9FAFB] cursor-pointer whitespace-nowrap"
                >
                  Créer mon site
                </button>
              </div>
            </section>
          )}

          <>
            {activeView === 'overview' && (
              <OverviewView
                site={activeSite}
                enrichedReadings={enrichedReadings}
                zones={siteZones}
                insectGroups={insectGroups}
                openCapasCount={openCapasCount}
                weatherCount={siteWeather.length}
                onNavigate={setActiveView}
                onQualifyAnomaly={(reading) => {
                  setPendingAnomaly(reading);
                  setActiveView('alerts');
                }}
              />
            )}

            {activeView === 'correlation' && (
              <CorrelationView
                site={activeSite}
                enrichedReadings={enrichedReadings}
                weatherDays={siteWeather}
                insectGroups={insectGroups}
                onSyncWeather={handleSyncWeather}
                isSyncingWeather={isSyncingWeather}
                weatherSyncMessage={weatherSyncMessage}
                weatherSyncedAt={weatherSyncedAt[activeSiteId] ?? null}
              />
            )}

            {activeView === 'import' && (
              <ImportView
                site={activeSite}
                zones={siteZones}
                insectGroups={insectGroups}
                importProfiles={importProfiles}
                onImportReadings={handleImportReadings}
                onSaveProfile={handleSaveProfile}
              />
            )}

            {activeView === 'zones' && (
              <ZonesTrapsView
                site={activeSite}
                zones={siteZones}
                traps={siteTraps}
                insectGroups={insectGroups}
                enrichedReadings={enrichedReadings}
                onCreateZone={handleCreateZone}
                onDeleteZone={handleDeleteZone}
                onCreateTrap={handleCreateTrap}
                onDeleteTrap={handleDeleteTrap}
              />
            )}

            {activeView === 'alerts' && (
              <AlertsCapaView
                site={activeSite}
                zones={siteZones}
                enrichedReadings={enrichedReadings}
                alerts={siteAlerts}
                capas={siteCapas}
                pendingAnomaly={pendingAnomaly}
                onClearPendingAnomaly={() => setPendingAnomaly(null)}
                onCreateAlert={handleCreateAlert}
                onUpdateAlert={handleUpdateAlert}
                onCreateCapa={handleCreateCapa}
                onUpdateCapa={handleUpdateCapa}
                onDeleteCapa={handleDeleteCapa}
              />
            )}

            {activeView === 'audit' && (
              <AuditReportView
                site={activeSite}
                enrichedReadings={enrichedReadings}
                weatherDays={siteWeather}
                alerts={siteAlerts}
                capas={siteCapas}
              />
            )}

            {activeView === 'guide' && <GuideView />}

            {activeView === 'settings' && (
              <SettingsView
                sites={sites}
                activeSite={activeSite}
                insectGroups={insectGroups}
                importProfiles={importProfiles}
                profileType={profileType}
                isSampleData={isSampleData}
                onChangeProfileType={(next) => {
                  setProfileType(next);
                  setIsSampleData(false);
                }}
                onCreateSite={handleCreateSite}
                onUpdateSite={handleUpdateSite}
                onDeleteSite={handleDeleteSite}
                onSaveInsectGroup={handleSaveInsectGroup}
                onDeleteInsectGroup={handleDeleteInsectGroup}
                onDeleteImportProfile={handleDeleteImportProfile}
                onSeedDemoData={handleSeedDemoData}
                onExportData={handleExportData}
                onImportData={handleImportData}
                onResetData={handleResetData}
              />
            )}
          </>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BioVigieApp />
    </ErrorBoundary>
  );
}

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { ACTIVITY_PRESETS } from '../lib/presets';
import { searchCityCoordinates, type GeoLocationResult } from '../lib/weatherService';
import { ConfirmDialog } from './ConfirmDialog';
import {
  PROFILE_TYPE_LABELS,
  SENSITIVITY_LABELS,
  STANDARD_CLAUSE_MAP,
  type FoodSafetyStandard,
  type ImportProfile,
  type InsectGroupConfig,
  type ProfileType,
  type SensitivityMode,
  type Site,
} from '../types/domain';

interface SettingsViewProps {
  sites: Site[];
  activeSite: Site | null;
  insectGroups: InsectGroupConfig[];
  importProfiles: ImportProfile[];
  profileType: ProfileType;
  isSampleData: boolean;
  onChangeProfileType: (type: ProfileType) => void;
  onCreateSite: (
    site: Omit<Site, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    applyPresetZones: boolean
  ) => Promise<void>;
  onUpdateSite: (
    siteId: string,
    patch: Partial<Omit<Site, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onDeleteSite: (siteId: string) => Promise<void>;
  onSaveInsectGroup: (group: Omit<InsectGroupConfig, 'ownerId' | 'updatedAt'>) => Promise<void>;
  onDeleteInsectGroup: (groupId: string) => Promise<void>;
  onDeleteImportProfile: (profileId: string) => Promise<void>;
  onSeedDemoData: () => Promise<void>;
  onExportData: () => void;
  onImportData: (file: File) => Promise<void>;
  onResetData: () => Promise<void>;
}

export function SettingsView({
  sites,
  activeSite,
  insectGroups,
  importProfiles,
  profileType,
  isSampleData,
  onChangeProfileType,
  onCreateSite,
  onUpdateSite,
  onDeleteSite,
  onSaveInsectGroup,
  onDeleteInsectGroup,
  onDeleteImportProfile,
  onSeedDemoData,
  onExportData,
  onImportData,
  onResetData,
}: SettingsViewProps) {
  const [subTab, setSubTab] = useState<'sites' | 'insects' | 'profiles' | 'data'>('sites');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<File | null>(null);
  const [isDeleteSiteOpen, setIsDeleteSiteOpen] = useState(false);

  // New site form
  const [siteName, setSiteName] = useState('');
  const [siteCode, setSiteCode] = useState('');
  const [presetId, setPresetId] = useState(ACTIVITY_PRESETS[0].id);
  const [standard, setStandard] = useState<FoodSafetyStandard>('BRCGS v9');
  const [providerName, setProviderName] = useState('');
  const [sensitivity, setSensitivity] = useState<SensitivityMode>('balanced');
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeoLocationResult[]>([]);
  const [selectedCity, setSelectedCity] = useState<GeoLocationResult>({
    name: 'Paris',
    country: 'France',
    latitude: 48.8566,
    longitude: 2.3522,
  });
  const [applyPresetZones, setApplyPresetZones] = useState(true);
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // New insect group form
  const [grpName, setGrpName] = useState('');
  const [grpCode, setGrpCode] = useState('');
  const [grpColor, setGrpColor] = useState('#0F766E');
  const [grpBaseTemp, setGrpBaseTemp] = useState('12');
  const [grpLag, setGrpLag] = useState('14');
  const [grpWarn, setGrpWarn] = useState('10');
  const [grpCrit, setGrpCrit] = useState('22');

  const handleCitySearch = async () => {
    if (cityQuery.trim().length < 2) return;
    setIsSearchingCity(true);
    try {
      const results = await searchCityCoordinates(cityQuery);
      setCityResults(results);
    } finally {
      setIsSearchingCity(false);
    }
  };

  const handleCreateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim()) return;
    const preset = ACTIVITY_PRESETS.find((p) => p.id === presetId);
    await onCreateSite(
      {
        name: siteName.trim(),
        code: siteCode.trim() || undefined,
        activityPresetId: presetId,
        activityLabel: preset?.label ?? 'Activité personnalisée',
        city: selectedCity.name,
        country: selectedCity.country,
        latitude: selectedCity.latitude,
        longitude: selectedCity.longitude,
        primaryStandard: standard,
        providerName: providerName.trim() || undefined,
        sensitivity,
        baselineWindowWeeks: 8,
        defaultLagDays: 14,
      },
      applyPresetZones
    );
    setSiteName('');
    setSiteCode('');
    setProviderName('');
    setFeedback({ kind: 'ok', text: 'Site créé et configuré avec ses zones par défaut.' });
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grpName.trim() || !grpCode.trim()) return;
    const warn = Math.max(0, Number(grpWarn) || 5);
    const crit = Math.max(warn, Number(grpCrit) || warn * 2);
    await onSaveInsectGroup({
      id: grpName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .slice(0, 32),
      name: grpName.trim(),
      shortCode: grpCode.trim().toUpperCase().slice(0, 8),
      color: grpColor,
      baseTempC: Number(grpBaseTemp) || 12,
      optTempMin: (Number(grpBaseTemp) || 12) + 8,
      optTempMax: (Number(grpBaseTemp) || 12) + 18,
      humiditySensitivity: 0.5,
      rainSensitivity: 0.2,
      windSensitivity: -0.25,
      typicalLagDays: Math.max(0, Math.min(42, Number(grpLag) || 14)),
      warningThreshold: warn,
      criticalThreshold: crit,
    });
    setGrpName('');
    setGrpCode('');
    setFeedback({ kind: 'ok', text: `Groupe d’insectes « ${grpName.trim()} » ajouté.` });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Paramétrage & adaptabilité métier
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            Adaptez BioVigie à votre filière agroalimentaire, vos groupes d’insectes, vos référentiels d’audit et les formats de vos prestataires.
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 bg-[#E9ECEF] rounded-md self-start md:self-auto">
          {(
            [
              ['sites', 'Sites & Activité'],
              ['insects', 'Groupes d’insectes'],
              ['profiles', 'Profils import'],
              ['data', 'Données & sauvegarde'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                subTab === id ? 'bg-white text-[#111827] shadow-xs' : 'text-[#475467] hover:text-[#111827]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-md px-4 py-3 text-[13px] ${
            feedback.kind === 'error'
              ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]'
              : 'bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E]'
          }`}
        >
          {feedback.kind === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          {feedback.text}
        </div>
      )}

      {/* Role Persona Selector */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#111827]">Profil utilisateur métier</h2>
          <p className="text-xs text-[#667085] mt-0.5">
            Adapte le vocabulaire et la présentation selon votre rôle.
          </p>
        </div>
        <div className="inline-flex items-center p-0.5 bg-[#F2F4F7] rounded-md self-start sm:self-auto">
          {(Object.entries(PROFILE_TYPE_LABELS) as [ProfileType, string][]).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => onChangeProfileType(k)}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                profileType === k ? 'bg-white text-[#111827] shadow-xs' : 'text-[#475467]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {subTab === 'sites' && (
        <div className="space-y-6">
          {/* Active Site Calibration */}
          {activeSite && (
            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#111827]">
                    Réglages du site actif : {activeSite.name}
                  </h2>
                  <p className="text-xs text-[#667085] mt-0.5 font-mono tabular-nums">
                    Coordonnées Open-Meteo : {activeSite.latitude}, {activeSite.longitude} ({activeSite.city})
                  </p>
                </div>
                {sites.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setIsDeleteSiteOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Supprimer ce site
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">Référentiel principal</label>
                  <select
                    value={activeSite.primaryStandard}
                    onChange={(e) =>
                      onUpdateSite(activeSite.id, { primaryStandard: e.target.value as FoodSafetyStandard })
                    }
                    className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                  >
                    {(Object.keys(STANDARD_CLAUSE_MAP) as FoodSafetyStandard[]).map((std) => (
                      <option key={std} value={std}>{std}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">Sensibilité détection anomalies</label>
                  <select
                    value={activeSite.sensitivity}
                    onChange={(e) =>
                      onUpdateSite(activeSite.id, { sensitivity: e.target.value as SensitivityMode })
                    }
                    className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                  >
                    {(Object.entries(SENSITIVITY_LABELS) as [SensitivityMode, string][]).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">Prestataire 3D</label>
                  <input
                    type="text"
                    defaultValue={activeSite.providerName ?? ''}
                    onBlur={(e) => onUpdateSite(activeSite.id, { providerName: e.target.value })}
                    placeholder="Nom du prestataire"
                    className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Create New Site */}
          <section className="bg-white border border-[#E4E7EC] rounded-lg p-6">
            <h2 className="text-base font-semibold text-[#111827] mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#0F766E]" />
              Ajouter un nouveau site agroalimentaire
            </h2>
            <form onSubmit={handleCreateSite} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#344054] mb-1">Nom du site *</label>
                  <input
                    type="text"
                    required
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    placeholder="ex. Usine Bretagne — Produits laitiers"
                    className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">Code interne</label>
                  <input
                    type="text"
                    value={siteCode}
                    onChange={(e) => setSiteCode(e.target.value)}
                    placeholder="FR-BR-03"
                    className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#344054] mb-1">Modèle d’activité (filière)</label>
                  <select
                    value={presetId}
                    onChange={(e) => {
                      setPresetId(e.target.value);
                      const p = ACTIVITY_PRESETS.find((x) => x.id === e.target.value);
                      if (p) {
                        setStandard(p.defaultStandard);
                        setSensitivity(p.defaultSensitivity);
                      }
                    }}
                    className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                  >
                    {ACTIVITY_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#344054] mb-1">Référentiel</label>
                  <select
                    value={standard}
                    onChange={(e) => setStandard(e.target.value as FoodSafetyStandard)}
                    className="w-full border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] bg-white cursor-pointer"
                  >
                    {(Object.keys(STANDARD_CLAUSE_MAP) as FoodSafetyStandard[]).map((std) => (
                      <option key={std} value={std}>{std}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Open-Meteo City Search */}
              <div className="bg-[#F9FAFB] border border-[#EAECF0] rounded-md p-4 space-y-3">
                <label className="block text-xs font-medium text-[#344054]">
                  Localisation météo (géocodage automatique Open-Meteo)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cityQuery}
                    onChange={(e) => setCityQuery(e.target.value)}
                    placeholder="Rechercher une ville (ex. Rennes, Toulouse, Bruxelles…)"
                    className="flex-1 bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={handleCitySearch}
                    disabled={isSearchingCity}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-md hover:bg-[#F2F4F7] cursor-pointer"
                  >
                    {isSearchingCity ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Chercher
                  </button>
                </div>
                {cityResults.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {cityResults.map((c, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setSelectedCity(c);
                          setCityResults([]);
                          setCityQuery(`${c.name}, ${c.country}`);
                        }}
                        className="px-2.5 py-1 text-xs bg-white border border-[#D0D5DD] rounded hover:border-[#0F766E] cursor-pointer"
                      >
                        {c.name}{c.admin1 ? ` (${c.admin1})` : ''}, {c.country}
                      </button>
                    ))}
                  </div>
                )}
                <p className="text-xs text-[#475467] font-mono tabular-nums">
                  Ville retenue : <strong>{selectedCity.name}</strong> ({selectedCity.country}) · lat {selectedCity.latitude} / lon {selectedCity.longitude}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[#344054] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyPresetZones}
                    onChange={(e) => setApplyPresetZones(e.target.checked)}
                    className="rounded border-[#D0D5DD] text-[#0F766E]"
                  />
                  Pré-remplir automatiquement les zones recommandées pour cette filière
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] cursor-pointer"
                >
                  Créer le site
                </button>
              </div>
            </form>
          </section>

          {/* Demo Data Seeder — only once the user has their own workspace */}
          {!isSampleData && (
            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#0F766E]" />
                  Charger un site d’exemple complet dans vos données
                </h2>
                <p className="text-xs text-[#667085] mt-0.5">
                  Crée une usine de boulangerie industrielle pré-remplie (zones, pièges, 6 mois de relevés, météo, alertes et CAPA) pour tester toutes les analyses.
                </p>
              </div>
              <button
                type="button"
                disabled={isSeeding}
                onClick={async () => {
                  setIsSeeding(true);
                  try {
                    await onSeedDemoData();
                    setFeedback({ kind: 'ok', text: 'Site d’exemple ajouté à vos données.' });
                  } finally {
                    setIsSeeding(false);
                  }
                }}
                className="px-4 py-2 text-xs font-medium bg-white border border-[#D0D5DD] text-[#111827] rounded-md hover:bg-[#F9FAFB] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {isSeeding ? 'Création en cours…' : 'Charger le site d’exemple'}
              </button>
            </section>
          )}
        </div>
      )}

      {subTab === 'insects' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC]">
              <h2 className="text-base font-semibold text-[#111827]">
                Référentiel biologique des groupes d’insectes ({insectGroups.length})
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Ajustez le seuil thermique de base (°C), le décalage météo type (en jours) et les seuils d’alerte/critique de chaque famille.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E4E7EC] text-xs font-medium text-[#667085]">
                    <th className="py-2.5 px-5">Groupe</th>
                    <th className="py-2.5 px-4 text-right">T° base</th>
                    <th className="py-2.5 px-4 text-right">Décalage type</th>
                    <th className="py-2.5 px-4 text-right">Seuil alerte</th>
                    <th className="py-2.5 px-4 text-right">Seuil critique</th>
                    <th className="py-2.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {insectGroups.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F9FAFB]">
                      <td className="py-3 px-5">
                        <div className="font-medium text-[#111827]">{g.name}</div>
                        <div className="text-[11px] font-mono text-[#667085]">{g.shortCode}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">{g.baseTempC}°C</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">J-{g.typicalLagDays}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">{g.warningThreshold}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold">{g.criticalThreshold}</td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteInsectGroup(g.id)}
                          aria-label={`Supprimer ${g.name}`}
                          className="p-1.5 text-[#667085] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleAddGroup} className="p-5 bg-[#F9FAFB] border-t border-[#E4E7EC] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[#344054] mb-1">Nom du groupe *</label>
                <input
                  type="text"
                  required
                  value={grpName}
                  onChange={(e) => setGrpName(e.target.value)}
                  placeholder="ex. Pyrale du cacao"
                  className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">Code *</label>
                <input
                  type="text"
                  required
                  maxLength={8}
                  value={grpCode}
                  onChange={(e) => setGrpCode(e.target.value)}
                  placeholder="PYR"
                  className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">T° base (°C)</label>
                <input
                  type="number"
                  value={grpBaseTemp}
                  onChange={(e) => setGrpBaseTemp(e.target.value)}
                  className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">Lag (jours)</label>
                <input
                  type="number"
                  min={0}
                  max={42}
                  value={grpLag}
                  onChange={(e) => setGrpLag(e.target.value)}
                  className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#344054] mb-1">Alerte</label>
                  <input
                    type="number"
                    min={0}
                    value={grpWarn}
                    onChange={(e) => setGrpWarn(e.target.value)}
                    className="w-full bg-white border border-[#D0D5DD] rounded-md px-2 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#344054] mb-1">Crit.</label>
                  <input
                    type="number"
                    min={0}
                    value={grpCrit}
                    onChange={(e) => setGrpCrit(e.target.value)}
                    className="w-full bg-white border border-[#D0D5DD] rounded-md px-2 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1">Couleur</label>
                <input
                  type="color"
                  value={grpColor}
                  onChange={(e) => setGrpColor(e.target.value)}
                  aria-label="Couleur du groupe d’insectes"
                  className="w-full h-[38px] bg-white border border-[#D0D5DD] rounded-md px-1.5 py-1.5 cursor-pointer"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Ajouter
              </button>
            </form>
          </section>
        </div>
      )}

      {subTab === 'profiles' && (
        <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E7EC]">
            <h2 className="text-base font-semibold text-[#111827]">
              Profils de mapping prestataires ({importProfiles.length})
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Enregistrez de nouveaux profils directement depuis l’onglet « Import relevés » après avoir associé les colonnes d’un prestataire.
            </p>
          </div>
          {importProfiles.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#667085]">
              Aucun profil prestataire personnalisé pour le moment.
            </div>
          ) : (
            <div className="divide-y divide-[#EAECF0]">
              {importProfiles.map((p) => (
                <div key={p.id} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{p.name}</p>
                    <p className="text-xs text-[#667085] font-mono mt-0.5">
                      {p.providerName} · Piège: {p.trapCodeCol} · Date: {p.dateCol} ({p.dateFormat}) · Captures: {p.countCol}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteImportProfile(p.id)}
                    aria-label={`Supprimer ${p.name}`}
                    className="p-1.5 text-[#667085] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {subTab === 'data' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
                <Database className="w-4 h-4 text-[#0F766E]" />
                Où vivent vos données ?
              </h2>
              <p className="text-xs text-[#667085] mt-1 max-w-2xl leading-relaxed">
                BioVigie n’a ni compte, ni serveur : toutes vos données (sites, pièges, relevés,
                météo, alertes, CAPA) sont enregistrées <strong>uniquement dans ce navigateur</strong>,
                sur cet appareil. Rien n’est transmis à un tiers. Étant donné cette localisation,
                pensez à <strong>exporter régulièrement une sauvegarde</strong> : effacer les données
                du navigateur ou changer d’appareil les fait disparaître.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onExportData}
                className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Exporter mes données (.json)
              </button>
              <label className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-white border border-[#D0D5DD] text-[#111827] rounded-md hover:bg-[#F9FAFB] cursor-pointer whitespace-nowrap">
                <Upload className="w-4 h-4" />
                Importer une sauvegarde
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) setPendingImport(file);
                  }}
                />
              </label>
            </div>
            <p className="text-[11px] text-[#98A2B3] font-mono">
              Format : fichier JSON « biovigie-sauvegarde-AAAA-MM-JJ.json » généré par l’export.
              L’import remplace l’intégralité des données actuelles.
            </p>
          </section>

          <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#B91C1C]" />
                Réinitialiser l’application
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Efface toutes les données enregistrées dans ce navigateur et restaure le jeu de
                démonstration. Action irréversible.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (
                  !window.confirm(
                    'Effacer toutes les données enregistrées dans ce navigateur ? Cette action est irréversible (pensez à exporter une sauvegarde).'
                  )
                ) {
                  return;
                }
                try {
                  await onResetData();
                  setFeedback({ kind: 'ok', text: 'Données effacées. Le jeu de démonstration est de retour.' });
                } catch {
                  setFeedback({ kind: 'error', text: 'La réinitialisation a échoué.' });
                }
              }}
              className="px-4 py-2 text-xs font-medium bg-white border border-[#FECACA] text-[#B91C1C] rounded-md hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap"
            >
              Tout effacer et recommencer
            </button>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={isDeleteSiteOpen}
        title={`Supprimer le site « ${activeSite?.name ?? ''} » ?`}
        message="Tous les relevés, zones, pièges, alertes et CAPA de ce site seront supprimés. Vous pourrez annuler pendant 30 secondes."
        confirmLabel="Supprimer le site"
        onConfirm={() => {
          if (activeSite) onDeleteSite(activeSite.id);
          setIsDeleteSiteOpen(false);
        }}
        onCancel={() => setIsDeleteSiteOpen(false)}
      />

      <ConfirmDialog
        open={pendingImport !== null}
        title="Remplacer toutes les données ?"
        message={
          pendingImport
            ? `L’import du fichier « ${pendingImport.name} » remplacera intégralement les données actuelles de ce navigateur (sites, relevés, météo, alertes, CAPA). Pensez à exporter une sauvegarde avant.`
            : ''
        }
        confirmLabel="Importer et remplacer"
        onConfirm={async () => {
          const file = pendingImport;
          setPendingImport(null);
          if (!file) return;
          try {
            await onImportData(file);
            setFeedback({ kind: 'ok', text: `Sauvegarde « ${file.name} » importée avec succès.` });
          } catch (err) {
            setFeedback({
              kind: 'error',
              text: err instanceof Error ? err.message : 'Import impossible : fichier invalide.',
            });
          }
        }}
        onCancel={() => setPendingImport(null)}
      />
    </div>
  );
}

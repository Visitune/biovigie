import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CloudSun,
  Download,
  Upload,
} from 'lucide-react';
import {
  buildWeeklyTrendSeries,
  computeTrendSlopePercent,
  formatLongDate,
} from '../lib/analyticsEngine';
import {
  STANDARD_CLAUSE_MAP,
  type EnrichedReading,
  type InsectGroupConfig,
  type Site,
  type ViewId,
  type Zone,
} from '../types/domain';
import { ClassificationText } from './StatusText';

interface OverviewViewProps {
  site: Site | null;
  enrichedReadings: EnrichedReading[];
  zones: Zone[];
  insectGroups: InsectGroupConfig[];
  openCapasCount: number;
  weatherCount: number;
  onNavigate: (view: ViewId) => void;
  onQualifyAnomaly: (reading: EnrichedReading) => void;
}

type WeatherOverlay = 'temp' | 'humidity' | 'rain';

export function OverviewView({
  site,
  enrichedReadings,
  zones,
  insectGroups,
  openCapasCount,
  weatherCount,
  onNavigate,
  onQualifyAnomaly,
}: OverviewViewProps) {
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [overlay, setOverlay] = useState<WeatherOverlay>('temp');

  const filtered = useMemo(() => {
    return enrichedReadings.filter((r) => {
      if (groupFilter !== 'all' && r.insectGroup !== groupFilter) return false;
      if (zoneFilter !== 'all' && r.resolvedZoneName !== zoneFilter) return false;
      return true;
    });
  }, [enrichedReadings, groupFilter, zoneFilter]);

  const series = useMemo(() => buildWeeklyTrendSeries(filtered), [filtered]);
  const trendPct = useMemo(() => computeTrendSlopePercent(series), [series]);

  const kpis = useMemo(() => {
    const totalCaptures = filtered.reduce((s, r) => s + r.count, 0);
    const abnormal = filtered.filter((r) => r.classification === 'abnormal').length;
    const meteoExpected = filtered.filter((r) => r.classification === 'meteo_expected').length;
    const warning = filtered.filter((r) => r.classification === 'warning').length;
    const compliant = filtered.length - abnormal;
    const complianceRate =
      filtered.length > 0 ? Math.round((compliant / filtered.length) * 100) : 100;
    return { totalCaptures, abnormal, meteoExpected, warning, complianceRate };
  }, [filtered]);

  const topAnomalies = useMemo(() => {
    return filtered
      .filter((r) => r.classification === 'abnormal' || r.classification === 'warning')
      .slice(0, 8);
  }, [filtered]);

  const zoneBreakdown = useMemo(() => {
    const map = new Map<string, { zoneName: string; captures: number; abnormal: number; expected: number }>();
    for (const r of filtered) {
      const curr = map.get(r.resolvedZoneName) ?? {
        zoneName: r.resolvedZoneName,
        captures: 0,
        abnormal: 0,
        expected: 0,
      };
      curr.captures += r.count;
      curr.expected += r.expectedCount;
      if (r.classification === 'abnormal') curr.abnormal += 1;
      map.set(r.resolvedZoneName, curr);
    }
    return [...map.values()].sort((a, b) => b.abnormal - a.abnormal || b.captures - a.captures);
  }, [filtered]);

  const uniqueZoneNames = useMemo(() => {
    const set = new Set<string>(zones.map((z) => z.name));
    enrichedReadings.forEach((r) => set.add(r.resolvedZoneName));
    return [...set];
  }, [zones, enrichedReadings]);

  const maxZoneCaptures = useMemo(
    () => Math.max(1, ...zoneBreakdown.map((z) => z.captures)),
    [zoneBreakdown]
  );

  const exportCsvSummary = () => {
    const header = ['date', 'piege', 'zone', 'groupe', 'captures', 'attendu_meteo', 'ratio', 'classification', 'hypothese'];
    const rows = filtered.map((r) => [
      r.date,
      r.trapCode,
      `"${r.resolvedZoneName.replace(/"/g, '""')}"`,
      `"${r.insectGroupName.replace(/"/g, '""')}"`,
      r.count,
      r.expectedCount,
      r.anomalyRatio,
      r.classification,
      `"${r.hypothesis.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `biovigie_analyse_${site?.code || 'site'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!site) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-12 text-center">
        <h2 className="text-lg font-semibold text-[#111827] mb-2">Aucun site configuré</h2>
        <p className="text-sm text-[#475467] max-w-md mx-auto mb-6">
          Créez votre premier site agroalimentaire ou chargez un jeu de démonstration dans le paramétrage pour commencer le suivi.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="px-4 py-2 bg-[#0F766E] text-white text-sm font-medium rounded-md hover:bg-[#115E59] transition-colors cursor-pointer"
        >
          Configurer un site
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Contextual Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            {site.name}
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            {site.activityLabel || 'Site agroalimentaire'}
            <span className="mx-2" aria-hidden="true">·</span>
            {site.city}{site.country ? `, ${site.country}` : ''}
            <span className="mx-2" aria-hidden="true">·</span>
            {STANDARD_CLAUSE_MAP[site.primaryStandard]}
            {weatherCount > 0 && (
              <>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{weatherCount} j</span> de météo liée
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportCsvSummary}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium bg-white border border-[#D0D5DD] text-[#344054] rounded-md hover:bg-[#F9FAFB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Exporter CSV
          </button>
          <button
            type="button"
            onClick={() => onNavigate('import')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Importer des relevés
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3 pb-2 border-b border-[#E4E7EC]">
        <div className="flex items-center gap-2">
          <label htmlFor="ov-group" className="text-xs font-medium text-[#667085]">
            Insectes
          </label>
          <select
            id="ov-group"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="bg-white border border-[#D0D5DD] rounded-md px-2.5 py-1.5 text-[13px] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 cursor-pointer"
          >
            <option value="all">Tous les groupes</option>
            {insectGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="ov-zone" className="text-xs font-medium text-[#667085]">
            Zone
          </label>
          <select
            id="ov-zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="bg-white border border-[#D0D5DD] rounded-md px-2.5 py-1.5 text-[13px] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 cursor-pointer"
          >
            <option value="all">Toutes les zones</option>
            {uniqueZoneNames.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
        {(groupFilter !== 'all' || zoneFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setGroupFilter('all');
              setZoneFilter('all');
            }}
            className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        )}
      </div>

      {/* KPI Strip — single clean horizontal hairline band */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E4E7EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC]">
        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Captures analysées</p>
          <div className="flex items-baseline gap-2.5 mt-2">
            <span className="font-mono tabular-nums text-3xl font-semibold text-[#111827]">
              {kpis.totalCaptures}
            </span>
            {trendPct !== null && (
              <span
                className={`font-mono tabular-nums text-xs font-medium ${
                  trendPct > 15 ? 'text-[#B45309]' : trendPct < -10 ? 'text-[#15803D]' : 'text-[#667085]'
                }`}
              >
                {trendPct > 0 ? '+' : ''}
                {trendPct}% tendance
              </span>
            )}
          </div>
          <p className="text-xs text-[#667085] mt-1">
            {filtered.length} relevés enregistrés
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Pics anormaux (hors météo)</p>
          <div className="flex items-baseline gap-2.5 mt-2">
            <span
              className={`font-mono tabular-nums text-3xl font-semibold ${
                kpis.abnormal > 0 ? 'text-[#B91C1C]' : 'text-[#111827]'
              }`}
            >
              {kpis.abnormal}
            </span>
            <span className="text-xs text-[#667085]">
              {kpis.warning} à surveiller
            </span>
          </div>
          <p className="text-xs text-[#667085] mt-1">
            Écarts non expliqués par le climat
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Hausses expliquées (météo)</p>
          <div className="flex items-baseline gap-2.5 mt-2">
            <span className="font-mono tabular-nums text-3xl font-semibold text-[#0369A1]">
              {kpis.meteoExpected}
            </span>
            <CloudSun className="w-4 h-4 text-[#0369A1]" />
          </div>
          <p className="text-xs text-[#667085] mt-1">
            Cohérentes avec le décalage thermique
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#667085]">Conformité & CAPA</p>
          <div className="flex items-baseline gap-2.5 mt-2">
            <span className="font-mono tabular-nums text-3xl font-semibold text-[#15803D]">
              {kpis.complianceRate}%
            </span>
            <span className="text-xs text-[#667085]">
              {openCapasCount} CAPA active{openCapasCount > 1 ? 's' : ''}
            </span>
          </div>
          <p className="text-xs text-[#667085] mt-1">
            Taux de relevés sans pic anormal
          </p>
        </div>
      </div>

      {/* Main Chart: Observed vs Weather-Expected + Climate Overlay */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              Captures observées vs niveau attendu selon la météo
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Comparez chaque relevé hebdomadaire à la courbe attendue calculée avec décalage climatique.
            </p>
          </div>
          <div className="inline-flex items-center p-0.5 bg-[#F2F4F7] rounded-md self-start sm:self-auto">
            {(
              [
                ['temp', 'Température (°C)'],
                ['humidity', 'Humidité (%)'],
                ['rain', 'Pluie (mm)'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setOverlay(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  overlay === key
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#667085] hover:text-[#111827]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {series.length === 0 ? (
          <div className="h-[320px] flex flex-col items-center justify-center text-center border border-dashed border-[#D0D5DD] rounded-md p-6">
            <p className="text-sm font-medium text-[#344054] mb-1">
              Aucun relevé sur ce filtre
            </p>
            <p className="text-xs text-[#667085] mb-4">
              Importez un fichier CSV ou Excel de votre prestataire pour visualiser les tendances météo.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('import')}
              className="px-3.5 py-2 text-xs font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] cursor-pointer"
            >
              Importer un fichier
            </button>
          </div>
        ) : (
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#667085' }}
                  axisLine={{ stroke: '#E4E7EC' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#667085' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#667085' }}
                  axisLine={false}
                  tickLine={false}
                  unit={overlay === 'temp' ? '°C' : overlay === 'humidity' ? '%' : 'mm'}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E4E7EC',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="expected"
                  name="Attendu (modèle météo)"
                  fill="#0F766E"
                  fillOpacity={0.1}
                  stroke="#0F766E"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
                <Bar
                  yAxisId="left"
                  dataKey="observed"
                  name="Captures observées"
                  fill="#1E293B"
                  radius={[3, 3, 0, 0]}
                  barSize={18}
                />
                {overlay === 'temp' && (
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="tempMeanC"
                    name="Temp. moy. (décalée) °C"
                    stroke="#D97706"
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                )}
                {overlay === 'humidity' && (
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="humidityPct"
                    name="Humidité moy. %"
                    stroke="#0369A1"
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                )}
                {overlay === 'rain' && (
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="precipMm"
                    name="Pluie cumulée (mm)"
                    stroke="#0284C7"
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Bottom split: Recent Anomalies Table + Zone Pressure */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
        <section className="xl:col-span-2 bg-white border border-[#E4E7EC] rounded-lg overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Écarts récents à qualifier
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Pics anormaux et dérives détectés par rapport au niveau météo attendu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline cursor-pointer whitespace-nowrap"
            >
              Tout voir
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {topAnomalies.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-[#15803D] mb-1">
                Aucun pic anormal sur la sélection
              </p>
              <p className="text-xs text-[#667085]">
                Toutes les captures restent cohérentes avec le contexte météorologique du site.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-[11px] font-medium text-[#667085]">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Piège / Zone</th>
                    <th className="py-2.5 px-4">Groupe</th>
                    <th className="py-2.5 px-4 text-right">Obs. / Att.</th>
                    <th className="py-2.5 px-4">Diagnostic</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0] text-[13px]">
                  {topAnomalies.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#475467] whitespace-nowrap">
                        {formatLongDate(r.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-semibold text-[#111827]">{r.trapCode}</div>
                        <div className="text-xs text-[#667085] truncate max-w-[190px]">{r.resolvedZoneName}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#344054] whitespace-nowrap">
                        {r.insectGroupName.split(' ')[0]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-[#111827]">{r.count}</span>
                        <span className="text-[#98A2B3] mx-1">/</span>
                        <span className="text-[#667085]">{r.expectedCount}</span>
                      </td>
                      <td className="py-3 px-4">
                        <ClassificationText value={r.classification} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onQualifyAnomaly(r)}
                          className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Qualifier
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Pression par zone
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Volume cumulé et pics hors météo
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('zones')}
              className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
            >
              Gérer
            </button>
          </div>

          <div className="space-y-4 flex-1">
            {zoneBreakdown.length === 0 ? (
              <p className="text-xs text-[#667085]">Aucune donnée de zone disponible.</p>
            ) : (
              zoneBreakdown.map((z) => {
                const widthPct = Math.max(6, Math.round((z.captures / maxZoneCaptures) * 100));
                return (
                  <div key={z.zoneName}>
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                      <span className="font-medium text-[#111827] truncate">{z.zoneName}</span>
                      <span className="font-mono tabular-nums text-[#475467] shrink-0">
                        {z.captures}
                        {z.abnormal > 0 && (
                          <span className="text-[#B91C1C] ml-1.5 font-medium">
                            · {z.abnormal} pic{z.abnormal > 1 ? 's' : ''}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2 bg-[#F2F4F7] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          z.abnormal > 0 ? 'bg-[#B91C1C]' : 'bg-[#0F766E]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#EAECF0] flex items-center justify-between text-xs text-[#667085]">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#0F766E]" />
              Analyse météo active
            </span>
            <button
              type="button"
              onClick={() => onNavigate('correlation')}
              className="font-medium text-[#0F766E] hover:underline cursor-pointer"
            >
              Voir décalages
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

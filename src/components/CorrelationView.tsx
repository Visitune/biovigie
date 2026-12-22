import { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { CloudDownload, CloudSun, Loader2, Thermometer } from 'lucide-react';
import {
  computeLagCorrelationMatrix,
  formatLongDate,
  formatShortDate,
  predictActivity,
} from '../lib/analyticsEngine';
import { fetchOpenMeteoForecast } from '../lib/weatherService';
import type {
  EnrichedReading,
  ForecastRisk,
  InsectGroupConfig,
  Site,
  WeatherDay,
} from '../types/domain';

interface CorrelationViewProps {
  site: Site | null;
  enrichedReadings: EnrichedReading[];
  weatherDays: WeatherDay[];
  insectGroups: InsectGroupConfig[];
  onSyncWeather: () => Promise<void>;
  isSyncingWeather: boolean;
  weatherSyncMessage: string | null;
  /** Date ISO de la dernière synchronisation météo réelle (null = météo simulée). */
  weatherSyncedAt: string | null;
}

type WeatherVarKey = 'tempMeanC' | 'humidityPct' | 'precipMm' | 'windKmh' | 'gddSum';

const WEATHER_VAR_LABELS: Record<WeatherVarKey, string> = {
  tempMeanC: 'Température moyenne (°C)',
  humidityPct: 'Humidité relative (%)',
  precipMm: 'Pluviométrie cumulée (mm)',
  windKmh: 'Vent maximal moyen (km/h)',
  gddSum: 'Degrés-jours (GDD)',
};

function corrColor(val: number | null): string {
  if (val === null) return 'bg-[#F9FAFB] text-[#98A2B3]';
  const a = Math.abs(val);
  if (val >= 0) {
    if (a >= 0.65) return 'bg-[#0F766E] text-white';
    if (a >= 0.4) return 'bg-[#0F766E]/25 text-[#0F4C46]';
    if (a >= 0.2) return 'bg-[#0F766E]/10 text-[#115E59]';
    return 'bg-[#F9FAFB] text-[#475467]';
  }
  if (a >= 0.65) return 'bg-[#B91C1C] text-white';
  if (a >= 0.4) return 'bg-[#B91C1C]/20 text-[#991B1B]';
  if (a >= 0.2) return 'bg-[#B91C1C]/10 text-[#991B1B]';
  return 'bg-[#F9FAFB] text-[#475467]';
}

function interpretCorr(r: number | null): string {
  if (r === null) return 'Données insuffisantes (min. 4 semaines)';
  const a = Math.abs(r);
  const dir = r >= 0 ? 'positive' : 'négative';
  if (a >= 0.65) return `Corrélation ${dir} forte`;
  if (a >= 0.4) return `Corrélation ${dir} modérée`;
  if (a >= 0.2) return `Corrélation ${dir} faible`;
  return 'Lien climatique très faible (surveiller facteurs internes)';
}

const RISK_STYLES: Record<ForecastRisk, { badge: string; label: string }> = {
  low: { badge: 'bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]', label: 'Maîtrisé' },
  medium: { badge: 'bg-[#FFFAEB] text-[#B54708] border border-[#FDE68A]', label: 'À surveiller' },
  high: { badge: 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]', label: 'Pic attendu' },
};

type WeatherLineKey = 'tempMeanC' | 'humidityPct' | 'windKmh';

const WEATHER_LINE_LABELS: Record<WeatherLineKey, string> = {
  tempMeanC: 'Température moyenne (°C)',
  humidityPct: 'Humidité relative (%)',
  windKmh: 'Vent maximal moyen (km/h)',
};

export function CorrelationView({
  site,
  enrichedReadings,
  weatherDays,
  insectGroups,
  onSyncWeather,
  isSyncingWeather,
  weatherSyncMessage,
  weatherSyncedAt,
}: CorrelationViewProps) {
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [selectedLag, setSelectedLag] = useState<number>(14);
  const [selectedVar, setSelectedVar] = useState<WeatherVarKey>('tempMeanC');
  const [forecastWeather, setForecastWeather] = useState<WeatherDay[]>([]);
  const [isFetchingForecast, setIsFetchingForecast] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [weatherLineVar, setWeatherLineVar] = useState<WeatherLineKey>('tempMeanC');

  const activeGroup = useMemo(
    () => insectGroups.find((g) => g.id === groupFilter) ?? null,
    [insectGroups, groupFilter]
  );

  const filteredReadings = useMemo(
    () =>
      groupFilter === 'all'
        ? enrichedReadings
        : enrichedReadings.filter((r) => r.insectGroup === groupFilter),
    [enrichedReadings, groupFilter]
  );

  const matrix = useMemo(
    () =>
      computeLagCorrelationMatrix(
        filteredReadings,
        weatherDays,
        activeGroup?.baseTempC ?? 12,
        [0, 7, 14, 21, 28]
      ),
    [filteredReadings, weatherDays, activeGroup]
  );

  const bestDriver = useMemo(() => {
    let best: { lag: number; varName: string; value: number } | null = null;
    for (const row of matrix) {
      const candidates: [string, number | null][] = [
        ['Température', row.tempCorr],
        ['Humidité', row.humidityCorr],
        ['Pluie', row.rainCorr],
        ['Vent', row.windCorr],
        ['Degrés-jours', row.gddCorr],
      ];
      for (const [varName, val] of candidates) {
        if (val === null) continue;
        if (!best || Math.abs(val) > Math.abs(best.value)) {
          best = { lag: row.lagDays, varName, value: val };
        }
      }
    }
    return best;
  }, [matrix]);

  // Build scatter points aggregated by date for selected variable
  const scatterData = useMemo(() => {
    const map = new Map<string, { date: string; x: number; y: number; abnormal: boolean }>();
    for (const r of filteredReadings) {
      const xVal = r.weatherAtLag[selectedVar];
      if (xVal === null) continue;
      const existing = map.get(r.date) ?? {
        date: r.date,
        x: xVal,
        y: 0,
        abnormal: false,
      };
      existing.y += r.count;
      if (r.classification === 'abnormal') existing.abnormal = true;
      map.set(r.date, existing);
    }
    return [...map.values()];
  }, [filteredReadings, selectedVar]);

  const weatherRange = useMemo(() => {
    if (weatherDays.length === 0) return null;
    const sorted = [...weatherDays].sort((a, b) => a.date.localeCompare(b.date));
    return {
      start: sorted[0].date,
      end: sorted[sorted.length - 1].date,
      count: sorted.length,
    };
  }, [weatherDays]);

  // ---- Weather history series + summary stats (usable BEFORE any insect readings exist)
  const weatherSeries = useMemo(
    () =>
      [...weatherDays]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((w) => ({ ...w, label: formatShortDate(w.date) })),
    [weatherDays]
  );

  const weatherStats = useMemo(() => {
    if (weatherSeries.length === 0) return null;
    const n = weatherSeries.length;
    const tempSum = weatherSeries.reduce((s, w) => s + w.tempMeanC, 0);
    const humSum = weatherSeries.reduce((s, w) => s + w.humidityPct, 0);
    const rainSum = weatherSeries.reduce((s, w) => s + w.precipMm, 0);
    return {
      n,
      tempAvg: Math.round((tempSum / n) * 10) / 10,
      tempMin: Math.min(...weatherSeries.map((w) => w.tempMinC)),
      tempMax: Math.max(...weatherSeries.map((w) => w.tempMaxC)),
      humAvg: Math.round(humSum / n),
      rainTotal: Math.round(rainSum * 10) / 10,
      rainDays: weatherSeries.filter((w) => w.precipMm > 0).length,
    };
  }, [weatherSeries]);

  // ---- 7-day activity projection (real Open-Meteo forecast + measured correlations)
  const handleLoadForecast = async () => {
    if (!site) return;
    setIsFetchingForecast(true);
    setForecastError(null);
    try {
      const days = await fetchOpenMeteoForecast(site.latitude, site.longitude, 7);
      if (days.length === 0) {
        setForecastError('Aucune prévision météo retournée pour ce site.');
        return;
      }
      setForecastWeather(days);
    } catch (err) {
      setForecastError(
        err instanceof Error ? err.message : 'Échec du chargement de la prévision météo.'
      );
    } finally {
      setIsFetchingForecast(false);
    }
  };

  const forecast = useMemo(
    () => predictActivity(filteredReadings, weatherDays, forecastWeather, insectGroups, site),
    [filteredReadings, weatherDays, forecastWeather, insectGroups, site]
  );

  const peak = useMemo(
    () =>
      forecast.length > 0
        ? forecast.reduce((max, d) => (d.predicted > max.predicted ? d : max))
        : null,
    [forecast]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Corrélation météo & décalage biologique
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            Identifiez si les hausses d’insectes suivent la météo extérieure (avec décalage de 0 à 28 jours) ou trahissent un foyer interne.
          </p>
        </div>
        <button
          type="button"
          onClick={onSyncWeather}
          disabled={!site || isSyncingWeather}
          className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          {isSyncingWeather ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CloudDownload className="w-4 h-4" />
          )}
          Synchroniser Open-Meteo
        </button>
      </div>

      {weatherSyncMessage && (
        <div className="bg-white border border-[#E4E7EC] rounded-md px-4 py-3 text-[13px] text-[#344054]">
          {weatherSyncMessage}
        </div>
      )}

      {/* Control strip + quick insight */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
          <label htmlFor="corr-group" className="block text-xs font-medium text-[#667085] mb-1.5">
            Groupe d’insectes analysé
          </label>
          <select
            id="corr-group"
            value={groupFilter}
            onChange={(e) => {
              setGroupFilter(e.target.value);
              const g = insectGroups.find((x) => x.id === e.target.value);
              if (g) setSelectedLag(g.typicalLagDays);
            }}
            className="w-full bg-white border border-[#D0D5DD] rounded-md px-3 py-2 text-[13px] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 cursor-pointer"
          >
            <option value="all">Tous les groupes consolidés</option>
            {insectGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} (lag type : J-{g.typicalLagDays})
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
          <p className="text-xs font-medium text-[#667085]">Facteur climatique dominant</p>
          {bestDriver ? (
            <div className="mt-1.5">
              <p className="text-lg font-semibold text-[#111827]">
                {bestDriver.varName} · J-{bestDriver.lag}
              </p>
              <p className="text-xs text-[#475467] mt-0.5 font-mono tabular-nums">
                r = {bestDriver.value > 0 ? '+' : ''}
                {bestDriver.value.toFixed(2)} · {interpretCorr(bestDriver.value)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-[#667085] mt-2">
              Ajoutez des relevés et synchronisez la météo pour calculer la corrélation.
            </p>
          )}
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
          <p className="text-xs font-medium text-[#667085]">Couverture météo du site</p>
          {weatherRange ? (
            <div className="mt-1.5">
              <p className="font-mono tabular-nums text-lg font-semibold text-[#111827]">
                {weatherRange.count} jours
              </p>
              <p className="text-xs text-[#475467] mt-0.5 font-mono tabular-nums">
                Du {formatLongDate(weatherRange.start)} au {formatLongDate(weatherRange.end)}
              </p>
              <p
                className={`mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                  weatherSyncedAt
                    ? 'bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]'
                    : 'bg-[#FFFAEB] text-[#B54708] border border-[#FDE68A]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    weatherSyncedAt ? 'bg-[#0F766E]' : 'bg-[#F79009]'
                  }`}
                />
                {weatherSyncedAt
                  ? `Météo réelle Open-Meteo · le ${new Date(weatherSyncedAt).toLocaleDateString('fr-FR')}`
                  : 'Météo simulée (jeu de démonstration)'}
              </p>
            </div>
          ) : (
            <p className="text-sm text-[#667085] mt-2">Aucune donnée météo chargée.</p>
          )}
        </div>
      </div>

      {/* Weather history — visible even before any insect readings exist */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
              <Thermometer className="w-4 h-4 text-[#0F766E]" />
              Historique météo du site
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Température, pluie et humidité observées — consultable même sans aucun relevé
              d’insectes.
            </p>
          </div>
          {weatherSeries.length > 0 && (
            <select
              value={weatherLineVar}
              onChange={(e) => setWeatherLineVar(e.target.value as WeatherLineKey)}
              aria-label="Paramètre météo affiché"
              className="bg-white border border-[#D0D5DD] rounded-md px-3 py-1.5 text-xs font-medium text-[#111827] cursor-pointer"
            >
              {(Object.entries(WEATHER_LINE_LABELS) as [WeatherLineKey, string][]).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="p-6">
          {weatherSeries.length === 0 ? (
            <div className="border border-dashed border-[#D0D5DD] rounded-md px-4 py-8 flex flex-col items-center gap-3 text-center">
              <p className="text-xs text-[#667085] max-w-md leading-relaxed">
                Aucune donnée météo pour ce site pour le moment. La synchronisation fonctionne
                dès la création du site, sans aucun relevé insectes : elle récupère les
                observations réelles Open-Meteo de la ville choisie.
              </p>
              <button
                type="button"
                onClick={onSyncWeather}
                disabled={!site || isSyncingWeather}
                className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSyncingWeather ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CloudDownload className="w-4 h-4" />
                )}
                Synchroniser Open-Meteo
              </button>
            </div>
          ) : (
            <>
              {/* Summary stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
                <div className="bg-[#F9FAFB] border border-[#EAECF0] rounded-md px-4 py-3">
                  <p className="text-[11px] font-medium text-[#667085]">Couverture</p>
                  <p className="text-lg font-semibold text-[#111827] font-mono tabular-nums">
                    {weatherStats?.n} <span className="text-xs font-normal text-[#667085]">jours</span>
                  </p>
                </div>
                <div className="bg-[#F9FAFB] border border-[#EAECF0] rounded-md px-4 py-3">
                  <p className="text-[11px] font-medium text-[#667085]">Température moyenne</p>
                  <p className="text-lg font-semibold text-[#111827] font-mono tabular-nums">
                    {weatherStats?.tempAvg} <span className="text-xs font-normal text-[#667085]">°C</span>
                  </p>
                  <p className="text-[11px] text-[#98A2B3] font-mono tabular-nums">
                    min {weatherStats?.tempMin} · max {weatherStats?.tempMax}
                  </p>
                </div>
                <div className="bg-[#F9FAFB] border border-[#EAECF0] rounded-md px-4 py-3">
                  <p className="text-[11px] font-medium text-[#667085]">Pluie cumulée</p>
                  <p className="text-lg font-semibold text-[#111827] font-mono tabular-nums">
                    {weatherStats?.rainTotal} <span className="text-xs font-normal text-[#667085]">mm</span>
                  </p>
                  <p className="text-[11px] text-[#98A2B3] font-mono tabular-nums">
                    {weatherStats?.rainDays} jours de pluie
                  </p>
                </div>
                <div className="bg-[#F9FAFB] border border-[#EAECF0] rounded-md px-4 py-3">
                  <p className="text-[11px] font-medium text-[#667085]">Humidité moyenne</p>
                  <p className="text-lg font-semibold text-[#111827] font-mono tabular-nums">
                    {weatherStats?.humAvg} <span className="text-xs font-normal text-[#667085]">%</span>
                  </p>
                </div>
              </div>

              {/* Chart: selected variable + rainfall */}
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weatherSeries} margin={{ top: 10, right: 10, bottom: 10, left: -10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" />
                    <XAxis
                      dataKey="label"
                      interval="preserveStartEnd"
                      tick={{ fontSize: 11, fill: '#667085' }}
                    />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#667085' }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#93C5FD' }} />
                    <Tooltip
                      formatter={(value: unknown, name: unknown) => [String(value), String(name)]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E4E7EC',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="precipMm"
                      name="Pluie (mm)"
                      fill="#BFDBFE"
                      barSize={6}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey={weatherLineVar}
                      name={WEATHER_LINE_LABELS[weatherLineVar]}
                      stroke="#0F766E"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <p className="text-[11px] text-[#98A2B3] mt-3">
                Source :{' '}
                {weatherSyncedAt
                  ? `observations réelles Open-Meteo, synchronisées le ${new Date(weatherSyncedAt).toLocaleDateString('fr-FR')}.`
                  : 'données simulées du jeu de démonstration — cliquez sur « Synchroniser Open-Meteo » pour des observations réelles de votre zone.'}
              </p>
            </>
          )}
        </div>
      </section>

      {/* Pearson Lag Heatmap */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-base font-semibold text-[#111827]">
            Matrice de corrélation de Pearson selon le décalage temporel
          </h2>
          <p className="text-xs text-[#667085] mt-0.5">
            Un coefficient r proche de +1 indique que les captures augmentent fortement après une hausse du paramètre météo. Cliquez sur un décalage pour détailler.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-xs font-medium text-[#475467]">
                <th className="py-3 px-5">Décalage (Lag)</th>
                <th className="py-3 px-4 text-center">Température</th>
                <th className="py-3 px-4 text-center">Humidité</th>
                <th className="py-3 px-4 text-center">Pluie</th>
                <th className="py-3 px-4 text-center">Vent</th>
                <th className="py-3 px-4 text-center">Degrés-jours</th>
                <th className="py-3 px-5 text-right">Échantillon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECF0] text-[13px]">
              {matrix.map((row) => {
                const isSelected = selectedLag === row.lagDays;
                return (
                  <tr
                    key={row.lagDays}
                    onClick={() => setSelectedLag(row.lagDays)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F0FDFA]' : 'hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <td className="py-3 px-5 font-mono tabular-nums font-medium text-[#111827]">
                      J-{row.lagDays}
                      {row.lagDays === 0 ? ' (immédiat)' : ` (${row.lagDays / 7} sem.)`}
                    </td>
                    {(
                      [row.tempCorr, row.humidityCorr, row.rainCorr, row.windCorr, row.gddCorr] as const
                    ).map((val, idx) => (
                      <td key={idx} className="py-2 px-2 text-center">
                        <span
                          className={`inline-block w-full max-w-[92px] py-1.5 rounded font-mono tabular-nums text-xs font-semibold ${corrColor(
                            val
                          )}`}
                        >
                          {val === null ? '—' : `${val > 0 ? '+' : ''}${val.toFixed(2)}`}
                        </span>
                      </td>
                    ))}
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-xs text-[#667085]">
                      n = {row.sampleSize}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Scatter Plot */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              Dispersion : captures hebdomadaires vs {WEATHER_VAR_LABELS[selectedVar].toLowerCase()}
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Les points rouges signalent les dates comportant au moins un pic anormal non expliqué par la météo.
            </p>
          </div>
          <select
            value={selectedVar}
            onChange={(e) => setSelectedVar(e.target.value as WeatherVarKey)}
            aria-label="Variable météo"
            className="bg-white border border-[#D0D5DD] rounded-md px-3 py-1.5 text-xs font-medium text-[#111827] cursor-pointer"
          >
            {(Object.entries(WEATHER_VAR_LABELS) as [WeatherVarKey, string][]).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="h-[310px] w-full">
          {scatterData.length === 0 ? (
            <div className="h-full flex items-center justify-center border border-dashed border-[#D0D5DD] rounded-md text-xs text-[#667085] text-center px-4">
              {filteredReadings.length === 0
                ? 'Aucun relevé pour l’instant : la dispersion apparaîtra dès vos premières données d’insectes.'
                : 'Données météo manquantes pour ce paramètre.'}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" />
                <XAxis
                  type="number"
                  dataKey="x"
                  name={WEATHER_VAR_LABELS[selectedVar]}
                  tick={{ fontSize: 11, fill: '#667085' }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name="Captures"
                  tick={{ fontSize: 11, fill: '#667085' }}
                />
                <ZAxis range={[64, 64]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  formatter={(value: unknown, name: unknown) => [String(value), String(name)]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E4E7EC',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Scatter
                  name="Relevé normal / attendu"
                  data={scatterData.filter((d) => !d.abnormal)}
                  fill="#0F766E"
                  fillOpacity={0.8}
                />
                <Scatter
                  name="Pic anormal"
                  data={scatterData.filter((d) => d.abnormal)}
                  fill="#B91C1C"
                />
              </ScatterChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 7-day activity projection */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
              <CloudSun className="w-4 h-4 text-[#0F766E]" />
              Prévision d’activité — 7 jours
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Vos corrélations mesurées (décalage biologique + indice bio) appliquées à la prévision
              météo réelle Open-Meteo des prochains jours.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadForecast}
            disabled={!site || isFetchingForecast}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-white border border-[#D0D5DD] text-[#111827] rounded-md hover:bg-[#F9FAFB] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isFetchingForecast ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CloudSun className="w-4 h-4 text-[#0F766E]" />
            )}
            {forecastWeather.length > 0 ? 'Actualiser la prévision' : 'Charger la prévision 7 jours'}
          </button>
        </div>

        <div className="p-6 space-y-5">
          {forecastError && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3 text-[13px] text-[#B91C1C]">
              {forecastError}
            </div>
          )}

          {forecast.length === 0 && !forecastError && forecastWeather.length === 0 && (
            <div className="border border-dashed border-[#D0D5DD] rounded-md px-4 py-6 text-center text-xs text-[#667085] leading-relaxed">
              {filteredReadings.length === 0
                ? 'Cliquez sur « Charger la prévision 7 jours » pour afficher la météo des prochains jours — même sans relevé insectes. La projection d’activité, elle, devient possible dès vos premiers relevés.'
                : 'Cliquez sur « Charger la prévision 7 jours » pour projeter l’activité insectes à partir de vos corrélations mesurées et de la météo réelle des prochains jours. Aucune donnée ne quitte votre navigateur : seul l’API public Open-Meteo est appelé.'}
            </div>
          )}

          {forecast.length === 0 && !forecastError && forecastWeather.length > 0 && (
            <div className="space-y-3">
              <div className="bg-[#FFFAEB] border border-[#FDE68A] rounded-md px-4 py-3 text-[13px] text-[#B54708]">
                Prévision météo récupérée pour les 7 prochains jours. La{' '}
                <strong>projection d’activité</strong> nécessite un historique de relevés
                suffisant (au moins 4 relevés par groupe d’insectes) : ajoutez vos premiers
                relevés pour l’activer.
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {forecastWeather.map((d) => (
                  <div
                    key={d.date}
                    className="bg-[#F9FAFB] border border-[#EAECF0] rounded-md px-3 py-3 text-center"
                  >
                    <p className="text-[11px] font-medium text-[#667085]">
                      {formatShortDate(d.date)}
                    </p>
                    <p className="text-lg font-semibold text-[#111827] font-mono tabular-nums mt-0.5">
                      {d.tempMeanC}°
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-[#667085]">
                      {d.precipMm} mm
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-[#98A2B3]">
                      {d.humidityPct} %
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {forecast.length > 0 && peak && (
            <>
              {/* Insight banner */}
              <div
                className={`rounded-md px-4 py-3 text-[13px] leading-relaxed ${
                  peak.risk === 'high'
                    ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]'
                    : peak.risk === 'medium'
                      ? 'bg-[#FFFAEB] border border-[#FDE68A] text-[#B54708]'
                      : 'bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E]'
                }`}
              >
                <span className="font-semibold">
                  {peak.risk === 'high'
                    ? `Pic d’activité attendu le ${peak.label} : `
                    : peak.risk === 'medium'
                      ? `Activité en hausse attendue le ${peak.label} : `
                      : `Activité maîtrisée sur les 7 prochains jours (max le ${peak.label}) : `}
                </span>
                {peak.risk === 'high'
                  ? `${peak.predicted} captures attendues, au-dessus du seuil critique agrégé (${peak.criticalRef}).`
                  : peak.risk === 'medium'
                    ? `${peak.predicted} captures attendues, au-dessus du seuil d’alerte agrégé (${peak.warningRef}).`
                    : `${peak.predicted} captures attendues, sous les seuils d’alerte (${peak.warningRef}).`}{' '}
                Groupe moteur : {peak.driverGroup} (décalage J-{peak.driverLagDays}).{' '}
                <span className="opacity-90">
                  Modèle calibré sur {peak.historyReadings} relevé(s) des{' '}
                  {site?.baselineWindowWeeks ?? 8} dernières semaines · confiance{' '}
                  <strong>{peak.confidence}</strong>.
                </span>
              </div>

              {/* Chart: forecast rain + predicted vs baseline activity */}
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={forecast} margin={{ top: 10, right: 10, bottom: 10, left: -10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAECF0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#667085' }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#667085' }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#93C5FD' }} />
                    <Tooltip
                      formatter={(value: unknown, name: unknown) => [String(value), String(name)]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E4E7EC',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="precipMm"
                      name="Pluie prévue (mm)"
                      fill="#BFDBFE"
                      barSize={18}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="predicted"
                      name="Activité prédite"
                      stroke="#0F766E"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#0F766E' }}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="baseline"
                      name="Niveau habituel"
                      stroke="#98A2B3"
                      strokeWidth={1.5}
                      strokeDasharray="5 5"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* Day-by-day table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-xs font-medium text-[#475467]">
                      <th className="py-2.5 px-4">Jour</th>
                      <th className="py-2.5 px-4">Météo prévue</th>
                      <th className="py-2.5 px-4 text-right">Activité prédite</th>
                      <th className="py-2.5 px-4 text-right">Habituel</th>
                      <th className="py-2.5 px-4">Groupe moteur</th>
                      <th className="py-2.5 px-4 text-right">Risque</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECF0] text-[13px]">
                    {forecast.map((d) => (
                      <tr key={d.date} className="hover:bg-[#F9FAFB]">
                        <td className="py-2.5 px-4 font-medium text-[#111827] whitespace-nowrap">
                          {d.label}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-[#475467] whitespace-nowrap">
                          {d.tempMeanC !== null ? `${d.tempMeanC} °C` : '—'}
                          {' · '}
                          {d.precipMm ?? 0} mm
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#111827]">
                          {d.predicted}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#667085]">
                          {d.baseline}
                        </td>
                        <td className="py-2.5 px-4 text-[#475467]">
                          {d.driverGroup}
                          <span className="text-[#98A2B3]"> · J-{d.driverLagDays}</span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${RISK_STYLES[d.risk].badge}`}
                          >
                            {RISK_STYLES[d.risk].label}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-[#98A2B3] leading-relaxed">
                Projection indicative : médiane des captures observées × indice bio calculé sur la
                fenêtre météo à décalage (J-{peak.driverLagDays} pour {peak.driverGroup}),
                confrontée aux seuils d’alerte et critique du site. Elle appuie la vigilance
                préventive et la planification des contrôles — elle ne remplace ni les relevés
                réglementaires ni le jugement de l’auditeur.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

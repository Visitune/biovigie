import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { CloudDownload, Loader2 } from 'lucide-react';
import {
  computeLagCorrelationMatrix,
  formatLongDate,
} from '../lib/analyticsEngine';
import type {
  EnrichedReading,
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

export function CorrelationView({
  site,
  enrichedReadings,
  weatherDays,
  insectGroups,
  onSyncWeather,
  isSyncingWeather,
  weatherSyncMessage,
}: CorrelationViewProps) {
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [selectedLag, setSelectedLag] = useState<number>(14);
  const [selectedVar, setSelectedVar] = useState<WeatherVarKey>('tempMeanC');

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
            </div>
          ) : (
            <p className="text-sm text-[#667085] mt-2">Aucune donnée météo chargée.</p>
          )}
        </div>
      </div>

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
            <div className="h-full flex items-center justify-center border border-dashed border-[#D0D5DD] rounded-md text-xs text-[#667085]">
              Données météo manquantes pour ce paramètre.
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
    </div>
  );
}

import type {
  ActivityForecastDay,
  AnomalyClassification,
  EnrichedReading,
  InsectGroupConfig,
  LagCorrelationRow,
  Reading,
  SensitivityMode,
  Site,
  Trap,
  WeatherDay,
  Zone,
  ZoneCategory,
} from '../types/domain';
import { DEFAULT_INSECT_GROUPS } from './presets';

const SENSITIVITY_FACTOR: Record<SensitivityMode, number> = {
  strict: 0.8,
  balanced: 1.0,
  permissive: 1.25,
};

export function addDaysISO(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Computes rolling 7-day weather window centered back at [date - lagDays - 6 .. date - lagDays]
 */
export function getWeatherWindow(
  weatherMap: Map<string, WeatherDay>,
  dateStr: string,
  lagDays: number,
  baseTempC: number
) {
  let tempSum = 0;
  let humSum = 0;
  let rainSum = 0;
  let windSum = 0;
  let gddSum = 0;
  let count = 0;

  for (let offset = lagDays; offset < lagDays + 7; offset++) {
    const day = weatherMap.get(addDaysISO(dateStr, -offset));
    if (!day) continue;
    tempSum += day.tempMeanC;
    humSum += day.humidityPct;
    rainSum += day.precipMm;
    windSum += day.windKmh;
    gddSum += Math.max(0, day.tempMeanC - baseTempC);
    count++;
  }

  if (count === 0) {
    return {
      tempMeanC: null,
      humidityPct: null,
      precipMm: null,
      windKmh: null,
      gddSum: null,
    };
  }

  return {
    tempMeanC: Math.round((tempSum / count) * 10) / 10,
    humidityPct: Math.round(humSum / count),
    precipMm: Math.round(rainSum * 10) / 10,
    windKmh: Math.round((windSum / count) * 10) / 10,
    gddSum: Math.round(gddSum * 10) / 10,
  };
}

/**
 * Biological weather activity index (dimensionless multiplier around 0.25 .. 2.4)
 */
function computeBioIndex(
  w: ReturnType<typeof getWeatherWindow>,
  group: InsectGroupConfig
): number {
  if (w.tempMeanC === null) return 1;

  // Temperature bell response anchored to group's optimal range
  const optMid = (group.optTempMin + group.optTempMax) / 2;
  const halfSpan = Math.max(4, (group.optTempMax - group.optTempMin) / 2 + 4);
  const tempDiff = Math.abs(w.tempMeanC - optMid);
  let tempFactor: number;
  if (w.tempMeanC <= group.baseTempC) {
    tempFactor = 0.28;
  } else if (w.tempMeanC < group.optTempMin) {
    tempFactor = 0.35 + 0.85 * ((w.tempMeanC - group.baseTempC) / Math.max(1, group.optTempMin - group.baseTempC));
  } else if (w.tempMeanC > group.optTempMax) {
    tempFactor = Math.max(0.4, 1.2 - ((w.tempMeanC - group.optTempMax) / halfSpan) * 0.45);
  } else {
    tempFactor = 1.25 - (tempDiff / halfSpan) * 0.2;
  }

  const humNorm = ((w.humidityPct ?? 65) - 60) / 40; // -1..+1
  const humFactor = Math.max(0.65, Math.min(1.45, 1 + humNorm * 0.35 * group.humiditySensitivity));

  const rainNorm = Math.min(1.5, (w.precipMm ?? 0) / 25);
  const rainFactor = Math.max(0.7, Math.min(1.4, 1 + (rainNorm - 0.3) * 0.3 * group.rainSensitivity));

  const windNorm = Math.min(1.5, Math.max(0, ((w.windKmh ?? 15) - 15) / 25));
  const windFactor = Math.max(0.65, Math.min(1.25, 1 + windNorm * 0.3 * group.windSensitivity));

  return Math.max(0.22, Math.min(2.6, tempFactor * humFactor * rainFactor * windFactor));
}

export function buildDiagnosticHypothesis(
  classification: AnomalyClassification,
  insectGroupId: string,
  zoneCategory: ZoneCategory,
  weather: EnrichedReading['weatherAtLag'],
  lagDays: number
): string {
  if (classification === 'normal') {
    return 'Activité dans la plage attendue pour la zone et la période.';
  }
  if (classification === 'meteo_expected') {
    const tTxt = weather.tempMeanC !== null ? `${weather.tempMeanC}°C` : 'douce';
    return `Hausse cohérente avec la météo observée à J-${lagDays} (moy. ${tTxt}). Maintenir la surveillance habituelle.`;
  }

  const isSevere = classification === 'abnormal';
  const prefix = isSevere ? 'Pic anormal non expliqué par la météo : ' : 'Dérive à surveiller : ';

  if (insectGroupId === 'mites' || insectGroupId === 'coleopteres') {
    if (zoneCategory === 'storage_raw' || zoneCategory === 'storage_packaging') {
      return `${prefix}contrôler les lots de matières premières (infestation entrante), fonds de palettes et résidus de poussières.`;
    }
    return `${prefix}inspecter les recoins secs, faux plafonds et résidus de production accumulés.`;
  }
  if (insectGroupId === 'drosophiles' || insectGroupId === 'moucherons_drains') {
    return `${prefix}vérifier les caniveaux, siphons, zones humides stagnantes et déchets fermentescibles.`;
  }
  if (insectGroupId === 'guepes') {
    return `${prefix}rechercher un nid à proximité immédiate et vérifier la fermeture des accès extérieurs / poubelles.`;
  }
  if (insectGroupId === 'rampants') {
    return `${prefix}contrôler l’étanchéité des plinthes, passages de câbles et livraisons carton.`;
  }
  if (zoneCategory === 'reception' || zoneCategory === 'expedition' || zoneCategory === 'exterior') {
    return `${prefix}vérifier les rideaux d’air, brosses de portes, temps d’ouverture des quais et éclairages extérieurs.`;
  }
  return `${prefix}vérifier le proofing (moustiquaires, joints, SAS), la propreté des abords et l’état des plaques glue.`;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function enrichReadings(
  readings: Reading[],
  weatherDays: WeatherDay[],
  zones: Zone[],
  traps: Trap[],
  insectGroups: InsectGroupConfig[],
  site: Site | null
): EnrichedReading[] {
  const weatherMap = new Map(weatherDays.map((w) => [w.date, w]));
  const zoneById = new Map(zones.map((z) => [z.id, z]));
  const zoneByName = new Map(zones.map((z) => [z.name.toLowerCase().trim(), z]));
  const trapByCode = new Map(traps.map((t) => [t.code.toLowerCase().trim(), t]));
  const groupMap = new Map(
    (insectGroups.length > 0 ? insectGroups : DEFAULT_INSECT_GROUPS).map((g) => [g.id, g])
  );
  const fallbackGroup = insectGroups[0] ?? DEFAULT_INSECT_GROUPS[0];
  const sensitivityMult = site ? SENSITIVITY_FACTOR[site.sensitivity] : 1;

  // Group historical readings by trapCode + insectGroup to fit empirical baseline slope
  const bucketMap = new Map<string, { count: number; bioIndex: number }[]>();
  for (const r of readings) {
    const group = groupMap.get(r.insectGroup) ?? fallbackGroup;
    const lag = group.typicalLagDays ?? site?.defaultLagDays ?? 14;
    const wLag = getWeatherWindow(weatherMap, r.date, lag, group.baseTempC);
    const bioIdx = computeBioIndex(wLag, group);
    const key = `${r.trapCode.toLowerCase()}|${r.insectGroup}`;
    const arr = bucketMap.get(key) ?? [];
    arr.push({ count: r.count, bioIndex: bioIdx });
    bucketMap.set(key, arr);
  }

  // Compute robust normalized rate per trap-group (count / bioIndex median) so outliers don't mask anomalies!
  const baseRateMap = new Map<string, number>();
  for (const [key, points] of bucketMap.entries()) {
    const normalized = points.map((p) => p.count / Math.max(0.25, p.bioIndex));
    const med = median(normalized);
    // Floor prevents division explosions on zero-capture traps
    baseRateMap.set(key, Math.max(0.6, med));
  }

  return readings
    .map((r) => {
      const trap = trapByCode.get(r.trapCode.toLowerCase().trim());
      const zone =
        (r.zoneId ? zoneById.get(r.zoneId) : undefined) ??
        (trap ? zoneById.get(trap.zoneId) : undefined) ??
        (r.zoneName ? zoneByName.get(r.zoneName.toLowerCase().trim()) : undefined);
      const zoneCategory: ZoneCategory = zone?.category ?? 'production';
      const zoneCriticality = zone?.criticality ?? 'medium';
      const zoneMult = zone?.thresholdMultiplier ?? 1;
      const resolvedZoneName = zone?.name ?? r.zoneName ?? 'Zone non affectée';

      const group = groupMap.get(r.insectGroup) ?? fallbackGroup;
      const lagDaysUsed = group.typicalLagDays ?? site?.defaultLagDays ?? 14;
      const weatherAtLag = getWeatherWindow(weatherMap, r.date, lagDaysUsed, group.baseTempC);
      const bioIndex = computeBioIndex(weatherAtLag, group);
      const key = `${r.trapCode.toLowerCase()}|${r.insectGroup}`;
      const baseRate = baseRateMap.get(key) ?? Math.max(1, group.warningThreshold * 0.45);

      const expectedCount = Math.round(Math.max(0.5, baseRate * bioIndex) * 10) / 10;
      const anomalyRatio = Math.round((r.count / Math.max(0.8, expectedCount)) * 100) / 100;

      const warningThresholdAdj =
        Math.round(group.warningThreshold * zoneMult * sensitivityMult * 10) / 10;
      const criticalThresholdAdj =
        Math.round(group.criticalThreshold * zoneMult * sensitivityMult * 10) / 10;

      // Weather-explained upper envelope
      const weatherUpperExpected = Math.max(
        warningThresholdAdj * 0.9,
        expectedCount * (1.42 * sensitivityMult)
      );

      let classification: AnomalyClassification = 'normal';
      if (
        (r.count >= criticalThresholdAdj * 0.75 && anomalyRatio >= 2.1 * sensitivityMult) ||
        (r.count >= criticalThresholdAdj && anomalyRatio >= 1.55 * sensitivityMult) ||
        (r.count >= Math.max(4, warningThresholdAdj) && anomalyRatio >= 2.6 * sensitivityMult)
      ) {
        classification = 'abnormal';
      } else if (
        (r.count >= warningThresholdAdj && anomalyRatio >= 1.5 * sensitivityMult) ||
        r.count >= criticalThresholdAdj
      ) {
        classification = 'warning';
      } else if (r.count >= warningThresholdAdj * 0.85 && r.count <= weatherUpperExpected && bioIndex >= 1.05) {
        classification = 'meteo_expected';
      }

      const hypothesis = buildDiagnosticHypothesis(
        classification,
        group.id,
        zoneCategory,
        weatherAtLag,
        lagDaysUsed
      );

      return {
        ...r,
        resolvedZoneName,
        zoneCategory,
        zoneCriticality,
        insectGroupName: group.name,
        insectGroupColor: group.color,
        expectedCount,
        anomalyRatio,
        warningThresholdAdj,
        criticalThresholdAdj,
        classification,
        lagDaysUsed,
        weatherAtLag,
        weatherAtDate: weatherMap.get(r.date) ?? null,
        hypothesis,
        readingKey: `${r.trapCode}_${r.date}_${r.insectGroup}`,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 4) return null;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  if (denX === 0 || denY === 0) return null;
  return Math.round((num / Math.sqrt(denX * denY)) * 100) / 100;
}

export function computeLagCorrelationMatrix(
  readings: Reading[],
  weatherDays: WeatherDay[],
  baseTempC = 12,
  lags: number[] = [0, 7, 14, 21, 28]
): LagCorrelationRow[] {
  const weatherMap = new Map(weatherDays.map((w) => [w.date, w]));

  // Aggregate total captures by date to reduce single-trap noise
  const byDate = new Map<string, number>();
  for (const r of readings) {
    byDate.set(r.date, (byDate.get(r.date) ?? 0) + r.count);
  }
  const dateEntries = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  return lags.map((lag) => {
    const ys: number[] = [];
    const temps: number[] = [];
    const hums: number[] = [];
    const rains: number[] = [];
    const winds: number[] = [];
    const gdds: number[] = [];

    for (const [dateStr, total] of dateEntries) {
      const w = getWeatherWindow(weatherMap, dateStr, lag, baseTempC);
      if (w.tempMeanC === null || w.humidityPct === null || w.precipMm === null || w.windKmh === null || w.gddSum === null) {
        continue;
      }
      ys.push(total);
      temps.push(w.tempMeanC);
      hums.push(w.humidityPct);
      rains.push(w.precipMm);
      winds.push(w.windKmh);
      gdds.push(w.gddSum);
    }

    const tempCorr = pearsonCorrelation(temps, ys);
    const humidityCorr = pearsonCorrelation(hums, ys);
    const rainCorr = pearsonCorrelation(rains, ys);
    const windCorr = pearsonCorrelation(winds, ys);
    const gddCorr = pearsonCorrelation(gdds, ys);

    const absVals = [tempCorr, humidityCorr, rainCorr, windCorr, gddCorr]
      .filter((v): v is number => v !== null)
      .map(Math.abs);
    const compositeScore =
      absVals.length > 0 ? Math.round(Math.max(...absVals) * 100) / 100 : 0;

    return {
      lagDays: lag,
      sampleSize: ys.length,
      tempCorr,
      humidityCorr,
      rainCorr,
      windCorr,
      gddCorr,
      compositeScore,
    };
  });
}

export function buildWeeklyTrendSeries(enriched: EnrichedReading[]) {
  const byDate = new Map<
    string,
    {
      date: string;
      observed: number;
      expected: number;
      abnormalCount: number;
      warningCount: number;
      tempMeanC: number | null;
      humidityPct: number | null;
      precipMm: number | null;
      windKmh: number | null;
      tempSamples: number[];
      humSamples: number[];
      rainSamples: number[];
      windSamples: number[];
    }
  >();

  for (const r of enriched) {
    const existing = byDate.get(r.date) ?? {
      date: r.date,
      observed: 0,
      expected: 0,
      abnormalCount: 0,
      warningCount: 0,
      tempMeanC: null,
      humidityPct: null,
      precipMm: null,
      windKmh: null,
      tempSamples: [],
      humSamples: [],
      rainSamples: [],
      windSamples: [],
    };
    existing.observed += r.count;
    existing.expected += r.expectedCount;
    if (r.classification === 'abnormal') existing.abnormalCount += 1;
    if (r.classification === 'warning') existing.warningCount += 1;
    if (r.weatherAtLag.tempMeanC !== null) existing.tempSamples.push(r.weatherAtLag.tempMeanC);
    if (r.weatherAtLag.humidityPct !== null) existing.humSamples.push(r.weatherAtLag.humidityPct);
    if (r.weatherAtLag.precipMm !== null) existing.rainSamples.push(r.weatherAtLag.precipMm);
    if (r.weatherAtLag.windKmh !== null) existing.windSamples.push(r.weatherAtLag.windKmh);
    byDate.set(r.date, existing);
  }

  return [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((pt) => ({
      date: pt.date,
      label: formatShortDate(pt.date),
      observed: Math.round(pt.observed),
      expected: Math.round(pt.expected * 10) / 10,
      abnormalCount: pt.abnormalCount,
      warningCount: pt.warningCount,
      tempMeanC:
        pt.tempSamples.length > 0
          ? Math.round((pt.tempSamples.reduce((a, b) => a + b, 0) / pt.tempSamples.length) * 10) / 10
          : null,
      humidityPct:
        pt.humSamples.length > 0
          ? Math.round(pt.humSamples.reduce((a, b) => a + b, 0) / pt.humSamples.length)
          : null,
      precipMm:
        pt.rainSamples.length > 0
          ? Math.round((pt.rainSamples.reduce((a, b) => a + b, 0) / pt.rainSamples.length) * 10) / 10
          : null,
      windKmh:
        pt.windSamples.length > 0
          ? Math.round((pt.windSamples.reduce((a, b) => a + b, 0) / pt.windSamples.length) * 10) / 10
          : null,
    }));
}

export function computeTrendSlopePercent(series: { observed: number }[]): number | null {
  if (series.length < 4) return null;
  const mid = Math.floor(series.length / 2);
  const firstHalf = series.slice(0, mid);
  const secondHalf = series.slice(mid);
  const avg1 = firstHalf.reduce((s, p) => s + p.observed, 0) / firstHalf.length;
  const avg2 = secondHalf.reduce((s, p) => s + p.observed, 0) / secondHalf.length;
  if (avg1 === 0) return avg2 === 0 ? 0 : 100;
  return Math.round(((avg2 - avg1) / avg1) * 100);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  const [y, m, d] = dateStr.split('-');
  const months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const idx = Number(m) - 1;
  return `${Number(d)} ${months[idx] ?? m}${y ? '' : ''}`;
}

export function formatLongDate(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Projects trap activity for the upcoming forecast days.
 *
 * Method (indicative, not contractual):
 * 1. Fit per-insect-group statistics on the site's own history:
 *    - baseline  = median of observed daily captures
 *    - warning / critical refs = median adjusted thresholds × active traps
 * 2. For each forecast day, slide the biological weather window (lag = the
 *    group's typical lag) over the combined observed + forecast weather series
 *    and compute the bio-index (temperature bell / humidity / rain / wind).
 * 3. predicted = baseline × bioIndex, aggregated across groups; the risk level
 *    compares the prediction with the aggregated warning / critical refs.
 */
export function predictActivity(
  enriched: EnrichedReading[],
  historyWeather: WeatherDay[],
  forecastWeather: WeatherDay[],
  insectGroups: InsectGroupConfig[],
  site: Site | null
): ActivityForecastDay[] {
  if (enriched.length === 0 || forecastWeather.length === 0) return [];

  const groupMap = new Map(
    (insectGroups.length > 0 ? insectGroups : DEFAULT_INSECT_GROUPS).map((g) => [g.id, g])
  );

  // ---- 1. Per-group statistics fitted on observed readings
  // Fenêtre glissante : on ne calibre que sur les `baselineWindowWeeks` dernières
  // semaines (8 par défaut) pour refléter l'activité récente plutôt que l'ancien historique.
  const windowWeeks = Math.max(1, Math.min(52, site?.baselineWindowWeeks ?? 8));
  const lastReadingDate = enriched.reduce(
    (max, r) => (r.date > max ? r.date : max),
    ''
  );
  const windowStart = lastReadingDate ? addDaysISO(lastReadingDate, -windowWeeks * 7) : '';
  const windowed = windowStart
    ? enriched.filter((r) => r.date >= windowStart)
    : enriched;
  const historyReadings = windowed.length;

  const dailyByGroup = new Map<string, Map<string, number>>();
  const warnSamples = new Map<string, number[]>();
  const critSamples = new Map<string, number[]>();
  const trapsByGroup = new Map<string, Set<string>>();

  for (const r of windowed) {
    if (!groupMap.has(r.insectGroup)) continue;

    const byDate = dailyByGroup.get(r.insectGroup) ?? new Map<string, number>();
    byDate.set(r.date, (byDate.get(r.date) ?? 0) + r.count);
    dailyByGroup.set(r.insectGroup, byDate);

    const warns = warnSamples.get(r.insectGroup) ?? [];
    warns.push(r.warningThresholdAdj);
    warnSamples.set(r.insectGroup, warns);

    const crits = critSamples.get(r.insectGroup) ?? [];
    crits.push(r.criticalThresholdAdj);
    critSamples.set(r.insectGroup, crits);

    const traps = trapsByGroup.get(r.insectGroup) ?? new Set<string>();
    traps.add(r.trapCode.toLowerCase());
    trapsByGroup.set(r.insectGroup, traps);
  }

  const groupStats = new Map<
    string,
    {
      baseline: number;
      warnRef: number;
      critRef: number;
      lag: number;
      group: InsectGroupConfig;
    }
  >();

  for (const [groupId, byDate] of dailyByGroup.entries()) {
    const group = groupMap.get(groupId);
    if (!group) continue;
    const totals = [...byDate.values()];
    if (totals.length < 4) continue; // not enough history to project
    const baseline = median(totals);
    if (baseline <= 0) continue;

    const trapCount = Math.max(1, trapsByGroup.get(groupId)?.size ?? 1);
    const warnRef = median(warnSamples.get(groupId) ?? [group.warningThreshold]) * trapCount;
    const critRef = median(critSamples.get(groupId) ?? [group.criticalThreshold]) * trapCount;

    groupStats.set(groupId, {
      baseline: Math.round(baseline * 10) / 10,
      warnRef: Math.round(warnRef * 10) / 10,
      critRef: Math.round(critRef * 10) / 10,
      lag: group.typicalLagDays ?? site?.defaultLagDays ?? 14,
      group,
    });
  }

  if (groupStats.size === 0) return [];

  // ---- 2. Combined weather series: observed history + upcoming forecast
  const weatherMap = new Map(historyWeather.map((w) => [w.date, w]));
  for (const w of forecastWeather) weatherMap.set(w.date, w);

  const forecastSorted = [...forecastWeather].sort((a, b) => a.date.localeCompare(b.date));

  // ---- 3. Day-by-day projection
  return forecastSorted.map((day) => {
    let predicted = 0;
    let baseline = 0;
    let warningRef = 0;
    let criticalRef = 0;
    let bioSum = 0;
    let driver = { name: '—', pred: -1, lag: 0 };

    for (const stats of groupStats.values()) {
      const window = getWeatherWindow(weatherMap, day.date, stats.lag, stats.group.baseTempC);
      const bioIdx = computeBioIndex(window, stats.group);
      const pred = Math.max(0, Math.round(stats.baseline * bioIdx * 10) / 10);

      predicted += pred;
      baseline += stats.baseline;
      warningRef += stats.warnRef;
      criticalRef += stats.critRef;
      bioSum += bioIdx;

      if (pred > driver.pred) {
        driver = { name: stats.group.name, pred, lag: stats.lag };
      }
    }

    predicted = Math.round(predicted * 10) / 10;
    baseline = Math.round(baseline * 10) / 10;
    warningRef = Math.round(warningRef * 10) / 10;
    criticalRef = Math.round(criticalRef * 10) / 10;

    let risk: ActivityForecastDay['risk'] = 'low';
    if (criticalRef > 0 && predicted >= criticalRef) risk = 'high';
    else if (warningRef > 0 && predicted >= warningRef) risk = 'medium';

    return {
      date: day.date,
      label: formatShortDate(day.date),
      predicted,
      baseline,
      warningRef,
      criticalRef,
      risk,
      bioIndex: Math.round((bioSum / groupStats.size) * 100) / 100,
      driverGroup: driver.name,
      driverLagDays: driver.lag,
      tempMeanC: day.tempMeanC,
      precipMm: day.precipMm,
      humidityPct: day.humidityPct,
      historyReadings,
      confidence: historyReadings >= 150 ? 'élevé' : historyReadings >= 60 ? 'moyen' : 'faible',
    };
  });
}

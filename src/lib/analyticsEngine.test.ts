import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  computeLagCorrelationMatrix,
  enrichReadings,
  formatLongDate,
  formatShortDate,
  pearsonCorrelation,
  predictActivity,
} from './analyticsEngine';
import { DEFAULT_INSECT_GROUPS } from './presets';
import type { InsectGroupConfig, Reading, Site, Trap, WeatherDay, Zone } from '../types/domain';

function buildWeather(startDate: string, days: number, tempAt: (i: number) => number): WeatherDay[] {
  return Array.from({ length: days }, (_, i) => {
    const temp = tempAt(i);
    return {
      date: addDaysISO(startDate, i),
      tempMeanC: temp,
      tempMaxC: temp + 5,
      tempMinC: temp - 5,
      humidityPct: 65,
      precipMm: i % 7 === 0 ? 4 : 0,
      windKmh: 12,
    };
  });
}

describe('addDaysISO', () => {
  it('traverse les fins de mois et d’année', () => {
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysISO('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysISO('2026-01-01', -1)).toBe('2025-12-31');
  });
});

describe('pearsonCorrelation', () => {
  it('détecte une corrélation parfaite positive et négative', () => {
    expect(pearsonCorrelation([1, 2, 3, 4], [2, 4, 6, 8])).toBe(1);
    expect(pearsonCorrelation([1, 2, 3, 4], [8, 6, 4, 2])).toBe(-1);
  });

  it('retourne null sans variance ou avec trop peu de points', () => {
    expect(pearsonCorrelation([5, 5, 5, 5], [1, 2, 3, 4])).toBeNull();
    expect(pearsonCorrelation([1, 2, 3], [1, 2, 3])).toBeNull();
  });
});

describe('formatShortDate / formatLongDate', () => {
  it('formate en français sans passer par le fuseau UTC', () => {
    expect(formatShortDate('2026-12-21')).toBe('21 déc.');
    expect(formatLongDate('2026-12-21')).toBe('21/12/2026');
  });

  it('renvoie la chaîne d’origine si elle est malformée', () => {
    expect(formatShortDate('')).toBe('');
    expect(formatLongDate('2026')).toBe('2026');
  });
});

describe('computeLagCorrelationMatrix', () => {
  const weather = buildWeather('2026-01-01', 80, (i) => 5 + i * 0.4);

  function readingsFor(countAt: (i: number) => number): Reading[] {
    return Array.from({ length: 50 }, (_, k) => {
      const i = 20 + k;
      return {
        id: `r${i}`,
        ownerId: 'demo',
        siteId: 's1',
        trapCode: 'P01',
        date: addDaysISO('2026-01-01', i),
        count: countAt(i),
        insectGroup: DEFAULT_INSECT_GROUPS[0].id,
      };
    });
  }

  it('trouve une corrélation température quasi parfaite quand les captures suivent la température', () => {
    const readings = readingsFor((i) => Math.round(5 + i * 0.4));
    const rows = computeLagCorrelationMatrix(readings, weather, 12, [0, 7]);
    const lag0 = rows.find((r) => r.lagDays === 0)!;

    expect(lag0.sampleSize).toBeGreaterThan(40);
    expect(lag0.tempCorr).not.toBeNull();
    expect(lag0.tempCorr!).toBeGreaterThan(0.9);
    expect(lag0.compositeScore).toBeGreaterThan(0.9);
  });

  it('limite l’échantillon aux jours sans météo complète', () => {
    const rows = computeLagCorrelationMatrix([], weather, 12, [0]);
    expect(rows[0].sampleSize).toBe(0);
    expect(rows[0].tempCorr).toBeNull();
    expect(rows[0].compositeScore).toBe(0);
  });
});

describe('predictActivity', () => {
  const group: InsectGroupConfig = DEFAULT_INSECT_GROUPS[0];
  const site: Site = {
    id: 's1',
    ownerId: 'demo',
    name: 'Site test',
    activityPresetId: 'bakery',
    city: 'Lyon',
    latitude: 45.75,
    longitude: 4.85,
    primaryStandard: 'BRCGS v9',
    sensitivity: 'balanced',
    baselineWindowWeeks: 8,
    defaultLagDays: 14,
  };
  const zone: Zone = {
    id: 'z1',
    ownerId: 'demo',
    siteId: 's1',
    name: 'Production',
    category: 'production',
    criticality: 'high',
    thresholdMultiplier: 1,
  };
  const trap: Trap = {
    id: 't1',
    ownerId: 'demo',
    siteId: 's1',
    zoneId: 'z1',
    code: 'P01',
    trapType: 'deiv',
    targetGroup: group.id,
    status: 'active',
  };

  const readings: Reading[] = Array.from({ length: 40 }, (_, k) => ({
    id: `r${k}`,
    ownerId: 'demo',
    siteId: 's1',
    trapCode: 'P01',
    zoneId: 'z1',
    date: addDaysISO('2026-09-01', k),
    count: 10 + (k % 5),
    insectGroup: group.id,
  }));

  const historyWeather = buildWeather('2026-08-20', 60, (i) => 12 + 6 * Math.sin(i / 6));
  const forecastWeather = buildWeather('2026-10-31', 7, () => 24); // semaine très chaude

  it('projette 7 jours à partir de l’historique et de la prévision', () => {
    const enriched = enrichReadings(readings, historyWeather, [zone], [trap], [group], site);
    const days = predictActivity(enriched, historyWeather, forecastWeather, [group], site);

    expect(days).toHaveLength(7);
    for (const d of days) {
      expect(d.predicted).toBeGreaterThan(0);
      expect(d.baseline).toBeGreaterThan(0);
      expect(['low', 'medium', 'high']).toContain(d.risk);
      expect(d.tempMeanC).toBe(24);
      expect(d.driverGroup).toBeTruthy();
    }
  });

  it('ne projette rien sans relevé ni sans prévision', () => {
    const enriched = enrichReadings(readings, historyWeather, [zone], [trap], [group], site);
    expect(predictActivity(enriched, historyWeather, [], [group], site)).toHaveLength(0);
    expect(predictActivity([], historyWeather, forecastWeather, [group], site)).toHaveLength(0);
  });

  it('ne calibre que sur la fenêtre glissante du site et expose la confiance', () => {
    const enriched = enrichReadings(readings, historyWeather, [zone], [trap], [group], site);

    // Fenêtre de 1 semaine : seuls les 7 à 8 derniers jours de relevés servent
    const short = predictActivity(
      enriched,
      historyWeather,
      forecastWeather,
      [group],
      { ...site, baselineWindowWeeks: 1 }
    );
    expect(short[0].historyReadings).toBeGreaterThan(0);
    expect(short[0].historyReadings).toBeLessThanOrEqual(8);
    expect(short[0].confidence).toBe('faible');

    // Fenêtre par défaut (8 semaines) : tout l'historique de 40 jours est retenu
    const full = predictActivity(enriched, historyWeather, forecastWeather, [group], site);
    expect(full[0].historyReadings).toBe(40);
    expect(['faible', 'moyen', 'élevé']).toContain(full[0].confidence);
  });

  it('un temps très chaud au-dessus de la plage optimale augmente l’indice bio', () => {
    // Groupe à décalage nul : la fenêtre météo tombe alors sur les jours de prévision,
    // c’est le seul cas où la prévision météo influence directement la projection.
    const immediate: InsectGroupConfig = { ...group, typicalLagDays: 0 };
    const enriched = enrichReadings(readings, historyWeather, [zone], [trap], [immediate], site);
    const warm = predictActivity(enriched, historyWeather, forecastWeather, [immediate], site);
    const cold = predictActivity(
      enriched,
      historyWeather,
      buildWeather('2026-10-31', 7, () => 4),
      [immediate],
      site
    );

    expect(warm[0].predicted).toBeGreaterThan(cold[0].predicted);
  });
});

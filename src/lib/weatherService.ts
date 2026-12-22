import type { WeatherDay } from '../types/domain';
import { todayISO } from './date';

export interface GeoLocationResult {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export async function searchCityCoordinates(query: string): Promise<GeoLocationResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=5&language=fr&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Impossible de contacter le service de géocodage Open-Meteo.');
  }
  const data = (await res.json()) as {
    results?: {
      name: string;
      country?: string;
      admin1?: string;
      latitude: number;
      longitude: number;
    }[];
  };
  return (data.results ?? []).map((item) => ({
    name: item.name,
    country: item.country ?? '',
    admin1: item.admin1,
    latitude: Math.round(item.latitude * 10000) / 10000,
    longitude: Math.round(item.longitude * 10000) / 10000,
  }));
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

interface OpenMeteoDaily {
  time: string[];
  temperature_2m_mean: (number | null)[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  relative_humidity_2m_mean: (number | null)[];
  precipitation_sum: (number | null)[];
  wind_speed_10m_max: (number | null)[];
}

function mapDailyToWeatherDays(daily: OpenMeteoDaily | undefined): WeatherDay[] {
  const out: WeatherDay[] = [];
  if (!daily?.time) return out;
  for (let i = 0; i < daily.time.length; i++) {
    const tMean = daily.temperature_2m_mean[i];
    if (tMean === null || tMean === undefined) continue;
    out.push({
      date: daily.time[i],
      tempMeanC: Math.round(tMean * 10) / 10,
      tempMaxC: Math.round((daily.temperature_2m_max[i] ?? tMean) * 10) / 10,
      tempMinC: Math.round((daily.temperature_2m_min[i] ?? tMean) * 10) / 10,
      humidityPct: Math.round(Math.min(100, Math.max(0, daily.relative_humidity_2m_mean[i] ?? 65))),
      precipMm: Math.round(Math.max(0, daily.precipitation_sum[i] ?? 0) * 10) / 10,
      windKmh: Math.round(Math.max(0, daily.wind_speed_10m_max[i] ?? 0) * 10) / 10,
    });
  }
  return out;
}

/**
 * Fetches real daily weather FORECAST for the next `days` days from Open-Meteo.
 * Used by the 7-day activity projection.
 */
export async function fetchOpenMeteoForecast(
  latitude: number,
  longitude: number,
  days = 7
): Promise<WeatherDay[]> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&forecast_days=${days}&daily=temperature_2m_mean,temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_sum,wind_speed_10m_max&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Erreur API météo Open-Meteo (${res.status}) : prévision indisponible.`);
  }
  const data = (await res.json()) as { daily?: OpenMeteoDaily };
  return mapDailyToWeatherDays(data.daily).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Fetches real daily historical weather observations from Open-Meteo Archive API
 * covering [startDate, endDate] inclusive. Automatically caps endDate to yesterday
 * (or uses forecast API for recent dates).
 */
export async function fetchOpenMeteoWeather(
  latitude: number,
  longitude: number,
  startDate: string,
  endDate: string
): Promise<WeatherDay[]> {
  const today = todayISO();
  const archiveEndLimit = addDays(today, -2);
  const effectiveArchiveEnd = endDate > archiveEndLimit ? archiveEndLimit : endDate;
  const results: WeatherDay[] = [];

  if (startDate <= effectiveArchiveEnd) {
    const archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${latitude}&longitude=${longitude}&start_date=${startDate}&end_date=${effectiveArchiveEnd}&daily=temperature_2m_mean,temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_sum,wind_speed_10m_max&timezone=auto`;
    const res = await fetch(archiveUrl);
    if (!res.ok) {
      throw new Error(`Erreur API météo Open-Meteo (${res.status}). Vérifiez les coordonnées ou la plage de dates.`);
    }
    const data = (await res.json()) as { daily?: OpenMeteoDaily };
    results.push(...mapDailyToWeatherDays(data.daily));
  }

  // Pull recent days (up to today) from Forecast API if needed
  if (endDate > effectiveArchiveEnd) {
    const pastStart = addDays(effectiveArchiveEnd, 1);
    const diffDays = Math.min(
      92,
      Math.max(1, Math.ceil((new Date(`${today}T12:00:00Z`).getTime() - new Date(`${pastStart}T12:00:00Z`).getTime()) / 86400000) + 1)
    );
    try {
      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&past_days=${diffDays}&forecast_days=1&daily=temperature_2m_mean,temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_sum,wind_speed_10m_max&timezone=auto`;
      const fRes = await fetch(forecastUrl);
      if (fRes.ok) {
        const fData = (await fRes.json()) as { daily?: OpenMeteoDaily };
        const existingDates = new Set(results.map((r) => r.date));
        for (const day of mapDailyToWeatherDays(fData.daily)) {
          if (existingDates.has(day.date) || day.date < startDate || day.date > endDate) continue;
          results.push(day);
        }
      }
    } catch {
      // Non-blocking fallback for the last 2 days
    }
  }

  return results.sort((a, b) => a.date.localeCompare(b.date));
}

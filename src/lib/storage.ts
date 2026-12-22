import type {
  AlertRecord,
  CapaAction,
  ImportProfile,
  InsectGroupConfig,
  ProfileType,
  Reading,
  Site,
  Trap,
  WeatherDay,
  Zone,
} from '../types/domain';
import { todayISO } from './date';

/** Version du schéma de sauvegarde — incrémenter à chaque évolution du format. */
export const WORKSPACE_VERSION = 1;

const STORAGE_KEY = 'biovigie.workspace.v1';

/** Copie de conservation d'une sauvegarde illisible : jamais écrasée automatiquement. */
const CORRUPT_KEY = 'biovigie.workspace.v1.corrupt';

export function hasCorruptBackup(): boolean {
  try {
    return localStorage.getItem(CORRUPT_KEY) !== null;
  } catch {
    return false;
  }
}

export function clearCorruptBackup(): void {
  try {
    localStorage.removeItem(CORRUPT_KEY);
  } catch {
    /* noop */
  }
}

/** Date ISO du dernier export de sauvegarde (rappel périodique). */
const LAST_EXPORT_KEY = 'biovigie.lastExportAt';

export function getLastExportAt(): string | null {
  try {
    return localStorage.getItem(LAST_EXPORT_KEY);
  } catch {
    return null;
  }
}

export function setLastExportAt(iso: string): void {
  try {
    localStorage.setItem(LAST_EXPORT_KEY, iso);
  } catch {
    /* noop */
  }
}

/**
 * Snapshot complet de l'espace de travail. Toutes les données de l'utilisateur
 * vivent ici : aucune donnée ne quitte le navigateur.
 */
export interface Workspace {
  version: number;
  updatedAt: string;
  profileType: ProfileType;
  activeSiteId: string;
  sites: Site[];
  zones: Zone[];
  traps: Trap[];
  readings: Reading[];
  weatherBySite: Record<string, WeatherDay[]>;
  /** Date ISO de dernière synchronisation météo réelle Open-Meteo, par site. */
  weatherSyncedAt: Record<string, string>;
  alerts: AlertRecord[];
  capas: CapaAction[];
  insectGroups: InsectGroupConfig[];
  importProfiles: ImportProfile[];
}

/** Contrat de stockage : toute implémentation (localStorage, futur Drive…) le respecte. */
export interface StorageAdapter {
  load(): Workspace | null;
  save(workspace: Workspace): void;
  clear(): void;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Validation souple d'un workspace importé : on accepte ce qui ressemble au format. */
export function parseWorkspace(text: string): Workspace {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Fichier illisible : ce n’est pas un fichier JSON valide.');
  }
  if (!isPlainObject(raw)) {
    throw new Error('Fichier invalide : contenu JSON inattendu.');
  }
  if (raw.version !== WORKSPACE_VERSION) {
    throw new Error(
      `Version de sauvegarde non prise en charge (${String(raw.version)} attendu : ${WORKSPACE_VERSION}).`
    );
  }
  return {
    version: WORKSPACE_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    profileType:
      raw.profileType === 'pest_provider' || raw.profileType === 'consultant'
        ? raw.profileType
        : 'quality_manager',
    activeSiteId: typeof raw.activeSiteId === 'string' ? raw.activeSiteId : '',
    sites: asArray<Site>(raw.sites),
    zones: asArray<Zone>(raw.zones),
    traps: asArray<Trap>(raw.traps),
    readings: asArray<Reading>(raw.readings),
    weatherBySite: isPlainObject(raw.weatherBySite)
      ? (raw.weatherBySite as Record<string, WeatherDay[]>)
      : {},
    weatherSyncedAt: isPlainObject(raw.weatherSyncedAt)
      ? Object.fromEntries(
          Object.entries(raw.weatherSyncedAt).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string'
          )
        )
      : {},
    alerts: asArray<AlertRecord>(raw.alerts),
    capas: asArray<CapaAction>(raw.capas),
    insectGroups: asArray<InsectGroupConfig>(raw.insectGroups),
    importProfiles: asArray<ImportProfile>(raw.importProfiles),
  };
}

export const localStorageAdapter: StorageAdapter = {
  load(): Workspace | null {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return parseWorkspace(raw);
    } catch (err) {
      console.error('BioVigie — lecture du stockage local impossible :', err);
      // Conserve une copie du contenu illisible : rien n'est écrasé à chaud.
      try {
        if (raw !== null && localStorage.getItem(CORRUPT_KEY) === null) {
          localStorage.setItem(CORRUPT_KEY, raw.slice(0, 200_000));
        }
      } catch {
        /* noop */
      }
      return null;
    }
  },
  save(workspace: Workspace): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  },
  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  },
};

export function downloadWorkspace(workspace: Workspace): void {
  const json = JSON.stringify({ ...workspace, updatedAt: new Date().toISOString() }, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const date = todayISO();
  a.href = url;
  a.download = `biovigie-sauvegarde-${date}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

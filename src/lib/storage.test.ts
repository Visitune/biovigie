import { describe, expect, it } from 'vitest';
import { WORKSPACE_VERSION, parseWorkspace, type Workspace } from './storage';

function minimalWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    version: WORKSPACE_VERSION,
    updatedAt: '2026-12-21T10:00:00.000Z',
    profileType: 'quality_manager',
    activeSiteId: 's1',
    sites: [],
    zones: [],
    traps: [],
    readings: [],
    weatherBySite: {},
    weatherSyncedAt: {},
    alerts: [],
    capas: [],
    insectGroups: [],
    importProfiles: [],
    ...overrides,
  };
}

describe('parseWorkspace', () => {
  it('fait aller-retour une sauvegarde valide', () => {
    const ws = minimalWorkspace({ activeSiteId: 'site-a' });
    const parsed = parseWorkspace(JSON.stringify(ws));

    expect(parsed.version).toBe(WORKSPACE_VERSION);
    expect(parsed.activeSiteId).toBe('site-a');
    expect(parsed.profileType).toBe('quality_manager');
    expect(parsed.weatherSyncedAt).toEqual({});
  });

  it('rejette un JSON invalide avec un message explicite', () => {
    expect(() => parseWorkspace('{ pas du json')).toThrow(/JSON valide/);
    expect(() => parseWorkspace('"une chaîne"')).toThrow(/invalide/);
    expect(() => parseWorkspace('42')).toThrow(/invalide/);
  });

  it('rejette une sauvegarde de version différente', () => {
    expect(() => parseWorkspace(JSON.stringify({ version: 99 }))).toThrow(/Version de sauvegarde/);
  });

  it('tolère les champs manquants en les remplaçant par des valeurs sûres', () => {
    const parsed = parseWorkspace(JSON.stringify({ version: WORKSPACE_VERSION }));

    expect(parsed.sites).toEqual([]);
    expect(parsed.readings).toEqual([]);
    expect(parsed.weatherBySite).toEqual({});
    expect(parsed.weatherSyncedAt).toEqual({});
    expect(parsed.profileType).toBe('quality_manager');
    expect(typeof parsed.updatedAt).toBe('string');
  });

  it('conserve les dates de synchronisation météo et écarte les valeurs non textuelles', () => {
    const parsed = parseWorkspace(
      JSON.stringify({
        version: WORKSPACE_VERSION,
        weatherSyncedAt: {
          'site-a': '2026-12-21T10:00:00.000Z',
          'site-b': 12345,
          'site-c': null,
        },
      })
    );

    expect(parsed.weatherSyncedAt).toEqual({ 'site-a': '2026-12-21T10:00:00.000Z' });
  });
});

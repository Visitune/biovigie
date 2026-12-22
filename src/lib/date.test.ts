import { describe, expect, it } from 'vitest';
import { addDaysLocalISO, toLocalISO, todayISO } from './date';

describe('todayISO', () => {
  it('respecte le format AAAA-MM-JJ', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('correspond à la date locale (pas à la date UTC)', () => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    expect(todayISO()).toBe(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  });
});

describe('addDaysLocalISO', () => {
  it('traverse la fin d’année sans décalage', () => {
    expect(addDaysLocalISO('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysLocalISO('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('gère les mois plus courts et les années bissextiles', () => {
    expect(addDaysLocalISO('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysLocalISO('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysLocalISO('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('reste neutre pour un décalage nul', () => {
    expect(addDaysLocalISO('2026-06-15', 0)).toBe('2026-06-15');
  });
});

describe('toLocalISO', () => {
  it('formate une date locale', () => {
    expect(toLocalISO(new Date(2026, 11, 25))).toBe('2026-12-25');
  });
});

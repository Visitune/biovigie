/**
 * Gestion des dates « civiles » (AAAA-MM-JJ) dans le fuseau de l'utilisateur.
 *
 * `new Date().toISOString()` renvoie la date en UTC : entre minuit et 1 h du
 * matin (heure française en hiver), elle désigne encore la veille. Ces helpers
 * calculent toujours la date locale, ce qui évite le décalage d'un jour sur
 * l'export, l'échéance d'une CAPA ou la fenêtre de synchronisation météo.
 */

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Date du jour au format local AAAA-MM-JJ. */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Ajoute un nombre de jours à une date AAAA-MM-JJ (calcul local, pas de décalage UTC). */
export function addDaysLocalISO(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Formatte un objet Date en AAAA-MM-JJ selon le fuseau local. */
export function toLocalISO(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

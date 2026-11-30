const numberFormatter = new Intl.NumberFormat('fr-FR');

export function fmt(value) {
  return numberFormatter.format(Math.round(Number(value) || 0));
}

export function fmtDate(dateKey) {
  if (!dateKey) return '—';
  const date = new Date(`${dateKey}T12:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export function fmtLongDate(dateKey) {
  if (!dateKey) return '—';
  const date = new Date(`${dateKey}T12:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function daysSince(dateKey) {
  if (!dateKey) return 0;
  const start = new Date(`${dateKey}T12:00:00`).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.round((Date.now() - start) / 86400000));
}

export function plural(count, singular, pluralForm) {
  return count > 1 ? pluralForm : singular;
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return 'Bonne nuit';
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

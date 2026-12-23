const currencyFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

const longDateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

// `date` est une chaîne "aaaa-mm-jj" (plain date) : on force midi UTC pour que
// l'affichage ne glisse jamais d'un jour selon le fuseau horaire du serveur.
// Le premier du mois s'écrit « 1er » en français (« 1er décembre »), ce que
// Intl ne fait pas.
const premier = (texte: string) => texte.replace(/^1 /, "1er ");

export function formatDateLong(date: string): string {
  return premier(longDateFormatter.format(new Date(`${date}T00:00:00Z`)));
}

export function formatDateShort(date: string): string {
  return premier(shortDateFormatter.format(new Date(`${date}T00:00:00Z`)));
}

// `instant` : un horodatage (« created_at »), affiché à l'heure de Paris
// quel que soit le fuseau du serveur.
const heureParis = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  hour: "2-digit",
  minute: "2-digit",
});
const jourMoisParis = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "numeric",
  month: "long",
});

/** « 12:41 » */
export function formatHeure(instant: string): string {
  return heureParis.format(new Date(instant));
}

/** « 17 décembre » */
export function formatJourMois(instant: string): string {
  return premier(jourMoisParis.format(new Date(instant)));
}

/** « 1er déc. 2026 », « 12 juil. 2025 » (date « AAAA-MM-JJ »). */
export function jourMoisAn(date: string): string {
  const texte = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
  return texte.replace(/^1 /, "1er ");
}

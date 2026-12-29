/**
 * Puede haber varios calendarios publicados a la vez (p. ej. el trimestre en
 * curso y el siguiente, cargado por adelantado). Estas funciones puras deciden
 * qué turno vale para cada fecha y qué periodo está cubierto.
 */

interface PublishedPeriod {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  publishedAt: Date | null;
}

const DAY_MS = 86_400_000;
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const publishedTime = (v: { publishedAt: Date | null }) => v.publishedAt?.getTime() ?? 0;

/**
 * Resume las versiones publicadas: los datos (`id`, `publishedAt`…) de la última
 * publicación (cambian cada vez que se publica) y el tramo continuo de fechas
 * que contiene `today`. Si ninguno lo contiene, el último ya empezado; si
 * todos son futuros, el primero.
 */
export function coverageOf<T extends PublishedPeriod>(versions: T[], today: string) {
  if (versions.length === 0) return null;

  const blocks: Array<{ periodStart: Date; periodEnd: Date }> = [];
  for (const v of [...versions].sort((a, b) => a.periodStart.getTime() - b.periodStart.getTime())) {
    const last = blocks[blocks.length - 1];
    if (last && v.periodStart.getTime() <= last.periodEnd.getTime() + DAY_MS) {
      if (v.periodEnd > last.periodEnd) last.periodEnd = v.periodEnd;
    } else {
      blocks.push({ periodStart: v.periodStart, periodEnd: v.periodEnd });
    }
  }
  const started = blocks.filter((b) => isoDate(b.periodStart) <= today);
  const block = started[started.length - 1] ?? blocks[0];

  const latest = versions.reduce((a, b) => (publishedTime(b) > publishedTime(a) ? b : a));
  return { ...latest, ...block };
}

/**
 * Un turno por fecha y tipo: donde varias versiones se solapan manda la
 * publicada más tarde. Devuelve los turnos ordenados por fecha y tipo.
 */
export function effectiveShifts<
  T extends {
    serviceDate: Date;
    shiftType: string;
    calendarVersion: { publishedAt: Date | null };
  },
>(shifts: T[]): T[] {
  const byKey = new Map<string, T>();
  for (const s of [...shifts].sort(
    (a, b) => publishedTime(a.calendarVersion) - publishedTime(b.calendarVersion)
  )) {
    byKey.set(`${isoDate(s.serviceDate)}|${s.shiftType}`, s);
  }
  return [...byKey.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, s]) => s);
}

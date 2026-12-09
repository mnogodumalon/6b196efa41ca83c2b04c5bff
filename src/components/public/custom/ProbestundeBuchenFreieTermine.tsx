// block-brief: 810fea64ad6c
import { useMemo } from 'react';
import { IconCalendarEvent, IconBan } from '@tabler/icons-react';
import type { DisplayBlockContract } from '@/lib/journey/usePublicEntry';

const WEEKS = 6;
const SLOT_MINUTES = 30;
const LEAD_HOURS = 48;
const DAY_MS = 86400000;
const DAY_NAMES = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const DAY_KEYS: Array<[string, number]> = [
  ['so', 0], ['mo', 1], ['di', 2], ['mi', 3], ['do', 4], ['fr', 5], ['sa', 6],
  ['sun', 0], ['mon', 1], ['tue', 2], ['wed', 3], ['thu', 4], ['fri', 5], ['sat', 6],
];

function parseWeekday(raw: string | undefined): number | null {
  const s = (raw ?? '').trim().toLowerCase();
  if (!s) return null;
  if (/^[0-7]$/.test(s)) return Number(s) % 7;
  for (const [key, n] of DAY_KEYS) if (s.startsWith(key)) return n;
  return null;
}

function parseDate(raw: string | undefined): Date | null {
  const s = raw ?? '';
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = s.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return null;
}

function parseMinutes(raw: string | undefined): number | null {
  const m = (raw ?? '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function fmtTime(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

function fmtDate(d: Date): string {
  return `${DAY_NAMES[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

interface Slot {
  start: number;
  taken: boolean;
}
interface Day {
  date: Date;
  slots: Slot[];
}

export default function ProbestundeBuchenFreieTermine(props: DisplayBlockContract) {
  const zeiten = props.lists.probestundenzeiten ?? [];
  const sperr = props.lists.sperrzeiten ?? [];
  const buchungen = props.lists.probestunden_buchungen ?? [];

  const days = useMemo<Day[]>(() => {
    const now = new Date();
    const earliest = now.getTime() + LEAD_HOURS * 3600000;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const blocked: Array<[number, number]> = [];
    for (const r of sperr) {
      const a = parseDate(r.values.startdatum);
      if (!a) continue;
      const b = parseDate(r.values.enddatum) ?? a;
      blocked.push([a.getTime(), b.getTime()]);
    }

    const bookedSet = new Set<string>();
    for (const r of buchungen) {
      const d = parseDate(r.values.termin);
      const t = parseMinutes(r.values.termin);
      if (d && t !== null) bookedSet.add(`${dayKey(d)}@${t}`);
    }

    const rules = zeiten
      .map((r) => ({
        wd: parseWeekday(r.values.wochentag),
        start: parseMinutes(r.values.startzeit),
        len: Number(r.values.dauer_minuten) || SLOT_MINUTES,
      }))
      .filter((r): r is { wd: number; start: number; len: number } => r.wd !== null && r.start !== null);

    const out: Day[] = [];
    for (let i = 0; i < WEEKS * 7; i++) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const ts = date.getTime();
      if (blocked.some(([a, b]) => ts >= a && ts <= b)) continue;
      const starts = new Set<number>();
      for (const r of rules) {
        if (r.wd !== date.getDay()) continue;
        for (let t = r.start; t + SLOT_MINUTES <= r.start + Math.max(r.len, SLOT_MINUTES); t += SLOT_MINUTES) {
          starts.add(t);
        }
      }
      const slots: Slot[] = [];
      for (const t of Array.from(starts).sort((x, y) => x - y)) {
        const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(t / 60), t % 60).getTime();
        if (at < earliest) continue;
        slots.push({ start: t, taken: bookedSet.has(`${dayKey(date)}@${t}`) });
      }
      if (slots.length) out.push({ date, slots });
    }
    return out;
  }, [zeiten, sperr, buchungen]);

  const hasFree = days.some((d) => d.slots.some((s) => !s.taken));

  return (
    <section className="space-y-4" aria-label="Freie Termine">
      <header className="flex items-center gap-2">
        <IconCalendarEvent className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2 className="text-lg font-semibold">Freie Termine der nächsten 6 Wochen</h2>
      </header>
      <p className="text-sm text-muted-foreground">
        Lesen Sie einen freien Termin ab und tragen Sie ihn unten im Terminfeld ein. Dauer je Termin: 30 Minuten.
      </p>

      {!hasFree && (
        <p className="rounded-md border border-border bg-muted p-3 text-sm">
          Aktuell sind keine freien Termine verfügbar.
        </p>
      )}

      <div className="overflow-x-auto">
        <ul className="space-y-3 min-w-0">
          {days.map((d) => (
            <li key={dayKey(d.date)} className="rounded-md border border-border p-3">
              <div className="mb-2 text-sm font-medium">{fmtDate(d.date)}</div>
              <ul className="flex flex-wrap gap-2">
                {d.slots.map((s) => (
                  <li
                    key={s.start}
                    className={
                      s.taken
                        ? 'inline-flex min-h-11 min-w-11 items-center gap-1 rounded-md border border-dashed border-border bg-muted px-3 text-sm text-muted-foreground line-through'
                        : 'inline-flex min-h-11 min-w-11 items-center rounded-md border border-primary bg-background px-3 text-sm font-medium'
                    }
                  >
                    {s.taken && <IconBan className="h-4 w-4" aria-hidden="true" />}
                    {fmtTime(s.start)} Uhr
                    {s.taken && <span className="no-underline sr-only">nicht verfügbar</span>}
                    {s.taken && <span className="text-xs no-underline" style={{ textDecoration: 'none' }}>vergeben</span>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3 border-t border-border pt-3 text-sm">
        <div>
          <h3 className="font-medium">Feste Unterrichtszeiten</h3>
          <ul className="mt-1 space-y-1">
            {zeiten.map((r) => (
              <li
                key={r.id}
                data-block-value={JSON.stringify(r.id)}
                className="flex min-h-11 items-center rounded-md bg-muted px-3 text-muted-foreground"
              >
                {r.values.wochentag} · {r.values.startzeit} · {r.values.dauer_minuten} Min.
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-medium">Nicht verfügbar: Ferien und Feiertage</h3>
          <ul className="mt-1 space-y-1">
            {sperr.map((r) => (
              <li
                key={r.id}
                data-block-value={JSON.stringify(r.id)}
                className="flex min-h-11 items-center gap-2 rounded-md border border-dashed border-border bg-muted px-3 text-muted-foreground"
              >
                <IconBan className="h-4 w-4 shrink-0" aria-hidden="true" />
                {r.values.bezeichnung} · {r.values.startdatum} – {r.values.enddatum}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-medium">Nicht verfügbar: bereits vergebene Termine</h3>
          <ul className="mt-1 space-y-1">
            {buchungen.map((r) => (
              <li
                key={r.id}
                data-block-value={JSON.stringify(r.id)}
                className="flex min-h-11 items-center gap-2 rounded-md border border-dashed border-border bg-muted px-3 text-muted-foreground"
              >
                <IconBan className="h-4 w-4 shrink-0" aria-hidden="true" />
                {r.values.termin} · vergeben
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

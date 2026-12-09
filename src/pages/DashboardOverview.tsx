import { useMemo, useState } from 'react';
import { format, parseISO, isValid, isBefore, isAfter, startOfWeek, endOfWeek, addMinutes } from 'date-fns';
import { IconCheck, IconPlus, IconCalendarOff, IconClockPlus, IconMusic, IconCircleCheck } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import type { EnrichedProbestundenBuchungen } from '@/types/enriched';
import { LivingAppsService } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { countOf } from '@/config/plan';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatCard, StatCardRow } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CalendarWidget, type CalendarEvent, type CalendarTone } from '@/components/widgets/CalendarWidget';

type Filter = 'all' | 'open' | 'upcoming' | 'rejected';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { sperrzeiten, setProbestundenBuchungen } = data;
  const clock = useClock();
  const [filter, setFilter] = useState<Filter>('all');
  const [teacher, setTeacher] = useState<string>('all');

  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'probestundenBuchungen') return undefined;
      const step = nextStep(top.record);
      return step ? { label: step.label, onClick: () => step.run() } : undefined;
    },
  });
  const buchungen = crud.enriched.probestundenBuchungen;
  const lehrkraefte = crud.enriched.lehrkraefte;

  const terminOf = (b: EnrichedProbestundenBuchungen): Date | null => {
    if (!b.fields.termin) return null;
    const d = parseISO(b.fields.termin);
    return isValid(d) ? d : null;
  };
  const statusOf = (b: EnrichedProbestundenBuchungen) => lookupKey(b.fields.status) ?? 'gebucht';
  const schuelerOf = (b: EnrichedProbestundenBuchungen) =>
    `${b.fields.schueler_vorname ?? ''} ${b.fields.schueler_nachname ?? ''}`.trim() || '—';

  const active = buchungen.filter(b => statusOf(b) === 'gebucht');
  const isOpen = (b: EnrichedProbestundenBuchungen) => {
    const d = terminOf(b);
    return !!d && isBefore(addMinutes(d, 30), clock) && !b.fields.stattgefunden;
  };
  const open = active.filter(isOpen).sort((a, b) => (a.fields.termin ?? '').localeCompare(b.fields.termin ?? ''));
  const upcoming = active
    .filter(b => { const d = terminOf(b); return !!d && isAfter(d, clock); })
    .sort((a, b) => (a.fields.termin ?? '').localeCompare(b.fields.termin ?? ''));
  const rejected = buchungen.filter(b => statusOf(b) === 'abgelehnt');
  const held = active.filter(b => b.fields.stattgefunden);
  const contracts = held.filter(b => b.fields.vertrag_abgeschlossen);

  function nextStep(b: EnrichedProbestundenBuchungen): { label: string; run: () => Promise<void> } | undefined {
    if (statusOf(b) !== 'gebucht') return undefined;
    if (isOpen(b)) return { label: tx('✓ Hat stattgefunden'), run: () => mark(b, { stattgefunden: true }, tx`${schuelerOf(b)} — als durchgeführt markiert`) };
    if (b.fields.stattgefunden && !b.fields.vertrag_abgeschlossen) {
      return { label: tx('✓ Vertrag abgeschlossen'), run: () => mark(b, { vertrag_abgeschlossen: true }, tx`${schuelerOf(b)} — Vertrag vermerkt`) };
    }
    return undefined;
  }

  async function mark(
    b: EnrichedProbestundenBuchungen,
    patch: { stattgefunden?: boolean; vertrag_abgeschlossen?: boolean },
    msg: string,
  ) {
    const before = { stattgefunden: b.fields.stattgefunden, vertrag_abgeschlossen: b.fields.vertrag_abgeschlossen };
    const apply = (p: Partial<typeof before>) =>
      setProbestundenBuchungen(list => list.map(r => (r.record_id === b.record_id ? { ...r, fields: { ...r.fields, ...p } } : r)));
    apply(patch);
    try {
      await LivingAppsService.updateProbestundenBuchungenEntry(b.record_id, patch);
      undoToast(msg, async () => {
        apply(before);
        try {
          await LivingAppsService.updateProbestundenBuchungenEntry(b.record_id, {
            stattgefunden: before.stattgefunden ?? false,
            vertrag_abgeschlossen: before.vertrag_abgeschlossen ?? false,
          });
        } catch {
          data.fetchAll();
        }
      });
    } catch {
      data.fetchAll();
    }
  }

  const open_ = (id: string) => {
    const r = buchungen.find(x => x.record_id === id);
    if (r) crud.probestundenBuchungen.openDetail(r);
  };

  const locale = dateFnsLocale();
  const when = (b: EnrichedProbestundenBuchungen) => {
    const d = terminOf(b);
    return d ? format(d, 'EEE dd.MM. HH:mm', { locale }) : '—';
  };

  const sorted = useMemo(() => [...buchungen], [buchungen]);
  const shown = sorted.filter(b => {
    if (teacher !== 'all' && extractId(b.fields.lehrkraft) !== teacher) return false;
    if (filter === 'open') return statusOf(b) === 'gebucht' && isOpen(b);
    if (filter === 'upcoming') return statusOf(b) === 'gebucht' && (terminOf(b) ? isAfter(terminOf(b)!, clock) : false);
    if (filter === 'rejected') return statusOf(b) === 'abgelehnt';
    return true;
  });

  const events: CalendarEvent[] = shown.flatMap(b => {
    const d = terminOf(b);
    if (!d) return [];
    const st = statusOf(b);
    const tone: CalendarTone =
      st === 'abgelehnt' ? 'destructive'
      : st === 'abgesagt' ? 'default'
      : isOpen(b) ? 'warning'
      : b.fields.vertrag_abgeschlossen ? 'success'
      : 'primary';
    return [{
      id: `buchung:${b.record_id}`,
      start: format(d, "yyyy-MM-dd'T'HH:mm"),
      end: format(addMinutes(d, 30), "yyyy-MM-dd'T'HH:mm"),
      title: schuelerOf(b),
      subtitle: `${b.lehrkraftName} · ${b.fields.instrument?.label ?? ''}`,
      tone,
    }];
  });

  const weekStart = startOfWeek(clock, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(clock, { weekStartsOn: 1 });
  const thisWeek = active.filter(b => { const d = terminOf(b); return !!d && d >= weekStart && d <= weekEnd; });

  const nextUp = upcoming[0];
  const contextLine = open.length > 0
    ? tx`${namen(open.map(b => b.fields.schueler_vorname ?? ''))} — Probestunde ist vorbei, Markierung fehlt noch.`
    : nextUp
      ? tx`Nächste Probestunde: ${schuelerOf(nextUp)} bei ${nextUp.lehrkraftName}, ${when(nextUp)}.`
      : tx`Aktuell sind keine Probestunden gebucht — ${countOf('probestunden_buchungen', rejected.length, appLabel('probestunden_buchungen'))} abgelehnt.`;

  const futureBlocks = sperrzeiten
    .filter(s => s.fields.enddatum && s.fields.enddatum >= format(clock, 'yyyy-MM-dd'))
    .sort((a, b) => (a.fields.startdatum ?? '').localeCompare(b.fields.startdatum ?? ''));

  const toggle = (f: Filter) => setFilter(cur => (cur === f ? 'all' : f));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{contextLine}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {crud.probestundenzeiten.canWrite && (
            <Button variant="outline" onClick={() => crud.probestundenzeiten.openCreate({})}>
              <IconClockPlus size={16} className="shrink-0" />
              <span>{tx('Probestundenzeit')}</span>
            </Button>
          )}
          {crud.sperrzeiten.canWrite && (
            <Button variant="outline" onClick={() => crud.sperrzeiten.openCreate({})}>
              <IconCalendarOff size={16} className="shrink-0" />
              <span>{tx('Sperrzeit')}</span>
            </Button>
          )}
          {crud.lehrkraefte.canWrite && (
            <Button onClick={() => crud.lehrkraefte.openCreate({})}>
              <IconPlus size={16} className="shrink-0" />
              <span>{tx('Lehrkraft')}</span>
            </Button>
          )}
        </div>
      </div>

      <DashboardGrid
        variant="split"
        kpis={
          <StatCardRow>
            <StatCard
              title={tx('Offene Markierungen')}
              value={open.length}
              description={open.length > 0 ? tx('Probestunde vorbei, Status fehlt') : tx('Alles markiert')}
              icon={<IconCheck size={18} className="text-muted-foreground" />}
              tone={open.length > 0 ? 'warning' : 'default'}
              onClick={() => toggle('open')}
              active={filter === 'open'}
            />
            <StatCard
              title={tx('Kommende')}
              value={upcoming.length}
              description={nextUp ? tx`Nächste: ${when(nextUp)}` : tx('Keine anstehend')}
              icon={<IconMusic size={18} className="text-muted-foreground" />}
              onClick={() => toggle('upcoming')}
              active={filter === 'upcoming'}
            />
            <StatCard
              title={tx('Verträge')}
              value={contracts.length}
              description={tx`von ${held.length} durchgeführten Probestunden`}
              icon={<IconCircleCheck size={18} className="text-muted-foreground" />}
              tone={contracts.length > 0 ? 'success' : 'default'}
            />
            <StatCard
              title={tx('Abgelehnt')}
              value={rejected.length}
              description={tx('Schon eine Probestunde je Instrument')}
              icon={<IconCalendarOff size={18} className="text-muted-foreground" />}
              onClick={() => toggle('rejected')}
              active={filter === 'rejected'}
            />
          </StatCardRow>
        }
        aside={
          <>
            <WorkList
              title={tx('Offene Markierungen')}
              items={open.map(b => ({
                id: b.record_id,
                title: schuelerOf(b),
                secondLine: <><span className="font-medium text-amber-600">{tx('Stattgefunden?')}</span><span className="text-muted-foreground"> · {when(b)} · {b.lehrkraftName}</span></>,
                action: { label: tx('✓ Fand statt'), onClick: () => { void nextStep(b)?.run(); } },
              }))}
              onItemClick={open_}
              empty={{ text: nextUp ? tx`Alles markiert — nächste Probestunde: ${schuelerOf(nextUp)}, ${when(nextUp)}` : tx('Alles markiert.') }}
            />
            <WorkList
              title={tx('Vertrag offen?')}
              items={held.filter(b => !b.fields.vertrag_abgeschlossen).sort((a, b) => (b.fields.termin ?? '').localeCompare(a.fields.termin ?? '')).map(b => ({
                id: b.record_id,
                title: schuelerOf(b),
                secondLine: <span className="text-muted-foreground">{when(b)} · {b.lehrkraftName}</span>,
                action: { label: tx('✓ Vertrag'), onClick: () => { void nextStep(b)?.run(); } },
              }))}
              onItemClick={open_}
              empty={{ text: tx('Keine Probestunde wartet auf eine Vertragsentscheidung.') }}
            />
            <WorkList
              title={tx('Sperrzeiten')}
              items={futureBlocks.map(s => ({
                id: s.record_id,
                title: s.fields.bezeichnung ?? '—',
                secondLine: <span className="text-muted-foreground">{s.fields.art?.label} · {s.fields.startdatum ? format(parseISO(s.fields.startdatum), 'dd.MM.', { locale }) : ''}–{s.fields.enddatum ? format(parseISO(s.fields.enddatum), 'dd.MM.yy', { locale }) : ''}</span>,
                action: crud.sperrzeiten.canWrite ? { label: tx('Bearbeiten'), onClick: () => crud.sperrzeiten.openEdit(s) } : undefined,
              }))}
              onItemClick={id => { const s = sperrzeiten.find(x => x.record_id === id); if (s) crud.sperrzeiten.openDetail(s); }}
              empty={{ text: tx('Keine kommenden Sperrzeiten eingetragen.'), action: crud.sperrzeiten.canWrite ? { label: tx('Sperrzeit eintragen'), onClick: () => crud.sperrzeiten.openCreate({}) } : undefined }}
            />
          </>
        }
        primary={
          <CalendarWidget
            events={events}
            defaultView="week"
            views={['week', 'day', 'agenda', 'month']}
            weekDays={7}
            dayStartHour={8}
            dayEndHour={20}
            locale={locale}
            onEventClick={ev => open_(ev.id.split(':')[1])}
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
              <span className="text-sm font-medium">{tx('Lehrkraft')}</span>
              <Select value={teacher} onValueChange={setTeacher}>
                <SelectTrigger className="w-full sm:w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx('Alle Lehrkräfte')}</SelectItem>
                  {lehrkraefte.map(l => (
                    <SelectItem key={l.record_id} value={l.record_id}>
                      {`${l.fields.lehrkraft_vorname ?? ''} ${l.fields.lehrkraft_nachname ?? ''}`.trim()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-xs text-muted-foreground">
                {tx`${thisWeek.length} Probestunden diese Woche`}
              </span>
            </div>
          </CalendarWidget>
        }
      />
      {crud.surfaces}
    </div>
  );
}

function extractId(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/\/records\/([^/?#]+)/);
  return m ? m[1] : null;
}

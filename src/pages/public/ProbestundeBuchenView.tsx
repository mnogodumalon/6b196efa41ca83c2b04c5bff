/**
 * ProbestundeBuchenView — the public page „probestunde-buchen“: Instrument → Lehrkraft → freie Zeit → Angaben → Prüfen.
 * Everything the page does is the hook's; this file only draws it.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { IconArrowLeft, IconLoader2 } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { tx } from '@/i18n';
import { fieldText, type JourneyRecord } from '@/lib/journey';
import { useProbestundeBuchenPage } from '@/lib/journey/pages/ProbestundeBuchen';
import { Bound } from '@/components/blocks/Bound';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessCard } from '@/components/blocks/SuccessStep';
import { PublicShell } from '@/components/PublicShell';
import { CustomSlot } from '@/components/public/CustomSlot';

const SLUG = 'probestunde-buchen';

export default function ProbestundeBuchenView() {
  const page = useProbestundeBuchenPage();
  const e = page.entry;
  const thanksRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (page.state === 'sent') thanksRef.current?.focus?.();
  }, [page.state]);

  if (page.state === 'loading') return <PublicShell loading />;
  if (page.state === 'unavailable') {
    return (
      <PublicShell>
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-sm">{tx('Die Seite konnte gerade nicht geladen werden.')}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Erneut versuchen')}</Button>
        </div>
      </PublicShell>
    );
  }
  if (page.state === 'missing-link') {
    return (
      <PublicShell>
        <p className="text-sm" role="alert" data-public-link-invalid="">
          {page.base.linkedId
            ? tx('Dieser Link ist nicht mehr gültig. Bitte den aktuellen Link oder QR-Code verwenden.')
            : tx('Dieser Link ist unvollständig. Bitte öffne den Link, den du bekommen hast.')}
        </p>
      </PublicShell>
    );
  }

  const nameOf = (r: JourneyRecord): string =>
    [fieldText(r, 'lehrkraft_vorname'), fieldText(r, 'lehrkraft_nachname')].filter(Boolean).join(' ') || '—';
  const subjectLabel = tx('Lehrkraft');
  const times = page.lists['probestundenzeiten'];
  const blocks = page.lists['sperrzeiten'];

  const timesList = times ? (
    <section className="flex flex-col gap-2 rounded-2xl bg-muted/40 p-4" data-display="probestundenzeiten">
      <h2 className="text-base font-semibold">{tx('Probestundenzeiten')}</h2>
      {times.waits ? (
        <p className="text-sm text-[var(--text-subtle)]">{times.waits}</p>
      ) : times.error ? (
        <p className="text-sm text-destructive" role="alert">{tx('Die Zeiten konnten nicht geladen werden.')}</p>
      ) : !times.loaded ? (
        <p className="text-sm text-[var(--text-subtle)]">{tx('Wird geladen …')}</p>
      ) : times.records.length === 0 ? (
        <p className="text-sm text-[var(--text-subtle)]">{tx('Für diese Lehrkraft gibt es gerade keine Zeiten.')}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {times.records.map(r => (
            <li key={r.id} data-display-row={r.id} className="flex flex-wrap justify-between gap-2">
              <span className="font-medium">{times.text(r, 'wochentag')}</span>
              <span>{times.text(r, 'startzeit')}{times.text(r, 'dauer_minuten') ? ` · ${times.text(r, 'dauer_minuten')} ${tx('Min.')}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  ) : null;

  const blockedList = blocks && blocks.records.length > 0 ? (
    <section className="flex flex-col gap-2 rounded-2xl border border-border p-4" data-display="sperrzeiten">
      <h2 className="text-base font-semibold">{tx('Nicht verfügbar')}</h2>
      <ul className="flex flex-col gap-1 text-sm">
        {blocks.records.map(r => (
          <li key={r.id} data-display-row={r.id} className="flex flex-wrap justify-between gap-2">
            <span>{blocks.text(r, 'bezeichnung')} <span className="text-[var(--text-subtle)]">({blocks.text(r, 'art')})</span></span>
            <span className="text-[var(--text-subtle)]">{blocks.text(r, 'startdatum')} – {blocks.text(r, 'enddatum')}</span>
          </li>
        ))}
      </ul>
    </section>
  ) : null;

  const subject = (): ReactNode => {
    if (!e.needsPick) return null;
    const open = e.tried && !e.subject;
    return (
      <div className="flex flex-col gap-3" data-entry-subjects-wrap="">
        <p className="text-sm font-medium" id="probe-lehrkraft-label">{tx('Lehrkraft')}</p>
        <div
          role="radiogroup"
          aria-labelledby="probe-lehrkraft-label"
          aria-required="true"
          aria-invalid={open || undefined}
          className={`flex flex-col gap-2 ${open ? 'rounded-2xl ring-2 ring-destructive/40 ring-offset-2 ring-offset-background' : ''}`}
          data-entry-subjects=""
        >
          {e.subjectNote ? <p className="text-sm text-[var(--text-subtle)]" data-entry-subject-note="">{e.subjectNote}</p> : null}
          {e.subjects.map(r => {
            const on = e.picked === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => e.pick(r.id)}
                className={`min-h-11 min-w-11 rounded-2xl border p-4 text-left font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                  on ? 'border-primary bg-accent' : 'border-border bg-card hover:border-foreground/40'
                }`}
              >
                {nameOf(r)}
              </button>
            );
          })}
        </div>
        {open ? <p role="alert" className="text-sm text-destructive">{tx('Bitte wähle zuerst eine Lehrkraft aus.')}</p> : null}
        {timesList}
      </div>
    );
  };

  const fieldGrid = (keys: string[]): ReactNode => (
    <div className="grid gap-3 sm:grid-cols-2" data-entry-fields="">
      {keys.filter(k => e.fields.includes(k)).map(k => {
        const fb = e.fieldBlock(k);
        const kind = e.form.rules[k]?.kind;
        const wide = kind === 'textarea' || kind === 'lookup' || kind === 'bool' || k === 'termin';
        const drawn = <Bound key={k} form={e.form} name={k} className={wide ? 'sm:col-span-2' : undefined} rows={4} />;
        return fb ? <div key={k} className="sm:col-span-2"><CustomSlot slot={`${SLUG}/${fb.id}`} contract={fb} fallback={drawn} /></div> : drawn;
      })}
    </div>
  );

  const displayBlocks = (place: 'before' | 'after'): ReactNode =>
    e.displayBlocks.filter(d => d.place === place).map(d => (
      <CustomSlot key={d.contract.id} slot={`${SLUG}/${d.contract.id}`} contract={d.contract} fallback={null} />
    ));

  const sendState = e.submit.error ? (
    <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{e.submit.error.message}</p>
  ) : e.blocked && !(e.needsPick && !e.subject) ? (
    <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" data-entry-blocked="">{e.blocked}</p>
  ) : null;

  let body: ReactNode;
  const W = e.wizard;
  if (page.state === 'sent') {
    body = (
      <div className="flex flex-col gap-4" data-entry-state="done">
        <SuccessCard focusRef={thanksRef} tabIndex={-1} className="outline-none" role="status"
          heading={tx('Danke — deine Probestunde ist angefragt.')}
          rows={[...(e.subject ? [{ key: 'subject', label: subjectLabel, value: nameOf(e.subject) }] : []),
            ...e.sent.map(row => ({ key: row.key, label: row.label, value: row.value }))]} rowsProps={{ 'data-entry-sent': '' }}
          actions={(
            <Button type="button" variant="outline" className="min-h-11" onClick={e.another} data-journey-again="">
              {tx('Weitere Probestunde buchen')}
            </Button>
          )} />
      </div>
    );
  } else if (page.state === 'empty' || !W) {
    body = (
      <div className="flex flex-col items-start gap-3" data-entry-state="empty">
        <p className="text-sm text-muted-foreground">{tx('Gerade gibt es keine Probestunden zur Auswahl. Schau später noch einmal vorbei.')}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Neu laden')}</Button>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-6">
        {displayBlocks('before')}
        <IntentWizardShell currentStep={W.step} onStepChange={W.go} forms={[e.form]} draftKey={W.draftKey} back={false} surface="plain"
          answers={e.needsPick && e.subject ? [{ key: 'subject', label: subjectLabel, value: nameOf(e.subject), step: W.pickStep }] : undefined}>
          {W.steps.map((keys, i) => {
            const n = i + 1;
            const last = n === W.steps.length && !W.review;
            return (
              <WizardStep key={`step-${n}`} label={page.stepTitles[i] || tx('Deine Angaben')}>
                <form
                  onSubmit={ev => {
                    if (last) { void e.send(ev); return; }
                    ev.preventDefault();
                    ev.currentTarget.querySelector<HTMLButtonElement>('[data-journey-next]')?.click();
                  }}
                  noValidate
                  className="flex flex-col gap-4"
                  data-entry-state="form"
                  data-entry-step={n}
                >
                  {fieldGrid(keys)}
                  {n === W.pickStep ? subject() : null}
                  {n === W.pickStep ? blockedList : null}
                  {last ? (
                    <>
                      {sendState}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        <Button type="button" variant="ghost" className="min-h-11 gap-1.5" onClick={() => W.go(n - 1)} data-journey-back="">
                          <IconArrowLeft size={16} aria-hidden="true" />{tx('Zurück')}
                        </Button>
                        <Button type="submit" disabled={e.submit.submitting} className="min-h-11 w-full sm:w-auto" data-journey-confirm="">
                          {e.submit.submitting ? <IconLoader2 size={16} stroke={1.5} className="mr-2 animate-spin" aria-hidden="true" /> : null}
                          {e.submit.submitting ? tx('Wird gesendet …') : tx('Absenden')}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <StepNav onNext={W.check} nextStepLabel={page.stepTitles[i + 1] || (n === W.steps.length ? tx('Prüfen') : undefined)} />
                  )}
                </form>
              </WizardStep>
            );
          })}
          {W.review ? (
            <WizardStep key="review" label={tx('Prüfen')}>
              <div className="flex flex-col gap-4">
                <SummaryStep
                  forms={[e.form]}
                  submit={e.submit}
                  variants={[{ id: 'send', label: tx('Absenden'), confirm: () => e.send() }]}
                  items={e.subject ? [{ key: 'subject', label: subjectLabel, value: nameOf(e.subject), ...(e.needsPick ? { step: W.pickStep } : {}) }] : []}
                />
                {sendState}
              </div>
            </WizardStep>
          ) : null}
        </IntentWizardShell>
        {displayBlocks('after')}
      </div>
    );
  }

  return (
    <PublicShell title={page.heading} description={page.lead || undefined}>
      {body}
    </PublicShell>
  );
}

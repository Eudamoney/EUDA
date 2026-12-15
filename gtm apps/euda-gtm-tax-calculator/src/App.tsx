import { useState, useMemo, useEffect, useRef, useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { IntlProvider, useLocale } from 'use-intl';
import { ArrowLeft, ChevronDown, ChevronRight } from 'lucide-react';
import { Header } from '@/app/components/header';
import { SiteFooter } from '@/app/components/site-footer';
import { MarketProvider } from '@/app/components/market-context';
import { WaitlistButton } from '@/app/components/waitlist-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MARKETS, type Locale } from '@/i18n/markets';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import type { SpendingCategory, TaxBreakdown, IRPFBracketResult } from './lib/taxCalculations';
import { COUNTRIES, countryFromPath } from './lib/countries';
import { EMPLOYEE_NI, EMPLOYER_NI, SELF_EMPLOYED_NI, UK_TAX_YEAR } from './lib/ukTax';
import spendingTranslationsEs from './lib/translations-es.json';

const country = COUNTRIES[countryFromPath(window.location.pathname)];
const market = MARKETS[country.id === 'uk' ? 'uk' : 'es'];

export default function App() {
  const [locale, setLocale] = useState<Locale>(() =>
    country.languages.includes('es') && new URLSearchParams(location.search).get('lang') === 'es' ? 'es' : 'en'
  );
  const { nav, waitlist, footer } = locale === 'es' ? es : en;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = locale === 'es' ? 'Euda | Calculadora de impuestos — España' : country.pageTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', country.pageDescription);
  }, [locale]);

  function switchLocale(next: Locale) {
    history.replaceState(null, '', market.taxCalculatorPath + (next === 'es' ? '?lang=es' : ''));
    setLocale(next);
  }

  return (
    <IntlProvider locale={locale} messages={{ nav, waitlist, footer }}>
      <MarketProvider market={market}>
        <Calculator switchLocale={switchLocale} />
        <SiteFooter market={market} locale={locale} />
      </MarketProvider>
    </IntlProvider>
  );
}

function useTranslate() {
  const locale = useLocale();
  return (key: string) => locale === 'es' ? (spendingTranslationsEs as Record<string, string>)[key] || key : key;
}

function SegmentedControl({ label, options, value, onChange }: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="tc-segment">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input type="radio" name={name} className="sr-only" checked={option.value === value}
            value={option.value} onChange={() => onChange(option.value)} />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

const currency = (locale: string) => new Intl.NumberFormat(locale === 'es' ? 'es-ES' : 'en-GB', {
  style: 'currency', currency: market.currency, maximumFractionDigits: 0, useGrouping: 'always',
});

const order = (i: number) => ({ '--i': i }) as CSSProperties;

function Calculator({ switchLocale }: { switchLocale: (locale: Locale) => void }) {
  const _ = useTranslate();
  const locale = useLocale();
  const formatter = useMemo(() => currency(locale), [locale]);
  const chart = useRef<HTMLDivElement>(null);
  const [amount, setAmount] = useState<string>('');
  const [type, setType] = useState<string>(country.workers[0].id);
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [viewMode, setViewMode] = useState<'bar' | 'pie'>('bar');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const invalid = amount !== '' && (!Number.isFinite(Number(amount)) || Number(amount) < 0);
  // Empty fields must not present estimates for someone with zero earnings.
  const hasAmount = amount !== '' && !invalid;
  const money = (value: number) => hasAmount ? formatter.format(value) : '—';
  const emptyHint = _('Enter your earnings to see your annual estimates.');
  const breakdown = useMemo(() => country.calculate(invalid ? 0 : Number(amount), type, period), [amount, type, period, invalid]);

  function showCategory(name: string | null, index?: number) {
    setSelectedCategory(name);
    requestAnimationFrame(() => {
      const selector = name ? '.tc-back' : `.tc-bars li:nth-child(${(index ?? 0) + 1}) button`;
      chart.current?.querySelector<HTMLButtonElement>(selector)?.focus();
    });
  }

  const overview = useMemo(() => breakdown.spending
    .map((s) => ({
      name: s.name,
      value: s.amount,
      percentage: s.percentage * 100,
      hasSubcategories: s.subcategories.length > 0,
    }))
    .sort((a, b) => b.percentage - a.percentage), [breakdown]);
  const activeData = useMemo(() => {
    if (!selectedCategory) return overview;
    const cat = breakdown.spending.find((s) => s.name === selectedCategory);
    return (cat?.subcategories || [])
      .map((sub) => ({ name: sub.name, value: sub.amount, percentage: sub.percentage * 100, hasSubcategories: false }))
      .sort((a, b) => b.value - a.value);
  }, [breakdown, overview, selectedCategory]);

  // Bars are drawn against the biggest share, so the top category fills the track.
  const maxShare = Math.max(...activeData.map((d) => d.percentage), 0.0001);

  const worker = country.workers.find((w) => w.id === type);

  const selected = selectedCategory ? breakdown.spending.find((s) => s.name === selectedCategory) : null;

  return (
    <div className="tc-page">
      <Header path={market.taxCalculatorPath} onLocaleChange={switchLocale}
        share={{ title: _('Where do your taxes really go?'), text: _(country.shareText) }} />
      <main id="main" className="tc-wrap" tabIndex={-1}>
        {/* Hero */}
        <section className="tc-hero">
          <span className="tc-eyebrow tc-enter" style={order(0)}>
            <span aria-hidden="true">{country.flag}</span>
            {_(country.name)}
          </span>
          <h1 className="tc-h1 tc-enter" style={order(1)}>{_('Where do your taxes really go?')}</h1>
          <p className="tc-lead tc-enter" style={order(2)}>{_('See exactly where your tax and social security contributions go.')}</p>
          <p className="tc-lead-more tc-enter" style={order(2)}>
            {_("Paying tax is how you take part in the place you live. This tool shows what your share really is and what it funds, so you can judge whether it's being spent the way you'd want and make informed choices about where you build your life.")}
          </p>
        </section>

        <div className="tc-grid">
          {/* Left: inputs, result, how it's worked out */}
          <div className="tc-stack">
            <Card className="tc-inputs tc-enter" style={order(3)}>
              <h2 className="tc-h3">{_('Calculate your impact')}</h2>
              {/* Who you are, and whether the amount is per month or per year, on one row; the amount below. */}
              <div className="tc-controls">
                <SegmentedControl label={_('Employment type')}
                  options={country.workers.map((w) => ({ value: w.id, label: _(w.label) }))}
                  value={type}
                  onChange={setType}
                />
                <SegmentedControl label={_('Pay period')}
                  options={[
                    { value: 'monthly', label: _('/ mo') },
                    { value: 'yearly', label: _('/ yr') },
                  ]}
                  value={period}
                  onChange={(v) => setPeriod(v as 'monthly' | 'yearly')}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="earnings">
                  {country.id === 'uk' ? worker?.amountHint.replace('...', '') : _('Your earnings')}
                </Label>
                <div className="tc-amount">
                  <span aria-hidden="true">{country.currencySymbol}</span>
                  <Input id="earnings" type="number" inputMode="decimal" min={0} step="any"
                    placeholder={period === 'monthly' ? '2500' : '30000'}
                    value={amount} onChange={(e) => setAmount(e.target.value)}
                    aria-invalid={invalid} aria-describedby={invalid ? 'earnings-error' : undefined} />
                </div>
                {invalid && <p className="text-destructive" id="earnings-error" role="alert">{_('Enter an amount of zero or more.')}</p>}
              </div>
            </Card>

            <Card className="tc-summary tc-enter" style={order(4)} aria-live="polite">
              <div className="tc-summary__total">
                <span className="tc-eyebrow">{_('Annual contribution')}</span>
                <strong className="tc-summary__figure">{money(breakdown.totalTax)}</strong>
              </div>
              <dl className="tc-rows">
                <div className="tc-row">
                  <dt>{_(country.labels.incomeTax)}</dt>
                  <dd>{money(breakdown.incomeTax)}</dd>
                </div>
                <div className="tc-row">
                  <dt>{_(country.labels.social)}</dt>
                  <dd>{money(breakdown.social)}</dd>
                </div>
                <div className="tc-row tc-row--total">
                  <dt>{_('Annual take-home pay')}</dt>
                  <dd>{money(breakdown.net)}</dd>
                </div>
              </dl>
            </Card>

            <Accordion type="single" collapsible className="tc-enter" style={order(5)}>
              <AccordionItem value="calculation">
                <AccordionTrigger>{_('How Your Contribution is Calculated')}</AccordionTrigger>
                <AccordionContent>
                  {!hasAmount ? (
                    <p className="tc-muted">{emptyHint}</p>
                  ) : country.id === 'uk' ? (
                    <UkExplainer breakdown={breakdown} worker={type} money={money} />
                  ) : (
                    <SpainExplainer breakdown={breakdown} worker={type} />
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          {/* Right: where it goes */}
          <Card ref={chart} className="tc-chart tc-enter" style={order(4)}>
            <div className="tc-chart__head">
              <div className="tc-chart__titles">
                {selected && (
                  <Button
                    variant="ghost"
                    className="tc-back"
                    onClick={() => showCategory(null, overview.findIndex((d) => d.name === selected.name))}
                  >
                    <ArrowLeft aria-hidden="true" />
                    {_('Back to Overview')}
                  </Button>
                )}
                <h2 className="tc-h2">{selected ? _(selected.name) : _('Your Tax at work')}</h2>
                <p className="tc-muted">
                  {selected
                    ? _('Specific breakdown of how your contributions are spent within {0}.').replace('{0}', _(selected.name))
                    : hasAmount
                      ? _(country.spendingIntro).replace(country.currencySymbol + '{0}', money(breakdown.totalTax))
                      : emptyHint}
                </p>
              </div>
              <SegmentedControl label={_('Chart type')}
                options={[
                  { value: 'bar', label: _('Bar Chart') },
                  { value: 'pie', label: _('Pie Chart') },
                ]}
                value={viewMode}
                onChange={(v) => setViewMode(v as 'bar' | 'pie')}
              />
            </div>

            {viewMode === 'pie' && (
              <SpendingRing shares={activeData.map((item) => item.percentage)}
                total={money(selected ? selected.amount : breakdown.totalTax)} label={_('Total')} />
            )}
            <ul className="tc-bars" role="list" data-view={viewMode} key={selectedCategory ?? 'all'}>
                {activeData.map((item, i) => {
                  const content = (
                    <>
                      <span className="tc-bar__name">
                        {viewMode === 'pie' && <span className="tc-dot" style={{ background: sliceColor(i) }} />}
                        {_(item.name)}
                        {item.hasSubcategories && <ChevronRight size={16} aria-hidden="true" />}
                      </span>
                      <span className="tc-bar__figure">
                        {money(item.value)}
                        <small>{item.percentage.toFixed(1)}%</small>
                      </span>
                      <span className="tc-bar__track" aria-hidden="true">
                        <span className="tc-bar__fill" style={{ width: `${(item.percentage / maxShare) * 100}%` }} />
                      </span>
                    </>
                  );
                  return (
                    <li key={item.name} style={order(i)}>
                      {item.hasSubcategories && !selectedCategory ? (
                        <button
                          type="button"
                          className={'tc-bar' + (i === 0 ? ' tc-bar--top' : '')}
                          onClick={() => showCategory(item.name)}
                          aria-label={`${_(item.name)}: ${money(item.value)}, ${item.percentage.toFixed(1)}%. ${_('Click to drill down')}`}
                        >
                          {content}
                        </button>
                      ) : (
                        <div className={'tc-bar' + (i === 0 ? ' tc-bar--top' : '')}>{content}</div>
                      )}
                    </li>
                  );
                })}
            </ul>
          </Card>
        </div>

        {/* Full table */}
        <section className="tc-section">
          <div className="tc-section__head">
            <h2 className="tc-h2">{_('Full Spending Table')}</h2>
            <p className="tc-muted">{_(country.tableIntro)}</p>
          </div>
          <Card className="tc-table-card">
            <table className="tc-table">
              <thead>
                <tr>
                  <th scope="col">{_('Category / Subcategory')}</th>
                  <th scope="col">{_('% of Total')}</th>
                  <th scope="col">{_('Contribution')}</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.spending.map((cat) => (
                  <CategoryRow key={cat.name} category={cat} money={money} />
                ))}
              </tbody>
            </table>
          </Card>
        </section>

        {/* Lead capture */}
        <section className="tc-section">
          <div className="tc-cta">
            <h2 className="tc-cta__title">{_("Lower next month's rent. Without moving.")}</h2>
            <p className="tc-muted" style={{ maxWidth: '56ch' }}>
              {_('EUDA helps renters turn everyday spending, bill switching, and smart timing into automatic rent reductions. Be the first to know when we launch.')}
            </p>
            <WaitlistButton />
          </div>
        </section>
        <section className="tc-sources">
          <h2 className="tc-h3">{_('Sources')}</h2>
          <p className="tc-muted">{_(country.dataNote)}</p>
          <ul role="list">
            {country.sources.map((src) => (
              <li key={src.url}>
                <a href={src.url} target="_blank" rel="noopener noreferrer">{_(src.label)}</a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

const palette = ['#104feb', '#31b7b0', '#38428a', '#8ca9ff', '#178679', '#805ecb', '#156dba', '#8ce3c8', '#6581c5', '#b4a1f2', '#4576ea'];
const sliceColor = (index: number) => palette[index % palette.length];

// The adjacent list exposes every value and the same drill-down links in either view.
function SpendingRing({ shares, total, label }: { shares: number[]; total: string; label: string }) {
  const sum = shares.reduce((a, b) => a + b, 0);
  let start = 0;
  const stops = shares.map((share, i) => {
    const end = start + share;
    const stop = `${sliceColor(i)} ${100 * start / sum}% ${100 * end / sum}%`;
    start = end;
    return stop;
  });
  return (
    <div className="tc-ring" aria-hidden="true" style={{ background: sum ? `conic-gradient(${stops.join(',')})` : 'var(--border)' }}>
      <div>{label}<strong>{total}</strong></div>
    </div>
  );
}

/** One "label … value" line of a worked calculation. */
function CalcRow({ label, value, total, negative }: { label: ReactNode; value: ReactNode; total?: boolean; negative?: boolean }) {
  return (
    <div className={'tc-calc__row' + (total ? ' tc-calc__row--total' : '') + (negative ? ' tc-calc__row--neg' : '')}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

/** A progressive tax worked band by band: band, rate, amount taxed in it, tax paid. */
function BandTable({ rows, money, firstHeader, totalLabel, total }: {
  rows: IRPFBracketResult[];
  money: (v: number) => string;
  firstHeader: string;
  totalLabel: string;
  total: number;
}) {
  const _ = useTranslate();
  return (
    <div className="tc-calc">
      <div className="tc-bands">
        <span className="tc-bands__head">{firstHeader}</span>
        <span className="tc-bands__head">{_('Rate')}</span>
        <span className="tc-bands__head">{_('Taxable')}</span>
        <span className="tc-bands__head">{_('Tax')}</span>
        {rows.map((b, i) => [
          <span key={`r${i}a`}>{money(b.from)}–{money(b.to)}</span>,
          <span key={`r${i}b`}>{(b.rate * 100).toFixed(0)}%</span>,
          <span key={`r${i}c`}>{money(b.taxableInBracket)}</span>,
          <span key={`r${i}d`}>{money(b.taxPaid)}</span>,
        ])}
      </div>
      <CalcRow label={totalLabel} value={money(total)} total />
    </div>
  );
}

/** Spain: autónomo (expense deduction, Social Security tramo, IRPF) or employee (Social Security, IRPF). */
function SpainExplainer({ breakdown, worker }: { breakdown: TaxBreakdown; worker: string }) {
  const _ = useTranslate();
  const locale = useLocale();
  const d = breakdown.details;
  if (!d) return null;
  const eur = currency(locale).format;
  const yr = locale === 'es' ? 'año' : 'yr';
  const mo = locale === 'es' ? 'mes' : 'mo';

  if (worker === 'autonomo') {
    const t = d.ssTramo;
    return (
      <div className="tc-explainer">
        <div className="tc-step">
          <h3 className="tc-step__title">{_('Step 1: 7% Expense Deduction')}</h3>
          <div className="tc-calc">
            <CalcRow label={_('Gross income')} value={eur(breakdown.gross)} />
            <CalcRow label={_('− 7% expense deduction')} value={`−${eur(d.expenseDeduction ?? 0)}`} negative />
            <CalcRow label={_('= Net yields')} value={`${eur(d.netYields ?? 0)}/${yr} (${eur(d.monthlyNetYields ?? 0)}/${mo})`} total />
          </div>
        </div>
        {t && (
          <div className="tc-step">
            <h3 className="tc-step__title">
              {_('Step 2: Social Security Quota')} · {_('Tramo')} {t.tramoNumber} · {_(t.description)}
            </h3>
            <div className="tc-calc">
              <CalcRow label={_('Your income bracket')} value={`${_('Tramo')} ${t.tramoNumber} ${_('of')} 15`} />
              <CalcRow label={_('Contribution base range')} value={`${eur(t.minBase)} – ${eur(t.maxBase)}/${mo}`} />
              <CalcRow label={_('Your base (minimum)')} value={`${eur(t.chosenBase)}/${mo}`} />
              <CalcRow label={_('Rate applied')} value="31.4%" />
              <CalcRow label={_('= Monthly quota')} value={`${eur(t.monthlyQuota)}/${mo}`} total />
              <CalcRow label={_('= Annual SS')} value={`${eur(breakdown.social)}/${yr}`} total />
            </div>
            <p className="tc-small">
              {locale === 'es'
                ? `La mayoría de los autónomos pagan la base mínima de su tramo. Puedes elegir una base más alta (hasta ${eur(t.maxBase)}/mes) para mejores prestaciones de jubilación.`
                : `Most autónomos pay the minimum base for their tramo. You can choose a higher base (up to ${eur(t.maxBase)}/mo) for better pension benefits.`}
            </p>
          </div>
        )}
        <div className="tc-step">
          <h3 className="tc-step__title">{_('Step 3: Income Tax (IRPF)')} — {_('Progressive brackets')}</h3>
          <BandTable rows={d.irpfBrackets} money={eur} firstHeader={_('Bracket')} totalLabel={_('= Total IRPF')} total={breakdown.incomeTax} />
          <p className="tc-small">
            {_('Taxable base:')} {eur(d.netYields ?? 0)} ({_('net yields')}) − {eur(breakdown.social)} (SS) = {eur(d.taxableBase)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="tc-explainer">
      <p className="tc-muted">
        <strong>{_("Your contribution is lower than what's really paid.")}</strong>{' '}
        {_("You pay 6.35% in Social Security, but your employer contributes an additional ~30% on top of your gross salary that doesn't appear on your payslip.")}
      </p>
      <p className="tc-muted">
        {_('Your 6.35% breaks down as:')} 4.7% {_('for common contingencies,')} 1.55% {_('for unemployment, and')} 0.1% {_('for professional training.')}
      </p>
      <BandTable rows={d.irpfBrackets} money={eur} firstHeader={_('IRPF Bracket')} totalLabel={_('= Total IRPF')} total={breakdown.incomeTax} />
    </div>
  );
}

/** UK: personal allowance, income tax bands, National Insurance. English only. */
function UkExplainer({ breakdown, worker, money }: { breakdown: TaxBreakdown; worker: string; money: (v: number) => string }) {
  const uk = breakdown.details?.uk;
  if (!breakdown.details || !uk) return null;
  const employee = worker === 'employee';

  return (
    <div className="tc-explainer">
      <div className="tc-step">
        <h3 className="tc-step__title">Step 1: Personal allowance</h3>
        <p className="tc-muted">
          The first <strong>{money(uk.personalAllowance)}</strong> of your {employee ? 'salary' : 'profit'} is tax-free.
          {uk.allowanceLost > 0 && <> Above £100,000 the allowance shrinks by £1 for every £2, so yours is {money(uk.allowanceLost)} lower.</>}
        </p>
      </div>
      <div className="tc-step">
        <h3 className="tc-step__title">Step 2: Income Tax — progressive bands ({UK_TAX_YEAR})</h3>
        <BandTable rows={breakdown.details.irpfBrackets} money={money} firstHeader="Band" totalLabel="= Total Income Tax" total={breakdown.incomeTax} />
      </div>
      <div className="tc-step">
        <h3 className="tc-step__title">Step 3: National Insurance — {employee ? 'Class 1, taken from your pay' : 'Class 4, on your profit'}</h3>
        {uk.niBands.length > 0 ? (
          <BandTable rows={uk.niBands} money={money} firstHeader="Band" totalLabel="= Total National Insurance" total={breakdown.social} />
        ) : (
          <p className="tc-muted">No National Insurance below {money((employee ? EMPLOYEE_NI : SELF_EMPLOYED_NI).threshold)} a year.</p>
        )}
      </div>
      {employee && uk.employerNI !== undefined && (
        <p className="tc-small">
          Your employer also pays {(EMPLOYER_NI.rate * 100).toFixed(0)}% National Insurance on your salary above {money(EMPLOYER_NI.threshold)}: about{' '}
          <strong>{money(uk.employerNI)}</strong> a year that never shows on your payslip.
        </p>
      )}
      {!employee && (
        <p className="tc-small">Enter your profit: what you earn minus allowable business expenses. Class 2 National Insurance is no longer compulsory.</p>
      )}
      <p className="tc-small">Rates for England, Wales and Northern Ireland. Scotland has its own Income Tax bands.</p>
    </div>
  );
}

function CategoryRow({ category, money }: { category: SpendingCategory; money: (v: number) => string }) {
  const _ = useTranslate();
  const [isOpen, setIsOpen] = useState(false);
  const hasSubs = category.subcategories.length > 0;

  return (
    <>
      <tr>
        <td>
          <button
            type="button"
            className="tc-table__cat"
            onClick={() => setIsOpen(!isOpen)}
            disabled={!hasSubs}
            aria-expanded={hasSubs ? isOpen : undefined}
          >
            {_(category.name)}
            {hasSubs && <ChevronDown size={16} aria-hidden="true" />}
          </button>
          {category.description && <p className="tc-table__desc">{_(category.description)}</p>}
        </td>
        <td>{(category.percentage * 100).toFixed(1)}%</td>
        <td><strong>{money(category.amount)}</strong></td>
      </tr>
      {isOpen &&
        category.subcategories.map((sub) => (
          <tr key={sub.name} className="tc-table__sub">
            <td>
              {_(sub.name)}
              {sub.description && <p className="tc-table__desc">{_(sub.description)}</p>}
            </td>
            <td>{(sub.percentage * 100).toFixed(1)}%</td>
            <td>{money(sub.amount)}</td>
          </tr>
        ))}
    </>
  );
}

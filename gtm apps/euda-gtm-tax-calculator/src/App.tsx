import { useState, useMemo, useEffect, useRef } from 'react';
import type { CSSProperties, FormEvent, ReactNode } from 'react';
import { loadLocale } from 'wuchale/load-utils';
import {
  Accordion,
  AnimatedNumber,
  AppFooter,
  AppHeader,
  Button,
  Card,
  Dialog,
  DonutChart,
  Icon,
  Input,
  MenuDropdown,
  MenuItem,
  SegmentedControl,
  Toast,
} from 'whitelabel-ds';
import type { SpendingCategory, TaxBreakdown, IRPFBracketResult } from './lib/taxCalculations';
import { COUNTRIES, countryFromPath } from './lib/countries';
import { EMPLOYEE_NI, EMPLOYER_NI, SELF_EMPLOYED_NI, UK_TAX_YEAR } from './lib/ukTax';
import { Wordmark } from './components/Wordmark';

// @ts-ignore - Wuchale generated loader has no type declarations
import { getRuntime } from './locales/main.loader.js';
import spendingTranslationsEs from './lib/translations-es.json';

/** @ts-ignore */
const _w_runtime_ = getRuntime();

/** Module-level locale tracker */
let _currentLocale = 'en';

/**
 * Translation helper: English text in, Spanish out when the page is in Spanish (translations-es.json holds
 * every string, UI and spending data alike). The UK calculator is English only.
 * @ts-ignore */
let _ = (s: string): string => {
  if (_currentLocale === 'es') {
    const translated = (spendingTranslationsEs as Record<string, string>)[s];
    if (translated) return translated;
  }
  return s;
};

/** Whole-unit money in the country's currency, e.g. "€1,234" or "£1,234". */
function formatMoney(symbol: string, value: number) {
  const rounded = Math.round(value);
  return `${rounded < 0 ? '−' : ''}${symbol}${Math.abs(rounded).toLocaleString()}`;
}

const order = (i: number) => ({ '--i': i }) as CSSProperties;

export default function App() {
  const country = COUNTRIES[countryFromPath(window.location.pathname)];
  const money = (value: number) => formatMoney(country.currencySymbol, value);
  const [currentLocale, setCurrentLocale] = useState('en');
  // A page of the landing site: Spain's English pages live under /en, its Spanish ones and the UK site at /.
  const onEnglishSpain = country.id === 'spain' && currentLocale === 'en';
  const sitePath = (path: string) => (onEnglishSpain ? `/en${path}` : path);
  const home = onEnglishSpain ? '/en' : '/';
  const [amount, setAmount] = useState<string>('');
  const [type, setType] = useState<string>(country.workers[0].id);
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [viewMode, setViewMode] = useState<'bar' | 'pie'>('bar');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [hasShownModal, setHasShownModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  };

  const breakdown = useMemo(() => {
    const val = parseFloat(amount) || 0;
    return country.calculate(val, type, period);
  }, [country, amount, type, period]);

  const switchLocale = async (newLocale: 'en' | 'es') => {
    await loadLocale(newLocale);
    document.documentElement.lang = newLocale;
    _currentLocale = newLocale;
    setCurrentLocale(newLocale);
  };

  // The landing page links here with ?lang=es from its Spanish pages, so the calculator opens in Spanish too.
  useEffect(() => {
    const lang = new URLSearchParams(window.location.search).get('lang');
    if (lang === 'es' && country.languages.includes('es')) switchLocale('es');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country]);

  useEffect(() => {
    document.title = country.pageTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', country.pageDescription);
  }, [country]);

  const activeData = useMemo(() => {
    if (!selectedCategory) {
      // Biggest first, so the darkest (top) bar is the biggest share.
      return breakdown.spending
        .map((s) => ({
          name: s.name,
          value: s.amount,
          percentage: s.percentage * 100,
          hasSubcategories: s.subcategories.length > 0,
        }))
        .sort((a, b) => b.percentage - a.percentage);
    }
    const cat = breakdown.spending.find((s) => s.name === selectedCategory);
    return (cat?.subcategories || [])
      .map((sub) => ({ name: sub.name, value: sub.amount, percentage: sub.percentage * 100, hasSubcategories: false }))
      .sort((a, b) => b.value - a.value);
  }, [breakdown, selectedCategory]);

  // Bars are drawn against the biggest share, so the top category fills the track.
  const maxShare = Math.max(...activeData.map((d) => d.percentage), 0.0001);

  /** Shares the calculator itself (not the visitor's figures): its page, in the language they're reading. */
  const handleShare = async () => {
    const text = _(country.shareText);
    const url = `${window.location.origin}${window.location.pathname}${currentLocale === 'es' ? '?lang=es' : ''}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: _('Where do your taxes really go?'), text, url });
      } catch {
        // The visitor closed the share sheet.
      }
    } else {
      await navigator.clipboard.writeText(`${text} ${url}`);
      showToast(_('Link copied'));
    }
  };

  /** Joins the EUDA waitlist; the landing page's API stores the market and language with it. */
  const joinWaitlist = async (email: string, city: string) => {
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, city, market: country.id === 'uk' ? 'uk' : 'es', language: currentLocale }),
      });
      if (res.ok) {
        showToast(_('Welcome to the waitlist! We will be in touch soon.'));
        return true;
      }
      const data = await res.json().catch(() => ({}));
      showToast(data.error || _('Something went wrong. Please try again.'));
    } catch (error) {
      console.error('Waitlist error:', error);
      showToast(_('Something went wrong. Please try again.'));
    }
    return false;
  };

  const worker = country.workers.find((w) => w.id === type);

  const selected = selectedCategory ? breakdown.spending.find((s) => s.name === selectedCategory) : null;

  return (
    <div className="tc-page">
      {/* The same header as the landing page (euda-landing-page/app/components/header.tsx), plus Share tool. */}
      <AppHeader
        className="tc-header"
        logo={<Wordmark />}
        brandHref={home}
        brandLabel="EUDA"
        mobile="menu"
        end={
          <nav className="tc-nav" aria-label={_('About')}>
            <span className="tc-nav__tools-menu">
                <MenuDropdown
                  trigger={
                    <Button variant="ghost" size="sm" iconEnd={<Icon name="chevron-down" size={14} />}>
                      {_('Tools')}
                    </Button>
                  }
                >
                  <MenuItem
                    label={_('Where do your taxes go?')}
                    icon={<Icon name="landmark" size={16} />}
                    trailing={country.flag}
                    onClick={() => (window.location.href = `/tax-calculator/${country.id}${currentLocale === 'es' ? '?lang=es' : ''}`)}
                  />
                  <MenuItem
                    label={_('Check your rental contract')}
                    icon={<Icon name="file-check" size={16} />}
                    trailing={country.flag}
                    onClick={() => (window.location.href = sitePath('/contract-review'))}
                  />
                </MenuDropdown>
            </span>
            {/* On a phone the nav sits in the header's "More options" sheet, where the dropdown opens off screen:
                there the tools show as plain links instead (index.css swaps the two). */}
            <div className="tc-nav__tools-flat" role="group" aria-label={_('Tools')}>
              <span className="tc-nav__group">{_('Tools')}</span>
              <a className="tc-nav__link" href={`/tax-calculator/${country.id}${currentLocale === 'es' ? '?lang=es' : ''}`}>
                <Icon name="landmark" size={16} />
                {_('Where do your taxes go?')} {country.flag}
              </a>
              <a className="tc-nav__link" href={sitePath('/contract-review')}>
                <Icon name="file-check" size={16} />
                {_('Check your rental contract')} {country.flag}
              </a>
            </div>
            <a className="tc-nav__link" href={country.communityUrl} target="_blank" rel="noopener noreferrer">
              {_('Community')}
            </a>
            <a className="tc-nav__link" href={`${home}#about`}>
              {_('About')}
            </a>
            {country.languages.length > 1 && (
              <button
                type="button"
                className="tc-nav__link tc-link-reset"
                style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
                onClick={() => switchLocale(currentLocale === 'en' ? 'es' : 'en')}
                title={currentLocale === 'en' ? 'Cambiar a español' : 'Switch to English'}
              >
                <Icon name="globe" size={16} />
                {currentLocale === 'en' ? 'ES' : 'EN'}
              </button>
            )}
            <Button variant="ghost" size="sm" iconStart={<Icon name="share-2" size={14} />} onClick={handleShare}>
              {_('Share tool')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setIsEmailModalOpen(true)}>
              {_('Join Waitlist')}
            </Button>
          </nav>
        }
      />

      <main className="tc-wrap">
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
                <SegmentedControl
                  options={country.workers.map((w) => ({ value: w.id, label: _(w.label) }))}
                  value={type}
                  onChange={setType}
                />
                <SegmentedControl
                  options={[
                    { value: 'monthly', label: _('/ mo') },
                    { value: 'yearly', label: _('/ yr') },
                  ]}
                  value={period}
                  onChange={(v) => setPeriod(v as 'monthly' | 'yearly')}
                />
              </div>
              <Input
                // Spain: "Your earnings" (translated); UK: "Salary before tax" or "Profit after expenses".
                label={country.id === 'uk' ? (worker?.amountHint ?? '').replace('...', '') : _('Your earnings')}
                type="number"
                inputMode="decimal"
                min={0}
                size="lg"
                prefix={country.currencySymbol}
                placeholder={period === 'monthly' ? '2,500' : '30,000'}
                value={amount}
                onChange={(e) => {
                  const val = e.target.value;
                  setAmount(val);
                  if (parseFloat(val) > 0 && !hasShownModal) {
                    setIsEmailModalOpen(true);
                    setHasShownModal(true);
                  }
                }}
              />
            </Card>

            <Card className="tc-summary tc-enter" style={order(4)} aria-live="polite">
              <div className="tc-summary__total">
                <span className="tc-eyebrow">{_('Total Contribution')}</span>
                <AnimatedNumber className="tc-summary__figure" value={breakdown.totalTax} format={money} />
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
                  <dt>{_('Net Take Home')}</dt>
                  <dd>{money(breakdown.net)}</dd>
                </div>
              </dl>
            </Card>

            <Accordion summary={_('How Your Contribution is Calculated')} className="tc-enter" style={order(5)}>
              {country.id === 'uk' ? (
                <UkExplainer breakdown={breakdown} worker={type} money={money} />
              ) : (
                <SpainExplainer breakdown={breakdown} worker={type} />
              )}
            </Accordion>
          </div>

          {/* Right: where it goes */}
          <Card className="tc-chart tc-enter" style={order(4)}>
            <div className="tc-chart__head">
              <div className="tc-chart__titles">
                {selected && (
                  <Button
                    variant="ghost"
                    size="sm"
                    iconStart={<Icon name="arrow-left" size={14} />}
                    onClick={() => setSelectedCategory(null)}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    {_('Back to Overview')}
                  </Button>
                )}
                <h2 className="tc-h2">{selected ? _(selected.name) : _('Your Tax at work')}</h2>
                <p className="tc-muted">
                  {selected
                    ? _('Specific breakdown of how your contributions are spent within {0}.').replace('{0}', _(selected.name))
                    : _(country.spendingIntro).replace('{0}', breakdown.totalTax.toLocaleString(undefined, { maximumFractionDigits: 0 }))}
                </p>
              </div>
              <SegmentedControl
                options={[
                  { value: 'bar', label: _('Bar Chart') },
                  { value: 'pie', label: _('Pie Chart') },
                ]}
                value={viewMode}
                onChange={(v) => setViewMode(v as 'bar' | 'pie')}
              />
            </div>

            {viewMode === 'bar' ? (
              <ul className="tc-bars" role="list" key={selectedCategory ?? 'all'}>
                {activeData.map((item, i) => {
                  const content = (
                    <>
                      <span className="tc-bar__name">
                        {_(item.name)}
                        {item.hasSubcategories && <Icon name="chevron-right" size={14} />}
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
                          onClick={() => setSelectedCategory(item.name)}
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
            ) : (
              <DonutChart
                key={selectedCategory ?? 'all'}
                interactive
                legend
                size="md"
                dataTable
                look="ramp"
                showValues
                formatValue={money}
                centerValue={money(selected ? selected.amount : breakdown.totalTax)}
                centerLabel={_('Total')}
                otherLabel={_('Other')}
                graphLabel={_('Pie Chart')}
                tableLabel={_('Table')}
                rowLabel={_('Category / Subcategory')}
                description={_(selected ? selected.name : 'Your Tax at work')}
                data={activeData.map((d) => ({ label: _(d.name), value: Math.round(d.value * 100) / 100 }))}
              />
            )}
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
            <WaitlistForm className="tc-cta__form" submitLabel={_('Interested')} onJoin={joinWaitlist} />
          </div>
        </section>
      </main>

      <AppFooter
        className="tc-footer"
        brand={<Wordmark title="EUDA" />}
        linksLabel={_('Sources')}
        links={
          <>
            {country.sources.map((src) => (
              <a key={src.url} className="ds-app-footer-v2__link" href={src.url} target="_blank" rel="noopener noreferrer">
                {_(src.label)}
              </a>
            ))}
          </>
        }
        legal={_(country.dataNote)}
      />

      <Dialog
        open={isEmailModalOpen}
        size="sm"
        title={_('Save your result & join EUDA')}
        description={_("We'll send you this breakdown and an exclusive invite to start saving on rent with EUDA.")}
        onClose={() => setIsEmailModalOpen(false)}
      >
        <WaitlistForm
          className="tc-dialog-form"
          submitLabel={_('Get My Breakdown')}
          onJoin={async (email, city) => {
            const ok = await joinWaitlist(email, city);
            if (ok) setIsEmailModalOpen(false);
            return ok;
          }}
          full
        />
        <p className="tc-small" style={{ marginTop: 'var(--dimension-3)', textAlign: 'center' }}>{_('No spam. Just rent savings.')}</p>
      </Dialog>

      <Toast show={toast !== null}>
        {toast}
      </Toast>
    </div>
  );
}

/** Email and city, then join. Used in the closing section and in the dialog. */
function WaitlistForm({
  className,
  submitLabel,
  onJoin,
  full,
}: {
  className: string;
  submitLabel: string;
  onJoin: (email: string, city: string) => Promise<boolean>;
  full?: boolean;
}) {
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await onJoin(email, city);
    setBusy(false);
    if (ok) {
      setEmail('');
      setCity('');
    }
  };

  return (
    <form className={className} onSubmit={submit}>
      <Input
        type="email"
        label={_('Email')}
        placeholder={_('Enter your email')}
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Input
        type="text"
        label={_('City')}
        placeholder={_('Enter your city')}
        autoComplete="address-level2"
        required
        value={city}
        onChange={(e) => setCity(e.target.value)}
      />
      <Button type="submit" size="lg" loading={busy} full={full} iconEnd={<Icon name="arrow-right" size={16} />}>
        {submitLabel}
      </Button>
    </form>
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
  const d = breakdown.details;
  if (!d) return null;
  const eur = (v: number) => formatMoney('€', v);
  const yr = _currentLocale === 'es' ? 'año' : 'yr';
  const mo = _currentLocale === 'es' ? 'mes' : 'mo';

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
              {_currentLocale === 'es'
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
            {hasSubs && <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} />}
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

'use client';

import { useEffect, useState } from 'react';
import { Copy, Printer, RotateCcw } from 'lucide-react';
import { loanEstimate, rupees } from '@/lib/utils/property';

export function ShareTools() {
  const [label, setLabel] = useState('Copy link');
  return <div className="flex gap-4">
    <button type="button" onClick={async () => {
      try {
        await navigator.clipboard.writeText(window.location.href.split('#')[0]);
        setLabel('Link copied');
      } catch {
        window.prompt('Copy this property link', window.location.href);
      }
    }}><Copy size={15}/><span aria-live="polite">{label}</span></button>
    <button type="button" onClick={() => window.print()}><Printer size={15}/>Print</button>
  </div>;
}

export function Calculator({ price }: { price: number }) {
  const [deposit, setDeposit] = useState(20);
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  const estimate = loanEstimate(price, deposit, rate, years);
  const controls = [
    { label: 'Down payment', value: deposit, set: setDeposit, min: 0, max: 100, step: 1, suffix: '%' },
    { label: 'Annual interest', value: rate, set: setRate, min: 0, max: 20, step: 0.05, suffix: '%' },
    { label: 'Loan term', value: years, set: setYears, min: 1, max: 35, step: 1, suffix: years === 1 ? ' year' : ' years' },
  ];
  return <section className="sheet" id="finance">
    <div className="flex justify-between items-center">
      <h2>Home loan calculator</h2>
      <button className="text-xs flex gap-1 items-center text-forest-700" onClick={() => {
        setDeposit(20); setRate(8.5); setYears(20);
      }}><RotateCcw size={14}/> Reset</button>
    </div>
    <div className="calculator">
      <div className="space-y-5">
        {controls.map(c => <label key={c.label} className="block">
          <span className="flex justify-between">{c.label}<b>{Number(c.value.toFixed(2))}{c.suffix}</b></span>
          <input type="range" aria-label={c.label} min={c.min} max={c.max} step={c.step}
            value={c.value} onChange={e => c.set(Number(e.target.value))}/>
        </label>)}
      </div>
      <div className="estimate">
        <p>Estimated monthly EMI</p>
        <strong aria-live="polite">{rupees(estimate.monthly)}</strong>
        <dl>{Object.entries({
          'Down payment': estimate.upfront,
          'Loan amount': estimate.principal,
          'Total interest': estimate.interest,
          'Loan repayment': estimate.loanRepayment,
          'Total cost': estimate.total,
        }).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{rupees(value)}</dd></div>)}</dl>
      </div>
    </div>
    <p className="fine">Illustrative fixed-rate calculation with equal monthly payments. Taxes, registration, insurance and fees are excluded. The starting rate is an example.</p>
  </section>;
}

type Visit = { checked: string[]; notes: string };

export function VisitPlanner({ id, questions }: { id: string; questions: string[] }) {
  const key = 'homematch:visit:' + id;
  const [visit, setVisit] = useState<Visit>({checked: [], notes: ''});
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key) || 'null');
      if (Array.isArray(data?.checked) && typeof data.notes === 'string') setVisit(data);
    } catch { setSaved(false); }
  }, [key]);
  function update(next: Visit) {
    setVisit(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(true);
    } catch { setSaved(false); }
  }
  const count = questions.filter(q => visit.checked.includes(q)).length;
  return <section className="sheet" id="visit">
    <div className="flex flex-wrap justify-between items-center gap-2">
      <h2>Site visit checklist</h2>
      <span className="text-forest-700 font-semibold">{count} of {questions.length} checked</span>
    </div>
    <div className="visit-list">
      {questions.map(q => <label key={q}>
        <input type="checkbox" checked={visit.checked.includes(q)}
          onChange={e => update({...visit, checked: e.target.checked
            ? [...visit.checked, q] : visit.checked.filter(item => item !== q)})}/>
        <span>{q}</span>
      </label>)}
    </div>
    <label className="block mt-5 font-semibold">My notes
      <textarea rows={3} value={visit.notes} maxLength={4000} placeholder="Room measurements, quoted charges, follow-up questions…"
        onChange={e => update({...visit, notes: e.target.value})}/>
    </label>
    <p className="fine">{saved ? 'Notes and checks are saved only in this browser for this home.' : 'Browser storage unavailable. Changes will be lost on reload.'}</p>
  </section>;
}

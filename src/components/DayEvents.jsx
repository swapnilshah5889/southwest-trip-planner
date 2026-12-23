import React, { useState } from 'react';
import { CalendarHeart, ExternalLink, Lock, Shuffle } from 'lucide-react';
import Collapsible from './Collapsible';

const KIND = {
  lights: { icon: '✨', label: 'Lights' },
  culture: { icon: '🎭', label: 'Culture' },
  festival: { icon: '🎉', label: 'Festival' },
  sports: { icon: '🏈', label: 'Sports' },
  notice: { icon: 'ℹ️', label: 'Heads-up' },
};

const STATUS = {
  confirmed: { label: '2026 dates found', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  tradition: { label: 'Annual tradition', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  verify: { label: 'Verify before going', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
};

// Trip days that are in Arizona (flexible days). NM / TX days are locked to specific dates.
const AZ_DAYS = [2, 3, 6, 7];

function openOnDate(ev, dateISO) {
  return dateISO >= ev.start && dateISO <= ev.end && !(ev.exclude || []).includes(dateISO);
}

function EventCard({ ev, openToday, dateChips }) {
  const kind = KIND[ev.kind] || KIND.festival;
  const status = STATUS[ev.status];
  return (
    <div className={`rounded-xl border p-3.5 bg-white ${openToday === false ? 'opacity-70 border-stone-200' : 'border-stone-200'}`}>
      <div className="flex flex-wrap items-center gap-1.5 mb-1">
        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-stone-900 text-white">
          {kind.icon} {kind.label}
        </span>
        {status && ev.kind !== 'notice' && (
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${status.cls}`}>{status.label}</span>
        )}
        {openToday === true && (
          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white">Open this day</span>
        )}
        {openToday === false && (
          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-stone-300 text-stone-700">Not open this day</span>
        )}
      </div>
      <h4 className="text-sm font-bold text-slate-900 leading-snug">{ev.name}</h4>
      <p className="text-[11px] font-semibold text-[#9a3412] mt-0.5">{ev.city}</p>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-semibold text-slate-600">
        <span>🗓 {ev.when}</span>
        {ev.cost && <span>💵 {ev.cost}</span>}
      </div>
      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{ev.desc}</p>
      {dateChips && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold text-slate-500">Open on trip days:</span>
          {dateChips.map((c) => (
            <span
              key={c.day}
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                c.open ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-400 line-through'
              }`}
            >
              {c.label}
            </span>
          ))}
        </div>
      )}
      {ev.url && (
        <a
          href={ev.url}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:underline"
        >
          <ExternalLink className="w-3 h-3" /> {ev.urlLabel || 'Source'}
        </a>
      )}
    </div>
  );
}

export default function DayEvents({ events = [], dayObj, allDays = [] }) {
  const [showAll, setShowAll] = useState(false);
  const lockedToday = events.filter((e) => e.region === 'nm' && (e.days || []).includes(dayObj.day));
  const isAZ = AZ_DAYS.includes(dayObj.day);
  const azEvents = isAZ ? events.filter((e) => e.region === 'az') : [];
  const azDays = allDays.filter((d) => AZ_DAYS.includes(d.day));

  if (lockedToday.length === 0 && azEvents.length === 0) return null;

  const azWithState = azEvents.map((e) => ({
    ev: e,
    openToday: openOnDate(e, dayObj.dateISO),
    chips: azDays.map((d) => ({ day: d.day, label: d.shortDate, open: openOnDate(e, d.dateISO) })),
  }));
  azWithState.sort((a, b) => Number(b.openToday) - Number(a.openToday));
  const visibleAz = showAll ? azWithState : azWithState.filter((x) => x.openToday).concat(azWithState.filter((x) => !x.openToday).slice(0, 0));
  const hiddenCount = azWithState.length - visibleAz.length;

  return (
    <section className="bg-white rounded-2xl border border-stone-200 shadow-xs p-4 sm:p-5">
      <Collapsible
        id="sec-events"
        defaultOpen={false}
        title={`Festivals & Culture · Day ${dayObj.day} (${dayObj.shortDate})`}
        titleClassName="text-base font-extrabold text-slate-900"
        icon={<CalendarHeart className="w-4 h-4 text-[#c85a32] shrink-0" />}
        summary={`${lockedToday.length + visibleAz.length} events`}
        defaultOpenMobile={false}
        bodyClassName="mt-2 space-y-4"
      >
      {lockedToday.length > 0 && (
        <Collapsible
          title="Locked to today's date"
          icon={<Lock className="w-3 h-3 text-slate-500 shrink-0" />}
          summary={`${lockedToday.length}`}
          bodyClassName="mt-2"
        >
          <p className="text-xs text-slate-500 mb-3">
            These are tied to today&apos;s date and city — the New Mexico / Texas days are fixed.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {lockedToday.map((e) => (
              <EventCard key={e.id} ev={e} />
            ))}
          </div>
        </Collapsible>
      )}

      {azEvents.length > 0 && (
        <Collapsible
          title="Arizona · flexible"
          icon={<Shuffle className="w-3 h-3 text-slate-500 shrink-0" />}
          summary={`${visibleAz.length}${hiddenCount ? ` open today · ${hiddenCount} more` : ''}`}
          bodyClassName="mt-2"
        >
          <p className="text-xs text-slate-500 mb-3">
            Arizona is flexible: these run across several nights, so swap them in whenever the mood hits.
            {showAll ? ' Showing every Arizona event.' : ` Showing events open on ${dayObj.shortDate}.`}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleAz.map(({ ev, openToday, chips }) => (
              <EventCard key={ev.id} ev={ev} openToday={showAll ? openToday : undefined} dateChips={chips} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowAll((s) => !s)}
            className="mt-3 text-xs font-bold text-[#c85a32] hover:underline"
          >
            {showAll ? 'Show only events open this day' : `Show all Arizona events (${azWithState.length})${hiddenCount ? ` · ${hiddenCount} more on other dates` : ''}`}
          </button>
        </Collapsible>
      )}
      </Collapsible>
    </section>
  );
}

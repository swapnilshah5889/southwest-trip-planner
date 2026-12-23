import React, { useMemo, useState } from 'react';
import { Mountain, ExternalLink, Plus, Info, MapPin, Search } from 'lucide-react';
import Collapsible from './Collapsible';
import { estimateDriveLeg } from '../utils/routeHelpers';

const STATUS = {
  priced: { label: 'Price found', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  verify: { label: 'Verify price / season', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  winter: { label: 'Winter-limited', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'near', label: 'Near today' },
  { id: 'kids', label: 'Kid-friendly' },
  { id: 'air', label: '🎈 Air' },
  { id: 'water', label: '🛶 Water' },
  { id: 'snow', label: '⛷️ Snow' },
  { id: 'offroad', label: '🚙 Off-road' },
  { id: 'horse', label: '🐎 Horse' },
  { id: 'hike', label: '🥾 Hikes' },
  { id: 'cave', label: '🦇 Caves' },
  { id: 'soak', label: '♨️ Hot springs' },
  { id: 'stars', label: '🌌 Stargazing' },
  { id: 'range', label: '🎯 Shooting ranges' },
];

function fmtDrive(mins) {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

const PAGE = 6;

export default function AdventureMenu({ adventures = [], kinds = {}, moon = [], dayObj, dayActivities = [], onAddActivity, onSelectDay }) {
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState({});

  const rows = useMemo(() => {
    const base = dayObj.coords || dayObj.destCoords;
    return adventures
      .map((a) => ({ a, leg: base && a.coords ? estimateDriveLeg(base, a.coords) : null }))
      .sort((x, y) => (x.leg?.mins ?? 9999) - (y.leg?.mins ?? 9999));
  }, [adventures, dayObj]);

  const visible = rows.filter(({ a, leg }) => {
    if (filter === 'all') return true;
    if (filter === 'near') return leg && leg.mins <= 90;
    if (filter === 'kids') return a.kids && !/^(adults|divers|not for)/i.test(a.kids);
    return a.kind === filter;
  });

  if (adventures.length === 0) return null;

  const shown = visible.slice(0, limit);
  const remaining = visible.length - shown.length;

  const alreadyAdded = (a) => dayActivities.some((x) => x.custom && x.name === a.name);

  function addToDay(a) {
    onAddActivity({
      id: `custom-${Date.now()}`,
      day: dayObj.day,
      order: dayActivities.length + 1,
      timeSlot: a.timeSlot || 'Morning',
      durationHours: a.durationHours || 2,
      name: a.name,
      location: a.place,
      mapsQuery: `${a.name}, ${a.place}`,
      category: a.adultPrice > 0 ? 'paid' : 'free',
      pricingType: a.adultPrice > 0 ? 'per_person' : 'free',
      adultPrice: a.adultPrice || 0,
      youthPrice: a.youthPrice != null ? a.youthPrice : a.adultPrice || 0,
      extraFee: 0,
      coveredByATB: false,
      active: false,
      custom: true,
      weatherProfile: a.weatherProfile || 'outdoor_scenic',
      priceNote: `${a.cost} (from Adventure menu)`,
      note: a.season || 'Added from the Adventure menu.',
      description: a.desc,
      highlights: [kinds[a.kind]?.label || 'Adventure', a.place],
      bestTime: 'Flexible timing.',
      photoKey: 'phoenix',
      youtubeId: '',
      instagramTag: a.name.toLowerCase().replace(/[^a-z0-9]/g, ''),
      instagramReels: [],
      coords: a.coords,
      openMin: 8 * 60,
      closeMin: 17 * 60,
      bestStart: 9 * 60,
      bestEnd: 15 * 60,
      hoursLabel: 'Check operator hours',
      bestWindowLabel: '9:00 AM–3:00 PM',
      closedDates: [],
      tags: ['adventure'],
    });
  }

  return (
    <section className="bg-white rounded-2xl border border-stone-200 shadow-xs p-4 sm:p-5">
      <Collapsible
        id="sec-adv"
        defaultOpen={false}
        title="Adventure & Sports Menu · pick any day"
        titleClassName="text-base font-extrabold text-slate-900"
        icon={<Mountain className="w-4 h-4 text-[#c85a32] shrink-0" />}
        summary={`${adventures.length} options`}
        defaultOpenMobile={false}
        bodyClassName="mt-2 space-y-3"
      >
        <p className="text-xs text-slate-500">
          Not tied to a day. Sorted by drive time from today&apos;s base ({dayObj.overnight || dayObj.destination}). Prices are
          approximate and mostly from operator or reseller listings — confirm before booking.
        </p>

        <div className="flex gap-2 rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-[11px] text-sky-950 leading-snug">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-700" />
          <span>
            <strong>Rafting in late December:</strong> whitewater and Salt River tubing are warm-season activities, so none is
            offered here. Winter-friendly stand-ins are the Verde River wetsuit float (Cottonwood) and the calm-water Colorado River
            raft at Horseshoe Bend (December running unconfirmed).
          </span>
        </div>

        {filter === 'stars' && moon.length > 0 && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-2">
            <div className="text-[11px] font-extrabold uppercase text-indigo-900">Moon planner · darkest evenings are Dec 30 – Jan 2</div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {moon.map((m) => {
                const q = { poor: 'bg-rose-100 text-rose-900 border-rose-200', fair: 'bg-amber-100 text-amber-900 border-amber-200', good: 'bg-lime-100 text-lime-900 border-lime-200', best: 'bg-emerald-200 text-emerald-950 border-emerald-300' }[m.quality];
                const isToday = m.day === dayObj.day;
                return (
                  <div key={m.date} className={`rounded-lg border px-1.5 py-1 text-center leading-tight ${q} ${isToday ? 'ring-2 ring-indigo-600' : ''}`}>
                    <div className="text-[9px] font-bold">Day {m.day}</div>
                    <div className="text-sm font-extrabold">{m.illum}%</div>
                    <div className="text-[9px]">up ≈{m.moonrise}</div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-indigo-950 leading-snug">
              Moon brightness at about 7 PM, and the approximate moonrise (±30 min, my estimate — confirm on timeanddate.com).
              Before moonrise it&apos;s dark from about 6:50 PM. Dec 27 (Sedona night) is the weakest night; Dec 30 (Phoenix), Dec 31 (Alamogordo) and
              Jan 1 (Carlsbad) are much darker. Dress for freezing nights and use a red-light flashlight.
            </p>
          </div>
        )}

        {filter === 'range' && (
          <div className="flex gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-950 leading-snug">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
            <span>
              <strong>Before you plan on a range:</strong> these are outdoor, public or day-visitor ranges found in online listings,
              and many prices and holiday hours are unconfirmed — call ahead. Most outdoor public ranges don&apos;t rent guns, so you
              would bring your own (firearm, ammo and transport rules differ by state) and valid photo ID. Age minimums vary. Santa Fe
              has no confirmed public range; Albuquerque is the nearest, but it is closed Dec 25 and Jan 1. Not legal advice.
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => { setFilter(f.id); setLimit(PAGE); }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                filter === f.id ? 'bg-[#c85a32] text-white border-[#c85a32]' : 'bg-stone-50 text-slate-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {visible.length === 0 && <p className="text-xs text-slate-500">Nothing matches this filter near today&apos;s base.</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {shown.map(({ a, leg }) => {
            const kind = kinds[a.kind] || { icon: '⭐', label: 'Adventure' };
            const st = STATUS[a.status];
            const canAdd = !a.alsoStop && a.adultPrice != null && onAddActivity;
            return (
              <div key={a.id} className="rounded-xl border border-stone-200 bg-white flex flex-col overflow-hidden">
                {a.photo && (
                  <div className="relative h-28 bg-stone-200">
                    <img src={`/media/stops/${a.photo}`} alt={a.name} loading="lazy" className="w-full h-full object-cover" />
                    {a.photoCredit && (
                      <a
                        href={a.photoPage}
                        target="_blank"
                        rel="noreferrer"
                        title={a.photoCredit}
                        className="absolute bottom-1 right-1 max-w-[90%] truncate px-1.5 py-0.5 rounded bg-black/60 text-[9px] text-white hover:bg-black/80"
                      >
                        Photo: {a.photoCredit.replace(' · Wikimedia Commons', '')}
                      </a>
                    )}
                  </div>
                )}
                <div className="p-3.5 flex flex-col gap-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-stone-900 text-white">
                    {kind.icon} {kind.label}
                  </span>
                  {st && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${st.cls}`}>{st.label}</span>}
                  {leg && (
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${leg.mins <= 60 ? 'bg-emerald-600 text-white' : leg.mins <= 150 ? 'bg-amber-100 text-amber-900' : 'bg-stone-200 text-stone-700'}`}>
                      ≈ {fmtDrive(leg.mins)} drive
                    </span>
                  )}
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">{a.name}</h4>
                <p className="text-[11px] font-semibold text-[#9a3412]">{a.place}</p>
                <p className="text-[11px] font-semibold text-slate-600">💵 {a.cost}</p>
                <p className={`text-xs text-slate-600 leading-relaxed ${open[a.id] ? '' : 'line-clamp-3'}`}>{a.desc}</p>
                {a.desc && a.desc.length > 150 && (
                  <button
                    type="button"
                    onClick={() => setOpen((o) => ({ ...o, [a.id]: !o[a.id] }))}
                    className="self-start text-[11px] font-bold text-[#9a3412] hover:underline"
                  >
                    {open[a.id] ? 'Show less' : 'Read more'}
                  </button>
                )}
                <div className="text-[11px] text-slate-500 space-y-0.5">
                  {a.kids && <div>👨‍👩‍👧 {a.kids}</div>}
                  {a.season && <div>🗓 {a.season}</div>}
                </div>
                <div className="mt-auto pt-1.5 flex flex-wrap items-center gap-2">
                  {a.alsoStop && a.alsoDay && (
                    <button
                      type="button"
                      onClick={() => onSelectDay?.(a.alsoDay)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-slate-800 transition"
                    >
                      Also an optional stop on Day {a.alsoDay} →
                    </button>
                  )}
                  {canAdd && (
                    <button
                      type="button"
                      disabled={alreadyAdded(a)}
                      onClick={() => addToDay(a)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#c85a32] hover:bg-[#b04b26] disabled:opacity-50 text-white transition"
                    >
                      <Plus className="w-3 h-3" /> {alreadyAdded(a) ? `Added to Day ${dayObj.day}` : `Add to Day ${dayObj.day} (optional)`}
                    </button>
                  )}
                  {a.mapsUrl && (
                    <a href={a.mapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-700 transition">
                      <MapPin className="w-3 h-3" /> Google Maps
                    </a>
                  )}
                  {a.url && (
                    <a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-sky-200 text-sky-800 hover:bg-sky-50 transition">
                      {a.urlIsSearch ? <Search className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />} {a.urlLabel || 'Website'}
                    </a>
                  )}
                </div>
                </div>
              </div>
            );
          })}
        </div>
        {remaining > 0 && (
          <button
            type="button"
            onClick={() => setLimit((n) => n + PAGE)}
            className="w-full py-2 rounded-xl border border-dashed border-stone-300 text-xs font-bold text-slate-700 hover:bg-stone-50 transition"
          >
            Show {Math.min(PAGE, remaining)} more · {remaining} left
          </button>
        )}
      </Collapsible>
    </section>
  );
}

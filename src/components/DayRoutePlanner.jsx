import React, { useState } from 'react';
import {
  Navigation, ExternalLink, ArrowUp, ArrowDown, Plus, CheckCircle2, Circle, Trash2,
  Sparkles, AlertOctagon, AlertTriangle, ShieldCheck, Wand2, PlayCircle, Play, Instagram, Car, CloudRain, BedDouble,
} from 'lucide-react';
import ScenicDriveCard from './ScenicDriveCard';
import DayWeatherStrip from './DayWeatherStrip';
import { getActivityCost, formatMoney, SPLIT_WAYS } from '../utils/budget';
import {
  simulateDaySchedule,
  findOptimalOrder,
  checkCandidateFeasibility,
  buildGoogleMapsRouteUrl,
  formatMinutes,
  parseTimeToMinutes,
  getActivityPhotoSrc,
} from '../utils/routeHelpers';
import { evaluateActivityWeather } from '../utils/weather';
import Collapsible from './Collapsible';

const TAG_LABELS = {
  kids: 'Family',
  adventure: 'Adventure',
  water: 'Water',
  snow: 'Snow',
  animals: 'Animals',
  museum: 'Museum',
  hike: 'Hike',
  history: 'History',
  lights: 'Lights',
};

function weatherBadgeClasses(status) {
  if (status === 'avoid') return 'bg-rose-100 text-rose-800 border-rose-200';
  if (status === 'caution') return 'bg-amber-100 text-amber-900 border-amber-200';
  if (status === 'indoor_bonus') return 'bg-teal-100 text-teal-900 border-teal-200';
  return 'bg-sky-50 text-sky-900 border-sky-200';
}

function weatherPillSolidClasses(status) {
  if (status === 'avoid') return 'bg-rose-600 text-white';
  if (status === 'caution') return 'bg-amber-400 text-slate-950';
  if (status === 'indoor_bonus') return 'bg-teal-600 text-white';
  return 'bg-sky-600/90 text-white';
}

export default function DayRoutePlanner({
  dayObj,
  dayActivities,
  scenicDrives = [],
  dayWeather,
  weatherLoading = false,
  weatherScenario = 'live',
  onChangeWeatherScenario,
  onRefreshWeather,
  passType,
  departureTime,
  onChangeDeparture,
  onToggleActivity,
  onReorderActivity,
  onOptimizeDay,
  onAddActivity,
  onDeleteActivity,
  onOpenMedia,
}) {
  const [filter, setFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    location: '',
    timeSlot: 'Afternoon',
    durationHours: '1.5',
    adultPrice: '0',
    youthPrice: '0',
    openTime: '09:00',
    closeTime: '17:00',
    bestStart: '10:00',
    bestEnd: '15:00',
    weatherProfile: 'outdoor_scenic',
    note: '',
  });

  const activeActs = dayActivities
    .filter((a) => a.active)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const dep = departureTime || dayObj.defaultDeparture || '08:00';
  const sim = simulateDaySchedule(dayObj, activeActs, dep);
  const optCheck = findOptimalOrder(dayObj, activeActs, dep);
  const canOptimize = activeActs.length > 1 && optCheck.sim.score + 5 < sim.score;
  const mapsUrl = buildGoogleMapsRouteUrl(dayObj, activeActs);

  // Evaluate hourly weather suitability for every scheduled active stop
  const stopWeatherMap = {};
  const weatherAvoidStops = [];
  for (const st of sim.stops) {
    const ev = evaluateActivityWeather(st.act, dayWeather, st.arriveMin, st.departMin);
    if (ev) {
      stopWeatherMap[st.act.id] = ev;
      if (ev.status === 'avoid') {
        weatherAvoidStops.push({ st, ev });
      }
    }
  }

  // Indoor alternatives available on this day (for weather swap hints)
  const indoorBackups = dayActivities.filter(
    (a) => !a.active && a.weatherProfile === 'indoor' && !(a.closedDates || []).includes(dayObj.dateISO)
  );

  // Scenic drives show in the drive leg just before their anchor stop. If that
  // stop is switched off (or none is set), they fall to the end of the day.
  const activeIds = new Set(activeActs.map((a) => a.id));
  const scenicBefore = (actId) => scenicDrives.filter((s) => s.beforeStop === actId);
  const scenicAtEnd = scenicDrives.filter((s) => !s.beforeStop || !activeIds.has(s.beforeStop));

  const filteredActivities = dayActivities.filter((a) => {
    if (filter === 'free') return a.category === 'free';
    if (filter === 'paid') return a.category === 'paid';
    if (filter === 'active') return a.active;
    if (filter === 'indoor') return a.weatherProfile === 'indoor' || a.weatherProfile === 'indoor_outdoor';
    if (filter === 'family') return (a.tags || []).includes('kids');
    if (filter === 'adventure') return (a.tags || []).some((t) => t === 'adventure' || t === 'water' || t === 'snow');
    return true;
  });

  const checksSummary =
    sim.hardConflicts.length > 0
      ? `⛔ ${sim.hardConflicts.length} issue${sim.hardConflicts.length === 1 ? '' : 's'} · ${sim.totalDriveMiles} mi · wrap ${formatMinutes(sim.wrapMin)}`
      : sim.warnings.length > 0 || canOptimize
        ? `⚠ heads-up · ${sim.totalDriveMiles} mi · wrap ${formatMinutes(sim.wrapMin)}`
        : activeActs.length > 0
          ? `✓ all OK · ${sim.totalDriveMiles} mi · wrap ${formatMinutes(sim.wrapMin)}`
          : `${sim.totalDriveMiles} mi · wrap ${formatMinutes(sim.wrapMin)}`;

  const pace =
    sim.level === 'conflict'
      ? { label: 'Schedule Conflict', cls: 'bg-rose-100 text-rose-800' }
      : sim.totalDayHrs > 11.5
        ? { label: 'Packed Day — Start Early', cls: 'bg-amber-100 text-amber-900' }
        : sim.totalDayHrs > 8.5
          ? { label: 'Full Day', cls: 'bg-amber-100 text-amber-900' }
          : { label: 'Relaxed Pace', cls: 'bg-emerald-100 text-emerald-800' };

  function handleSubmitCustom(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const adultP = Math.max(0, Number(form.adultPrice) || 0);
    const youthP = Math.max(0, Number(form.youthPrice) || 0);
    const isPaid = adultP > 0 || youthP > 0;
    const loc = form.location.trim() || dayObj.destination;
    const openMin = parseTimeToMinutes(form.openTime);
    const closeMin = parseTimeToMinutes(form.closeTime);
    const bestStart = parseTimeToMinutes(form.bestStart);
    const bestEnd = parseTimeToMinutes(form.bestEnd);

    onAddActivity({
      id: `custom-${Date.now()}`,
      day: dayObj.day,
      order: dayActivities.length + 1,
      timeSlot: form.timeSlot,
      durationHours: Math.max(0.25, Number(form.durationHours) || 1),
      name: form.name.trim(),
      location: loc,
      mapsQuery: `${form.name.trim()}, ${loc}`,
      category: isPaid ? 'paid' : 'free',
      pricingType: isPaid ? 'per_person' : 'free',
      adultPrice: adultP,
      youthPrice: youthP,
      extraFee: 0,
      coveredByATB: false,
      active: true,
      custom: true,
      weatherProfile: form.weatherProfile,
      priceNote: isPaid ? `$${adultP.toFixed(2)}/adult · $${youthP.toFixed(2)} youth` : 'Free',
      note: form.note.trim() || 'Custom planned stop.',
      description: form.note.trim() || 'Custom planned stop along your Southwest road trip.',
      highlights: ['Custom stop', loc],
      bestTime: 'Flexible timing.',
      photoKey: dayObj.day <= 2 ? 'santafe' : dayObj.day === 4 ? 'sedona' : dayObj.day <= 6 ? 'phoenix' : dayObj.day === 7 ? 'whitesands' : 'carlsbad',
      youtubeId: '',
      instagramTag: form.name.toLowerCase().replace(/[^a-z0-9]/g, ''),
      instagramReels: [],
      coords: dayObj.destCoords || dayObj.coords,
      openMin,
      closeMin,
      bestStart,
      bestEnd,
      hoursLabel: `${formatMinutes(openMin)}–${formatMinutes(closeMin)}`,
      bestWindowLabel: `${formatMinutes(bestStart)}–${formatMinutes(bestEnd)}`,
      closedDates: [],
    });

    setForm({
      name: '', location: '', timeSlot: 'Afternoon', durationHours: '1.5',
      adultPrice: '0', youthPrice: '0', openTime: '09:00', closeTime: '17:00',
      bestStart: '10:00', bestEnd: '15:00', weatherProfile: 'outdoor_scenic', note: '',
    });
    setShowAddForm(false);
  }

  return (
    <div className="space-y-5">
      {/* Day Route & Guardrails Card */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-[#c85a32] text-white">
                Day {dayObj.day} · {dayObj.dateLabel}
              </span>
              {dayObj.holidayBadge && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                  {dayObj.holidayBadge}
                </span>
              )}
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${pace.cls}`}>{pace.label}</span>
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 mt-1.5">{dayObj.title}</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{dayObj.summary}</p>
            {dayObj.hotel && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dayObj.hotel.mapsQuery)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-50 px-3 py-2 transition"
              >
                <BedDouble className="w-4 h-4 text-indigo-700 mt-0.5 shrink-0" />
                <span className="text-xs leading-snug">
                  <span className="block font-extrabold text-indigo-950">
                    {dayObj.dateISO === dayObj.hotel.checkInDate ? 'Tonight' : 'Check out'}: {dayObj.hotel.name}
                  </span>
                  <span className="block text-indigo-900/80">{dayObj.hotel.address}</span>
                  <span className="block font-semibold text-indigo-900">
                    {dayObj.dateISO === dayObj.hotel.checkInDate
                      ? `Booked for Dec 24 · ${formatMoney(dayObj.hotel.bookedCost, 2)} · ${dayObj.hotel.checkOutNote}`
                      : `${dayObj.hotel.checkOutNote} · leave earlier to keep the daylight stops`}
                  </span>
                </span>
              </a>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOptimizeDay(dayObj.day, false)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#c85a32] hover:bg-[#b04b26] text-white text-xs font-bold shadow-sm transition"
            >
              <Sparkles className="w-3.5 h-3.5" /> Auto-Optimize Path
            </button>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition"
            >
              <Navigation className="w-3.5 h-3.5 text-amber-400" /> Google Maps
              <ExternalLink className="w-3 h-3 opacity-75" />
            </a>
          </div>
        </div>

        <Collapsible
          title="Timing checks, alerts & day stats"
          summary={checksSummary}
          defaultOpenMobile={false}
          bodyClassName="mt-2 space-y-4"
        >
        {/* Guardrail Alert Banner */}
        {sim.hardConflicts.length > 0 ? (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
                Time / Hours Guardrail Alert ({sim.hardConflicts.length} {sim.hardConflicts.length === 1 ? 'issue' : 'issues'})
              </div>
              <ul className="text-xs text-rose-800 space-y-0.5 list-disc pl-4">
                {sim.hardConflicts.map((c, idx) => <li key={idx}>{c}</li>)}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => onOptimizeDay(dayObj.day, true)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition"
            >
              <Wand2 className="w-3.5 h-3.5" /> Auto-Fix & Optimize
            </button>
          </div>
        ) : (sim.warnings.length > 0 || canOptimize) ? (
          <div className="rounded-xl bg-amber-50/90 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                {canOptimize ? 'Better stop order available (shorter drive & better open/peak alignment)' : 'Timing Heads-Up'}
              </div>
              {sim.warnings.length > 0 && <p className="text-xs text-amber-900">{sim.warnings[0]}</p>}
            </div>
            {canOptimize && (
              <button
                type="button"
                onClick={() => onOptimizeDay(dayObj.day, false)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition"
              >
                <Sparkles className="w-3.5 h-3.5" /> Optimize Order
              </button>
            )}
          </div>
        ) : activeActs.length > 0 ? (
          <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              All {activeActs.length} stop{activeActs.length > 1 ? 's' : ''} pass open-hours, drive-time & best-time guardrails.
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 hidden sm:inline">Optimized Path</span>
          </div>
        ) : null}

        {/* Weather Advisory Alert Banner (surfaces when any active stop shouldn't be done in this hour's weather) */}
        {weatherAvoidStops.length > 0 && (
          <div className="rounded-xl bg-rose-50/90 border border-rose-200 p-3.5 space-y-1.5">
            <div className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
              <CloudRain className="w-4 h-4 text-rose-600 shrink-0" />
              Weather Advisory ({weatherAvoidStops.length} {weatherAvoidStops.length === 1 ? 'stop' : 'stops'} not recommended at scheduled hour)
            </div>
            <ul className="text-xs text-rose-800 space-y-1 list-disc pl-4">
              {weatherAvoidStops.map(({ st, ev }) => (
                <li key={st.act.id}>
                  <span className="font-bold">{st.act.name}</span> ({formatMinutes(st.arriveMin)}): {ev.advice}
                  {ev.betterWindow && (
                    <span className="font-bold text-rose-950"> · Better hour: {ev.betterWindow}</span>
                  )}
                </li>
              ))}
            </ul>
            {indoorBackups.length > 0 && (
              <div className="text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5 mt-1">
                Indoor weather-proof backup{indoorBackups.length > 1 ? 's' : ''} on Day {dayObj.day}:{' '}
                {indoorBackups.map((b) => b.name).join(' · ')}
              </div>
            )}
          </div>
        )}

        {/* Day KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500">Est. Drive (Route)</div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5">
              {sim.totalDriveMiles} mi ({(sim.totalDriveMins / 60).toFixed(1)}h)
            </div>
          </div>
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500">Activity Time</div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5">
              {(sim.totalActMins / 60).toFixed(1)} hrs ({activeActs.length} stops)
            </div>
          </div>
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500">Start Time</div>
            <input
              type="time"
              value={dep}
              onChange={(e) => onChangeDeparture(dayObj.day, e.target.value)}
              className="mt-0.5 text-sm font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            />
          </div>
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500">Est. Wrap-Up</div>
            <div className={`text-sm font-extrabold mt-0.5 ${sim.wrapMin > (dayObj.maxWrapMin || 1290) ? 'text-rose-700' : 'text-slate-900'}`}>
              {formatMinutes(sim.wrapMin)}
            </div>
          </div>
        </div>

        </Collapsible>

        {/* Daily + Hourly Weather Forecast Strip */}
        <Collapsible
          title="Weather forecast"
          summary={dayWeather ? `${dayWeather.icon} ${dayWeather.high}°/${dayWeather.low}°F · ${dayWeather.label}` : 'Loading…'}
          defaultOpenMobile={false}
          bodyClassName="mt-2"
        >
          <DayWeatherStrip
            dayWeather={dayWeather}
            scheduledStops={sim.stops}
            loading={weatherLoading}
            scenario={weatherScenario}
            onChangeScenario={onChangeWeatherScenario}
            onRefresh={onRefreshWeather}
          />
        </Collapsible>

        {/* Route Timeline */}
        <Collapsible
          className="pt-2 border-t border-stone-100"
          title={`Route Sequence · ${dayObj.routeCorridor}`}
          summary={`${activeActs.length} stop${activeActs.length === 1 ? '' : 's'} · wrap-up ${formatMinutes(sim.wrapMin)}`}
          bodyClassName="mt-3"
        >
          <p className="text-[11px] text-slate-500 mb-3">Auto-Optimize sorts by drive, hours &amp; best time</p>
          <div className="relative pl-5 space-y-2 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
            <div className="relative flex items-center justify-between gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
              <span className="absolute -left-[19px] w-3.5 h-3.5 rounded-full border-2 border-white bg-[#c85a32]" />
              <div>
                <div className="text-xs font-extrabold text-slate-900">Depart {dayObj.origin}</div>
                <div className="text-[11px] text-slate-500">{dayObj.routeCorridor}</div>
              </div>
              <span className="text-xs font-bold text-slate-700">{formatMinutes(sim.startMin)}</span>
            </div>

            {sim.stops.map((st, idx) => {
              const act = st.act;
              const cost = getActivityCost(act, passType);
              const wEval = stopWeatherMap[act.id];
              const isWeatherAvoid = wEval?.status === 'avoid';
              const dotCls =
                st.status === 'conflict' || isWeatherAvoid
                  ? 'bg-rose-500'
                  : st.status === 'warn' || wEval?.status === 'caution'
                    ? 'bg-amber-400'
                    : 'bg-emerald-500';
              const cardBorder =
                st.status === 'conflict' || isWeatherAvoid
                  ? 'border-rose-300 bg-rose-50/40'
                  : st.status === 'warn' || wEval?.status === 'caution'
                    ? 'border-amber-200 bg-amber-50/20'
                    : 'border-[#f2d5c7] bg-[#fffcfa]';

              return (
                <React.Fragment key={act.id}>
                  {st.legMins > 0 && (
                    <div className="text-[10px] font-semibold text-slate-400 pl-1 pb-0.5 flex items-center gap-1">
                      <Car className="w-3 h-3" />
                      Drive ~{st.legMiles} mi ({st.legMins >= 60 ? `${Math.floor(st.legMins / 60)}h ${st.legMins % 60}m` : `${st.legMins}m`})
                      {st.waitMins > 0 && <span className="text-amber-700"> · Wait {st.waitMins}m for open</span>}
                    </div>
                  )}
                  {scenicBefore(act.id).map((s) => (
                    <ScenicDriveCard key={s.id} drive={s} />
                  ))}
                  <div className={`relative ${cardBorder} border rounded-xl px-3 py-2.5 flex items-start justify-between gap-2`}>
                    <span className={`absolute -left-[18px] top-3.5 w-3 h-3 rounded-full ${dotCls} border-2 border-white`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-stone-100 text-slate-600">{act.timeSlot}</span>
                        <span className="text-[11px] font-bold text-slate-700">{formatMinutes(st.arriveMin)} – {formatMinutes(st.departMin)}</span>
                        <span className="text-[11px] text-slate-400">· {act.durationHours}h</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          st.status === 'conflict' ? 'bg-rose-100 text-rose-800'
                            : st.status === 'warn' ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {st.status === 'ok' ? `✓ ${st.statusMsg}` : st.statusMsg}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenMedia(act.id, 'overview')}
                        title={`View ${act.name} info`}
                        className="block max-w-full text-left text-xs sm:text-sm font-bold text-slate-900 truncate mt-0.5 underline decoration-stone-300 decoration-dotted underline-offset-2 hover:text-[#c85a32] hover:decoration-[#c85a32] transition"
                      >
                        {act.name}
                      </button>
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-2">
                        <span>{act.location}</span>
                        {act.hoursLabel && <span>· Hours: {act.hoursLabel}</span>}
                        <span>· {cost === 0 ? 'Free' : `${formatMoney(cost, 2)} group`}</span>
                      </div>

                      {/* Hourly Weather Reaction Strip for This Scheduled Stop */}
                      {wEval && wEval.metrics && (
                        <div className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] space-y-0.5 ${weatherBadgeClasses(wEval.status)}`}>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-bold">
                            <span>
                              {wEval.metrics.icon} {wEval.metrics.avgTemp}°F · {wEval.metrics.maxPrecipProb}% rain · {wEval.metrics.maxWind} mph
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-white/75 text-[10px] font-extrabold">
                              {wEval.status === 'avoid' ? '⛔' : wEval.status === 'caution' ? '⚠' : wEval.status === 'indoor_bonus' ? '🏠' : '✓'} {wEval.badge}
                            </span>
                          </div>
                          <div className="leading-snug opacity-95">
                            {wEval.advice}
                            {wEval.betterWindow && (
                              <span className="font-extrabold"> · Better window: {wEval.betterWindow}</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenMedia(act.id, 'overview')}
                        className="px-2 py-1 rounded-lg border border-stone-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 transition"
                      >
                        <PlayCircle className="w-3.5 h-3.5 text-rose-600" />
                        <span className="hidden sm:inline">Media</span>
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onReorderActivity(dayObj.day, act.id, -1)}
                        className="p-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-30 text-slate-600"
                        title="Move earlier"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activeActs.length - 1}
                        onClick={() => onReorderActivity(dayObj.day, act.id, 1)}
                        className="p-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-30 text-slate-600"
                        title="Move later"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}

            {scenicAtEnd.map((s) => (
              <ScenicDriveCard key={s.id} drive={s} />
            ))}

            {sim.finalLeg.mins > 0 && (
              <div className="text-[10px] font-semibold text-slate-400 pl-1 pb-0.5 flex items-center gap-1">
                <Car className="w-3 h-3" />
                Final drive ~{sim.finalLeg.miles} mi ({sim.finalLeg.mins >= 60 ? `${Math.floor(sim.finalLeg.mins / 60)}h ${sim.finalLeg.mins % 60}m` : `${sim.finalLeg.mins}m`})
              </div>
            )}

            <div className="relative flex items-center justify-between gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
              <span className="absolute -left-[19px] w-3.5 h-3.5 rounded-full border-2 border-white bg-[#0f766e]" />
              <div>
                <div className="text-xs font-extrabold text-slate-900">Arrive {dayObj.overnight}</div>
                <div className="text-[11px] text-slate-500">
                  {dayObj.lodgingType === 'friend' ? "Friend's Place ($0 lodging)" : dayObj.lodgingType === 'hotel' ? 'Paid Hotel Night' : 'Welcome Home!'}
                </div>
              </div>
              <span className={`text-xs font-bold ${sim.wrapMin > (dayObj.maxWrapMin || 1290) ? 'text-rose-700' : 'text-slate-700'}`}>
                {formatMinutes(sim.wrapMin)}
              </span>
            </div>
          </div>
        </Collapsible>
      </div>

      {/* Activity Picker */}
      <Collapsible
        className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 sm:p-5"
        title={`Select Activities for Day ${dayObj.day} (${dayObj.shortDate})`}
        titleClassName="text-sm sm:text-base font-extrabold text-slate-900"
        summary={`${activeActs.length} of ${dayActivities.length} selected`}
        bodyClassName="mt-3 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500 basis-full sm:basis-auto sm:flex-1">
            Toggle stops on/off, preview photos/videos/Reels, and check live time &amp; hourly weather suitability.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-lg bg-stone-100 p-0.5 text-xs font-semibold">
              {['all', 'free', 'paid', 'family', 'adventure', 'indoor', 'active'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded-md capitalize transition ${
                    filter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 'active' ? 'Selected' : f}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm((s) => !s)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#c85a32] hover:bg-[#b04b26] text-white text-xs font-bold transition"
            >
              <Plus className="w-3.5 h-3.5" /> Add Stop
            </button>
          </div>
        </div>

        {showAddForm && (
          <form onSubmit={handleSubmitCustom} className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text" required placeholder="Activity name (e.g., Sunset Point)"
                value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs bg-white"
              />
              <input
                type="text" placeholder="City / Location"
                value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs bg-white"
              />
              <select
                value={form.weatherProfile} onChange={(e) => setForm({ ...form, weatherProfile: e.target.value })}
                className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="outdoor_scenic">Outdoor / Scenic</option>
                <option value="hike">Hike / Trail</option>
                <option value="indoor">Indoor / Museum</option>
                <option value="indoor_outdoor">Indoor + Outdoor Mix</option>
                <option value="stargazing">Stargazing / Night Sky</option>
              </select>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select
                value={form.timeSlot} onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
                className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
              </select>
              <input type="number" step="0.25" min="0.25" value={form.durationHours} onChange={(e) => setForm({ ...form, durationHours: e.target.value })} placeholder="Hours" className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white" />
              <input type="number" step="0.01" min="0" value={form.adultPrice} onChange={(e) => setForm({ ...form, adultPrice: e.target.value })} placeholder="Adult $" className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white" />
              <input type="number" step="0.01" min="0" value={form.youthPrice} onChange={(e) => setForm({ ...form, youthPrice: e.target.value })} placeholder="Youth $" className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="text-[10px] font-bold text-slate-600 flex flex-col gap-0.5">Opens
                <input type="time" value={form.openTime} onChange={(e) => setForm({ ...form, openTime: e.target.value })} className="rounded-lg border border-stone-300 px-2 py-1 text-xs bg-white text-slate-900" />
              </label>
              <label className="text-[10px] font-bold text-slate-600 flex flex-col gap-0.5">Closes
                <input type="time" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} className="rounded-lg border border-stone-300 px-2 py-1 text-xs bg-white text-slate-900" />
              </label>
              <label className="text-[10px] font-bold text-slate-600 flex flex-col gap-0.5">Best From
                <input type="time" value={form.bestStart} onChange={(e) => setForm({ ...form, bestStart: e.target.value })} className="rounded-lg border border-stone-300 px-2 py-1 text-xs bg-white text-slate-900" />
              </label>
              <label className="text-[10px] font-bold text-slate-600 flex flex-col gap-0.5">Best Until
                <input type="time" value={form.bestEnd} onChange={(e) => setForm({ ...form, bestEnd: e.target.value })} className="rounded-lg border border-stone-300 px-2 py-1 text-xs bg-white text-slate-900" />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text" placeholder="Notes (hours, reservation tip...)"
                value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs bg-white"
              />
              <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">
                Save
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredActivities.map((act) => {
            const cost = getActivityCost(act, passType);
            const noPass = getActivityCost(act, 'none');
            const passApplied = passType !== 'none' && act.coveredByATB && cost < noPass;
            const reelCount = Array.isArray(act.instagramReels) ? act.instagramReels.length : 0;
            const feas = checkCandidateFeasibility(dayObj, act, activeActs, dep);
            const wEval =
              stopWeatherMap[act.id] ||
              evaluateActivityWeather(act, dayWeather, act.bestStart, act.bestStart != null ? act.bestStart + Math.round((act.durationHours || 1) * 60) : undefined);

            return (
              <div
                key={act.id}
                onClick={() => onToggleActivity(act.id)}
                className={`cursor-pointer rounded-xl border overflow-hidden transition flex flex-col justify-between ${
                  act.active ? 'border-[#c85a32] bg-[#fffcfa] shadow-xs' : 'border-stone-200 bg-stone-50/70 opacity-85 hover:opacity-100'
                }`}
              >
                <div className="relative h-32 bg-slate-900 overflow-hidden group">
                  <img
                    src={getActivityPhotoSrc(act)}
                    loading="lazy"
                    alt={act.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/25" />
                  <div className="absolute top-2 left-2 right-8 flex flex-wrap items-center gap-1">
                    <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full text-white ${act.category === 'free' ? 'bg-emerald-500/95' : 'bg-orange-500/95'}`}>
                      {act.category}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900/75 text-white">
                      {act.timeSlot} · {act.durationHours}h
                    </span>
                    {passApplied && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">ATB Pass</span>
                    )}
                    <span
                      title={feas.reason}
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        feas.status === 'conflict'
                          ? 'bg-rose-600 text-white'
                          : feas.status === 'warn'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-emerald-600/90 text-white'
                      }`}
                    >
                      {feas.status === 'conflict' ? `⛔ ${feas.label}` : feas.status === 'warn' ? `⚠ ${feas.label}` : `✓ ${feas.label}`}
                    </span>
                    {wEval && wEval.metrics && (
                      <span
                        title={wEval.advice}
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${weatherPillSolidClasses(wEval.status)}`}
                      >
                        {wEval.metrics.icon} {wEval.metrics.avgTemp}° · {wEval.badge}
                      </span>
                    )}
                  </div>
                  <div className="absolute top-2 right-2">
                    {act.active ? (
                      <CheckCircle2 className="w-5 h-5 text-amber-400 fill-slate-900/60 drop-shadow" />
                    ) : (
                      <Circle className="w-5 h-5 text-white/80 drop-shadow" />
                    )}
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-stone-100 truncate drop-shadow">{act.location}</span>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onOpenMedia(act.id, 'overview'); }}
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 hover:bg-white text-slate-900 text-[10px] font-extrabold shadow-sm transition"
                    >
                      <Play className="w-2.5 h-2.5 text-rose-600 fill-rose-600" /> Video & Info
                    </button>
                  </div>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 leading-snug">{act.name}</h4>
                    {(act.tags || []).length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {act.tags.map((t) => (
                          <span key={t} className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-stone-200/70 text-stone-600">
                            {TAG_LABELS[t] || t}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">{act.description || act.note}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-semibold text-slate-500">
                      {act.hoursLabel && <span>🕒 {act.hoursLabel}</span>}
                      {act.bestWindowLabel && <span className="text-[#9a3412]">★ Best: {act.bestWindowLabel}</span>}
                    </div>
                    {wEval && (wEval.status === 'avoid' || wEval.status === 'caution' || wEval.status === 'indoor_bonus') && (
                      <div className={`mt-1.5 text-[11px] font-semibold border rounded-lg px-2 py-1 leading-snug ${weatherBadgeClasses(wEval.status)}`}>
                        {wEval.metrics?.icon} {wEval.advice}
                        {wEval.betterWindow && <span className="font-extrabold"> · Better: {wEval.betterWindow}</span>}
                      </div>
                    )}
                    {feas.status === 'conflict' && (
                      <div className="mt-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                        {feas.reason}
                      </div>
                    )}
                  </div>
                  <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500 truncate">{act.priceNote}</div>
                      <div className="text-xs font-extrabold text-slate-900">
                        {cost === 0 ? (
                          <span className="text-emerald-700">$0 Group</span>
                        ) : (
                          <>
                            {formatMoney(cost, 2)} group{' '}
                            <span className="text-[#c85a32] font-semibold">({formatMoney(cost / SPLIT_WAYS, 2)}/share)</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onOpenMedia(act.id, 'instagram'); }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-700 text-[10px] font-bold transition"
                        title="Instagram Reels"
                      >
                        <Instagram className="w-3 h-3" /> {reelCount > 0 ? reelCount : 'Reels'}
                      </button>
                      {act.custom && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onDeleteActivity(act.id); }}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Collapsible>
    </div>
  );
}

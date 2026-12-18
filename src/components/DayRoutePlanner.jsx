import React, { useState } from 'react';
import {
  MapPin, Navigation, Clock, ArrowUp, ArrowDown, Plus, Trash2,
  ExternalLink, CheckCircle2, Circle, Car, Sparkles
} from 'lucide-react';
import { buildDaySchedule, buildGoogleMapsRouteUrl } from '../utils/routeHelpers';
import { getActivityCost, formatMoney, SPLIT_WAYS } from '../utils/budget';

export default function DayRoutePlanner({
  dayObj,
  dayActivities,
  passType,
  departureTime,
  onChangeDeparture,
  onToggleActivity,
  onReorderActivity,
  onAddActivity,
  onDeleteActivity,
}) {
  const [filter, setFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    location: dayObj.destination,
    timeSlot: 'Afternoon',
    durationHours: 1.5,
    adultPrice: 0,
    youthPrice: 0,
    note: '',
  });

  const activeActs = dayActivities.filter((a) => a.active);
  const schedule = buildDaySchedule(dayObj, activeActs, departureTime);
  const mapsUrl = buildGoogleMapsRouteUrl(dayObj, activeActs);

  const filteredActivities = dayActivities.filter((a) => {
    if (filter === 'free') return a.category === 'free';
    if (filter === 'paid') return a.category === 'paid';
    if (filter === 'active') return a.active;
    return true;
  });

  const paceStyles = {
    emerald: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-amber-100 text-amber-900',
    rose: 'bg-rose-100 text-rose-800',
  };

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const adultP = Math.max(0, Number(form.adultPrice) || 0);
    const youthP = Math.max(0, Number(form.youthPrice) || 0);
    const isPaid = adultP > 0 || youthP > 0;
    onAddActivity({
      id: `custom-${Date.now()}`,
      day: dayObj.day,
      order: dayActivities.length + 1,
      timeSlot: form.timeSlot,
      durationHours: Math.max(0.25, Number(form.durationHours) || 1),
      name: form.name.trim(),
      location: form.location.trim() || dayObj.destination,
      mapsQuery: `${form.name.trim()}, ${form.location.trim() || dayObj.destination}`,
      category: isPaid ? 'paid' : 'free',
      pricingType: isPaid ? 'per_person' : 'free',
      adultPrice: adultP,
      youthPrice: youthP,
      extraFee: 0,
      coveredByATB: false,
      active: true,
      custom: true,
      priceNote: isPaid ? `$${adultP.toFixed(2)}/adult · $${youthP.toFixed(2)} youth` : 'Free',
      note: form.note.trim() || 'Custom planned stop.',
    });
    setForm({ name: '', location: dayObj.destination, timeSlot: 'Afternoon', durationHours: 1.5, adultPrice: 0, youthPrice: 0, note: '' });
    setShowAddForm(false);
  }

  return (
    <div className="space-y-4">
      {/* Selected Day Header & Route Overview Card */}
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
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${paceStyles[schedule.pace.tone]}`}>
                {schedule.pace.label}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1.5">{dayObj.title}</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{dayObj.summary}</p>
          </div>

          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition"
          >
            <Navigation className="w-3.5 h-3.5 text-amber-400" />
            Open Day Route in Google Maps
            <ExternalLink className="w-3 h-3 opacity-75" />
          </a>
        </div>

        {/* Route Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
              <Car className="w-3 h-3 text-[#c85a32]" /> Drive Distance
            </div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5">{dayObj.driveMiles} mi ({dayObj.driveHours}h)</div>
          </div>
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-teal-700" /> Activity Time
            </div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5">{schedule.totalActivityHours.toFixed(1)} hrs ({activeActs.length} stops)</div>
          </div>
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-600" /> Start Time
            </div>
            <input
              type="time"
              value={departureTime || dayObj.defaultDeparture}
              onChange={(e) => onChangeDeparture(dayObj.day, e.target.value)}
              className="mt-0.5 text-sm font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            />
          </div>
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-emerald-700" /> Est. Wrap-Up
            </div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5">{schedule.estimatedEnd}</div>
          </div>
        </div>

        {/* Visual Step-by-Step Route Timeline */}
        <div className="pt-2 border-t border-stone-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Planned Route Sequence · {dayObj.routeCorridor}
            </h3>
            <span className="text-[11px] text-slate-500">Use ↑ ↓ to reorder stops</span>
          </div>

          <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
            {schedule.blocks.map((block, i) => {
              if (block.type === 'departure' || block.type === 'arrival') {
                return (
                  <div key={`${block.type}-${i}`} className="relative flex items-center justify-between gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
                    <span className={`absolute -left-[19px] w-3.5 h-3.5 rounded-full border-2 border-white ${
                      block.type === 'departure' ? 'bg-[#c85a32]' : 'bg-[#0f766e]'
                    }`} />
                    <div>
                      <div className="text-xs font-extrabold text-slate-900">{block.label}</div>
                      <div className="text-[11px] text-slate-500">{block.sub}</div>
                    </div>
                    <span className="text-xs font-bold text-slate-700 shrink-0">{block.time}</span>
                  </div>
                );
              }

              const act = block.activity;
              const cost = getActivityCost(act, passType);
              return (
                <div key={act.id} className="relative bg-[#fffcfa] border border-[#f2d5c7] rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
                  <span className="absolute -left-[18px] w-3 h-3 rounded-full bg-amber-400 border-2 border-white" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-stone-100 text-slate-600">
                        {act.timeSlot}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">{block.time}</span>
                      <span className="text-[11px] text-slate-400">· {act.durationHours}h</span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate mt-0.5">{act.name}</div>
                    <div className="text-[11px] text-slate-500">{act.location} · {cost === 0 ? 'Free' : `${formatMoney(cost, 2)} group`}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={block.index === 0}
                      onClick={() => onReorderActivity(dayObj.day, act.id, -1)}
                      className="p-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-30 text-slate-600"
                      title="Move stop earlier"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={block.index === block.totalStops - 1}
                      onClick={() => onReorderActivity(dayObj.day, act.id, 1)}
                      className="p-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-30 text-slate-600"
                      title="Move stop later"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Activity Picker for Selected Day */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              Select Activities for Day {dayObj.day} ({dayObj.shortDate})
            </h3>
            <p className="text-xs text-slate-500">Toggle stops on or off to update the day's route timeline and trip split.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-stone-100 p-0.5 text-xs font-semibold">
              {['all', 'free', 'paid', 'active'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded-md capitalize transition ${
                    filter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#c85a32] hover:bg-[#b04b26] text-white text-xs font-bold transition"
            >
              <Plus className="w-3.5 h-3.5" /> Add Stop
            </button>
          </div>
        </div>

        {/* Inline Add Stop Form */}
        {showAddForm && (
          <form onSubmit={handleSubmit} className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Activity name (e.g., Sunset Point)"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#c85a32]"
              />
              <input
                type="text"
                placeholder="City / Location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#c85a32]"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select
                value={form.timeSlot}
                onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
                className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
              </select>
              <input
                type="number"
                step="0.25"
                min="0.25"
                placeholder="Hours"
                value={form.durationHours}
                onChange={(e) => setForm({ ...form, durationHours: e.target.value })}
                className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
                title="Duration in hours"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Adult $"
                value={form.adultPrice}
                onChange={(e) => setForm({ ...form, adultPrice: e.target.value })}
                className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
                title="Adult ticket price"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Youth $"
                value={form.youthPrice}
                onChange={(e) => setForm({ ...form, youthPrice: e.target.value })}
                className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
                title="Youth ticket price"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Notes (hours, reservation tip...)"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs bg-white"
              />
              <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">
                Save
              </button>
            </div>
          </form>
        )}

        {/* Activity Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredActivities.map((act) => {
            const cost = getActivityCost(act, passType);
            const noPassCost = getActivityCost(act, 'none');
            const passApplied = passType !== 'none' && act.coveredByATB && cost < noPassCost;
            return (
              <div
                key={act.id}
                onClick={() => onToggleActivity(act.id)}
                className={`cursor-pointer rounded-xl border p-3.5 transition flex flex-col justify-between gap-2 ${
                  act.active
                    ? 'border-[#c85a32] bg-[#fffcfa] shadow-xs'
                    : 'border-stone-200 bg-stone-50/70 opacity-75 hover:opacity-100'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                        act.category === 'free' ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-900'
                      }`}>
                        {act.category}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-slate-600">
                        {act.timeSlot} · {act.durationHours}h
                      </span>
                      {passApplied && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                          ATB Pass
                        </span>
                      )}
                    </div>
                    {act.active ? (
                      <CheckCircle2 className="w-5 h-5 text-[#c85a32] shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-stone-300 shrink-0" />
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1.5">{act.name}</h4>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{act.note}</p>
                </div>

                <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">{act.priceNote}</div>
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
                  {act.custom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteActivity(act.id);
                      }}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      title="Remove custom stop"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

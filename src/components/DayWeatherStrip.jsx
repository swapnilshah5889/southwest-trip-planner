import React, { useState } from 'react';
import { RefreshCw, Sunrise, Sunset, Wind, Droplets, Sparkles, CloudSun } from 'lucide-react';
import { formatMinutes } from '../utils/routeHelpers';
import { getEveningStargazingSummary } from '../utils/weather';

function formatHourShort(h) {
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return h > 12 ? `${h - 12}p` : `${h}a`;
}

export default function DayWeatherStrip({
  dayWeather,
  scheduledStops = [],
  loading = false,
  scenario = 'live',
  onChangeScenario,
  onRefresh,
}) {
  const [selectedHour, setSelectedHour] = useState(null);

  if (!dayWeather || !dayWeather.hourly) return null;

  const stargaze = getEveningStargazingSummary(dayWeather);
  const visibleHours = dayWeather.hourly.filter((h) => h.hour >= 6 && h.hour <= 23);

  // Map hour -> list of active scheduled stops covering that hour
  const stopsByHour = {};
  for (const st of scheduledStops) {
    const hStart = Math.max(6, Math.floor(st.arriveMin / 60));
    const hEnd = Math.min(23, Math.max(hStart, Math.ceil(st.departMin / 60) - 1));
    for (let h = hStart; h <= hEnd; h++) {
      if (!stopsByHour[h]) stopsByHour[h] = [];
      stopsByHour[h].push(st);
    }
  }

  const activeHourObj =
    selectedHour != null
      ? visibleHours.find((h) => h.hour === selectedHour)
      : null;

  const sourceBadge =
    dayWeather.source === 'live'
      ? { text: 'Live Forecast', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
      : dayWeather.source?.startsWith('sim:')
        ? { text: 'Simulated Weather', cls: 'bg-purple-50 text-purple-800 border-purple-200' }
        : { text: 'Late-Dec Typical', cls: 'bg-stone-100 text-slate-600 border-stone-200' };

  return (
    <div className="rounded-xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 via-white to-amber-50/40 p-3.5 space-y-3">
      {/* Top Daily Summary Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white border border-sky-100 shadow-xs flex items-center justify-center text-2xl shrink-0">
            {dayWeather.icon}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-slate-900">
                {dayWeather.locationLabel}
              </span>
              <span className="text-xs font-extrabold text-[#c85a32]">
                {dayWeather.high}° / {dayWeather.low}°F
              </span>
              <span className="text-[11px] font-semibold text-slate-600">
                · {dayWeather.label}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${sourceBadge.cls}`}>
                {sourceBadge.text}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3 h-3 text-sky-600" /> {dayWeather.precipMax}% precip
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3 h-3 text-slate-500" /> {dayWeather.windMax} mph max
              </span>
              <span className="inline-flex items-center gap-1">
                <Sunrise className="w-3 h-3 text-amber-500" /> {formatMinutes(dayWeather.sunriseMin)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Sunset className="w-3 h-3 text-orange-500" /> {formatMinutes(dayWeather.sunsetMin)}
              </span>
              {stargaze && (
                <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded border text-[10px] font-bold ${stargaze.cls}`}>
                  <Sparkles className="w-2.5 h-2.5" /> Sky: {stargaze.rating} ({stargaze.detail})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Scenario Tester & Refresh */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center gap-1 rounded-lg bg-white border border-stone-200 px-2 py-1 text-[11px]">
            <CloudSun className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <select
              value={scenario}
              onChange={(e) => onChangeScenario(e.target.value)}
              aria-label="Weather mode"
              className="bg-transparent text-slate-700 font-bold focus:outline-none cursor-pointer text-[11px]"
            >
              <option value="live">Live Weather</option>
              <option value="rain">Test: Afternoon Rain</option>
              <option value="cold_wind">Test: Cold & Wind</option>
              <option value="overcast">Test: Cloudy Night</option>
            </select>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh live Open-Meteo forecast"
            className="p-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-50 text-slate-600 disabled:opacity-40 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Hour-by-Hour Strip (6 AM – 11 PM) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            Hour-by-Hour Forecast (tap an hour for details · highlighted = scheduled stops)
          </span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {visibleHours.map((h) => {
            const booked = stopsByHour[h.hour] || [];
            const isBooked = booked.length > 0;
            const isSelected = selectedHour === h.hour;
            const isWet = h.precipProb >= 40 || h.severity >= 2;

            return (
              <button
                key={h.hour}
                type="button"
                onClick={() => setSelectedHour(isSelected ? null : h.hour)}
                className={`shrink-0 w-[56px] rounded-lg border px-1.5 py-1.5 text-center transition flex flex-col items-center gap-0.5 ${
                  isSelected
                    ? 'border-sky-600 bg-sky-100/80 ring-1 ring-sky-500'
                    : isBooked
                      ? 'border-[#c85a32] bg-[#fff5f0] hover:bg-[#ffece2]'
                      : 'border-stone-200/90 bg-white/90 hover:bg-stone-50'
                }`}
              >
                <span className={`text-[10px] font-bold ${isBooked ? 'text-[#9a3412]' : 'text-slate-500'}`}>
                  {formatHourShort(h.hour)}
                </span>
                <span className="text-base leading-none">{h.icon}</span>
                <span className="text-xs font-extrabold text-slate-900">{h.temp}°</span>
                <span className={`text-[9px] font-bold ${isWet ? 'text-sky-700' : 'text-slate-400'}`}>
                  {h.precipProb > 0 ? `${h.precipProb}%` : `${h.wind}m`}
                </span>
                <div className="h-1.5 flex items-center justify-center gap-0.5">
                  {booked.slice(0, 3).map((st, idx) => (
                    <span
                      key={idx}
                      className="w-1.5 h-1.5 rounded-full bg-[#c85a32]"
                      title={st.act.name}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Hour Detail Drawer */}
      {activeHourObj && (
        <div className="rounded-lg bg-white border border-sky-200 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-extrabold text-slate-900">
              {activeHourObj.icon} {formatMinutes(activeHourObj.hour * 60)}: {activeHourObj.temp}°F ({activeHourObj.label})
            </span>
            <span className="text-slate-600">Feels like {activeHourObj.feelsLike}°F</span>
            <span className="text-slate-600">Precip {activeHourObj.precipProb}%</span>
            <span className="text-slate-600">Wind {activeHourObj.wind} mph</span>
            <span className="text-slate-600">Clouds {activeHourObj.cloud}%</span>
          </div>
          {(stopsByHour[activeHourObj.hour] || []).length > 0 && (
            <div className="text-[11px] font-bold text-[#9a3412] shrink-0">
              Scheduled: {(stopsByHour[activeHourObj.hour] || []).map((s) => s.act.name).join(', ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

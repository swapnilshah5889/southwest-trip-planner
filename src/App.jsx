import React, { useState, useMemo, useEffect } from 'react';
import initialTripData from './data/tripData.json';
import { computeTripBudget, formatMoney, getActivityCost } from './utils/budget';
import { simulateDaySchedule, findOptimalOrder, parseTimeToMinutes, formatMinutes } from './utils/routeHelpers';
import {
  getInitialWeatherMap,
  fetchTripWeather,
  applyWeatherScenario,
  evaluateActivityWeather,
} from './utils/weather';
import HeaderBar from './components/HeaderBar';
import DaySelector from './components/DaySelector';
import DayRoutePlanner from './components/DayRoutePlanner';
import DayEvents from './components/DayEvents';
import AdventureMenu from './components/AdventureMenu';
import BudgetSidebar from './components/BudgetSidebar';
import JsonDataModal from './components/JsonDataModal';
import ActivityMediaModal from './components/ActivityMediaModal';
import RouteMap from './components/RouteMap';

const DEFAULT_SETTINGS = {
  passType: 'us',
  lodgingRate: 160,
  foodRate: 120,
  mpg: 26,
  gasPrice: 3.35,
  miscCost: 60,
};

export default function App() {
  const [tripData, setTripData] = useState(initialTripData);
  const [selectedDay, setSelectedDay] = useState(1);
  const [settings, setSettings] = useState(initialTripData.meta?.defaultSettings || DEFAULT_SETTINGS);
  const [departureTimes, setDepartureTimes] = useState({});
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [mediaModal, setMediaModal] = useState({ id: null, tab: 'overview' });
  const [toast, setToast] = useState('');

  // Live Open-Meteo hourly & daily weather (initialized immediately with Late-Dec baseline)
  const [weatherByDay, setWeatherByDay] = useState(() => getInitialWeatherMap(initialTripData.days));
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherScenario, setWeatherScenario] = useState('live');

  useEffect(() => {
    let cancelled = false;
    setWeatherLoading(true);
    fetchTripWeather(tripData.days, false)
      .then((map) => {
        if (!cancelled && map) setWeatherByDay(map);
      })
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  function handleRefreshWeather() {
    setWeatherLoading(true);
    fetchTripWeather(tripData.days, true)
      .then((map) => {
        if (map) {
          setWeatherByDay(map);
          setWeatherScenario('live');
          const liveCount = Object.values(map).filter((w) => w.source === 'live').length;
          notify(liveCount > 0 ? `Updated live weather for ${liveCount} trip days!` : 'Loaded Late-Dec climate forecast.');
        }
      })
      .finally(() => setWeatherLoading(false));
  }

  const effectiveWeatherByDay = useMemo(() => {
    const out = {};
    for (const d of tripData.days) {
      out[d.day] = applyWeatherScenario(weatherByDay[d.day], weatherScenario);
    }
    return out;
  }, [tripData.days, weatherByDay, weatherScenario]);

  const budget = useMemo(
    () => computeTripBudget(tripData.days, tripData.activities, settings),
    [tripData.days, tripData.activities, settings]
  );

  const currentDay = tripData.days.find((d) => d.day === selectedDay) || tripData.days[0];
  const currentDayActivities = tripData.activities.filter((a) => a.day === currentDay.day);
  const currentDayWeather = effectiveWeatherByDay[currentDay.day];
  const activeMediaActivity = mediaModal.id
    ? tripData.activities.find((a) => a.id === mediaModal.id)
    : null;

  const activeMediaWeatherEval = useMemo(() => {
    if (!activeMediaActivity) return null;
    const actDay = tripData.days.find((d) => d.day === activeMediaActivity.day) || currentDay;
    const w = effectiveWeatherByDay[actDay.day];
    if (!w) return null;
    const activeForDay = tripData.activities
      .filter((a) => a.day === actDay.day && a.active)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const sim = simulateDaySchedule(actDay, activeForDay, departureTimes[actDay.day] || actDay.defaultDeparture);
    const scheduled = sim.stops.find((s) => s.act.id === activeMediaActivity.id);
    return evaluateActivityWeather(
      activeMediaActivity,
      w,
      scheduled ? scheduled.arriveMin : activeMediaActivity.bestStart,
      scheduled ? scheduled.departMin : undefined
    );
  }, [activeMediaActivity, tripData.days, tripData.activities, effectiveWeatherByDay, departureTimes, currentDay]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  }

  function handleToggleActivity(id) {
    setTripData((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (a.id === id ? { ...a, active: !a.active } : a)),
    }));
  }

  function handleReorderActivity(dayNum, actId, delta) {
    setTripData((prev) => {
      const dayActive = prev.activities
        .filter((a) => a.day === dayNum && a.active)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      const idx = dayActive.findIndex((a) => a.id === actId);
      const swapIdx = idx + delta;
      if (idx < 0 || swapIdx < 0 || swapIdx >= dayActive.length) return prev;
      const reordered = [...dayActive];
      [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
      const orderMap = {};
      reordered.forEach((item, i) => { orderMap[item.id] = i + 1; });
      return {
        ...prev,
        activities: prev.activities.map((a) => (orderMap[a.id] ? { ...a, order: orderMap[a.id] } : a)),
      };
    });
  }

  function handleOptimizeDay(dayNum, autoEarlier = false) {
    const d = tripData.days.find((x) => x.day === dayNum);
    if (!d) return;
    const active = tripData.activities
      .filter((a) => a.day === dayNum && a.active)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    if (active.length === 0) {
      notify('Select at least 1 stop to optimize.');
      return;
    }
    const dep = departureTimes[dayNum] || d.defaultDeparture || '08:00';
    const before = simulateDaySchedule(d, active, dep);
    let best = findOptimalOrder(d, active, dep);
    let newDep = dep;

    if (autoEarlier && best.sim.hardConflicts.length > 0) {
      for (const tryDep of ['07:30', '07:00', '06:30', '06:00']) {
        if (parseTimeToMinutes(tryDep) < parseTimeToMinutes(dep)) {
          const cand = findOptimalOrder(d, active, tryDep);
          if (cand.sim.score < best.sim.score) {
            best = cand;
            newDep = tryDep;
            if (cand.sim.hardConflicts.length === 0) break;
          }
        }
      }
      if (newDep !== dep) {
        setDepartureTimes((prev) => ({ ...prev, [dayNum]: newDep }));
      }
    }

    const orderMap = {};
    best.order.forEach((item, idx) => { orderMap[item.id] = idx + 1; });
    setTripData((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (orderMap[a.id] ? { ...a, order: orderMap[a.id] } : a)),
    }));

    const savedDrive = Math.max(0, before.totalDriveMins - best.sim.totalDriveMins);
    const fixedConflicts = Math.max(0, before.hardConflicts.length - best.sim.hardConflicts.length);
    let msg = `Optimized Day ${dayNum} route`;
    if (fixedConflicts > 0) msg += ` · resolved ${fixedConflicts} conflict${fixedConflicts > 1 ? 's' : ''}`;
    if (savedDrive >= 5) msg += ` · saved ${savedDrive}m drive`;
    if (newDep !== dep) msg += ` · start moved to ${formatMinutes(parseTimeToMinutes(newDep))}`;
    if (fixedConflicts === 0 && savedDrive < 5 && newDep === dep) msg = `Day ${dayNum} is already in its most optimized order!`;
    notify(msg);
  }

  function handleAddActivity(newAct) {
    setTripData((prev) => ({
      ...prev,
      activities: [...prev.activities, newAct],
    }));
    notify(`Added "${newAct.name}" to Day ${newAct.day}`);
  }

  function handleDeleteActivity(id) {
    setTripData((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== id),
    }));
    notify('Custom stop removed');
  }

  function handleAddReel(actId, url) {
    setTripData((prev) => ({
      ...prev,
      activities: prev.activities.map((a) =>
        a.id === actId ? { ...a, instagramReels: [...(a.instagramReels || []), url] } : a
      ),
    }));
    notify('Embedded & saved Instagram Reel!');
  }

  function handleRemoveReel(actId, idx) {
    setTripData((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => {
        if (a.id !== actId) return a;
        const next = [...(a.instagramReels || [])];
        next.splice(idx, 1);
        return { ...a, instagramReels: next };
      }),
    }));
  }

  function handleCopySplit() {
    const activeLines = tripData.activities
      .filter((a) => a.active)
      .map((a) => `- Day ${a.day}: ${a.name} (${formatMoney(getActivityCost(a, settings.passType), 2)})`)
      .join('\n');
    const summary = [
      `${tripData.meta.title} (${tripData.meta.dateRangeLabel || "Dec 24 – Jan 2"})`,
      `Total Trip: ${formatMoney(budget.grandTotal, 2)} | Per Share (÷3): ${formatMoney(budget.perShare, 2)}`,
      `Hotels (${budget.paidHotelNights} paid nights${budget.bookedNights ? `, ${budget.bookedNights} booked at ${formatMoney(budget.bookedLodging, 2)}` : ''} + ${tripData.meta.freePhoenixNights} free in Phoenix): ${formatMoney(budget.lodgingTotal, 2)}`,
      `Food: ${formatMoney(budget.foodTotal)} | Fuel: ${formatMoney(budget.fuelTotal)} | Activities + Pass: ${formatMoney(budget.activitiesCost + budget.passCost, 2)}`,
      '',
      'Selected Stops:',
      activeLines,
    ].join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(summary).then(() => notify('Copied 3-way split summary!'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = summary;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); notify('Copied 3-way split summary!'); } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf7f2] text-slate-900">
      <HeaderBar
        meta={tripData.meta}
        budget={budget}
        onOpenJson={() => setShowJsonModal(true)}
        days={tripData.days}
        selectedDay={selectedDay}
        onSelectDay={setSelectedDay}
        weatherByDay={effectiveWeatherByDay}
      />

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 md:py-5 space-y-4 md:space-y-5">
        <div className="hidden md:block">
        <DaySelector
          days={tripData.days}
          activities={tripData.activities}
          selectedDay={selectedDay}
          passType={settings.passType}
          departureTimes={departureTimes}
          weatherByDay={effectiveWeatherByDay}
          onSelectDay={setSelectedDay}
        />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            <RouteMap days={tripData.days} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
            <DayRoutePlanner
              dayObj={currentDay}
              dayActivities={currentDayActivities}
              scenicDrives={(tripData.scenicDrives || []).filter((s) => s.day === currentDay.day)}
              dayWeather={currentDayWeather}
              weatherLoading={weatherLoading}
              weatherScenario={weatherScenario}
              onChangeWeatherScenario={setWeatherScenario}
              onRefreshWeather={handleRefreshWeather}
              passType={settings.passType}
              departureTime={departureTimes[currentDay.day]}
              onChangeDeparture={(dayNum, time) => setDepartureTimes((prev) => ({ ...prev, [dayNum]: time }))}
              onToggleActivity={handleToggleActivity}
              onReorderActivity={handleReorderActivity}
              onOptimizeDay={handleOptimizeDay}
              onAddActivity={handleAddActivity}
              onDeleteActivity={handleDeleteActivity}
              onOpenMedia={(id, tab) => setMediaModal({ id, tab })}
            />
            <DayEvents events={tripData.events || []} dayObj={currentDay} allDays={tripData.days} />
            <AdventureMenu
              adventures={tripData.adventures || []}
              kinds={tripData.adventureKinds || {}}
              moon={tripData.moon || []}
              dayObj={currentDay}
              dayActivities={currentDayActivities}
              onAddActivity={handleAddActivity}
              onSelectDay={setSelectedDay}
            />
          </div>
          <div className="hidden md:block lg:col-span-4">
            <BudgetSidebar
              budget={budget}
              settings={settings}
              onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
              onCopySplit={handleCopySplit}
            />
          </div>
        </div>
      </main>

      {activeMediaActivity && (
        <ActivityMediaModal
          activity={activeMediaActivity}
          weatherEval={activeMediaWeatherEval}
          initialTab={mediaModal.tab}
          passType={settings.passType}
          onToggleActive={handleToggleActivity}
          onAddReel={handleAddReel}
          onRemoveReel={handleRemoveReel}
          onClose={() => setMediaModal({ id: null, tab: 'overview' })}
        />
      )}

      {showJsonModal && (
        <JsonDataModal
          tripState={tripData}
          onApplyJson={(next) => { setTripData(next); notify('Updated trip from JSON!'); }}
          onClose={() => setShowJsonModal(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

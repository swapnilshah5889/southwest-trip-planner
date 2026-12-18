import React, { useState, useMemo } from 'react';
import initialTripData from './data/tripData.json';
import { computeTripBudget, formatMoney, getActivityCost } from './utils/budget';
import HeaderBar from './components/HeaderBar';
import DaySelector from './components/DaySelector';
import DayRoutePlanner from './components/DayRoutePlanner';
import BudgetSidebar from './components/BudgetSidebar';
import JsonDataModal from './components/JsonDataModal';

const FALLBACK_SETTINGS = {
  passType: 'us',
  lodgingRate: 150,
  foodRate: 120,
  mpg: 28,
  gasPrice: 3.0,
  miscCost: 100,
};

export default function App() {
  const [tripData, setTripData] = useState(initialTripData);
  const [selectedDay, setSelectedDay] = useState(1);
  const [settings, setSettings] = useState({
    ...FALLBACK_SETTINGS,
    ...(initialTripData.meta?.defaultSettings || {}),
  });
  const [departureTimes, setDepartureTimes] = useState({});
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [toast, setToast] = useState('');

  const budget = useMemo(
    () => computeTripBudget(tripData.days, tripData.activities, settings),
    [tripData.days, tripData.activities, settings]
  );

  const currentDay = tripData.days.find((d) => d.day === selectedDay) || tripData.days[0];
  const currentDayActivities = tripData.activities.filter((a) => a.day === currentDay.day);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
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

  function handleCopySplit() {
    const activeLines = tripData.activities
      .filter((a) => a.active)
      .map((a) => `- Day ${a.day}: ${a.name} (${formatMoney(getActivityCost(a, settings.passType), 2)})`)
      .join('\n');
    const summary = [
      `${tripData.meta.title} (Dec 24 – Jan 1)`,
      `Total Trip: ${formatMoney(budget.grandTotal, 2)} | Per Share (÷3): ${formatMoney(budget.perShare, 2)}`,
      `Hotels (${budget.paidHotelNights} paid nights + 5 free in Phoenix): ${formatMoney(budget.lodgingTotal)}`,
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
      <HeaderBar meta={tripData.meta} budget={budget} onOpenJson={() => setShowJsonModal(true)} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        <DaySelector
          days={tripData.days}
          activities={tripData.activities}
          selectedDay={selectedDay}
          passType={settings.passType}
          onSelectDay={setSelectedDay}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <DayRoutePlanner
              dayObj={currentDay}
              dayActivities={currentDayActivities}
              passType={settings.passType}
              departureTime={departureTimes[currentDay.day]}
              onChangeDeparture={(dayNum, time) => setDepartureTimes((prev) => ({ ...prev, [dayNum]: time }))}
              onToggleActivity={handleToggleActivity}
              onReorderActivity={handleReorderActivity}
              onAddActivity={handleAddActivity}
              onDeleteActivity={handleDeleteActivity}
            />
          </div>
          <div className="lg:col-span-4">
            <BudgetSidebar
              budget={budget}
              settings={settings}
              onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
              onCopySplit={handleCopySplit}
            />
          </div>
        </div>
      </main>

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

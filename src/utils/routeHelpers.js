export function parseTimeToMinutes(timeStr = '08:00') {
  const [h, m] = timeStr.split(':').map(Number);
  return (isNaN(h) ? 8 : h) * 60 + (isNaN(m) ? 0 : m);
}

export function formatMinutes(totalMin) {
  const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function buildDaySchedule(dayObj, activeActivities, departureTime) {
  const ordered = [...activeActivities].sort((a, b) => (a.order || 0) - (b.order || 0));
  const startMin = parseTimeToMinutes(departureTime || dayObj.defaultDeparture || '08:00');
  const driveTotalMin = Math.round((dayObj.driveHours || 0) * 60);
  const legCount = Math.max(1, ordered.length + 1);
  const avgLegMin = Math.round(driveTotalMin / legCount);

  let cursor = startMin;
  const blocks = [
    {
      type: 'departure',
      time: formatMinutes(cursor),
      label: `Depart ${dayObj.origin}`,
      sub: dayObj.routeCorridor,
    },
  ];

  ordered.forEach((act, idx) => {
    cursor += avgLegMin;
    const arriveTime = formatMinutes(cursor);
    const durMin = Math.round((act.durationHours || 1) * 60);
    cursor += durMin;
    blocks.push({
      type: 'stop',
      id: act.id,
      index: idx,
      totalStops: ordered.length,
      time: `${arriveTime} – ${formatMinutes(cursor)}`,
      activity: act,
      legDriveLabel: avgLegMin > 0 ? `~${avgLegMin} min drive` : 'Local',
    });
  });

  cursor += avgLegMin;
  blocks.push({
    type: 'arrival',
    time: formatMinutes(cursor),
    label: `Arrive ${dayObj.overnight}`,
    sub: dayObj.lodgingType === 'friend'
      ? "Friend's Place ($0 lodging)"
      : dayObj.lodgingType === 'hotel'
        ? 'Paid Hotel Night'
        : 'Welcome Home!',
  });

  const totalActivityHours = ordered.reduce((s, a) => s + (a.durationHours || 0), 0);
  const totalDayHours = (dayObj.driveHours || 0) + totalActivityHours;
  let pace = { label: 'Relaxed Pace', tone: 'emerald' };
  if (totalDayHours > 12.5) pace = { label: 'Packed Day — Start Early', tone: 'rose' };
  else if (totalDayHours > 9.5) pace = { label: 'Full Day', tone: 'amber' };

  return { blocks, totalActivityHours, totalDayHours, estimatedEnd: formatMinutes(cursor), pace };
}

export function buildGoogleMapsRouteUrl(dayObj, activeActivities) {
  const ordered = [...activeActivities].sort((a, b) => (a.order || 0) - (b.order || 0));
  const origin = encodeURIComponent(dayObj.origin);
  const dest = encodeURIComponent(dayObj.destination.replace(' (Round Trip)', ''));
  const waypoints = ordered
    .map((a) => a.mapsQuery || `${a.name}, ${a.location}`)
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('|');
  const base = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`;
  return waypoints ? `${base}&waypoints=${waypoints}` : base;
}

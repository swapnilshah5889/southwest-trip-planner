export function parseTimeToMinutes(timeStr = '08:00') {
  const [h, m] = (timeStr || '08:00').split(':').map(Number);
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

export function extractInstagramEmbedUrl(rawUrl = '') {
  const match = rawUrl.match(/instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (!match) return null;
  const type = match[1].toLowerCase() === 'reels' ? 'reel' : match[1].toLowerCase();
  return `https://www.instagram.com/${type}/${match[2]}/embed/`;
}

export function haversineMiles(c1, c2) {
  if (!c1 || !c2 || c1.length < 2 || c2.length < 2) return 0;
  const toRad = (x) => (x * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(c2[0] - c1[0]);
  const dLon = toRad(c2[1] - c1[1]);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(c1[0])) * Math.cos(toRad(c2[0])) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateDriveLeg(c1, c2) {
  const air = haversineMiles(c1, c2);
  if (air < 0.25) return { miles: 0, mins: 0 };
  const roadFactor = air > 60 ? 1.18 : 1.24;
  const miles = Math.round(air * roadFactor);
  const speedMph = miles > 45 ? 62 : miles > 15 ? 44 : 26;
  const mins = Math.max(8, Math.round((miles / speedMph) * 60));
  return { miles, mins };
}

export function simulateDaySchedule(dayObj, orderedActs, departureTime) {
  const startMin = parseTimeToMinutes(departureTime || dayObj.defaultDeparture || '08:00');
  const maxWrap = dayObj.maxWrapMin || 21 * 60 + 30;
  const originC = dayObj.originCoords || dayObj.startCoords || dayObj.coords;
  const destC = dayObj.destCoords || dayObj.coords;

  let cursor = startMin;
  let prevC = originC;
  let totalDriveMins = 0;
  let totalDriveMiles = 0;
  let totalWaitMins = 0;
  let totalActMins = 0;
  const hardConflicts = [];
  const warnings = [];
  let score = 0;
  const stops = [];

  for (let i = 0; i < orderedActs.length; i++) {
    const act = orderedActs[i];
    const actC = act.coords || destC;
    const leg = estimateDriveLeg(prevC, actC);
    totalDriveMins += leg.mins;
    totalDriveMiles += leg.miles;
    cursor += leg.mins;

    const openMin = act.openMin != null ? act.openMin : 0;
    const closeMin = act.closeMin != null ? act.closeMin : 1440;
    const lastEntry = act.lastEntryMin != null ? act.lastEntryMin : closeMin;
    const bestStart = act.bestStart != null ? act.bestStart : openMin;
    const bestEnd = act.bestEnd != null ? act.bestEnd : closeMin;
    const durMins = Math.round((act.durationHours || 1) * 60);

    let waitMins = 0;
    let status = 'ok';
    let statusMsg = 'Optimal window';

    if (Array.isArray(act.closedDates) && dayObj.dateISO && act.closedDates.includes(dayObj.dateISO)) {
      status = 'conflict';
      statusMsg = `Closed on ${dayObj.shortDate}`;
      hardConflicts.push(`${act.name} is closed on ${dayObj.dateLabel}.`);
      score += 20000;
    }

    if (cursor < openMin) {
      waitMins = openMin - cursor;
      totalWaitMins += waitMins;
      cursor = openMin;
      if (status === 'ok' && waitMins >= 20) {
        status = 'warn';
        statusMsg = `Wait ${waitMins}m (opens ${formatMinutes(openMin)})`;
        warnings.push(`Arrive at ${act.name} ${waitMins} min before ${formatMinutes(openMin)} opening.`);
      }
      score += waitMins * 14;
    }

    const arriveMin = cursor;
    const departMin = arriveMin + durMins;
    totalActMins += durMins;

    if (arriveMin > lastEntry && status !== 'conflict') {
      status = 'conflict';
      statusMsg = `Arrives ${formatMinutes(arriveMin)} (past ${formatMinutes(lastEntry)} cutoff)`;
      hardConflicts.push(`${act.name}: arrives at ${formatMinutes(arriveMin)}, past its ${formatMinutes(lastEntry)} cutoff.`);
      score += 15000 + (arriveMin - lastEntry) * 50;
    } else if (departMin > closeMin && status !== 'conflict') {
      const over = departMin - closeMin;
      status = over > 15 ? 'conflict' : 'warn';
      statusMsg = `Runs past ${formatMinutes(closeMin)} close`;
      if (over > 15) {
        hardConflicts.push(`${act.name}: finishes at ${formatMinutes(departMin)}, ${over} min after ${formatMinutes(closeMin)} closing.`);
        score += 12000 + over * 40;
      } else {
        warnings.push(`${act.name}: tight near ${formatMinutes(closeMin)} closing.`);
        score += 800 + over * 20;
      }
    }

    const midVisit = arriveMin + durMins / 2;
    let offBest = 0;
    if (midVisit < bestStart) offBest = bestStart - midVisit;
    else if (midVisit > bestEnd) offBest = midVisit - bestEnd;
    if (offBest > 45 && status === 'ok') {
      status = 'warn';
      statusMsg = `Best: ${act.bestWindowLabel || `${formatMinutes(bestStart)}–${formatMinutes(bestEnd)}`}`;
      warnings.push(`${act.name} is scheduled off-peak (best: ${act.bestWindowLabel || `${formatMinutes(bestStart)}–${formatMinutes(bestEnd)}`}).`);
    }
    score += offBest * 1.8;

    stops.push({ act, legMiles: leg.miles, legMins: leg.mins, waitMins, arriveMin, departMin, status, statusMsg });
    cursor = departMin;
    prevC = actC;
  }

  const finalLeg = estimateDriveLeg(prevC, destC);
  totalDriveMins += finalLeg.mins;
  totalDriveMiles += finalLeg.miles;
  cursor += finalLeg.mins;
  const wrapMin = cursor;

  score += totalDriveMins * 2.2;

  if (wrapMin > maxWrap) {
    const lateBy = wrapMin - maxWrap;
    hardConflicts.push(`Day wraps up at ${formatMinutes(wrapMin)} (${(lateBy / 60).toFixed(1)}h past recommended ${formatMinutes(maxWrap)} finish).`);
    score += 9000 + lateBy * 35;
  } else if (wrapMin > maxWrap - 45) {
    warnings.push(`Tight finish at ${formatMinutes(wrapMin)}—consider starting 30 min earlier.`);
    score += 400;
  }

  const totalDayHrs = (wrapMin - startMin) / 60;
  if (totalDayHrs > 14) {
    hardConflicts.push(`Total day spans ${totalDayHrs.toFixed(1)} hrs (over 14h road-trip safety limit).`);
    score += 10000;
  }

  const level = hardConflicts.length > 0 ? 'conflict' : warnings.length > 0 ? 'warn' : 'ok';
  return {
    startMin,
    wrapMin,
    finalLeg,
    totalDriveMins,
    totalDriveMiles,
    totalWaitMins,
    totalActMins,
    totalDayHrs,
    stops,
    hardConflicts,
    warnings,
    score,
    level,
  };
}

function permute(arr) {
  if (arr.length <= 1) return [arr];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = permute(arr.slice(0, i).concat(arr.slice(i + 1)));
    for (const r of rest) out.push([arr[i], ...r]);
  }
  return out;
}

export function findOptimalOrder(dayObj, acts, departureTime) {
  if (acts.length <= 1) return { order: [...acts], sim: simulateDaySchedule(dayObj, acts, departureTime) };
  if (acts.length <= 6) {
    const perms = permute(acts);
    let bestOrder = perms[0];
    let bestSim = simulateDaySchedule(dayObj, bestOrder, departureTime);
    for (let i = 1; i < perms.length; i++) {
      const sim = simulateDaySchedule(dayObj, perms[i], departureTime);
      if (sim.score < bestSim.score) {
        bestSim = sim;
        bestOrder = perms[i];
      }
    }
    return { order: bestOrder, sim: bestSim };
  }
  let bestOrder = [...acts].sort((a, b) => (a.bestStart || 0) - (b.bestStart || 0));
  let bestSim = simulateDaySchedule(dayObj, bestOrder, departureTime);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < bestOrder.length - 1; i++) {
      for (let j = i + 1; j < bestOrder.length; j++) {
        const cand = [...bestOrder];
        [cand[i], cand[j]] = [cand[j], cand[i]];
        const sim = simulateDaySchedule(dayObj, cand, departureTime);
        if (sim.score < bestSim.score) {
          bestSim = sim;
          bestOrder = cand;
          improved = true;
        }
      }
    }
  }
  return { order: bestOrder, sim: bestSim };
}

export function checkCandidateFeasibility(dayObj, candidateAct, currentActive, departureTime) {
  if (Array.isArray(candidateAct.closedDates) && dayObj.dateISO && candidateAct.closedDates.includes(dayObj.dateISO)) {
    return { status: 'conflict', label: `Closed ${dayObj.shortDate}`, reason: `Closed on ${dayObj.dateLabel}.` };
  }
  const bucket = candidateAct.active ? currentActive : [...currentActive, candidateAct];
  const currentSim = simulateDaySchedule(dayObj, currentActive, departureTime);
  const opt = findOptimalOrder(dayObj, bucket, departureTime);
  const addedMins = Math.max(
    0,
    Math.round(opt.sim.totalDriveMins - currentSim.totalDriveMins + (candidateAct.active ? 0 : (candidateAct.durationHours || 1) * 60))
  );
  if (opt.sim.hardConflicts.length > 0) {
    return { status: 'conflict', label: 'Time Conflict', reason: opt.sim.hardConflicts[0] };
  }
  if (opt.sim.warnings.length > 0 || opt.sim.totalDayHrs > 11.5) {
    return {
      status: 'warn',
      label: addedMins > 90 ? `Tight (+${(addedMins / 60).toFixed(1)}h)` : 'Tight Fit',
      reason: opt.sim.warnings[0] || `Full ${opt.sim.totalDayHrs.toFixed(1)}h day.`,
    };
  }
  return { status: 'ok', label: 'Fits Day', reason: 'Fits cleanly with open hours & drive time.' };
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

// Real photo for a stop (downloaded into /public/media/stops), falling back
// to the older shared regional image if a stop has none.
export function getActivityPhotoSrc(act) {
  return act.photo ? `/media/stops/${act.photo}` : `/media/${act.photoKey || 'westtexas'}.jpg`;
}

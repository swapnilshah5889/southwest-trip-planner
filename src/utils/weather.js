// Hour-by-hour & daily weather intelligence via Open-Meteo (free, no API key)
// with an elevation-accurate Late-December Southwest climate fallback and
// per-activity suitability advisor.

import { formatMinutes } from './routeHelpers';

const CACHE_KEY = 'sw_trip_weather_cache_v1';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

// WMO Weather Interpretation Codes
export function decodeWmoCode(code = 0, isNight = false) {
  const c = Number(code) || 0;
  if (c === 0) return { label: isNight ? 'Clear Night' : 'Sunny', short: isNight ? 'Clear' : 'Sunny', icon: isNight ? '🌙' : '☀️', severity: 0 };
  if (c === 1) return { label: isNight ? 'Mostly Clear' : 'Mostly Sunny', short: 'Mostly Clear', icon: isNight ? '🌙' : '🌤️', severity: 0 };
  if (c === 2) return { label: 'Partly Cloudy', short: 'Partly Cloudy', icon: isNight ? '☁️' : '⛅', severity: 0 };
  if (c === 3) return { label: 'Overcast', short: 'Overcast', icon: '☁️', severity: 1 };
  if (c === 45 || c === 48) return { label: 'Foggy', short: 'Fog', icon: '🌫️', severity: 1 };
  if ([51, 53, 55, 56, 57].includes(c)) return { label: 'Light Drizzle', short: 'Drizzle', icon: '🌦️', severity: 2 };
  if ([61, 63, 80, 81].includes(c)) return { label: 'Rain Showers', short: 'Rain', icon: '🌧️', severity: 3 };
  if ([65, 66, 67, 82].includes(c)) return { label: 'Heavy Rain', short: 'Heavy Rain', icon: '🌧️', severity: 4 };
  if ([71, 73, 75, 77, 85, 86].includes(c)) return { label: 'Snow / Flurries', short: 'Snow', icon: '❄️', severity: 4 };
  if ([95, 96, 99].includes(c)) return { label: 'Thunderstorm', short: 'Storm', icon: '⛈️', severity: 5 };
  return { label: 'Clear', short: 'Clear', icon: isNight ? '🌙' : '☀️', severity: 0 };
}

// Late-December historical climate baselines by day (realistic Southwest elevation curves)
const CLIMATE_BASELINES = {
  1: { city: 'Santa Fe, NM', low: 22, high: 43, windMax: 11, precipMax: 15, cloudAvg: 25, sunriseMin: 435, sunsetMin: 1020, wmo: 1 },
  2: { city: 'Albuquerque → Phoenix', low: 36, high: 61, windMax: 10, precipMax: 10, cloudAvg: 20, sunriseMin: 445, sunsetMin: 1045, wmo: 1 },
  3: { city: 'Phoenix / Scottsdale, AZ', low: 45, high: 67, windMax: 7, precipMax: 10, cloudAvg: 15, sunriseMin: 451, sunsetMin: 1048, wmo: 0 },
  4: { city: 'Sedona / Flagstaff, AZ', low: 31, high: 55, windMax: 10, precipMax: 15, cloudAvg: 18, sunriseMin: 454, sunsetMin: 1044, wmo: 1 },
  5: { city: 'Phoenix, AZ', low: 46, high: 68, windMax: 6, precipMax: 10, cloudAvg: 15, sunriseMin: 452, sunsetMin: 1050, wmo: 0 },
  6: { city: 'Phoenix / Scottsdale, AZ', low: 45, high: 67, windMax: 8, precipMax: 10, cloudAvg: 20, sunriseMin: 452, sunsetMin: 1051, wmo: 1 },
  7: { city: 'Tucson → White Sands, NM', low: 30, high: 57, windMax: 13, precipMax: 10, cloudAvg: 20, sunriseMin: 425, sunsetMin: 1033, wmo: 1 },
  8: { city: 'Carlsbad / Guadalupe, NM', low: 33, high: 58, windMax: 15, precipMax: 10, cloudAvg: 22, sunriseMin: 420, sunsetMin: 1027, wmo: 1 },
  9: { city: 'West Texas → Dallas, TX', low: 38, high: 59, windMax: 12, precipMax: 15, cloudAvg: 30, sunriseMin: 450, sunsetMin: 1053, wmo: 2 },
};

function buildFallbackDayWeather(dayObj) {
  const base = CLIMATE_BASELINES[dayObj.day] || CLIMATE_BASELINES[3];
  const hourly = [];
  for (let h = 0; h < 24; h++) {
    // Realistic diurnal curve: coldest at 6 AM, warmest at 3 PM (15:00)
    const phase = Math.cos(((h - 15) / 24) * 2 * Math.PI);
    const norm = (phase + 1) / 2; // 0..1
    const temp = Math.round(base.low + (base.high - base.low) * norm);
    const wind = Math.max(3, Math.round(base.windMax * (0.55 + 0.45 * norm)));
    const feelsLike = temp - (wind >= 10 && temp <= 50 ? Math.round((wind - 6) * 0.6) : 0);
    const isDay = h * 60 >= base.sunriseMin && h * 60 < base.sunsetMin;
    const cloud = Math.max(5, Math.min(95, Math.round(base.cloudAvg + (h % 5) * 3 - 5)));
    const precipProb = base.precipMax;
    const wmo = decodeWmoCode(base.wmo, !isDay);
    hourly.push({
      hour: h,
      temp,
      feelsLike,
      precipProb,
      precipIn: 0,
      wind,
      cloud,
      isDay,
      code: base.wmo,
      ...wmo,
    });
  }
  const dayWmo = decodeWmoCode(base.wmo, false);
  return {
    day: dayObj.day,
    dateISO: dayObj.dateISO,
    locationLabel: base.city,
    source: 'climate',
    high: base.high,
    low: base.low,
    precipMax: base.precipMax,
    windMax: base.windMax,
    sunriseMin: base.sunriseMin,
    sunsetMin: base.sunsetMin,
    code: base.wmo,
    ...dayWmo,
    hourly,
  };
}

function parseIsoTimeToMinutes(isoStr, fallbackMin) {
  if (!isoStr || typeof isoStr !== 'string') return fallbackMin;
  const part = isoStr.split('T')[1];
  if (!part) return fallbackMin;
  const [h, m] = part.split(':').map(Number);
  if (isNaN(h)) return fallbackMin;
  return h * 60 + (isNaN(m) ? 0 : m);
}

export function getInitialWeatherMap(days) {
  const out = {};
  for (const d of days) {
    out[d.day] = buildFallbackDayWeather(d);
  }
  return out;
}

export async function fetchTripWeather(days, forceRefresh = false) {
  // Check localStorage cache first
  if (!forceRefresh) {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
          return parsed.data;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  const results = {};
  await Promise.all(
    days.map(async (dayObj) => {
      const coords = dayObj.coords || dayObj.destCoords;
      const dateISO = dayObj.dateISO;
      const fallback = buildFallbackDayWeather(dayObj);
      if (!coords || coords.length < 2 || !dateISO) {
        results[dayObj.day] = fallback;
        return;
      }

      try {
        const [lat, lon] = coords;
        const params = new URLSearchParams({
          latitude: String(lat),
          longitude: String(lon),
          hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,cloud_cover,is_day',
          daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,wind_speed_10m_max',
          temperature_unit: 'fahrenheit',
          wind_speed_unit: 'mph',
          precipitation_unit: 'inch',
          timezone: 'auto',
          start_date: dateISO,
          end_date: dateISO,
        });
        const resp = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
        if (!resp.ok) {
          results[dayObj.day] = fallback;
          return;
        }
        const json = await resp.json();
        if (!json?.hourly?.time?.length || !json?.daily?.time?.length) {
          results[dayObj.day] = fallback;
          return;
        }

        const sunriseMin = parseIsoTimeToMinutes(json.daily.sunrise?.[0], fallback.sunriseMin);
        const sunsetMin = parseIsoTimeToMinutes(json.daily.sunset?.[0], fallback.sunsetMin);
        const hourly = json.hourly.time.map((tStr, idx) => {
          const hour = Number((tStr.split('T')[1] || '00:00').split(':')[0]) || 0;
          const isDay = json.hourly.is_day?.[idx] === 1;
          const code = json.hourly.weather_code?.[idx] ?? 0;
          const wmo = decodeWmoCode(code, !isDay);
          return {
            hour,
            temp: Math.round(json.hourly.temperature_2m?.[idx] ?? fallback.hourly[hour]?.temp ?? 50),
            feelsLike: Math.round(json.hourly.apparent_temperature?.[idx] ?? json.hourly.temperature_2m?.[idx] ?? 50),
            precipProb: Math.round(json.hourly.precipitation_probability?.[idx] ?? 0),
            precipIn: Number(json.hourly.precipitation?.[idx] ?? 0),
            wind: Math.round(json.hourly.wind_speed_10m?.[idx] ?? 0),
            cloud: Math.round(json.hourly.cloud_cover?.[idx] ?? 0),
            isDay,
            code,
            ...wmo,
          };
        });

        const dayCode = json.daily.weather_code?.[0] ?? 0;
        const dayWmo = decodeWmoCode(dayCode, false);
        results[dayObj.day] = {
          day: dayObj.day,
          dateISO,
          locationLabel: fallback.locationLabel,
          source: 'live',
          high: Math.round(json.daily.temperature_2m_max?.[0] ?? fallback.high),
          low: Math.round(json.daily.temperature_2m_min?.[0] ?? fallback.low),
          precipMax: Math.round(json.daily.precipitation_probability_max?.[0] ?? 0),
          windMax: Math.round(json.daily.wind_speed_10m_max?.[0] ?? 0),
          sunriseMin,
          sunsetMin,
          code: dayCode,
          ...dayWmo,
          hourly,
        };
      } catch {
        results[dayObj.day] = fallback;
      }
    })
  );

  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: results }));
  } catch {
    // Ignore storage errors
  }
  return results;
}

// Optional interactive "What-If" scenario overlay so travelers can test how
// events react to rain, freezing wind, or overcast skies right away.
export function applyWeatherScenario(dayWeather, scenario = 'live') {
  if (!dayWeather || !scenario || scenario === 'live') return dayWeather;

  const hourly = dayWeather.hourly.map((h) => {
    if (scenario === 'rain') {
      // Afternoon rainstorm (12 PM – 7 PM) while morning stays clearer
      const wet = h.hour >= 12 && h.hour <= 19;
      const code = wet ? 63 : 2;
      const wmo = decodeWmoCode(code, !h.isDay);
      return {
        ...h,
        temp: h.temp - (wet ? 8 : 3),
        feelsLike: h.feelsLike - (wet ? 11 : 4),
        precipProb: wet ? 80 : 15,
        precipIn: wet ? 0.14 : 0,
        wind: wet ? Math.max(h.wind, 17) : h.wind,
        cloud: wet ? 92 : 40,
        code,
        ...wmo,
      };
    }
    if (scenario === 'cold_wind') {
      const code = h.temp <= 38 ? 71 : 3;
      const wmo = decodeWmoCode(code, !h.isDay);
      const t = h.temp - 15;
      const w = Math.max(24, h.wind + 16);
      return {
        ...h,
        temp: t,
        feelsLike: t - 11,
        precipProb: h.hour >= 11 && h.hour <= 17 ? 35 : 20,
        wind: w,
        cloud: 65,
        code,
        ...wmo,
      };
    }
    if (scenario === 'overcast') {
      const code = 3;
      const wmo = decodeWmoCode(code, !h.isDay);
      return {
        ...h,
        cloud: h.hour >= 17 ? 90 : 75,
        precipProb: 25,
        code,
        ...wmo,
      };
    }
    return h;
  });

  const temps = hourly.map((h) => h.temp);
  const precipMax = Math.max(...hourly.map((h) => h.precipProb));
  const windMax = Math.max(...hourly.map((h) => h.wind));
  const mainCode = scenario === 'rain' ? 63 : scenario === 'cold_wind' ? 71 : 3;
  const dayWmo = decodeWmoCode(mainCode, false);

  return {
    ...dayWeather,
    source: `sim:${scenario}`,
    high: Math.max(...temps),
    low: Math.min(...temps),
    precipMax,
    windMax,
    code: mainCode,
    ...dayWmo,
    hourly,
  };
}

// Auto-classify custom stops that don't specify weatherProfile
export function inferWeatherProfile(act) {
  if (act.weatherProfile) return act.weatherProfile;
  const text = `${act.name || ''} ${act.description || ''} ${act.note || ''}`.toLowerCase();
  if (/stargaz|observatory|planetarium|telescope|dark sky/.test(text)) return 'stargazing';
  if (/white sands|dune|sled/.test(text)) return 'dunes';
  if (/hike|trail|peak|canyon|mountain|camelback|piestewa|lookout|summit/.test(text)) return 'hike';
  if (/museum|cavern|silo|meow wolf|taliesin|indoor|gallery|hangar/.test(text)) return 'indoor';
  return 'outdoor_scenic';
}

function summarizeWindow(hourly, startMin, endMin, sunsetMin) {
  if (!hourly || !hourly.length) return null;
  const hStart = Math.max(0, Math.min(23, Math.floor(startMin / 60)));
  const hEnd = Math.max(hStart, Math.min(23, Math.ceil(endMin / 60) - 1));
  const slice = hourly.filter((h) => h.hour >= hStart && h.hour <= hEnd);
  const pts = slice.length ? slice : [hourly[hStart] || hourly[12]];

  const avgTemp = Math.round(pts.reduce((s, p) => s + p.temp, 0) / pts.length);
  const feelsLike = Math.round(pts.reduce((s, p) => s + p.feelsLike, 0) / pts.length);
  const maxPrecipProb = Math.max(...pts.map((p) => p.precipProb));
  const maxWind = Math.max(...pts.map((p) => p.wind));
  const avgCloud = Math.round(pts.reduce((s, p) => s + p.cloud, 0) / pts.length);
  const worst = [...pts].sort((a, b) => b.severity - a.severity || b.precipProb - a.precipProb)[0];
  const isAfterSunset = startMin >= (sunsetMin || 1050) - 15;
  const crossesSunset = startMin < (sunsetMin || 1050) && endMin > (sunsetMin || 1050) + 15;

  return {
    avgTemp,
    feelsLike,
    maxPrecipProb,
    maxWind,
    avgCloud,
    icon: worst.icon,
    label: worst.label,
    short: worst.short,
    severity: worst.severity,
    isAfterSunset,
    crossesSunset,
    hStart,
    hEnd,
  };
}

function scoreWindowForProfile(profile, m, act) {
  // Lower score = better suitability. Used both for verdict and finding better hours.
  if (!m) return { status: 'go', score: 0, badge: 'Weather OK', advice: 'Conditions look manageable.' };

  const isSevereStorm = m.severity >= 4 || m.maxPrecipProb >= 65;
  const isRainy = m.severity >= 2 || m.maxPrecipProb >= 45;
  const isVeryWindy = m.maxWind >= 24;
  const isBreezy = m.maxWind >= 16;
  const isFreezing = m.feelsLike <= 32;
  const isChilly = m.feelsLike <= 44;

  // 1. INDOOR (Museums, Carlsbad Caverns underground, Meow Wolf, Titan Silo)
  if (profile === 'indoor') {
    const isUnderground = /cavern|silo|underground/i.test(`${act.name} ${act.description}`);
    if (isSevereStorm || isRainy || isFreezing || isVeryWindy) {
      return {
        status: 'indoor_bonus',
        score: 2,
        badge: 'Weather-Proof ✓',
        advice: isUnderground
          ? `Ideal right now — underground & climate-stable while it's ${m.avgTemp}°F (${m.short.toLowerCase()}) outside.`
          : `Smart indoor pick during ${m.avgTemp}°F ${m.short.toLowerCase()} (${m.maxPrecipProb}% precip) outside.`,
      };
    }
    return {
      status: 'go',
      score: 5,
      badge: 'Indoor · Anytime',
      advice: `Climate-controlled indoors (${m.avgTemp}°F ${m.short.toLowerCase()} outside) — great at this hour.`,
    };
  }

  // 2. INDOOR + OUTDOOR HYBRID (Pima Air & Space, Nuclear Museum, WSMR, Desert Museum, Meteor Crater)
  if (profile === 'indoor_outdoor') {
    if (isSevereStorm) {
      return {
        status: 'caution',
        score: 55,
        badge: 'Indoor Only',
        advice: `${m.maxPrecipProb}% ${m.short.toLowerCase()} at this hour — stick to indoor galleries/hangars; outdoor exhibits will be wet.`,
      };
    }
    if (isFreezing || isVeryWindy) {
      return {
        status: 'caution',
        score: 40,
        badge: 'Bundle Up',
        advice: `Feels like ${m.feelsLike}°F (${m.maxWind} mph wind) — dress warmly for the outdoor tarmac/park portion.`,
      };
    }
    if (isRainy) {
      return {
        status: 'caution',
        score: 35,
        badge: 'Pack Rain Jacket',
        advice: `${m.maxPrecipProb}% rain chance — indoor exhibits are unaffected, bring a jacket for outdoor sections.`,
      };
    }
    return {
      status: 'go',
      score: 6,
      badge: 'Great Now',
      advice: `${m.avgTemp}°F & ${m.short.toLowerCase()} — comfortable for both indoor galleries and outdoor displays.`,
    };
  }

  // 3. STARGAZING (Lowell Observatory, Sedona Dark-Sky Tour)
  if (profile === 'stargazing') {
    if (!m.isAfterSunset && m.hEnd < 17) {
      return {
        status: 'caution',
        score: 65,
        badge: 'Daylight Hour',
        advice: `Scheduled before dark — telescopes & night sky viewing shine after sunset.`,
      };
    }
    if (isSevereStorm || isRainy) {
      return {
        status: 'avoid',
        score: 95,
        badge: 'Skip · Wet Skies',
        advice: `${m.maxPrecipProb}% ${m.short.toLowerCase()} & ${m.avgCloud}% cloud cover — telescopes likely closed; reschedule or swap indoors.`,
      };
    }
    if (m.avgCloud >= 65) {
      return {
        status: 'avoid',
        score: 85,
        badge: `Cloudy (${m.avgCloud}%)`,
        advice: `${m.avgCloud}% cloud cover at this hour will block stars & planets — consider skipping or moving to a clearer night.`,
      };
    }
    if (m.avgCloud >= 35) {
      return {
        status: 'caution',
        score: 45,
        badge: `Mixed Skies (${m.avgCloud}%)`,
        advice: `Partly cloudy (${m.avgCloud}% clouds, ${m.avgTemp}°F) — spotty viewing between clouds; bring winter layers.`,
      };
    }
    if (isFreezing) {
      return {
        status: 'go',
        score: 18,
        badge: 'Clear · Bundle Up',
        advice: `Crystal clear skies (${m.avgCloud}% clouds) for stargazing! Feels like ${m.feelsLike}°F — wear heavy coats, hats & gloves.`,
      };
    }
    return {
      status: 'go',
      score: 4,
      badge: 'Prime Stargazing',
      advice: `Clear dark skies (${m.avgCloud}% clouds, ${m.avgTemp}°F) — ideal stargazing window.`,
    };
  }

  // 4. WHITE SANDS DUNES
  if (profile === 'dunes') {
    if (isSevereStorm || isRainy) {
      return {
        status: 'avoid',
        score: 92,
        badge: 'Skip · Wet Dunes',
        advice: `${m.maxPrecipProb}% ${m.short.toLowerCase()} — wet gypsum sand prevents sledding and cuts visibility.`,
      };
    }
    if (m.maxWind >= 22) {
      return {
        status: 'avoid',
        score: 88,
        badge: `Windy (${m.maxWind} mph)`,
        advice: `${m.maxWind} mph winds kick up blowing gypsum sand — uncomfortable for eyes & kids; try a calmer hour.`,
      };
    }
    if (m.isAfterSunset) {
      return {
        status: 'caution',
        score: 50,
        badge: 'Cold After Dark',
        advice: `Dunes cool fast after sunset (${m.avgTemp}°F, feels like ${m.feelsLike}°F) — best enjoyed 1–2 hrs before sunset.`,
      };
    }
    if (isChilly || isBreezy) {
      return {
        status: 'go',
        score: 22,
        badge: 'Good · Bring Layers',
        advice: `${m.avgTemp}°F & ${m.maxWind} mph breeze — dry sand for sledding, bring jackets & sunglasses.`,
      };
    }
    return {
      status: 'go',
      score: 5,
      badge: 'Ideal Dunes Weather',
      advice: `${m.avgTemp}°F, calm wind (${m.maxWind} mph) & dry sand — prime conditions for sledding & photos.`,
    };
  }

  // 5. HIKES & EXPOSED TRAILS (Camelback, Guadalupe, Palo Duro, Papago, South Mtn, Airport Mesa)
  if (profile === 'hike') {
    if (m.isAfterSunset) {
      return {
        status: 'avoid',
        score: 94,
        badge: 'After Dark',
        advice: `Trail scheduled after sunset — unsafe without headlamps; move earlier into daylight hours.`,
      };
    }
    if (isSevereStorm) {
      return {
        status: 'avoid',
        score: 96,
        badge: 'Skip · Slick Trail',
        advice: `${m.maxPrecipProb}% ${m.short.toLowerCase()} — slippery canyon/red rock & flash-flood risk; swap for an indoor museum.`,
      };
    }
    if (isVeryWindy) {
      return {
        status: 'avoid',
        score: 82,
        badge: `High Wind (${m.maxWind} mph)`,
        advice: `Strong ${m.maxWind} mph gusts on exposed ridges — postpone hike or pick a sheltered indoor stop.`,
      };
    }
    if (isRainy) {
      return {
        status: 'caution',
        score: 58,
        badge: 'Wet / Muddy Risk',
        advice: `${m.maxPrecipProb}% rain chance — trails may be slick; wear grippy shoes or shift to a drier hour.`,
      };
    }
    if (isFreezing) {
      return {
        status: 'caution',
        score: 48,
        badge: `Freezing (${m.feelsLike}°F)`,
        advice: `Feels like ${m.feelsLike}°F — watch for icy shaded rock; warm layers & gloves recommended.`,
      };
    }
    if (m.crossesSunset) {
      return {
        status: 'caution',
        score: 36,
        badge: 'Watch Sunset',
        advice: `${m.avgTemp}°F & ${m.short.toLowerCase()}, but hike extends past sunset — start slightly earlier or carry lights.`,
      };
    }
    return {
      status: 'go',
      score: 6,
      badge: 'Great Hike Weather',
      advice: `${m.avgTemp}°F, ${m.short.toLowerCase()} & ${m.maxWind} mph wind — ideal winter trail conditions.`,
    };
  }

  // 6. OUTDOOR SCENIC / GARDENS / WALKS / MEMORIALS (default)
  const isEveningEvent = (act.bestStart || 0) >= 1020; // e.g., Farolito Walk, Luminarias, USS Arizona dusk
  if (isSevereStorm) {
    return {
      status: 'avoid',
      score: 90,
      badge: 'Skip · Stormy',
      advice: `${m.maxPrecipProb}% ${m.short.toLowerCase()} at this hour — outdoor walk will be soggy; consider an indoor swap.`,
    };
  }
  if (isRainy) {
    return {
      status: 'caution',
      score: 55,
      badge: `Rain Risk (${m.maxPrecipProb}%)`,
      advice: `${m.maxPrecipProb}% rain chance (${m.avgTemp}°F) — bring umbrellas/rain shells or shift to a drier hour.`,
    };
  }
  if (isVeryWindy) {
    return {
      status: 'caution',
      score: 52,
      badge: `Windy (${m.maxWind} mph)`,
      advice: `Gusty ${m.maxWind} mph winds (feels like ${m.feelsLike}°F) — windbreakers recommended.`,
    };
  }
  if (isFreezing) {
    return {
      status: 'caution',
      score: 42,
      badge: `Cold (${m.feelsLike}°F)`,
      advice: isEveningEvent
        ? `Chilly evening (${m.avgTemp}°F, feels like ${m.feelsLike}°F) — doable, just bundle up with coats & warm drinks!`
        : `Feels like ${m.feelsLike}°F — dress in winter layers or shift toward warmer afternoon hours.`,
    };
  }
  if (isChilly) {
    return {
      status: 'go',
      score: 18,
      badge: 'Crisp · Layer Up',
      advice: `Crisp ${m.avgTemp}°F & ${m.short.toLowerCase()} — pleasant with a light jacket.`,
    };
  }
  return {
    status: 'go',
    score: 5,
    badge: 'Great Now',
    advice: `${m.avgTemp}°F & ${m.short.toLowerCase()} (${m.maxPrecipProb}% rain) — ideal weather for this stop.`,
  };
}

export function evaluateActivityWeather(act, dayWeather, arriveMin, departMin) {
  if (!dayWeather || !dayWeather.hourly) return null;
  const profile = inferWeatherProfile(act);
  const start = arriveMin != null ? arriveMin : (act.bestStart != null ? act.bestStart : 600);
  const durMins = Math.round((act.durationHours || 1) * 60);
  const end = departMin != null ? departMin : start + durMins;

  const metrics = summarizeWindow(dayWeather.hourly, start, end, dayWeather.sunsetMin);
  const result = scoreWindowForProfile(profile, metrics, act);

  // If caution or avoid, scan open hours on the same day to suggest a better hour
  let betterWindow = null;
  if ((result.status === 'caution' || result.status === 'avoid') && profile !== 'indoor') {
    const openH = Math.max(6, Math.floor((act.openMin != null ? act.openMin : 480) / 60));
    const closeH = Math.min(22, Math.floor(((act.closeMin != null ? act.closeMin : 1200) - durMins) / 60));
    let bestCand = null;
    for (let h = openH; h <= closeH; h++) {
      const cStart = h * 60;
      const cEnd = cStart + durMins;
      if (Math.abs(cStart - start) < 60) continue;
      const cm = summarizeWindow(dayWeather.hourly, cStart, cEnd, dayWeather.sunsetMin);
      const cr = scoreWindowForProfile(profile, cm, act);
      if (cr.score + 15 < result.score && (!bestCand || cr.score < bestCand.score)) {
        bestCand = { startMin: cStart, endMin: cEnd, score: cr.score, metrics: cm };
      }
    }
    if (bestCand) {
      betterWindow = `${formatMinutes(bestCand.startMin)} (${bestCand.metrics.avgTemp}°F, ${bestCand.metrics.short.toLowerCase()})`;
    }
  }

  return {
    profile,
    status: result.status,
    badge: result.badge,
    advice: result.advice,
    betterWindow,
    metrics,
  };
}

export function getEveningStargazingSummary(dayWeather) {
  if (!dayWeather?.hourly?.length) return null;
  const eve = dayWeather.hourly.filter((h) => h.hour >= 19 && h.hour <= 22);
  if (!eve.length) return null;
  const avgCloud = Math.round(eve.reduce((s, h) => s + h.cloud, 0) / eve.length);
  const maxPrecip = Math.max(...eve.map((h) => h.precipProb));
  const avgTemp = Math.round(eve.reduce((s, h) => s + h.temp, 0) / eve.length);
  if (maxPrecip >= 40 || avgCloud >= 65) {
    return { rating: 'Poor', cls: 'text-rose-700 bg-rose-50 border-rose-200', detail: `${avgCloud}% clouds · ${avgTemp}°F` };
  }
  if (avgCloud >= 35) {
    return { rating: 'Fair', cls: 'text-amber-800 bg-amber-50 border-amber-200', detail: `${avgCloud}% clouds · ${avgTemp}°F` };
  }
  return { rating: 'Prime', cls: 'text-indigo-800 bg-indigo-50 border-indigo-200', detail: `${avgCloud}% clouds · ${avgTemp}°F` };
}

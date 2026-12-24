import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CITIES,
  CHINA_REGIONS,
  HOT_CITY_LABELS,
  conditionToIcon,
  findCityByLabel,
  formatForecastDayLabel,
  matchChinaCityFromGeo,
  wmoCodeToWeather,
} from '../data/chinaCities';
import { filterCities } from './widgetLogic';
import {
  WEATHER_AUTO_REFRESH_MS,
  WEATHER_CACHE_TTL_MS,
  clearWeatherCache,
  isWeatherCacheFresh,
  metSymbolToWeather,
  parseMetNorwayForecast,
  parseOpenMeteoForecast,
  type MetNorwayResponse,
  type OpenMeteoResponse,
} from './weatherService';

test('China divisions dataset includes all 34 provincial divisions and complete districts with valid coordinates', () => {
  assert.equal(CHINA_REGIONS.length, 34);
  assert.ok(ALL_CITIES.length >= 3000, `Expected >= 3000 districts/counties, got ${ALL_CITIES.length}`);

  const labels = new Set<string>();
  for (const city of ALL_CITIES) {
    assert.ok(!labels.has(city.label), `Duplicate label found: ${city.label}`);
    labels.add(city.label);
    assert.ok(Number.isFinite(city.lat) && city.lat >= 3 && city.lat <= 54, `Invalid lat for ${city.label}: ${city.lat}`);
    assert.ok(Number.isFinite(city.lon) && city.lon >= 73 && city.lon <= 136, `Invalid lon for ${city.label}: ${city.lon}`);
    assert.ok(city.py.length > 0, `Empty pinyin for ${city.label}`);
  }

  for (const hot of HOT_CITY_LABELS) {
    assert.ok(findCityByLabel(hot), `Hot city missing from catalog: ${hot}`);
  }
  assert.ok(HOT_CITY_LABELS.includes('武汉市 · 武昌区'));
  assert.ok(HOT_CITY_LABELS.includes('合肥市 · 蜀山区'));
  assert.equal(HOT_CITY_LABELS[HOT_CITY_LABELS.length - 1], '成都市 · 武侯区');

  // Spot-check counties, county-level cities, non-district cities, HK/MO/TW
  assert.ok(findCityByLabel('武汉市 · 蔡甸区'));
  assert.ok(findCityByLabel('武汉市 · 江夏区'));
  assert.ok(findCityByLabel('东莞市'));
  assert.ok(findCityByLabel('中山市'));
  assert.ok(findCityByLabel('大理白族自治州 · 大理市'));
  assert.ok(findCityByLabel('香港 · 中西区'));
  assert.ok(findCityByLabel('澳门 · 花地玛堂区'));
  assert.ok(findCityByLabel('台北市 · 信义区'));

  // Legacy saved labels degrade gracefully
  assert.equal(findCityByLabel('成都市 · 高新区')?.city, '成都市');
  assert.equal(findCityByLabel('东莞市 · 南城街道')?.label, '东莞市');
  assert.equal(findCityByLabel('大理市 · 下关镇')?.label, '大理白族自治州 · 大理市');
});

test('filterCities ranks exact Chinese and pinyin matches cleanly across full China catalog', () => {
  const caidian = filterCities(ALL_CITIES, '蔡甸');
  assert.equal(caidian[0]?.label, '武汉市 · 蔡甸区');

  const suzhou = filterCities(ALL_CITIES, '苏州');
  assert.ok(suzhou.some((c) => c.label === '苏州市 · 姑苏区'));

  const cd = filterCities(ALL_CITIES, 'cd');
  assert.equal(cd[0]?.label, '成都市 · 武侯区');

  const hongkong = filterCities(ALL_CITIES, 'hongkong');
  assert.ok(hongkong.some((c) => c.label === '香港 · 中西区'));
});

test('matchChinaCityFromGeo resolves domestic CMA, district IP, adcode, English, and rejects overseas IPs', () => {
  // CMA nmc.cn format: province + county/district in `city`
  const nmcMatch = matchChinaCityFromGeo({
    countryCode: 'CN',
    province: '湖北省',
    city: '蔡甸',
  });
  assert.equal(nmcMatch?.label, '武汉市 · 蔡甸区');

  // Domestic IP with explicit province, city, district
  const mir6Match = matchChinaCityFromGeo({
    countryCode: 'CN',
    province: '湖北省',
    city: '武汉市',
    district: '江夏区',
  });
  assert.equal(mir6Match?.label, '武汉市 · 江夏区');

  // pconline format with city adcode only + coordinates to pick closest district
  const adcodeMatch = matchChinaCityFromGeo({
    countryCode: 'CN',
    province: '湖北省',
    city: '武汉市',
    adcode: '420100',
    lat: 30.5387,
    lon: 114.0815,
  });
  assert.equal(adcodeMatch?.label, '武汉市 · 蔡甸区');

  // International English IP geo in China
  const enMatch = matchChinaCityFromGeo({
    countryCode: 'CN',
    province: 'Sichuan',
    city: 'Chengdu',
  });
  assert.equal(enMatch?.city, '成都市');

  // Overseas VPN/proxy IP must not match any China city
  const usMatch = matchChinaCityFromGeo({
    countryCode: 'US',
    province: 'Nevada',
    city: 'Las Vegas',
    lat: 36.175,
    lon: -115.1372,
  });
  assert.equal(usMatch, null);
});

test('parseOpenMeteoForecast maps real API payload to 7 days and 8 hourly points per day', () => {
  const days = [
    '2026-12-18',
    '2026-12-19',
    '2026-12-20',
    '2026-12-21',
    '2026-12-22',
    '2026-12-23',
    '2026-12-24',
  ];
  const hourlyTime: string[] = [];
  const hourlyTemp: number[] = [];
  const hourlyPrecip: number[] = [];
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      hourlyTime.push(`${days[d]}T${String(h).padStart(2, '0')}:00`);
      hourlyTemp.push(2 + (h % 6));
      hourlyPrecip.push((d * 10 + h * 3) % 100);
    }
  }

  const raw: OpenMeteoResponse = {
    current: { time: '2026-12-18T10:15', temperature_2m: 2.6, weather_code: 51 },
    daily: {
      time: days,
      weather_code: [55, 75, 2, 45, 3, 0, 1],
      temperature_2m_max: [3.1, 2.0, 4.4, 5.5, 7.5, 11.0, 9.8],
      temperature_2m_min: [1.3, -0.9, -3.3, -4.5, -0.6, 3.2, 4.0],
    },
    hourly: {
      time: hourlyTime,
      temperature_2m: hourlyTemp,
      precipitation_probability: hourlyPrecip,
    },
  };

  const parsed = parseOpenMeteoForecast(raw, new Date(2026, 11, 18, 10, 20));
  assert.ok(parsed);
  assert.equal(parsed.source, 'open-meteo');
  assert.equal(parsed.currentTemp, 3);
  assert.equal(parsed.currentCond, '小雨');
  assert.equal(parsed.currentIcon, 'rain');
  assert.equal(parsed.updatedAt, '10:20');
  assert.equal(parsed.sevenDays.length, 7);
  assert.equal(parsed.sevenDays[0].dayLabel, '今天');
  assert.equal(parsed.sevenDays[0].cond, parsed.currentCond);
  assert.equal(parsed.sevenDays[0].icon, parsed.currentIcon);
  assert.equal(parsed.sevenDays[1].dayLabel, '周六19');
  assert.equal(parsed.sevenDays[1].cond, '大雪');
  assert.equal(parsed.sevenDays[1].icon, 'snow');
  assert.equal(parsed.sevenDays[3].cond, '雾');
  assert.equal(parsed.sevenDays[3].icon, 'fog');
  assert.equal(parsed.sevenDays[5].cond, '晴');
  assert.equal(parsed.sevenDays[5].icon, 'sunny');

  assert.equal(parsed.hourlyByDay.length, 7);
  assert.equal(parsed.hourlyByDay[0].length, 8);
  assert.equal(parsed.hourlyByDay[0][0].time, '10:00');
  assert.equal(parsed.hourlyByDay[0][1].time, '13:00');
  assert.equal(parsed.hourlyByDay[1][0].time, '00:00');
  assert.equal(parsed.hourlyByDay[1][7].time, '21:00');
});

test('parseOpenMeteoForecast aligns today icon and condition with live current weather when daily[0] differs', () => {
  const days = [
    '2026-12-24',
    '2026-12-25',
    '2026-12-26',
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
  ];
  const hourlyTime: string[] = [];
  const hourlyTemp: number[] = [];
  const hourlyPrecip: number[] = [];
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      hourlyTime.push(`${days[d]}T${String(h).padStart(2, '0')}:00`);
      hourlyTemp.push(8 + (h % 5));
      hourlyPrecip.push(10);
    }
  }

  const raw: OpenMeteoResponse = {
    // Current is sunny (0), while daily aggregated code for today is rain (61)
    current: { time: '2026-12-24T15:00', temperature_2m: 12.2, weather_code: 0 },
    daily: {
      time: days,
      weather_code: [61, 3, 2, 0, 1, 63, 71],
      temperature_2m_max: [13.0, 11.0, 12.0, 14.0, 15.0, 10.0, 6.0],
      temperature_2m_min: [5.0, 4.0, 3.0, 2.0, 5.0, 4.0, -1.0],
    },
    hourly: {
      time: hourlyTime,
      temperature_2m: hourlyTemp,
      precipitation_probability: hourlyPrecip,
    },
  };

  const parsed = parseOpenMeteoForecast(raw, new Date(2026, 11, 24, 15, 10));
  assert.ok(parsed);
  assert.equal(parsed.currentCond, '晴');
  assert.equal(parsed.currentIcon, 'sunny');
  assert.equal(parsed.sevenDays[0].cond, '晴');
  assert.equal(parsed.sevenDays[0].icon, 'sunny');
  // Future days still follow daily weather_code
  assert.equal(parsed.sevenDays[1].cond, '阴');
  assert.equal(parsed.sevenDays[1].icon, 'overcast');
  assert.equal(parsed.sevenDays[5].cond, '中雨');
  assert.equal(parsed.sevenDays[5].icon, 'rain');
});

test('parseMetNorwayForecast builds 7-day and hourly forecast from UTC timeseries', () => {
  const startUtc = Date.UTC(2026, 11, 18, 2, 0, 0); // 10:00 Asia/Shanghai
  const timeseries = Array.from({ length: 7 * 8 + 4 }, (_, idx) => {
    const ms = startUtc + idx * 3 * 3600 * 1000;
    return {
      time: new Date(ms).toISOString(),
      data: {
        instant: { details: { air_temperature: 4 + (idx % 5) } },
        next_1_hours: {
          summary: { symbol_code: idx % 3 === 0 ? 'clearsky_day' : 'cloudy' },
          details: { precipitation_amount: idx % 4 === 0 ? 1.8 : 0 },
        },
      },
    };
  });

  const raw: MetNorwayResponse = { properties: { timeseries } };
  const parsed = parseMetNorwayForecast(raw, new Date(2026, 11, 18, 10, 30));
  assert.ok(parsed);
  assert.equal(parsed.source, 'met-no');
  assert.equal(parsed.currentTemp, 4);
  assert.equal(parsed.currentCond, '晴');
  assert.equal(parsed.currentIcon, 'sunny');
  assert.equal(parsed.sevenDays.length, 7);
  assert.equal(parsed.sevenDays[0].dayLabel, '今天');
  // Even though midday (13:00, idx=1) is 'cloudy', today aligns with live current weather
  assert.equal(parsed.sevenDays[0].cond, '晴');
  assert.equal(parsed.sevenDays[0].icon, 'sunny');
  assert.equal(parsed.hourlyByDay.length, 7);
  assert.equal(parsed.hourlyByDay[0].length, 8);
  assert.equal(parsed.hourlyByDay[0][0].time, '10:00');
});

test('wmoCodeToWeather, conditionToIcon, metSymbolToWeather and formatForecastDayLabel map all weather types accurately', () => {
  assert.deepEqual(wmoCodeToWeather(0), { cond: '晴', icon: 'sunny' });
  assert.deepEqual(wmoCodeToWeather(3), { cond: '阴', icon: 'overcast' });
  assert.deepEqual(wmoCodeToWeather(45), { cond: '雾', icon: 'fog' });
  assert.deepEqual(wmoCodeToWeather(56), { cond: '冻雨', icon: 'sleet' });
  assert.deepEqual(wmoCodeToWeather(65), { cond: '大雨', icon: 'heavy-rain' });
  assert.deepEqual(wmoCodeToWeather(71), { cond: '小雪', icon: 'snow' });
  assert.deepEqual(wmoCodeToWeather(75), { cond: '大雪', icon: 'snow' });
  assert.deepEqual(wmoCodeToWeather(95), { cond: '雷阵雨', icon: 'thunder' });

  assert.equal(conditionToIcon('大雪'), 'snow');
  assert.equal(conditionToIcon('雨夹雪'), 'sleet');
  assert.equal(conditionToIcon('雷阵雨'), 'thunder');
  assert.equal(conditionToIcon('暴雨'), 'heavy-rain');
  assert.equal(conditionToIcon('雾'), 'fog');

  assert.deepEqual(metSymbolToWeather('heavysnow'), { cond: '大雪', icon: 'snow' });
  assert.deepEqual(metSymbolToWeather('sleet'), { cond: '雨夹雪', icon: 'sleet' });
  assert.deepEqual(metSymbolToWeather('heavyrainandthunder'), { cond: '雷阵雨', icon: 'thunder' });
  assert.deepEqual(metSymbolToWeather('fog'), { cond: '雾', icon: 'fog' });

  assert.equal(formatForecastDayLabel('2026-12-18', 0), '今天');
  assert.equal(formatForecastDayLabel('2026-12-19', 1), '周六19');
});

test('weather auto-refresh cadence and cache freshness defaults are configured sensibly', () => {
  assert.equal(WEATHER_AUTO_REFRESH_MS, 15 * 60 * 1000);
  assert.equal(WEATHER_CACHE_TTL_MS, 10 * 60 * 1000);
  clearWeatherCache();
  assert.equal(isWeatherCacheFresh(ALL_CITIES[0]), false);
});

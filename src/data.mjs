// Convert HA's weather events and sensor states into display-ready values.
// Timestamps are calendar dates in the configured home zone, even on a travelling laptop.
const weekdays = ['ВС','ПН','ВТ','СР','ЧТ','ПТ','СБ']

function number(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (String(value).trim() === '') return null
  return Number.isFinite(Number(value)) ? Number(value) : null
}

function temperature(value, unit, decimals = 0) {
  const reading = number(value)
  if (reading === null) return null
  const celsius = unit === '°F' ? (reading - 32) / 1.8 : reading
  return decimals ? celsius.toFixed(decimals) : Math.round(celsius)
}

function millimeters(value, unit) {
  const factor = {mmHg: 1, hPa: .75006168, mbar: .75006168, kPa: 7.5006168, inHg: 25.4, Pa: .0075006168}[unit]
  const reading = number(value)
  if (typeof factor !== 'number' || reading === null || reading <= 0) return null
  return reading * factor
}

function pressure(attrs, states, config, outdoor) {
  const mode = config.pressure_mode ?? 'sea_level'
  if (mode === 'sensor') {
    const sensor = states[config.pressure_sensor]
    return millimeters(sensor?.state, sensor?.attributes?.unit_of_measurement)?.toFixed(1) ?? null
  }
  const seaLevel = millimeters(attrs.pressure, attrs.pressure_unit)
  if (seaLevel === null) return null
  if (mode === 'sea_level') return seaLevel.toFixed(1)
  if (mode !== 'local') return null

  // Hypsometric equation for a sea-level source (e.g. Met.no).
  // Approximate mean layer temperature using the standard lapse rate of 6.5 K/km.
  const elevation = number(config.elevation_m)
  const celsius = number(outdoor.temperature ?? temperature(attrs.temperature, attrs.temperature_unit, 1))
  if (elevation === null || celsius === null || celsius < -100 || celsius > 70) return null
  const kelvin = 273.15 + celsius + 0.0065 * elevation / 2
  return (seaLevel * Math.exp(-9.80665 * elevation / (287.05 * kelvin))).toFixed(1)
}

const batteries = ['station_battery_level', 'ch1_battery_level', 'ch2_battery_level', 'ch3_battery_level']
const measurements = ['indoor_temperature', 'indoor_humidity', 'outdoor_temperature', 'outdoor_humidity']
export const fallbackFields = measurements.map(field => field + '_fallback')
export const statusFields = ['comfort', ...batteries]

function stationStatus(states, config) {
  const labels = new Map([['dry','Сухо'], ['comfortable','Комфортно'], ['moist','Влажно']])
  const comfort = config.comfort ? labels.get(states[config.comfort]?.state) ?? '—' : null
  const levels = batteries.some(key => config[key]) ? batteries.map(key => {
    const level = number(states[config[key]]?.state)
    return Number.isInteger(level) && level >= 0 && level < 255 ? level : null
  }) : null
  const names = ['База', 'К1', 'К2', 'К3']
  const batteryText = levels?.map((value, i) => names[i] + ' ' + (value ?? '—')).join('   ') ?? ''
  return {comfort, levels, batteryText}
}

export function snapshot(states, config, daily, zone, now = new Date()) {
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  })
  const local = date => Object.fromEntries(formatter.formatToParts(date).map(p => [p.type,p.value]))
  const {year,month,day,hour,minute} = local(now)
  const midnight = Date.UTC(+year,+month-1,+day)
  const weather = states[config.weather]
  const available = weather && !['unknown','unavailable'].includes(weather.state)
  const attrs = available ? weather.attributes : {}
  const days = new Map()
  for (const row of available ? daily : []) {
    const date = new Date(row.datetime)
    if (!Number.isFinite(date.getTime())) continue
    const parts = local(date)
    const key = /^\d{4}-\d\d-\d\d$/.test(row.datetime)
      ? row.datetime : [parts.year,parts.month,parts.day].join('-')
    days.set(key,row)
  }
  function forecast(offset) {
    // Use the calendar slot even when the provider skipped this date.
    const date = new Date(midnight + offset * 86400000)
    const key = date.toISOString().slice(0,10)
    const row = days.get(key) ?? {}
    return {
      weekday: weekdays[date.getUTCDay()],
      condition: row.condition,
      high: temperature(row.temperature, attrs.temperature_unit),
      low: temperature(row.templow, attrs.temperature_unit),
      uv: number(row.uv_index)
    }
  }
  function readings(prefix) {
    // Tuya supplies these probes only after the station's first report.
    const tempKey = prefix + '_temperature'
    const humidityKey = prefix + '_humidity'
    function readTemperature(key) {
      const sensor = states[config[key]]
      return temperature(sensor?.state, sensor?.attributes?.unit_of_measurement, 1)
    }
    function readHumidity(key) {
      const value = number(states[config[key]]?.state)
      return value !== null && value >= 0 && value <= 100 ? Math.round(value) : null
    }
    return {
      temperature: readTemperature(tempKey) ?? readTemperature(tempKey + '_fallback'),
      humidity: readHumidity(humidityKey) ?? readHumidity(humidityKey + '_fallback')
    }
  }
  const indoor = readings('indoor')
  const outdoor = readings('outdoor')
  return {
    day,month,time:hour + ':' + minute,
    weekday:weekdays[new Date(midnight).getUTCDay()],
    connected: [indoor, outdoor].every(pair => pair.temperature !== null && pair.humidity !== null),
    indoor,outdoor,
    station: stationStatus(states, config),
    today: {...forecast(0), condition: available ? weather.state : null,
      pressure: pressure(attrs, states, config, outdoor),
      estimatedPressure: config.pressure_mode === 'local', uv: number(attrs.uv_index)},
    forecast: [1,2,3,4].map(forecast)
  }
}

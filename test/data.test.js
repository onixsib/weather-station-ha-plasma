import test from 'node:test'
import assert from 'node:assert/strict'
import { snapshot } from '../src/data.mjs'
import { classic } from '../src/classic.mjs'
import theme from '../skins/classic/theme.json' with {type:'json'}

const config = {weather:'w', outdoor_temperature:'t', indoor_temperature:'t', indoor_humidity:'h', outdoor_humidity:'h'}
const states = {
  w:{state:'clear-night',attributes:{pressure:1000,pressure_unit:'hPa',uv_index:0}},
  t:{state:'-12.4'},h:{state:'100'}
}
const now = new Date('2026-12-31T17:01:00Z')
const read = (rows, sources = states) => snapshot(sources,config,rows,'Asia/Novosibirsk',now)

test('Uses home midnight and preserves missing dates', () => {
  const view = read([{datetime:'2027-01-01T18:00:00Z',temperature:0,templow:-9},
    {datetime:'2027-01-04',temperature:8,uv_index:0}])
  assert.equal(view.time,'00:01')
  assert.equal(view.weekday,'ПТ')
  assert.equal(view.today.high,null)
  assert.deepEqual(view.forecast.map(day => day.high), [0,null,8,null])
  assert.equal(view.forecast[0].uv,null)
  assert.equal(view.today.pressure,'750.1')
  assert.equal(view.today.uv,0)
  assert.equal(view.outdoor.humidity,100)
})

test('Missing readings are never shown as zero', () => {
  const view = read([], {t:{state:'unavailable'}, h:{state:''}})
  assert.equal(view.connected,false)
  assert.equal(view.outdoor.temperature,null)
  assert.equal(view.indoor.humidity,null)
  assert.equal(view.today.pressure,null)
  assert.doesNotMatch(classic(view,theme), /NaN|undefined/)
})

test('Each weekday and orientation renders without injected markup', () => {
  for (let i=0; i<7; i++) {
    const data = snapshot(states,config,[], 'UTC',new Date(+now+i*86400000))
    data.today.condition = '<script>alert(1)</script>'
    const svg = classic(data, theme, true)
    assert.match(svg,/0 0 600 1240/)
    assert.doesNotMatch(svg, /<script|NaN|undefined/)
  }
})

test('Forecast labels roll over at home midnight even without forecast data', () => {
  const zone = 'Asia/Novosibirsk'
  const before = snapshot(states, config, [], zone, new Date('2026-12-31T16:59:59Z'))
  const after = snapshot(states, config, [], zone, new Date('2026-12-31T17:00:00Z'))
  assert.deepEqual(before.forecast.map(day => day.weekday), ['ПТ','СБ','ВС','ПН'])
  assert.deepEqual(after.forecast.map(day => day.weekday), ['СБ','ВС','ПН','ВТ'])
  for (const portrait of [true,false]) {
    const svg = classic(after, theme, portrait)
    assert.doesNotMatch(svg, /ДЕНЬ/)
    assert.match(svg, />СБ<.*>ВС<.*>ПН<.*>ВТ</s)
  }
})

test('Station pressure uses home elevation and weather temperature only as fallback', () => {
  const cfg = {...config, pressure_mode:'local', elevation_m:180}
  const source = {w:{state:'cloudy',attributes:{pressure:782.16,pressure_unit:'mmHg',temperature:-18.8,temperature_unit:'°C'}}}
  const pressureAt = (params, temp) => snapshot({...source,t:{state:temp}},params,[],'UTC',now).today.pressure
  assert.equal(pressureAt(cfg,-16),'763.7')
  assert.equal(pressureAt(cfg,'unavailable'),'763.5')
  assert.equal(pressureAt({...cfg,elevation_m:0},-16),'782.2')
  assert.equal(pressureAt({...cfg,elevation_m:null},-16),null)
  assert.equal(pressureAt({...cfg,pressure_mode:'sea_level'},-16),'782.2')
  assert.ok(+pressureAt({...cfg,elevation_m:-50},-16)>782.16)
})

test('Local barometer is independent of forecast and needs no elevation correction', () => {
  const cfg = {...config,pressure_mode:'sensor',pressure_sensor:'p',elevation_m:180}
  for (const [unit,state] of [['Pa',101325],['hPa',1013.25],['mmHg',760],['kPa',101.325]]) {
    const p = {state,attributes:{unit_of_measurement:unit}}
    assert.equal(snapshot({p},cfg,[],'UTC',now).today.pressure,'760.0')
  }
  assert.equal(snapshot(states,cfg,[],'UTC',now).today.pressure,null)
})

test('Comfort and battery channels preserve zero and distinguish missing levels in both layouts', () => {
  const sources = {...states, com:{state:'comfortable'}, base:{state:'0'}, first:{state:'4'},
    second:{state:'unknown'}, third:{state:'255'}}
  const settings = {...config, comfort:'com', station_battery_level:'base',
    ch1_battery_level:'first', ch2_battery_level:'second', ch3_battery_level:'third'}
  const data = snapshot(sources,settings,[],'UTC',now)
  assert.deepEqual(data.station.levels,[0,4,null,null])
  for (const portrait of [true,false]) {
    const svg = classic(data,theme,portrait)
    assert.match(svg,/КОМФОРТНО/)
    assert.match(svg,/База 0   К1 4   К2 —   К3 —/)
  }
  for (const [state, expected] of [['dry','Сухо'],['moist','Влажно'],['na','—'],['<script>','—']]) {
    const view = snapshot({...sources, com:{state}},settings,[],'UTC',now)
    assert.equal(view.station.comfort,expected)
  }
  assert.doesNotMatch(classic(read([]),theme),/База|Батарейки/)
})

test('Tuya reports supersede fallback readings independently, including zero', () => {
  const settings = {...config, indoor_temperature_fallback:'temp', indoor_humidity_fallback:'hum'}
  const sources = {...states, t:{state:'unknown'}, h:{state:'unavailable'},
    temp:{state:'50',attributes:{unit_of_measurement:'°F'}}, hum:{state:'44'}}
  const current = () => snapshot(sources,settings,[],'UTC',now).indoor
  assert.deepEqual(current(), {temperature:'10.0', humidity:44})
  sources.t.state='0'
  assert.deepEqual(current(), {temperature:'0.0', humidity:44})
  sources.h.state='0'
  assert.deepEqual(current(), {temperature:'0.0', humidity:0})
})

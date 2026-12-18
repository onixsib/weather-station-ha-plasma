// Run node client.mjs from the installed applet. Prints a single display frame for Plasma.
import { configuration, fetchStation } from './connection.mjs'
import { snapshot } from '../src/data.mjs'
import { classic, compact } from '../src/classic.mjs'
import theme from '../skins/classic/theme.json' with {type:'json'}

function image(data, portrait) {
  // Qt SVG lacks browser filter compositing. Plasma adds a soft halo in Qt Quick.
  const svg = classic(data, theme, portrait)
    .replace(/<filter[\s\S]*?<\/filter>/, '')
    .replace(' filter="url(#light)"','')
  return encode(svg)
}

function encode(svg) {
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
}

async function frame() {
  let config
  try {
    config = configuration()
  } catch {
    return {error:'configuration'}
  }
  const {states,daily} = await fetchStation(config)
  const now = new Date()
  const data = snapshot(states, config.entities, daily, config.zone, now)
  const date = new Intl.DateTimeFormat('ru-RU', {
    timeZone:config.zone, weekday:'long', day:'numeric', month:'long'
  }).format(now)
  const {temperature,humidity} = data.outdoor
  const today = {...data.today}
  if (today.estimatedPressure && today.pressure !== null) today.pressure = '≈' + today.pressure
  return {
    weather: {...data, today, date, night:states['sun.sun']?.state === 'below_horizon'},
    temperature, humidity, condition:data.today.condition,
    time:data.time, indoor:data.indoor.temperature,
    wide:image(data,false), tall:image(data,true),
    horizontal:encode(compact(data,theme,false)), vertical:encode(compact(data,theme,true))
  }
}

frame().then(result => console.log(JSON.stringify(result))).catch(error => {
  const code = ['credential','permission','timeout'].includes(error.message) ? error.message : 'offline'
  console.log(JSON.stringify({error:code}))
})

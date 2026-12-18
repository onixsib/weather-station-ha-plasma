import { statusFields, fallbackFields } from '../src/data.mjs'
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const settings = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'weather-station', 'station.json')

export function configuration() {
  const config = JSON.parse(readFileSync(settings, 'utf8'))
  const url = new URL(config.url)
  if (url.protocol !== 'https:' || url.origin !== config.url || !config.zone) {
    throw new Error('configuration')
  }
  const ids = ['weather', 'indoor_temperature', 'indoor_humidity', 'outdoor_temperature', 'outdoor_humidity']
    .map(field => config.entities[field])
  if (config.entities.pressure_mode === 'sensor') ids.push(config.entities.pressure_sensor)
  for (const field of [...statusFields, ...fallbackFields]) {
    if (config.entities[field]) ids.push(config.entities[field])
  }
  if (!ids.every(id => /^(sensor|weather)\.[a-z0-9_]+$/.test(id))) throw new Error('configuration')
  // The current partly-cloudy glyph should follow the home's daylight, not the laptop clock.
  ids.push('sun.sun')
  return {...config, ids}
}

// The credential is consumed only in this process, never returned to Plasma.
function credential(config) {
  if (config.tokenFile) {
    const info = statSync(config.tokenFile)
    if (!info.isFile() || info.uid !== process.getuid() || (info.mode & 0o077)) throw new Error('credential')
    return readFileSync(config.tokenFile, 'utf8').trim()
  }
  return execFileSync('kwallet-query', ['-f','Weather Station','-r',config.url, config.wallet || 'kdewallet'],
    {encoding:'utf8',timeout:12000,stdio:['ignore','pipe','ignore']}).trim()
}

// One short session per refresh. Forecast failure must not hide working sensors.
export function fetchStation(config, open = url => new WebSocket(url), token = credential) {
  return new Promise((resolve, reject) => {
    const socket = open(config.url.replace(/^https:/,'wss:') + '/api/websocket')
    let states, daily
    let done = false
    const timeout = setTimeout(() => finish('timeout'), 12000)
    function finish(reason) {
      if (done) return
      done = true
      clearTimeout(timeout)
      socket.close()
      if (states) resolve({states,daily:daily ?? []})
      else reject(new Error(reason))
    }
    const send = message => socket.send(JSON.stringify(message))
    socket.onclose = socket.onerror = () => finish('offline')
    socket.onmessage = event => {
      if (done) return
      try {
        const message = JSON.parse(event.data)
        if (message.type === 'auth_required') {
          send({type:'auth',access_token:token(config)})
        } else if (message.type === 'auth_invalid') {
          finish('credential')
        } else if (message.type === 'auth_ok') {
          send({id:1,type:'subscribe_entities',entity_ids:config.ids})
          send({id:2,type:'weather/subscribe_forecast',entity_id:config.entities.weather,forecast_type:'daily'})
        } else if (message.type === 'result' && !message.success) {
          if (message.id === 1) return finish('permission')
          daily = []
        } else if (message.type === 'event' && message.id === 1 && message.event.a) {
          states = {}
          for (const id of config.ids) {
            const entity = message.event.a[id]
            if (entity) states[id] = {state:entity.s,attributes:entity.a ?? {}}
          }
        } else if (message.type === 'event' && message.id === 2) {
          daily = message.event.forecast ?? []
        }
        if (states && daily) finish()
      } catch {
        finish('credential')
      }
    }
  })
}

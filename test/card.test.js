import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import vm from 'node:vm'

test('HA events refresh only the subscribed forecast and release listeners', async () => {
  const bundle = await build({entryPoints:['ha/card.js'],bundle:true,write:false})
  let Component
  const context = {
    customElements:{get(){},define(name,ctor){ Component=ctor }},
    HTMLElement:class {
      attachShadow(){this.shadowRoot={}}
      isConnected=true
      clientWidth=900
    },
    ResizeObserver:class {observe(){} disconnect(){}},
    setInterval(){},clearInterval(){}
  }
  vm.runInNewContext(bundle.outputFiles[0].text,context)
  const card = new Component()
  const config = {indoor_temperature_fallback:'backup',comfort:'c',station_battery_level:'b',weather:'weather.home', indoor_temperature:'t', indoor_humidity:'h', outdoor_temperature:'t', outdoor_humidity:'h'}
  const requests=[]
  let stopped=0
  const api={
    states:{'weather.home':{state:'cloudy',attributes:{}},t:{state:'5'},h:{state:'0'}},
    config:{time_zone:'UTC'},
    connection:{connected:true,subscribeMessage(listener,request){
      requests.push({listener,request})
      return Promise.resolve(()=>stopped++)
    }}
  }
  card.setConfig(config)
  card.hass=api
  card.connectedCallback()
  card.hass=api
  assert.equal(requests.length,1)
  assert.equal(requests[0].request.forecast_type,'daily')
  api.states.c={state:'moist'}
  card.hass=api
  assert.match(card.shadowRoot.innerHTML,/ВЛАЖНО/)
  api.states.b={state:'0'}
  card.hass=api
  assert.match(card.shadowRoot.innerHTML,/База 0/)
  api.states.t={state:'unknown'}
  card.hass=api
  api.states.backup={state:'8'}
  card.hass=api
  assert.match(card.shadowRoot.innerHTML,/В комнате 8.0 °C/)
  const before=card.shadowRoot.innerHTML
  requests[0].listener({forecast:[{datetime:new Date(Date.now()+86400000).toISOString(),temperature:7,templow:-1}]})
  assert.notEqual(card.shadowRoot.innerHTML,before)
  api.connection.connected=false
  card.hass=api
  assert.match(card.shadowRoot.innerHTML,/нет данных/)
  card.disconnectedCallback()
  await Promise.resolve()
  assert.equal(stopped,1)
})

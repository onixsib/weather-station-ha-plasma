import { classic } from '../src/classic.mjs'
import { snapshot, statusFields, fallbackFields } from '../src/data.mjs'
import theme from '../skins/classic/theme.json'

class WeatherStation extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({mode:'open'})
    this.daily = []
    this.resize = new ResizeObserver(() => this.render())
  }

  setConfig(config) {
    for (const field of ['weather','indoor_temperature','indoor_humidity','outdoor_temperature','outdoor_humidity']) {
      if (!config[field]) throw new Error('Не указано поле ' + field)
    }
    if (config.pressure_mode === 'sensor' && !config.pressure_sensor) {
      throw new Error('Не указано поле pressure_sensor')
    }
    this.config = config
    this.reset()
    this.update()
  }

  set hass(value) {
    if (this.api?.connection !== value.connection) this.reset()
    this.api = value
    this.update()
  }

  connectedCallback() {
    this.resize.observe(this)
    this.timer = setInterval(() => this.update(true), 5000)
    this.update()
  }

  disconnectedCallback() {
    this.resize.disconnect()
    clearInterval(this.timer)
    this.reset()
  }

  reset() {
    this.subscription?.then(stop => stop()).catch(() => {})
    this.subscription = null
    this.daily = []
    this.previous = null
    this.retry = 0
  }

  update(force = false) {
    if (!this.isConnected || !this.config || !this.api) return
    if (!this.subscription && Date.now() >= this.retry) {
      const request = this.api.connection.subscribeMessage(event => {
        if (this.subscription !== request) return
        this.daily = event.forecast ?? []
        this.render()
      }, {type:'weather/subscribe_forecast',forecast_type:'daily',entity_id:this.config.weather})
      this.subscription = request
      request.catch(() => {
        if (this.subscription !== request) return
        this.subscription = null
        this.retry = Date.now() + 60000
      })
    }
    const watched = [...statusFields,...fallbackFields,'weather','pressure_sensor','indoor_temperature','outdoor_temperature','indoor_humidity','outdoor_humidity']
    const values = watched.map(field => this.api.states[this.config[field]])
    values.push(this.api.connection.connected, this.api.config.time_zone, this.api.config.elevation)
    if (force || !this.previous || values.some((value, i) => value !== this.previous[i])) {
      this.previous = values
      this.render()
    }
  }

  render() {
    if (!this.config || !this.api || !this.isConnected) return
    const online = this.api.connection.connected !== false
    const config = {elevation_m: this.api.config.elevation, ...this.config}
    const data = snapshot(online ? this.api.states : {}, config, this.daily, this.api.config.time_zone)
    const portrait = this.clientWidth < 650 && innerHeight > this.clientWidth
    const key = JSON.stringify([data, portrait])
    if (key === this.last) return
    this.last = key
    const svg = classic(data,theme,portrait)
    this.shadowRoot.innerHTML = `<style>
      :host{display:grid;place-items:center;background:#010204;min-height:calc(100dvh - var(--header-height,56px));}
      svg{display:block;width:100%;max-height:calc(100dvh - var(--header-height,56px));background:radial-gradient(ellipse at 50% 35%,#0a141b,#030609 75%)}
      </style>${svg}`
  }
}
if (!customElements.get('weather-station-card')) customElements.define('weather-station-card', WeatherStation)

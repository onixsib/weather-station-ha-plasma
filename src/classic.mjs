import { digits } from './segments.mjs'

const label = (text, x, y, size, color) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="middle" font-weight="700">${text}</text>`
const degree = (x, y, r, color) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="3"/>`

function clouds(x, y, scale, condition) {
  const shape = 'M22 62A19 19 0 1 1 22 24A26 26 0 0 1 71 26A18 18 0 1 1 75 62Z'
  const cloud = transform => `<path d="${shape}" transform="${transform}" fill="url(#ice)" stroke="#071a2a" stroke-width="2.5"/>`
  const flakes = [[14, 97], [47, 123], [80, 97]].map(([a,b]) =>
    `<g transform="translate(${a} ${b})" stroke="#def6ff" stroke-width="1.8" stroke-linecap="round">
      ${[0,60,120].map(angle => `<path transform="rotate(${angle})" d="M-9 0H9M-7 -3L-4 0 -7 3M7 -3L4 0 7 3"/>`).join('')}
    </g>`).join('')
  const sun = `<g fill="#ffe600"><circle r="23"/>${Array.from({length: 10}, (_, i) =>
    `<circle transform="rotate(${i * 36})" cy="-34" r="4.6"/>`).join('')}</g>`
  const rain = '<path d="M22 82l-9 22M48 82l-9 22M74 82l-9 22" stroke="#62d9ff" stroke-width="7" stroke-linecap="round"/>'
  const bolt = '<path d="M44 69H68L53 92H69L33 131 42 102H28Z" fill="#ffe600"/>'
  const wind = '<path d="M8 22H80a10 10 0 1 0-10-10M0 39H102M19 56H72a10 10 0 1 1-10 10" stroke="#d7efff" fill="none" stroke-width="6" stroke-linecap="round"/>'
  const overcast = cloud('translate(17 0)') + cloud('translate(0 26) scale(.64)')
  const icons = {
    sunny: `<g transform="translate(52 31) scale(1.2)">${sun}</g>`,
    'clear-night':'<path d="M68 -6A37 37 0 1 0 96 48A39 39 0 0 1 68 -6Z" fill="#dbeeff"/>',
    partlycloudy: `<g transform="translate(0 -8)">${sun}</g>${cloud('translate(-40 28) scale(.57)')}${overcast}`,
    cloudy: overcast, rainy: overcast + rain, pouring: overcast + rain + `<g transform="translate(0 27)">${rain}</g>`,
    snowy: overcast + flakes, 'snowy-rainy': overcast + rain + `<g transform="translate(12 60) scale(.56)">${flakes}</g>`,
    lightning: overcast + bolt, 'lightning-rainy': overcast + rain + bolt,
    windy: wind, 'windy-variant': overcast + `<g transform="translate(0 69) scale(.8)">${wind}</g>`,
    fog: '<path d="M8 18H94M0 36H104M8 54H94" stroke="#c2dae8" stroke-width="8" stroke-linecap="round"/>',
    hail: overcast + '<g fill="#e0f6ff"><circle cx="18" cy="93" r="6"/><circle cx="44" cy="112" r="6"/><circle cx="70" cy="93" r="6"/></g>',
    exceptional: label('!', 50, 66, 74, '#ffe600')
  }
  const icon = Object.hasOwn(icons,condition) ? icons[condition] : label('—', 50, 52, 39, '#cde4f0')
  const compact = condition === 'partlycloudy' && scale < 1
  const lift = scale > 1 && ['rainy','snowy','pouring','hail','lightning','lightning-rainy','snowy-rainy','windy-variant'].includes(condition)
  const fit = compact ? 'translate(36 17) scale(.68)' : lift ? 'translate(-14 -30) scale(.88)' : scale > 1 && condition !== 'partlycloudy' ? 'translate(-34 0)' : ''
  return `<g transform="translate(${x} ${y}) scale(${scale})"><g transform="${fit}">${icon}</g></g>`
}

function range(data, x, y, scale, theme) {
  const rows = ['high', 'low'].map((key, index) => {
    const color = theme[key]
    return `<g transform="translate(0 ${index * 68})">
      <path d="M0 19L9 4 18 19" transform="${index ? 'translate(0 23) scale(1 -1)' : ''}" fill="none" stroke="${color}" stroke-width="5"/>
      ${digits(data[key], 10, 4, 88, 52, color)}
      ${degree(106, 10, 4, color)}
    </g>`
  })
  return `<g transform="translate(${x} ${y}) scale(${scale})">${rows.join('')}</g>`
}

function uv(index, x, y, color) {
  return label('УФ=', x, y, 23, color) + digits(index, x + 30, y - 22, 30, 24, color)
}

function forecast(day, i, theme) {
  const color = theme.days[i]
  return `<g transform="translate(${150 + 300 * i} 162)">
    <path d="M-96 98A137 137 0 1 1 96 98" fill="none" stroke="url(#day${i})" stroke-width="8"/>
    <rect x="-40" y="-150" width="80" height="27" rx="10" fill="${color}"/>
    ${label(day.weekday, 0, -129, 21, '#091721')}
    ${clouds(-116,-79,.91,day.condition)}
    ${uv(day.uv, -72, 81, theme.white)}
    ${range(day, 0, -36, 1, theme)}
  </g>`
}

function house(x, y, caption, color) {
  return `<g transform="translate(${x} ${y})" stroke="${color}" stroke-width="3" fill="none">
    <path d="M-21 0 0 -17 21 0M-16 -4V17H16V-4"/>
    <g stroke="none">${label(caption,0,13,caption.length === 2 ? 16 : 13,color)}</g>
  </g>`
}

function outside(data, theme) {
  const {today, outdoor} = data
  const color = theme.outdoor
  return `<path d="M22 304A278 278 0 0 1 227 36M373 36A278 278 0 0 1 578 304" stroke="url(#mainArc)" stroke-width="9" fill="none"/>
    ${clouds(276, 73, 1.16, today.condition)}
    ${uv(today.uv, 130, 167, theme.white)}
    ${today.estimatedPressure && today.pressure != null ? label('≈',397,160,20,theme.white) : ''}
    ${digits(today.pressure, 405, 133, 95, 36, theme.white)}
    ${label('мм.рт.ст',464,187,16,theme.white)}
    ${house(78,206,'НАР',color)}
    ${digits(outdoor.temperature, 77, 199, 219, 103, color)}
    ${degree(308,206,6,color)}
    ${digits('C', 318,199,18,31,color)}
    ${digits(outdoor.humidity, 328,234,91,68,color)}
    ${label('%',440,301,36,color)}
    ${range(today,469,210,.73,theme)}`
}

function batteryDisplay(levels, color) {
  if (!levels) return ''
  return levels.map((value, i) => {
    const x = 99 + i * 51
    return label(['База','К1','К2','К3'][i], x, 49, 18, color) +
      `<g transform="translate(${x} 73)" fill="${color}">
        <rect x="-20" y="-14" width="38" height="28" rx="4" fill="none" stroke="${color}" stroke-width="2"/>
        <rect x="20" y="-6" width="3" height="12"/>
        ${label(value ?? '—',-1,7,19,color)}
      </g>`
  }).join('')
}

function clock(data, color) {
  const pad = number => String(number).padStart(2,'0')
  return `<path d="M14 13L366 13.1" fill="none" stroke="url(#divider)" stroke-width="6"/>
    ${data.connected ? `<g transform="translate(50 81)" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round">
    <path d="M-19 -18Q0 -32 19 -18M-13 -10Q0 -20 13 -10M-6 -3Q0 -8 6 -3"/>
    <circle cy="5" r="1" fill="${color}"/></g>` : ''}
    ${batteryDisplay(data.station?.levels, color)}
    ${digits(data.time, 26, 107, 248, 108, color)}
    ${digits(pad(data.day), 26, 235, 63, 63, color)}
    ${label('Д',100,298,19,color)}
    ${digits(pad(data.month), 115, 235, 63, 63, color)}
    ${label('М',188,298,19,color)}
    ${data.weekday === 'ЧТ' ? digits(data.weekday, 211, 235, 63, 63, color)
      : label(data.weekday,241,289,44,color)}`
}

function inside(data, color, comfort) {
  return `<path d="M-66 13L286 13.1" fill="none" stroke="url(#divider)" stroke-width="6"/>
    ${comfort ? label(comfort.toUpperCase(), 150, 61, 29, color) : ''}
    ${house(47,106,'ВН',color)}
    ${digits(data.temperature, 67,83,174,117,color)}
    ${degree(251,89,5,color)}
    ${digits('C',262,82,20,36,color)}
    ${digits(data.humidity,76,219,109,91,color)}
    ${label('%',214,309,42,color)}`
}

function gradient(id, color, stops, horizontal = false) {
  return `<linearGradient id="${id}" x2="${horizontal ? 1 : 0}" y2="${horizontal ? 0 : 1}">
    ${stops.map(([offset,opacity]) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')}
    </linearGradient>`
}

export function classic(data, theme, portrait = false) {
  const display = value => value ?? 'нет данных'
  const arc = [[0,.09],[.2,.25],[.43,1],[.71,1],[1,.12]]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${portrait ? '0 0 600 1240' : '0 0 1200 644'}" role="img" aria-labelledby="summary">
  <title id="summary">Метеостанция. ${data.time}. На улице ${display(data.outdoor.temperature)} °C, влажность ${display(data.outdoor.humidity)} %. В комнате ${display(data.indoor.temperature)} °C, влажность ${display(data.indoor.humidity)} %. ${data.station?.comfort ?? ''} ${data.station?.batteryText ? 'Батарейки ' + data.station.batteryText : ''}</title>
  <defs>
    ${theme.days.map((color,i) => gradient('day'+i,color,arc)).join('')}
    ${gradient('mainArc',theme.arc,[[0,.2],[.44,1],[1,1]])}
    ${gradient('divider',theme.arc,[[0,.38],[.35,1],[.73,1],[1,.13]],true)}
    <linearGradient id="ice" x2="0" y2="1"><stop stop-color="#f6fdff"/><stop offset="1" stop-color="#bde6fa"/></linearGradient>
    <filter id="light" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="10" result="halo"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="edge"/>
      <feComponentTransfer in="edge" result="edgeLight"><feFuncA type="linear" slope=".45"/></feComponentTransfer>
      <feComponentTransfer in="halo" result="softLight"><feFuncA type="linear" slope=".65"/></feComponentTransfer>
      <feMerge><feMergeNode in="softLight"/><feMergeNode in="edgeLight"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <g font-family="Arial, sans-serif" filter="url(#light)">
    ${data.forecast.map((day,i) => `<g class="day${i}" transform="${portrait && i >= 2 ? 'translate(-600 286)' : ''}">${forecast(day,i,theme)}</g>`).join('')}
    <g class="clock" transform="translate(${portrait ? '0 898' : '0 293'})">${clock(data,theme.clock)}</g>
    <g class="outside" transform="translate(${portrait ? '0 568' : '300 293'})">${outside(data,theme)}</g>
    <g class="inside" transform="translate(${portrait ? '300 898' : '900 293'})">${inside(data.indoor,theme.indoor,data.station?.comfort)}</g>
  </g></svg>`
}

// A small native panel can have a light theme or no weather icon set installed.
export function compact(data, theme, vertical) {
  const size = vertical ? '84 132' : '212 68'
  const reading = data.outdoor.temperature
  const weatherIcon = clouds(0,0,.47,data.today.condition)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size}">
    <defs><linearGradient id="ice" x2="0" y2="1"><stop stop-color="#f6fdff"/><stop offset="1" stop-color="#bde6fa"/></linearGradient></defs>
    <g transform="translate(${vertical ? '16 8' : '6 5'})">${weatherIcon}</g>
    <g transform="translate(${vertical ? '2 80' : '61 10'})">
      ${digits(reading, 0,0,vertical ? 68 : 128,vertical ? 43 : 48,theme.outdoor)}
      ${degree(vertical ? 74 : 137,6,vertical ? 3 : 4,theme.outdoor)}
    </g></svg>`
}

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fetchStation} from '../plasma/connection.mjs'

const config = {url:'https://example.invalid',ids:['weather.home','sensor.temp','sun.sun'],entities:{weather:'weather.home'}}

function session() {
  const calls = []
  const socket = {
    send(packet) {calls.push(JSON.parse(packet))},
    close() {this.closed = true}
  }
  const promise = fetchStation(config, url => {
    assert.equal(url,'wss://example.invalid/api/websocket')
    return socket
  }, () => 'test-only')
  const deliver = packet => socket.onmessage({data:JSON.stringify(packet)})
  deliver({type:'auth_required'})
  return {calls,socket,promise,deliver}
}

test('Plasma restricts subscriptions and handles forecast before readings', async () => {
  const {calls,socket,promise,deliver} = session()
  deliver({type:'auth_ok'})
  assert.deepEqual(calls[1].entity_ids,config.ids)
  assert.equal(calls[2].forecast_type,'daily')
  deliver({id:2,type:'event',event:{forecast:[{temperature:2}]}})
  deliver({id:1,type:'event',event:{a:{'sensor.temp':{s:'0'},'sensor.other':{s:'1'}}}})
  const frame = await promise
  assert.deepEqual(Object.keys(frame.states),['sensor.temp'])
  assert.equal(frame.states['sensor.temp'].state,'0')
  assert.equal(frame.daily[0].temperature,2)
  assert.ok(socket.closed)
})

test('Station readings survive an unavailable forecast', async () => {
  const {promise,deliver} = session()
  deliver({type:'auth_ok'})
  deliver({id:1,type:'event',event:{a:{'sensor.temp':{s:'15'}}}})
  deliver({id:2,type:'result',success:false})
  assert.deepEqual((await promise).daily,[])
})

test('Lost connection and authentication failure clear the old frame', async () => {
  const first=session()
  first.socket.onclose()
  await assert.rejects(first.promise,/offline/)
  const second=session()
  second.deliver({type:'auth_invalid'})
  await assert.rejects(second.promise,/credential/)
})

test('The small display shares the Classic palette and hides missing values', async () => {
  const {compact} = await import('../src/classic.mjs')
  const {default:theme} = await import('../skins/classic/theme.json',{with:{type:'json'}})
  for(const vertical of [true,false]){
    const svg=compact({today:{condition:'snowy'},outdoor:{temperature:null}},theme,vertical)
    assert.ok(svg.includes(theme.outdoor))
    assert.ok(svg.includes(vertical ? '0 0 84 132' : '0 0 212 68'))
    assert.doesNotMatch(svg,/undefined|NaN|null/)
  }
})

test('Plasma can read the home daylight flag without exposing other entities', async () => {
  const {socket,promise,deliver} = session()
  deliver({type:'auth_ok'})
  deliver({id:1,type:'event',event:{a:{'sensor.temp':{s:'0'},'sun.sun':{s:'below_horizon'},'sensor.other':{s:'1'}}}})
  deliver({id:2,type:'event',event:{forecast:[]}})
  const {states} = await promise
  assert.equal(states['sun.sun'].state,'below_horizon')
  assert.equal(states['sensor.other'],undefined)
  assert.ok(socket.closed)
})

"""Run in the unmodified HA image with the station component on sys.path."""

import base64
from types import SimpleNamespace
import unittest
from unittest.mock import Mock

from homeassistant.config_entries import ConfigEntryState
from homeassistant.components.tuya.const import TUYA_HA_SIGNAL_UPDATE_ENTITY
from homeassistant.core import HomeAssistant
from homeassistant.helpers.dispatcher import async_dispatcher_send

from custom_components.tuya_station_status import PRODUCT, stations
from custom_components.tuya_station_status.config_flow import StationFlow
from custom_components.tuya_station_status.sensor import async_setup_entry, battery_level


class StatusTest(unittest.IsolatedAsyncioTestCase):
    def test_packets(self):
        for packet in ("", None, "xxxxxxxxxxxx", "AAQBBAL/A/!", "AAQBBAL/A/8!!"):
            self.assertIsNone(battery_level(packet, 0))
        for raw, expected in [
            ("0300020101020003", [3, 2, 1, 0]),
            ("0004010402ff03ff", [4, 4, None, None]),
            ("0004010402ff02ff", [None] * 4),
        ]:
            encoded = base64.b64encode(bytes.fromhex(raw)).decode()
            self.assertEqual([battery_level(encoded, i) for i in range(4)], expected)

    async def test_updates(self):
        hass = HomeAssistant("/tmp")
        device = SimpleNamespace(
            id="station", product_id=PRODUCT, online=True,
            status_range={"station_comfort": {}, "station_battery": {}},
            status={"station_comfort": "dry", "station_battery": "AAQBBAL/A/8="},
        )
        manager = SimpleNamespace(device_map={"station": device})
        source = SimpleNamespace(
            state=ConfigEntryState.LOADED, runtime_data=SimpleNamespace(manager=manager),
            async_on_state_change=Mock(return_value=lambda: None),
        )
        config = Mock()
        config.async_entries.return_value = [source]
        entry = SimpleNamespace(runtime_data=list(stations(SimpleNamespace(config_entries=config))))
        entities = []
        await async_setup_entry(hass, entry, entities.extend)
        self.assertEqual([s.native_value for s in entities], ["dry", 4, 4, None, None])
        self.assertEqual(len({s.unique_id for s in entities}), 5)
        self.assertEqual(StationFlow.VERSION, 1)
        sensor = entities[0]
        sensor.hass = hass
        with unittest.mock.patch.object(type(sensor), "async_write_ha_state") as write:
            await sensor.async_added_to_hass()
            device.status["station_comfort"] = "moist"
            async_dispatcher_send(hass, f"{TUYA_HA_SIGNAL_UPDATE_ENTITY}_station", ["station_comfort"], {})
            await hass.async_block_till_done()
            write.assert_called_once()
            self.assertEqual(sensor.native_value, "moist")
            device.status["station_comfort"] = "na"
            self.assertIsNone(sensor.native_value)
            source.state = ConfigEntryState.NOT_LOADED
            self.assertFalse(sensor.available)
            source.state = ConfigEntryState.LOADED
            manager.device_map["station"] = SimpleNamespace(
                product_id=PRODUCT, online=True, status_range=device.status_range,
                status={"station_comfort": "comfortable"},
            )
            self.assertEqual(sensor.native_value, "comfortable")

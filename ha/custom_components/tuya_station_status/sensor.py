"""Read comfort and four battery levels from Tuya weather station reports."""

import base64
import binascii

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.components.tuya.const import TUYA_HA_SIGNAL_UPDATE_ENTITY
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import EntityCategory
from homeassistant.core import callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from . import PRODUCT

COMFORT = ("comfortable", "dry", "moist")
CHANNELS = ("station", "ch1", "ch2", "ch3")


def battery_level(value, channel):
    """DP 130 contains four channel/level pairs. No percentage scale is known."""
    if not isinstance(value, str) or len(value) != 12:
        return None
    try:
        packet = base64.b64decode(value, validate=True)
    except (ValueError, binascii.Error):
        return None
    if len(packet) != 8 or set(packet[::2]) != {0, 1, 2, 3}:
        return None
    levels = dict(zip(packet[::2], packet[1::2], strict=True))
    value = levels[channel]
    return None if value == 255 else value


async def async_setup_entry(hass, entry, async_add_entities):
    """Create five sensors per station."""
    async_add_entities(
        StationSensor(source, device_id, channel)
        for source, device_id in entry.runtime_data
        for channel in (None, 0, 1, 2, 3)
    )


class StationSensor(SensorEntity):
    """Subscribe to the same dispatcher as native Tuya sensors."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, source, device_id, channel):
        self._source = source
        self._device_id = device_id
        self._channel = channel
        self._attr_device_info = DeviceInfo(identifiers={("tuya", device_id)})
        if channel is None:
            key = "indoor_comfort"
            self._code = "station_comfort"
            self._attr_device_class = SensorDeviceClass.ENUM
            self._attr_options = list(COMFORT)
            self._attr_icon = "mdi:home-thermometer-outline"
        else:
            key = f"{CHANNELS[channel]}_battery"
            self._code = "station_battery"
            self._attr_entity_category = EntityCategory.DIAGNOSTIC
            self._attr_icon = "mdi:battery-outline"
        self._attr_translation_key = key
        self._attr_unique_id = f"{device_id}_{key}"

    @property
    def _station(self):
        # A Tuya reload replaces the manager and its device objects.
        if self._source.state is ConfigEntryState.LOADED:
            device = self._source.runtime_data.manager.device_map.get(self._device_id)
            if device and device.product_id == PRODUCT:
                return device
        return None

    @property
    def available(self):
        device = self._station
        return bool(device and device.online and self._code in device.status_range)

    @property
    def native_value(self):
        device = self._station
        if not device:
            return None
        value = device.status.get(self._code)
        if self._channel is None:
            return value if value in COMFORT else None
        return battery_level(value, self._channel)

    async def async_added_to_hass(self):
        self.async_on_remove(self._source.async_on_state_change(self.async_write_ha_state))
        self.async_on_remove(async_dispatcher_connect(
            self.hass, f"{TUYA_HA_SIGNAL_UPDATE_ENTITY}_{self._device_id}", self._update
        ))

    @callback
    def _update(self, properties=None, timestamps=None):
        if properties is None or self._code in properties:
            self.async_write_ha_state()

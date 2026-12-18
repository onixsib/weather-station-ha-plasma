"""Station status from the existing Tuya integration, with no second login."""

from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryNotReady
from homeassistant.helpers import config_validation as cv

DOMAIN = "tuya_station_status"
PRODUCT = "sp2w5cif8susdefp"
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


def stations(hass: HomeAssistant):
    """Match only the station for which the custom quirk defines both fields."""
    for source in hass.config_entries.async_entries("tuya"):
        if source.state is not ConfigEntryState.LOADED:
            continue
        for device in source.runtime_data.manager.device_map.values():
            if device.product_id == PRODUCT and {
                "station_comfort", "station_battery"
            }.issubset(device.status_range):
                yield source, device.id


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Wait for Tuya and the product quirk after a cold start."""
    entry.runtime_data = list(stations(hass))
    if not entry.runtime_data:
        raise ConfigEntryNotReady("Waiting for Tuya and the Weather Forecast quirk")
    await hass.config_entries.async_forward_entry_setups(entry, [Platform.SENSOR])
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Disconnect all subscriptions on unload."""
    return await hass.config_entries.async_unload_platforms(entry, [Platform.SENSOR])

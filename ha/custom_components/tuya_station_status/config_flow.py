"""Configure status sensors for the paired Tuya station."""

from homeassistant.config_entries import ConfigFlow

from . import DOMAIN, stations


class StationFlow(ConfigFlow, domain=DOMAIN):
    """Use the existing Tuya connection."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        """Confirm that a compatible Tuya station is loaded."""
        self._async_abort_entries_match({})
        if not any(stations(self.hass)):
            return self.async_abort(reason="no_station")
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title="Tuya Station Status", data={})

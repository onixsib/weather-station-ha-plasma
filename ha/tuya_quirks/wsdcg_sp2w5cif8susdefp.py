"""Weather Forecast station with three remote temperature/humidity channels."""

from tuya_device_handlers import TUYA_QUIRKS_REGISTRY
from tuya_device_handlers.builder import DeviceQuirk
from tuya_device_handlers.const import DPMode

# The product reports as a simple thermometer. QXJ exposes indexed probes.
station = (
    DeviceQuirk()
    .applies_to(product_id="sp2w5cif8susdefp")
    .override_category("qxj")
    # DP 1 stays at the lower limit. Indoor readings come from DP 101.
    .remove_dpid(dpid=1, dpcode="va_temperature")
    .remove_dpid(dpid=1, dpcode="temp_current")
)

for channel in range(4):
    temperature = f"temp_current_external_{channel}" if channel else "va_temperature"
    humidity = f"humidity_outdoor_{channel}" if channel else "va_humidity"
    station.add_dpid_integer(
        dpid=101 + 2 * channel,
        dpcode=temperature,
        dpmode=DPMode.READ,
        unit="℃",
        min=-500 if channel else -100,
        max=700 if channel else 500,
        scale=1,
        step=1,
    )
    station.add_dpid_integer(
        dpid=102 + 2 * channel,
        dpcode=humidity,
        dpmode=DPMode.READ,
        unit="%",
        min=0,
        max=1000,
        scale=1,
        step=1,
    )

station.add_dpid_enum(
    dpid=126,
    dpcode="station_comfort",
    dpmode=DPMode.READ,
    enum_range=["moist", "dry", "comfortable", "na"],
)
# DP 130 is a packet of channel/level pairs, not a battery percentage.
station.add_dpid_raw(dpid=130, dpcode="station_battery", dpmode=DPMode.READ)
station.register(TUYA_QUIRKS_REGISTRY)

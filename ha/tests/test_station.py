"""Exercise the installed Tuya SDK, handler and HA descriptions without a network."""

from pathlib import Path
import unittest

from homeassistant.components.tuya.sensor import SENSORS, TuyaSensorEntity
from tuya_device_handlers import TUYA_QUIRKS_REGISTRY
from tuya_device_handlers.definition.sensor import get_default_definition
from tuya_device_handlers.devices import register_tuya_quirks
from tuya_sharing import CustomerDevice, Manager


def setUpModule():
    register_tuya_quirks(str(Path(__file__).resolve().parents[1] / "tuya_quirks"))


def make_device(product="sp2w5cif8susdefp"):
    device = CustomerDevice(
        id="fixture", product_id=product, category="wsdcg", support_local=True,
        status={"va_temperature": -200}, local_strategy={1: {"status_code": "va_temperature"}}, function={}, status_range={},
    )
    TUYA_QUIRKS_REGISTRY.initialise_device_quirk(device)
    return device


def read_sensors(device):
    readings = {}
    for desc in SENSORS[device.category]:
        definition = get_default_definition(device, desc.dpcode or desc.key, desc.wrapper_class)
        if definition:
            entity = TuyaSensorEntity(device, Manager.__new__(Manager), desc, definition)
            readings[desc.key] = entity.native_value
    return readings


class StationTest(unittest.TestCase):
    def setUp(self):
        self.device = make_device()
        self.manager = Manager.__new__(Manager)
        self.manager.device_map = {self.device.id: self.device}
        self.manager.device_listeners = []

    def report(self, values):
        self.manager._on_device_report(
            self.device.id, [{"dpId": key, "value": val} for key, val in values.items()]
        )

    def test_product_filter(self):
        other = make_device("other")
        self.assertEqual(other.category, "wsdcg")
        self.assertEqual(other.status, {"va_temperature": -200})

    def test_station(self):
        self.assertEqual(self.device.category, "qxj")
        self.assertFalse(self.device.function)
        self.assertNotIn("temp_current", self.device.status)
        self.assertIsNone(read_sensors(self.device)["va_temperature"])
        self.report({1: -200, 101: 263, 102: 390, 103: -159, 104: 740,
                     105: 47, 106: 520, 107: 0, 108: 0})
        readings = read_sensors(self.device)
        self.assertEqual(readings["va_temperature"], 26.3)
        self.assertEqual(readings["va_humidity"], 39)
        for channel, (temperature, humidity) in enumerate([(-15.9, 74), (4.7, 52), (0, 0)], 1):
            self.assertEqual(readings[f"temp_current_external_{channel}"], temperature)
            self.assertEqual(readings[f"humidity_outdoor_{channel}"], humidity)
        self.assertNotIn("temp_current", readings)
        self.report({1: -200, 103: -150})
        self.assertEqual(read_sensors(self.device)["va_temperature"], 26.3)
        self.assertEqual(read_sensors(self.device)["temp_current_external_1"], -15)

    def test_status(self):
        self.report({126: "dry", 130: "AAQBBAL/A/8="})
        self.assertEqual(self.device.status["station_comfort"], "dry")
        self.assertEqual(self.device.status["station_battery"], "AAQBBAL/A/8=")
        self.assertNotIn("battery", read_sensors(self.device))

    def test_station_sample(self):
        self.report({101: 269, 102: 410, 103: -157, 104: 700,
                     126: "comfortable", 130: "AAQBBAL/A/8="})
        readings = read_sensors(self.device)
        self.assertEqual(readings["va_temperature"], 26.9)
        self.assertEqual(readings["va_humidity"], 41)
        self.assertEqual(readings["temp_current_external_1"], -15.7)
        self.assertEqual(readings["humidity_outdoor_1"], 70)

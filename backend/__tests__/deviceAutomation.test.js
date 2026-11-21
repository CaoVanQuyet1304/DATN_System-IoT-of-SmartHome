const {
  normalizeSensorType,
  getDeclaredSensorTypes,
  hasActuators
} = require("../utils/deviceAutomation");

describe("device automation capabilities", () => {
  test("normalizes telemetry aliases to the stored sensor type", () => {
    expect(normalizeSensorType("lux")).toBe("light");
  });

  test("reads supported trigger sensors from simulator metadata", () => {
    expect(getDeclaredSensorTypes({
      components: {
        sensors: {
          temperature: {},
          lux: {},
          smoke: {}
        }
      }
    })).toEqual(["temperature", "light", "smoke"]);
  });

  test("does not mistake an actuator for a sensor", () => {
    expect(getDeclaredSensorTypes({
      deviceType: "actuator",
      components: { control_capabilities: [{ sensorType: "brightness" }] }
    })).toEqual([]);
  });

  test.each([
    { deviceType: "actuator", components: {} },
    { deviceType: "hybrid", components: {} },
    { deviceType: "sensor_node", components: { actuators: [{ channel: 1 }] } },
    { deviceType: "device", components: { control_capabilities: [{ actions: ["set_value"] }] } }
  ])("recognizes an actuator-capable device", (device) => {
    expect(hasActuators(device)).toBe(true);
  });

  test("does not allow a sensor-only node as an action target", () => {
    expect(hasActuators({
      deviceType: "sensor_node",
      components: { sensors: { temperature: {} } }
    })).toBe(false);
  });
});

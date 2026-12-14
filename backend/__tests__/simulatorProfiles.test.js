const { profiles, buildMetadata, randomize } = require("../../simulator");

describe("simulator sensor profiles", () => {
  test("uses realistic room conditions and physical sensor units", () => {
    const roomSensors = profiles.find(({ deviceCode }) => deviceCode === "MULTI-01").sensors;
    expect(roomSensors.temperature.base).toBeGreaterThanOrEqual(20);
    expect(roomSensors.temperature.base).toBeLessThanOrEqual(30);
    expect(roomSensors.humidity.base).toBeGreaterThanOrEqual(50);
    expect(roomSensors.humidity.base).toBeLessThanOrEqual(70);
    expect(roomSensors.lux.base).toBeGreaterThanOrEqual(100);
    expect(roomSensors.lux.base).toBeLessThanOrEqual(750);

    const gardenSensors = profiles.find(({ deviceCode }) => deviceCode === "SOIL-01").sensors;
    expect(gardenSensors.lux.base).toBeGreaterThan(1000);
    expect(buildMetadata(profiles.find(({ deviceCode }) => deviceCode === "WEATHER-01")).sensors.pressure.unit)
      .toBe("hPa");
  });

  test("reports simulated smoke and gas in ppm while leaving uncalibrated CO readings as ADC", () => {
    const airProfile = profiles.find(({ deviceCode }) => deviceCode === "AIR-01");
    const metadata = buildMetadata(airProfile);
    const kitchenProfile = profiles.find(({ deviceCode }) => deviceCode === "SENSOR-03");
    const kitchenMetadata = buildMetadata(kitchenProfile);

    expect(metadata.sensors.smoke).toMatchObject({ unit: "ppm", min: 0, max: 2000, precision: 0 });
    expect(metadata.sensors.gas).toMatchObject({ unit: "ppm", min: 0, max: 10000, precision: 1 });
    expect(metadata.sensors.co).toMatchObject({ unit: "ADC", min: 0, max: 1023, precision: 0 });
    expect(kitchenMetadata.sensors.smoke.unit).toBe("ppm");
    expect(kitchenMetadata.sensors.gas.unit).toBe("ppm");
    expect(airProfile.sensors.smoke.base + airProfile.sensors.smoke.var).toBeLessThan(30);
    expect(airProfile.sensors.gas.base + airProfile.sensors.gas.var).toBeLessThan(100);
  });

  test("clamps randomized analog values to the declared ADC range", () => {
    const originalRandom = Math.random;
    try {
      Math.random = () => 1;
      expect(randomize({ base: 900, var: 300, min: 0, max: 1023, precision: 0 })).toBe(1023);
      Math.random = () => 0;
      expect(randomize({ base: 100, var: 300, min: 0, max: 1023, precision: 0 })).toBe(0);
    } finally {
      Math.random = originalRandom;
    }
  });

  test("occasionally spikes gas and smoke far above the clean-air baseline", () => {
    const gas = profiles.find(({ deviceCode }) => deviceCode === "SENSOR-03").sensors.gas;
    const baselineCeiling = gas.base + gas.var;
    const samples = Array.from({ length: 2000 }, () => randomize(gas));
    const spikes = samples.filter((value) => value > baselineCeiling * 2);

    expect(samples.every((value) => value >= gas.min && value <= gas.max)).toBe(true);
    expect(spikes.length).toBeGreaterThan(0);
    expect(spikes.length).toBeLessThan(samples.length / 2);
  });
});

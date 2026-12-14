const { sensorBounds, sensorValues, setSensorValue } = require("../../demo-simulator");

describe("demo simulator sensor ranges", () => {
  test("starts with representative indoor temperature, humidity, and lighting values", () => {
    expect(sensorValues).toMatchObject({ temperature: 24, humidity: 55, lux: 320 });
    expect(sensorBounds.temperature).toEqual([18, 35]);
    expect(sensorBounds.humidity).toEqual([30, 80]);
    expect(sensorBounds.lux).toEqual([0, 10000]);
  });

  test("rejects indoor readings outside configured ranges", () => {
    expect(setSensorValue("temperature", 45)).toBe(false);
    expect(setSensorValue("humidity", 95)).toBe(false);
    expect(setSensorValue("lux", 15000)).toBe(false);
  });
});

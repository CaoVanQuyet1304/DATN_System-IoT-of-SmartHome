const { mergeDeviceComponents } = require("../utils/deviceComponents");

describe("mergeDeviceComponents", () => {
  test("preserves administrator controls when device metadata is refreshed", () => {
    const controls = [{ type: "fan", actuatorCount: 2 }];

    expect(mergeDeviceComponents(
      { controls, sensors: { temperature: { unit: "°C" } } },
      { sensors: { humidity: { unit: "%" } }, control_capabilities: [] }
    )).toEqual({
      controls,
      sensors: { humidity: { unit: "%" } },
      control_capabilities: []
    });
  });

  test("accepts an explicit empty controls list so a user can remove all controls", () => {
    expect(mergeDeviceComponents(
      { controls: [{ type: "fan" }] },
      { controls: [], sensors: {} }
    )).toEqual({ controls: [], sensors: {} });
  });

  test("retains stored controls when an edit clears other component metadata", () => {
    expect(mergeDeviceComponents(
      { controls: [{ type: "fan" }], sensors: { temperature: {} } },
      null
    )).toEqual({ controls: [{ type: "fan" }] });
  });
});

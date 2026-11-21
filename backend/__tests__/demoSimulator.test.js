const { applyCommand, actuatorState } = require("../../demo-simulator");

describe("demo simulator actuator commands", () => {
  beforeEach(() => {
    Object.assign(actuatorState, {
      status: "OFF",
      brightness: 0,
      color: "#ffffff",
      mode: "manual"
    });
  });

  test("applies setOutput commands to the simulated light", () => {
    expect(applyCommand({ action: "setOutput", payload: { channel: 1, state: "ON" } })).toBe(true);
    expect(actuatorState).toMatchObject({ status: "ON", brightness: 100 });

    expect(applyCommand({ action: "setOutput", payload: { channel: 1, state: "OFF" } })).toBe(true);
    expect(actuatorState).toMatchObject({ status: "OFF", brightness: 0 });
  });

  test("applies PWM commands and rejects unsupported channels", () => {
    expect(applyCommand({ action: "setPWM", payload: { channel: 1, value: 45 } })).toBe(true);
    expect(actuatorState).toMatchObject({ status: "ON", brightness: 45 });
    expect(applyCommand({ action: "setPWM", payload: { channel: 2, value: 45 } })).toBe(false);
    expect(actuatorState).toMatchObject({ status: "ON", brightness: 45 });
  });

  test("rejects malformed or unsupported commands", () => {
    expect(applyCommand(null)).toBe(false);
    expect(applyCommand({ action: "setOutput", payload: { channel: 1, state: "maybe" } })).toBe(false);
    expect(applyCommand({ action: "unsupported" })).toBe(false);
  });
});

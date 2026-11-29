const defineDevice = require("../models/device");

describe("Device auth token serialization", () => {
  test("does not include the provisioned token in JSON output", () => {
    const model = {
      prototype: {
        toJSON: jest.fn(() => ({ id: 1, deviceCode: "HVAC-01", authToken: "private-token" }))
      }
    };
    const sequelize = {
      define: jest.fn(() => model)
    };

    const Device = defineDevice(sequelize);
    const serialized = Device.prototype.toJSON.call({});

    expect(serialized).toEqual({ id: 1, deviceCode: "HVAC-01" });
  });
});

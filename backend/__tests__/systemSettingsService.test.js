jest.mock("../models", () => ({
  Setting: { findOne: jest.fn() }
}));

const { Setting } = require("../models");
const env = require("../config/env");
const { applySystemSettings } = require("../services/systemSettingsService");

describe("systemSettingsService", () => {
  const original = {
    name: env.app.name,
    port: env.app.port,
    brokerUrl: env.mqtt.brokerUrl,
    username: env.mqtt.username,
    password: env.mqtt.password,
    topicRoot: env.mqtt.topicRoot,
    qos: env.mqtt.qos,
    retentionDays: env.retention.sensorDataDays,
    heartbeat: env.device.heartbeatIntervalSeconds,
    timezone: process.env.TZ
  };

  afterEach(() => {
    env.app.name = original.name;
    env.app.port = original.port;
    env.mqtt.brokerUrl = original.brokerUrl;
    env.mqtt.username = original.username;
    env.mqtt.password = original.password;
    env.mqtt.topicRoot = original.topicRoot;
    env.mqtt.qos = original.qos;
    env.retention.sensorDataDays = original.retentionDays;
    env.device.heartbeatIntervalSeconds = original.heartbeat;
    if (original.timezone === undefined) delete process.env.TZ;
    else process.env.TZ = original.timezone;
  });

  test("applies persisted runtime settings before server and MQTT initialization", async () => {
    Setting.findOne.mockResolvedValue({
      settingValue: JSON.stringify({
        systemName: "Configured IoT",
        timezone: "Asia/Singapore",
        wsPort: 4321,
        mqttHost: "broker.example",
        mqttPort: 1884,
        mqttUsername: "broker-user",
        mqttPassword: "broker-secret",
        mqttTopicPrefix: "site/devices",
        mqttQoS: 2,
        retentionDays: 12,
        heartbeatInterval: 45
      })
    });

    await applySystemSettings();

    expect(env.app.name).toBe("Configured IoT");
    expect(env.app.port).toBe(4321);
    expect(env.mqtt.brokerUrl).toContain("broker.example:1884");
    expect(env.mqtt.username).toBe("broker-user");
    expect(env.mqtt.password).toBe("broker-secret");
    expect(env.mqtt.topicRoot).toBe("site/devices");
    expect(env.mqtt.qos).toBe(2);
    expect(env.retention.sensorDataDays).toBe(12);
    expect(env.device.heartbeatIntervalSeconds).toBe(45);
    expect(process.env.TZ).toBe("Asia/Singapore");
  });
});

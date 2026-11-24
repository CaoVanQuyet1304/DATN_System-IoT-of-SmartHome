const ACTIONS_BY_CONTROL_TYPE = {
  generic: [
    { value: "setOutput", label: "Bật / tắt kênh đầu ra" },
    { value: "setPWM", label: "Điều chỉnh kênh PWM" }
  ],
  fan: [
    { value: "setOutput", label: "Bật / tắt quạt" },
    { value: "setPWM", label: "Điều chỉnh tốc độ" },
    { value: "setOscillate", label: "Bật / tắt xoay" },
    { value: "setMode", label: "Đổi chế độ" },
    { value: "setTimer", label: "Đặt hẹn giờ" }
  ],
  light: [
    { value: "setOutput", label: "Bật / tắt đèn" },
    { value: "setPWM", label: "Điều chỉnh độ sáng" },
    { value: "setColor", label: "Đổi màu" },
    { value: "setMode", label: "Đổi chế độ" }
  ],
  air_conditioner: [
    { value: "setOutput", label: "Bật / tắt điều hòa" },
    { value: "set_temperature", label: "Đặt nhiệt độ điều hòa" },
    { value: "setMode", label: "Đổi chế độ điều hòa" },
    { value: "set_fan_speed", label: "Đặt tốc độ quạt điều hòa" }
  ],
  thermostat: [
    { value: "setOutput", label: "Bật / tắt bộ điều nhiệt" },
    { value: "setTemperature", label: "Đặt nhiệt độ mục tiêu" },
    { value: "setMode", label: "Đổi chế độ bộ điều nhiệt" }
  ],
  water_heater: [
    { value: "setOutput", label: "Bật / tắt bình nước nóng" },
    { value: "setTemperature", label: "Đặt nhiệt độ nước" },
    { value: "setMode", label: "Đổi chế độ bình nước nóng" }
  ],
  dehumidifier: [
    { value: "setOutput", label: "Bật / tắt máy hút ẩm" },
    { value: "setHumidity", label: "Đặt độ ẩm mục tiêu" },
    { value: "setMode", label: "Đổi chế độ máy hút ẩm" }
  ],
  socket: [{ value: "setOutput", label: "Bật / tắt ổ cắm" }],
  blind: [
    { value: "open", label: "Mở rèm" },
    { value: "close", label: "Đóng rèm" },
    { value: "stop", label: "Dừng rèm" },
    { value: "setPosition", label: "Đặt vị trí rèm" }
  ],
  pump: [
    { value: "setOutput", label: "Bật / tắt máy bơm" },
    { value: "setPWM", label: "Điều chỉnh tốc độ" },
    { value: "setMode", label: "Đổi chế độ" }
  ],
  gate: [
    { value: "open", label: "Mở cổng" },
    { value: "close", label: "Đóng cổng" },
    { value: "stop", label: "Dừng cổng" }
  ],
  lock: [
    { value: "lock", label: "Khóa" },
    { value: "unlock", label: "Mở khóa" }
  ],
  sound: [{ value: "test", label: "Kiểm tra còi / loa" }],
  ir: [{ value: "sendIR", label: "Gửi lệnh hồng ngoại" }]
};

export function isActuatorDevice(device) {
  const actuators = device?.components?.actuators;
  const controls = device?.components?.controls;
  return Boolean(
    device &&
    (
      device.deviceType === "actuator" ||
      device.deviceType === "hybrid" ||
      (Array.isArray(actuators) && actuators.length > 0) ||
      (actuators && !Array.isArray(actuators) && Object.keys(actuators).length > 0) ||
      (Array.isArray(controls) && controls.length > 0) ||
      device.components?.control_capabilities?.length > 0 ||
      device.components?.controlType
    )
  );
}

function getControlTypes(device) {
  const controls = Array.isArray(device?.components?.controls)
    ? device.components.controls.map((control) => control?.type).filter(Boolean)
    : [];
  const controlType = device?.components?.controlType;
  const types = [...controls, ...(controlType ? [controlType] : [])];
  return types.length ? [...new Set(types)] : ["generic"];
}

export function getDeviceActionOptions(device) {
  const uniqueActions = new Map();
  getControlTypes(device).forEach((type) => {
    (ACTIONS_BY_CONTROL_TYPE[type] || ACTIONS_BY_CONTROL_TYPE.generic).forEach((action) => {
      if (!uniqueActions.has(action.value)) {
        uniqueActions.set(action.value, action);
      }
    });
  });
  const pwmChannels = getDeviceChannels(device, "pwm");
  return [...uniqueActions.values()].filter((action) =>
    action.value !== "setPWM" || pwmChannels.length > 0
  );
}

export function getDeviceChannels(device, channelType) {
  const componentKey = channelType === "pwm" ? "pwmChannels" : "actuators";
  const countKey = channelType === "pwm" ? "pwmCount" : "actuatorCount";
  const components = device?.components || {};
  const rawChannels = components[componentKey];
  const configuredChannels = Array.isArray(rawChannels)
    ? rawChannels.map((channel, index) => ({
        value: channel.channel ?? channel.id ?? index + 1,
        label: channel.label || channel.name || `${channelType === "pwm" ? "PWM" : "Kênh"} ${channel.channel ?? index + 1}`
      }))
    : rawChannels && typeof rawChannels === "object"
      ? Object.entries(rawChannels).map(([key, channel], index) => ({
          value: channel?.channel ?? channel?.id ?? key,
          label: channel?.label || channel?.name || `${channelType === "pwm" ? "PWM" : "Kênh"} ${channel?.channel ?? index + 1}`
        }))
    : [];
  if (configuredChannels.length || Array.isArray(rawChannels)) {
    return configuredChannels;
  }

  const controls = Array.isArray(components.controls) ? components.controls : [];
  const count = controls.reduce((max, control) => Math.max(max, Number(control?.[countKey]) || 0), 0);
  const hasChannelConfiguration = controls.some((control) =>
    Object.prototype.hasOwnProperty.call(control || {}, countKey)
  );
  const fallbackCount = count || (hasChannelConfiguration ? 0 : 1);
  return Array.from({ length: fallbackCount }, (_, index) => ({
    value: index + 1,
    label: `${channelType === "pwm" ? "PWM" : "Kênh"} ${index + 1}`
  }));
}

export function normalizeActionPayload(actionPayload = {}) {
  if (actionPayload.payload && typeof actionPayload.payload === "object") {
    return { action: actionPayload.action || "", payload: { ...actionPayload.payload } };
  }

  if (actionPayload.action === "turn_on" || actionPayload.action === "turn_off") {
    return {
      action: "setOutput",
      payload: {
        channel: 1,
        state: actionPayload.action === "turn_on" ? "ON" : "OFF"
      }
    };
  }

  if (actionPayload.action === "set_value") {
    return {
      action: "setPWM",
      payload: { channel: 1, value: actionPayload.value ?? 0 }
    };
  }

  return { action: actionPayload.action || "", payload: {} };
}

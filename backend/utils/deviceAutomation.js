const SENSOR_TYPE_ALIASES = {
  lux: "light"
};

function normalizeSensorType(sensorType) {
  return SENSOR_TYPE_ALIASES[sensorType] || sensorType;
}

function getDeclaredSensorTypes(device) {
  const sensors = device?.components?.sensors;
  if (!sensors || typeof sensors !== "object" || Array.isArray(sensors)) {
    return [];
  }

  return Object.keys(sensors).map(normalizeSensorType);
}

function hasActuators(device) {
  const components = device?.components || {};
  const actuators = components.actuators;
  const controls = components.controls;
  const hasActuatorList = Array.isArray(actuators)
    ? actuators.length > 0
    : Boolean(actuators && typeof actuators === "object" && Object.keys(actuators).length);

  return Boolean(
    device &&
    (
      device.deviceType === "actuator" ||
      device.deviceType === "hybrid" ||
      hasActuatorList ||
      (Array.isArray(controls) && controls.length > 0) ||
      (Array.isArray(components.control_capabilities) && components.control_capabilities.length > 0) ||
      components.controlType
    )
  );
}

module.exports = {
  normalizeSensorType,
  getDeclaredSensorTypes,
  hasActuators
};

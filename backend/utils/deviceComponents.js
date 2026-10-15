const CONTROL_CONFIG_KEYS = ["controls", "controlType"];

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function mergeDeviceComponents(existingComponents, incomingComponents) {
  const existing = isObject(existingComponents) ? existingComponents : {};
  const hasControlConfig = CONTROL_CONFIG_KEYS.some((key) =>
    Object.prototype.hasOwnProperty.call(existing, key)
  );

  if (!isObject(incomingComponents)) {
    if (!hasControlConfig) {
      return incomingComponents;
    }

    return CONTROL_CONFIG_KEYS.reduce((components, key) => {
      if (Object.prototype.hasOwnProperty.call(existing, key)) {
        components[key] = existing[key];
      }
      return components;
    }, {});
  }

  const merged = { ...existing, ...incomingComponents };
  CONTROL_CONFIG_KEYS.forEach((key) => {
    if (
      Object.prototype.hasOwnProperty.call(existing, key) &&
      !Object.prototype.hasOwnProperty.call(incomingComponents, key)
    ) {
      merged[key] = existing[key];
    }
  });

  return merged;
}

module.exports = { mergeDeviceComponents };

const { ControlMethod, Device } = require("../models");

function getControlConfigs(components) {
  if (!components || typeof components !== "object" || Array.isArray(components)) {
    return null;
  }

  if (Array.isArray(components.controls)) {
    return components.controls;
  }

  if (Object.prototype.hasOwnProperty.call(components, "controlType")) {
    return components.controlType ? [{ type: components.controlType }] : [];
  }

  return null;
}

async function syncControlMethods(deviceId, components, transaction) {
  const controls = getControlConfigs(components);
  if (controls === null) return;

  await ControlMethod.destroy({ where: { deviceId }, transaction });

  if (controls.length === 0) return;

  await ControlMethod.bulkCreate(controls.map((control) => ({
    deviceId,
    controlType: control.type,
    actuatorCount: control.actuatorCount ?? control.actuators?.length ?? 0,
    pwmChannelCount: control.pwmCount ?? control.pwmChannels?.length ?? 0,
    configuration: control,
    isActive: control.isActive !== false
  })), { transaction });
}

async function backfillControlMethods() {
  const [devices, existingMethods] = await Promise.all([
    Device.findAll({ attributes: ["id", "components"] }),
    ControlMethod.findAll({ attributes: ["deviceId"] })
  ]);
  const devicesWithMethods = new Set(existingMethods.map(({ deviceId }) => Number(deviceId)));
  const rows = [];

  devices.forEach((device) => {
    if (devicesWithMethods.has(Number(device.id))) return;
    const controls = getControlConfigs(device.components);
    if (!controls?.length) return;

    controls.forEach((control) => {
      rows.push({
        deviceId: device.id,
        controlType: control.type,
        actuatorCount: control.actuatorCount ?? control.actuators?.length ?? 0,
        pwmChannelCount: control.pwmCount ?? control.pwmChannels?.length ?? 0,
        configuration: control,
        isActive: control.isActive !== false
      });
    });
  });

  if (rows.length) await ControlMethod.bulkCreate(rows);
  return rows.length;
}

module.exports = { getControlConfigs, syncControlMethods, backfillControlMethods };

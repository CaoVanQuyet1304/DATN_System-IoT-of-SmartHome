const Joi = require("joi");

const DEVICE_TYPES = ["sensor_node", "actuator", "hybrid", "sensor", "gateway", "camera", "utility", "device"];

const sensorMetaSchema = Joi.object({
  sensorType: Joi.string().trim().max(50).optional(),
  unit: Joi.string().trim().max(20).allow(null, "").optional(),
  min: Joi.number().optional(),
  max: Joi.number().optional(),
  precision: Joi.number().integer().min(0).max(10).optional(),
  control_capabilities: Joi.any().optional()
}).unknown(true);

const controlCapabilitySchema = Joi.object({
  sensorType: Joi.string().trim().max(50).optional(),
  label: Joi.string().trim().max(100).optional(),
  unit: Joi.string().trim().max(20).allow(null, "").optional(),
  valueField: Joi.string().trim().max(50).optional(),
  min: Joi.number().optional(),
  max: Joi.number().optional(),
  precision: Joi.number().integer().min(0).max(10).optional(),
  step: Joi.number().optional(),
  widget: Joi.string().valid("slider", "toggle").optional(),
  actions: Joi.any().optional()
}).unknown(true);

const controlMethodSchema = Joi.object({
  type: Joi.string().trim().max(50).required(),
  actuatorCount: Joi.number().integer().min(0).optional(),
  pwmCount: Joi.number().integer().min(0).optional(),
  actuators: Joi.array().items(Joi.object().unknown(true)).optional(),
  pwmChannels: Joi.array().items(Joi.object().unknown(true)).optional(),
  isActive: Joi.boolean().optional()
}).unknown(true);

const componentsSchema = Joi.alternatives().try(
  // Legacy: list of component names
  Joi.array().items(Joi.string().trim().max(100)).max(100),
  // Legacy: object with array sensors
  Joi.object({
    deviceId: Joi.string().optional(),
    location: Joi.string().optional(),
    sensors: Joi.array().items(Joi.object().unknown(true)).optional(),
    control_capabilities: Joi.array().items(controlCapabilitySchema).max(50).optional(),
    controls: Joi.array().items(controlMethodSchema).max(50).optional(),
    controlType: Joi.string().trim().max(50).optional()
  }).unknown(true),
  // New standardized metadata
  Joi.object({
    sensors: Joi.object().pattern(Joi.string().trim().max(50), sensorMetaSchema).optional(),
    control_capabilities: Joi.array().items(controlCapabilitySchema).max(50).optional(),
    controls: Joi.array().items(controlMethodSchema).max(50).optional(),
    controlType: Joi.string().trim().max(50).optional()
  }).unknown(true)
).allow(null).optional();

// imageUrl cho phép URL http(s) hoặc đường dẫn ảnh nội bộ đã tải lên (/uploads/...)
const uploadedPathPattern = /^\/uploads\/[A-Za-z0-9._/-]+$/;

const imageUrlSchema = Joi.string()
  .trim()
  .max(255)
  .allow("", null)
  .custom((value, helpers) => {
    if (!value) return value;
    if (uploadedPathPattern.test(value)) return value;
    try {
      const parsed = new URL(value);
      if (["http:", "https:"].includes(parsed.protocol)) return value;
    } catch (e) {
      // không phải URL hợp lệ -> báo lỗi bên dưới
    }
    return helpers.error("string.uri");
  })
  .messages({
    "string.uri": "{{#label}} phải là URL http(s) hoặc đường dẫn ảnh đã tải lên hệ thống"
  });

const baseSchema = {
  deviceCode: Joi.string().trim().min(3).max(50).pattern(/^[a-zA-Z0-9_-]+$/),
  name: Joi.string().trim().min(3).max(100),
  location: Joi.string().trim().max(150).allow("", null),
  deviceType: Joi.string()
    .valid(...DEVICE_TYPES),
  description: Joi.string().trim().max(5000).allow("", null),
  imageUrl: imageUrlSchema,
  components: componentsSchema,
  groupIds: Joi.array().items(Joi.number().integer().positive()).unique().optional(),
  registrationMode: Joi.string().valid("mqtt", "manual").optional(),
  // System-managed fields - strip them out instead of forbidding
  isOnline: Joi.any().strip(),
  lastStatus: Joi.any().strip(),
  lastSeenAt: Joi.any().strip(),
  createdAt: Joi.any().strip(),
  updatedAt: Joi.any().strip(),
  id: Joi.any().strip()
};

// Schema for create - requires deviceCode, name, deviceType
const createDeviceSchema = Joi.object({
  ...baseSchema,
  deviceCode: baseSchema.deviceCode.required(),
  name: baseSchema.name.required(),
  deviceType: baseSchema.deviceType.required()
});

// Schema for update - all fields optional, at least 1 required
const updateDeviceSchema = Joi.object({
  deviceCode: baseSchema.deviceCode.optional(),
  name: baseSchema.name.optional(),
  location: baseSchema.location.optional(),
  deviceType: baseSchema.deviceType.optional(),
  description: baseSchema.description.optional(),
  imageUrl: baseSchema.imageUrl.optional(),
  components: baseSchema.components.optional(),
  isActive: Joi.boolean().optional(),
  // Additional fields from frontend
  firmwareVersion: Joi.string().trim().max(50).allow("", null).optional(),
  batteryLevel: Joi.number().integer().min(0).max(100).allow(null).optional(),
  powerStatus: Joi.string().trim().max(20).allow("", null).optional(),
  ipAddress: Joi.string().trim().max(50).allow("", null).optional(),
  macAddress: Joi.string().trim().max(20).allow("", null).optional(),  groupIds: Joi.array().items(Joi.number().integer().positive()).unique().optional(),
  registrationMode: Joi.string().valid("mqtt", "manual").optional(),  // System-managed fields - strip them out
  isOnline: Joi.any().strip(),
  lastStatus: Joi.any().strip(),
  lastSeenAt: Joi.any().strip(),
  createdAt: Joi.any().strip(),
  updatedAt: Joi.any().strip(),
  id: Joi.any().strip()
}).min(1);

module.exports = {
  createDeviceSchema,
  updateDeviceSchema
};

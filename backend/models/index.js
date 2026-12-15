const sequelize = require("../config/database");
const defineDevice = require("./device");
const defineSensorData = require("./sensorData");
const defineAlert = require("./alert");
const defineUser = require("./user");
const defineRule = require("./rule");
const defineSchedule = require("./schedule");
const defineSetting = require("./setting");
const defineAlertThreshold = require("./alertThreshold");
const defineDeviceCommand = require("./deviceCommand");
const defineEmailJob = require("./emailJob");
const defineAuditLog = require("./auditLog");
const defineUserDevicePermission = require("./userDevicePermission");
const defineDeviceGroup = require("./deviceGroup");
const defineDeviceGroupMember = require("./deviceGroupMember");
const defineRevokedDevice = require("./revokedDevice");
const defineCommandTemplate = require("./commandTemplate");
const defineNotificationSetting = require("./notificationSetting");
const defineControlMethod = require("./controlMethod");

const Device = defineDevice(sequelize);
const SensorData = defineSensorData(sequelize);
const Alert = defineAlert(sequelize);
const User = defineUser(sequelize);
const Rule = defineRule(sequelize);
const Schedule = defineSchedule(sequelize);
const Setting = defineSetting(sequelize);
const AlertThreshold = defineAlertThreshold(sequelize);
const DeviceCommand = defineDeviceCommand(sequelize);
const EmailJob = defineEmailJob(sequelize);
const AuditLog = defineAuditLog(sequelize);
const UserDevicePermission = defineUserDevicePermission(sequelize);
const DeviceGroup = defineDeviceGroup(sequelize);
const DeviceGroupMember = defineDeviceGroupMember(sequelize);
const RevokedDevice = defineRevokedDevice(sequelize);
const CommandTemplate = defineCommandTemplate(sequelize);
const NotificationSetting = defineNotificationSetting(sequelize);
const ControlMethod = defineControlMethod(sequelize);

// Relationships
Device.hasMany(SensorData, { foreignKey: "deviceId", as: "sensorData" });
SensorData.belongsTo(Device, { foreignKey: "deviceId", as: "device" });

Device.hasMany(Alert, { foreignKey: "deviceId", as: "alerts" });
Alert.belongsTo(Device, { foreignKey: "deviceId", as: "device" });
Device.hasMany(ControlMethod, { foreignKey: "deviceId", as: "controlMethods" });
ControlMethod.belongsTo(Device, { foreignKey: "deviceId", as: "device" });

Device.hasMany(Rule, { foreignKey: "triggerDeviceId", as: "triggerRules" });
Device.hasMany(Rule, { foreignKey: "actionDeviceId", as: "actionRules" });
Rule.belongsTo(Device, { foreignKey: "triggerDeviceId", as: "triggerDevice" });
Rule.belongsTo(Device, { foreignKey: "actionDeviceId", as: "actionDevice" });

Device.hasMany(Schedule, { foreignKey: "actionDeviceId", as: "schedules" });
Schedule.belongsTo(Device, { foreignKey: "actionDeviceId", as: "device" });

Device.hasMany(Setting, { foreignKey: "deviceId", as: "settings" });
Setting.belongsTo(Device, { foreignKey: "deviceId", as: "device" });
Device.hasMany(AlertThreshold, { foreignKey: "deviceId", as: "alertThresholds" });
AlertThreshold.belongsTo(Device, { foreignKey: "deviceId", as: "device" });

Device.hasMany(DeviceCommand, { foreignKey: "deviceId", as: "commands" });
DeviceCommand.belongsTo(Device, { foreignKey: "deviceId", as: "device" });

Alert.hasMany(EmailJob, { foreignKey: "alertId", as: "emailJobs" });
EmailJob.belongsTo(Alert, { foreignKey: "alertId", as: "alert" });

Alert.belongsTo(User, { foreignKey: "acknowledgedBy", as: "acknowledgedByUser" });
Alert.belongsTo(User, { foreignKey: "resolvedBy", as: "resolvedByUser" });

// AuditLog relationships
AuditLog.belongsTo(User, { foreignKey: "userId", as: "user" });

// User - Device Permissions
User.hasMany(UserDevicePermission, { foreignKey: "userId", as: "devicePermissions" });
UserDevicePermission.belongsTo(User, { foreignKey: "userId", as: "user" });
User.hasOne(NotificationSetting, { foreignKey: "userId", as: "notificationSettings" });
NotificationSetting.belongsTo(User, { foreignKey: "userId", as: "user" });

Device.hasMany(UserDevicePermission, { foreignKey: "deviceId", as: "userPermissions" });
UserDevicePermission.belongsTo(Device, { foreignKey: "deviceId", as: "device" });

// Device groups
DeviceGroup.hasMany(DeviceGroupMember, { foreignKey: "groupId", as: "members" });
DeviceGroupMember.belongsTo(DeviceGroup, { foreignKey: "groupId", as: "group" });
DeviceGroup.hasMany(DeviceGroupMember, { foreignKey: "groupId", as: "deviceMembers" });
Device.hasMany(DeviceGroupMember, { foreignKey: "deviceId", as: "groupMembers" });
DeviceGroupMember.belongsTo(Device, { foreignKey: "deviceId", as: "device" });
Device.belongsToMany(DeviceGroup, { through: DeviceGroupMember, foreignKey: "deviceId", otherKey: "groupId", as: "groups" });
DeviceGroup.belongsToMany(Device, { through: DeviceGroupMember, foreignKey: "groupId", otherKey: "deviceId", as: "devices" });
DeviceGroup.belongsTo(DeviceGroup, { foreignKey: "parentId", as: "parent" });
DeviceGroup.hasMany(DeviceGroup, { foreignKey: "parentId", as: "children" });

module.exports = {
  sequelize,
  User,
  Device,
  SensorData,
  Alert,
  Rule,
  Schedule,
  Setting,
  AlertThreshold,
  DeviceCommand,
  EmailJob,
  AuditLog,
  UserDevicePermission,
  DeviceGroup,
  DeviceGroupMember,
  RevokedDevice,
  CommandTemplate,
  NotificationSetting,
  ControlMethod
};

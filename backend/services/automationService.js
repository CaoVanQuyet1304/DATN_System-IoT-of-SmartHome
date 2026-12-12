const cron = require("node-cron");
const { Rule, Schedule, Device } = require("../models");
const { emitEvent } = require("./socketService");

let activeSchedules = new Map();
const ruleConditionState = new Map();
const processingRules = new Set();
const pendingRuleValues = new Map();
const runningSchedules = new Set();
const SCHEDULE_TIMEZONE = "Asia/Ho_Chi_Minh";

function getInverseActionPayload(actionPayload) {
  if (!actionPayload || typeof actionPayload !== "object") {
    return null;
  }

  const { action } = actionPayload;
  const payload = actionPayload.payload && typeof actionPayload.payload === "object"
    ? actionPayload.payload
    : {};
  const inverseActions = new Map([
    ["turn_on", "turn_off"],
    ["turn_off", "turn_on"],
    ["open", "close"],
    ["close", "open"],
    ["lock", "unlock"],
    ["unlock", "lock"]
  ]);
  const inverseAction = inverseActions.get(action);

  if (inverseAction) {
    return { ...actionPayload, action: inverseAction };
  }

  if (action === "setOutput" && ["ON", "OFF"].includes(payload.state)) {
    return {
      ...actionPayload,
      payload: { ...payload, state: payload.state === "ON" ? "OFF" : "ON" }
    };
  }

  return null;
}

// Nhãn tiếng Việt cho hành động điều khiển để thông báo dễ đọc
const AUTOMATION_ACTION_LABELS = {
  turn_on: "BẬT",
  turn_off: "TẮT",
  open: "MỞ",
  close: "ĐÓNG",
  lock: "KHÓA",
  unlock: "MỞ KHÓA"
};

function describeAutomationAction(actionPayload) {
  const action = actionPayload && actionPayload.action;
  const payload = actionPayload && actionPayload.payload;

  if (!action) {
    return null;
  }

  if (action === "setOutput" && payload && payload.state) {
    return `đặt đầu ra ${payload.state}`;
  }

  return AUTOMATION_ACTION_LABELS[action] || action;
}

/**
 * Phát thông báo thời gian thực khi luật tự động hoặc lịch trình kích hoạt thiết bị.
 * Sự kiện được gửi tới phòng của thiết bị đích và admin để người dùng quan sát được trên web.
 */
function emitAutomationTrigger({ source, sourceId, sourceName, device, actionPayload }) {
  if (!device || device.id == null) {
    return;
  }

  emitEvent("automation:trigger", {
    source, // "rule" | "schedule"
    sourceId,
    sourceName: sourceName || null,
    deviceId: device.id,
    deviceName: device.name || device.deviceCode || null,
    deviceCode: device.deviceCode || null,
    action: (actionPayload && actionPayload.action) || null,
    actionLabel: describeAutomationAction(actionPayload),
    actionPayload: (actionPayload && actionPayload.payload) || {},
    triggeredAt: new Date().toISOString()
  });
}

async function initializeAutomation() {
  for (const task of activeSchedules.values()) {
    task.stop();
  }
  activeSchedules.clear();

  const schedules = await Schedule.findAll({ where: { isActive: true } });
  schedules.forEach(schedule => {
    registerSchedule(schedule);
  });
  console.log(`[Automation] Đã khởi tạo ${schedules.length} lịch trình`);
}

function registerSchedule(schedule) {
  const scheduleId = String(schedule.id);
  if (activeSchedules.has(scheduleId)) {
    activeSchedules.get(scheduleId).stop();
    activeSchedules.delete(scheduleId);
  }

  if (schedule.isActive === false) {
    return false;
  }

  if (!cron.validate(schedule.cronExpression)) {
    console.error(`[Automation] Cron không hợp lệ cho lịch "${schedule.name}": ${schedule.cronExpression}`);
    return false;
  }

  const { publishDeviceCommand } = require("./mqttService");
  const task = cron.schedule(schedule.cronExpression, async () => {
    if (runningSchedules.has(scheduleId)) {
      return;
    }

    runningSchedules.add(scheduleId);
    try {
      const device = await Device.findByPk(schedule.actionDeviceId);
      if (!device) {
        console.warn(`[Automation] Device ${schedule.actionDeviceId} not found for schedule "${schedule.name}"`);
        return;
      }
      
      console.log(`[Automation] Lịch trình "${schedule.name}" kích hoạt thiết bị ${device.deviceCode}`);
      await publishDeviceCommand(device.deviceCode, schedule.actionPayload);
      emitAutomationTrigger({
        source: "schedule",
        sourceId: schedule.id,
        sourceName: schedule.name,
        device,
        actionPayload: schedule.actionPayload
      });
    } catch (error) {
      console.error(`[Automation] Lỗi thực thi lịch trình ${schedule.id}:`, error.message);
    } finally {
      runningSchedules.delete(scheduleId);
    }
  }, { timezone: SCHEDULE_TIMEZONE });

  activeSchedules.set(scheduleId, task);
  return true;
}

function removeSchedule(scheduleId) {
  const normalizedId = String(scheduleId);
  if (activeSchedules.has(normalizedId)) {
    activeSchedules.get(normalizedId).stop();
    activeSchedules.delete(normalizedId);
  }
}

function resetRuleState(ruleId) {
  const normalizedId = String(ruleId);
  ruleConditionState.delete(normalizedId);
  pendingRuleValues.delete(normalizedId);
}

async function evaluateRule(rule, value, publishDeviceCommand) {
  const ruleId = String(rule.id);
  const threshold = Number(rule.threshold);
  const val = Number(value);
  let triggered = false;

  switch (rule.conditionOp) {
    case ">": triggered = val > threshold; break;
    case "<": triggered = val < threshold; break;
    case "==": triggered = val === threshold; break;
    case ">=": triggered = val >= threshold; break;
    case "<=": triggered = val <= threshold; break;
  }

  if (triggered) {
    if (ruleConditionState.has(ruleId)) {
      return;
    }

    const actionDevice = await Device.findByPk(rule.actionDeviceId);
    if (!actionDevice) {
      console.warn(`[Automation] Action device ${rule.actionDeviceId} not found for rule "${rule.name}"`);
      return;
    }

    console.log(`[Automation] Điều kiện luật "${rule.name}" vừa chuyển sang đúng. Gửi lệnh đến ${actionDevice.deviceCode}`);
    await publishDeviceCommand(actionDevice.deviceCode, rule.actionPayload);
    emitAutomationTrigger({
      source: "rule",
      sourceId: rule.id,
      sourceName: rule.name,
      device: actionDevice,
      actionPayload: rule.actionPayload
    });
    ruleConditionState.set(ruleId, true);

    const updates = {
      executionCount: Number(rule.executionCount || 0) + 1,
      lastExecutedAt: new Date()
    };
    if (rule.isOneTime) {
      updates.isActive = false;
    }
    await rule.update(updates);
    return;
  }

  if (!ruleConditionState.has(ruleId)) {
    return;
  }

  if (rule.isOneTime) {
    ruleConditionState.delete(ruleId);
    return;
  }

  const inversePayload = getInverseActionPayload(rule.actionPayload);
  if (inversePayload) {
    const actionDevice = await Device.findByPk(rule.actionDeviceId);
    if (!actionDevice) {
      console.warn(`[Automation] Action device ${rule.actionDeviceId} not found for rule "${rule.name}"`);
      return;
    }

    console.log(`[Automation] Điều kiện luật "${rule.name}" không còn đúng. Gửi lệnh đối ứng đến ${actionDevice.deviceCode}`);
    await publishDeviceCommand(actionDevice.deviceCode, inversePayload);
  }

  ruleConditionState.delete(ruleId);
}

async function checkRules(triggerDeviceId, dataType, value) {
  const { publishDeviceCommand } = require("./mqttService");
  const rules = await Rule.findAll({
    where: {
      triggerDeviceId,
      triggerDataType: dataType,
      isActive: true
    }
  });

  for (const rule of rules) {
    const ruleId = String(rule.id);
    if (processingRules.has(ruleId)) {
      pendingRuleValues.set(ruleId, value);
      continue;
    }

    processingRules.add(ruleId);
    let currentValue = value;
    try {
      while (true) {
        try {
          await evaluateRule(rule, currentValue, publishDeviceCommand);
        } catch (error) {
          console.error(`[Automation] Lỗi xử lý luật ${rule.id}:`, error.message);
        }

        if (!pendingRuleValues.has(ruleId)) {
          break;
        }
        currentValue = pendingRuleValues.get(ruleId);
        pendingRuleValues.delete(ruleId);
      }
    } finally {
      processingRules.delete(ruleId);
    }
  }
}

module.exports = {
  initializeAutomation,
  registerSchedule,
  removeSchedule,
  checkRules,
  resetRuleState
};

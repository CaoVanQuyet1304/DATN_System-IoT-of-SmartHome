const { SensorData, Alert } = require("../models");
const env = require("../config/env");
const { Op } = require("sequelize");

/**
 * Retention policy settings (configurable via environment variables)
 */
const RETENTION = {
  // Keep sensor data for 30 days, then delete
  sensorDataDays: Number(process.env.RETENTION_SENSOR_DATA_DAYS || 30),
  // Keep alerts for 90 days
  alertDays: Number(process.env.RETENTION_ALERT_DAYS || 90),
  // Keep audit logs for 180 days
  auditLogDays: Number(process.env.RETENTION_AUDIT_LOG_DAYS || 180)
};

/**
 * Clean old sensor data
 */
async function cleanOldSensorData() {
  try {
    const cutoffDate = new Date(Date.now() - RETENTION.sensorDataDays * 24 * 60 * 60 * 1000);
    
    const deleted = await SensorData.destroy({
      where: {
        receivedAt: {          // SensorData dùng receivedAt
          [Op.lt]: cutoffDate
        }
      }
    });

    if (deleted > 0) {
      console.log(`[DataRetention] Đã xóa ${deleted} dòng sensor_data cũ (trước ${cutoffDate.toISOString()})`);
    }

    return deleted;
  } catch (error) {
    console.error("[DataRetention] Lỗi xóa sensor data cũ:", error.message);
    throw error;
  }
}

/**
 * Clean resolved/archived alerts
 */
async function cleanOldAlerts() {
  try {
    const cutoffDate = new Date(Date.now() - RETENTION.alertDays * 24 * 60 * 60 * 1000);
    
    // Only delete resolved alerts older than retention period
    const deleted = await Alert.destroy({
      where: {
        status: "resolved",
        resolvedAt: {
          [Op.lt]: cutoffDate
        }
      }
    });

    if (deleted > 0) {
      console.log(`[DataRetention] Đã xóa ${deleted} cảnh báo cũ (trước ${cutoffDate.toISOString()})`);
    }

    return deleted;
  } catch (error) {
    console.error("[DataRetention] Lỗi xóa alerts cũ:", error.message);
    throw error;
  }
}

/**
 * Clean old audit logs
 */
async function cleanOldAuditLogs() {
  try {
    const { AuditLog } = require("../models");
    if (!AuditLog) return 0;

    const cutoffDate = new Date(Date.now() - RETENTION.auditLogDays * 24 * 60 * 60 * 1000);
    
    const deleted = await AuditLog.destroy({
      where: {
        createdAt: {
          [Op.lt]: cutoffDate
        }
      }
    });

    if (deleted > 0) {
      console.log(`[DataRetention] Đã xóa ${deleted} audit logs cũ (trước ${cutoffDate.toISOString()})`);
    }

    return deleted;
  } catch (error) {
    console.error("[DataRetention] Lỗi xóa audit logs cũ:", error.message);
  }
}

/**
 * Start the retention policy worker (runs daily)
 */
function startRetentionPolicyWorker() {
  // Run at 02:00 AM every day
  const schedule = require("node-cron");
  
  schedule.schedule("0 2 * * *", async () => {
    try {
      console.log("[DataRetention] Bắt đầu xóa dữ liệu cũ...");
      await cleanOldSensorData();
      await cleanOldAlerts();
      await cleanOldAuditLogs();
      console.log("[DataRetention] Hoàn thành xóa dữ liệu cũ");
    } catch (error) {
      console.error("[DataRetention] Lỗi định kỳ:", error.message);
    }
  });

  console.log("[DataRetention] Công nhân retention policy đã khởi động");
}

/**
 * Manual cleanup (for testing or manual triggers)
 */
async function manualCleanup() {
  try {
    console.log("[DataRetention] Bắt đầu quá trình xóa thủ công...");
    const sensorDeleted = await cleanOldSensorData();
    const alertsDeleted = await cleanOldAlerts();
    const auditDeleted = await cleanOldAuditLogs();

    return {
      sensorData: sensorDeleted,
      alerts: alertsDeleted,
      auditLogs: auditDeleted
    };
  } catch (error) {
    console.error("[DataRetention] Lỗi quá trình xóa thủ công:", error.message);
    throw error;
  }
}

module.exports = {
  RETENTION,
  cleanOldSensorData,
  cleanOldAlerts,
  cleanOldAuditLogs,
  startRetentionPolicyWorker,
  manualCleanup
};
const { Op } = require("sequelize");
const { EmailJob, Alert } = require("../models");
const { sendAlertEmail, isEmailConfigured } = require("./emailService");
const env = require("../config/env");
const { emitEvent } = require("./socketService");

const BASE_DELAY_MS = 5000;

function computeNextAttemptAt(now, retryCount) {
  // Exponential backoff: BASE * 2^retryCount (cap to avoid unbounded growth)
  const delay = Math.min(BASE_DELAY_MS * Math.pow(2, retryCount), 15 * 60 * 1000);
  return new Date(now.getTime() + delay);
}

async function enqueueEmailJobForAlert(alert, emailPayload) {
  if (!isEmailConfigured()) return null;

  const alertId = typeof alert?.id === "number" ? alert.id : alert?.id;
  if (!alertId) return null;

  const existing = await EmailJob.findOne({
    where: {
      alertId,
      status: {
        [Op.in]: ["pending", "processing"]
      }
    }
  });

  if (existing) {
    return existing;
  }

  const job = await EmailJob.create({
    alertId,
    deviceId: alert.deviceId,
    toEmail: emailPayload.toEmail,
    subject: emailPayload.subject,
    body: emailPayload.body,
    status: "pending",
    retryCount: 0,
    maxRetries: emailPayload.maxRetries ?? env.email.retryMaxRetries ?? 5,
    nextAttemptAt: new Date()
  });

  return job;
}

async function processDueEmailJobs() {
  if (!isEmailConfigured()) return;

  const now = new Date();
  const jobs = await EmailJob.findAll({
    where: {
      status: "pending",
      nextAttemptAt: {
        [Op.lte]: now
      }
    },
    order: [["nextAttemptAt", "ASC"]],
    limit: 10
  });

  for (const job of jobs) {
    // Mark processing
    await job.update({ status: "processing" });

    try {
      const alert = await Alert.findByPk(job.alertId);
      if (!alert) {
        await job.update({ status: "failed", lastError: "Alert not found", nextAttemptAt: null });
        continue;
      }

      if (alert.emailSent) {
        await job.update({ status: "sent", nextAttemptAt: null });
        continue;
      }

      const ok = await sendAlertEmail({
        to: job.toEmail,
        subject: job.subject,
        text: job.body,
        html: null
      });

      if (!ok) {
        throw new Error("Email sending returned false");
      }

      await Alert.update(
        { emailSent: true },
        { where: { id: job.alertId } }
      );
      await job.update({ status: "sent", nextAttemptAt: null });

      const updatedAlert = await Alert.findByPk(job.alertId);
      emitEvent("alert:update", updatedAlert);
    } catch (error) {
      const retryCount = job.retryCount + 1;
      const shouldRetry = retryCount < (job.maxRetries ?? env.email.retryMaxRetries ?? 5);

      if (!shouldRetry) {
        await job.update({
          status: "failed",
          retryCount,
          lastError: error?.message || "Unknown email worker error",
          nextAttemptAt: null
        });
        continue;
      }

      await job.update({
        status: "pending",
        retryCount,
        lastError: error?.message || "Unknown email worker error",
        nextAttemptAt: computeNextAttemptAt(now, retryCount)
      });
    }
  }
}

function startEmailQueueWorker() {
  // Process every 5s to make demo responsive; adjust for production.
  setInterval(() => {
    processDueEmailJobs().catch((error) => {
      console.error("[EmailQueue] Lỗi xử lý email job:", error.message);
    });
  }, 5000);
}

module.exports = {
  enqueueEmailJobForAlert,
  processDueEmailJobs,
  startEmailQueueWorker
};


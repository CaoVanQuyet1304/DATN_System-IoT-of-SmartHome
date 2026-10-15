const nodemailer = require("nodemailer");
const env = require("../config/env");

function isEmailConfigured() {
  return Boolean(env.email.host && env.email.to && env.email.from);
}

function getTransporter() {
  return nodemailer.createTransport({
    host: env.email.host,
    port: env.email.port,
    secure: env.email.port === 465,
    auth: env.email.user
      ? {
          user: env.email.user,
          pass: env.email.pass
        }
      : undefined
  });
}

async function sendAlertEmail({ to, from, subject, text, html }) {
  if (!isEmailConfigured()) {
    return false;
  }

  const transporter = getTransporter();

  await transporter.sendMail({
    from: from || env.email.from,
    to: to || env.email.to,
    subject,
    text,
    html
  });

  return true;
}

module.exports = {
  isEmailConfigured,
  sendAlertEmail
};


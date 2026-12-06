// TV4
// Gửi mail bằng SMTP, để ticketEmailService gọi tới
const nodemailer = require("nodemailer");
const {
  getBrevoApiKey,
  sendBrevoTransactionalEmail,
} = require("../utils/emailService");

let cachedTransporter = null;
let cachedKey = "";

const isMailConfigured = () =>
  Boolean(getBrevoApiKey() || process.env.SMTP_HOST);

const getTransporter = () => {
  const key = [
    process.env.SMTP_HOST,
    process.env.SMTP_PORT,
    process.env.SMTP_SECURE,
    process.env.SMTP_USER,
    process.env.SMTP_PASS,
  ].join("|");
  if (cachedTransporter && cachedKey === key) return cachedTransporter;

  const port = Number(process.env.SMTP_PORT) || 587;
  const config = {
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
  };
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    config.auth = { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS };
  }
  cachedTransporter = nodemailer.createTransport(config);
  cachedKey = key;
  return cachedTransporter;
};

const getSender = () =>
  process.env.MAIL_FROM || process.env.SMTP_USER || "Movie Booking <no-reply@moviebooking.local>";

const sendMail = async ({ to, subject, html, text, attachments = [] }) => {
  if (!to) return { sent: false, skipped: true, reason: "Người nhận chưa có email" };

  if (!isMailConfigured()) {
    console.log(`[Mail] Chưa cấu hình SMTP, bỏ qua email "${subject}" gửi tới ${to}`);
    return { sent: false, skipped: true, reason: "Máy chủ chưa cấu hình SMTP" };
  }

  try {
    if (getBrevoApiKey()) {
      await sendBrevoTransactionalEmail({
        to,
        subject,
        html,
        text,
        attachments,
      });
      console.log(`[Mail] Đã gửi email "${subject}" tới ${to} (Brevo API)`);
      return { sent: true, skipped: false };
    }

    await getTransporter().sendMail({ from: getSender(), to, subject, html, text, attachments });
    console.log(`[Mail] Đã gửi email "${subject}" tới ${to}`);
    return { sent: true, skipped: false };
  } catch (error) {
    console.error(`[Mail] Gửi email thất bại tới ${to}:`, error.message);
    return { sent: false, skipped: false, reason: error.message };
  }
};

module.exports = { isMailConfigured, sendMail };

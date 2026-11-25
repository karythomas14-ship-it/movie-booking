/**
 * Dịch vụ gửi email của TV1 (Quên mật khẩu / Phản hồi liên hệ / Thông báo hệ thống)
 * - Sử dụng Nodemailer với cấu hình SMTP thật từ server/.env (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM).
 * - Cổng 465 bắt buộc sử dụng secure: true (Implicit TLS cho Gmail SMTP).
 * - Tuyệt đối KHÔNG in link reset password, raw token hoặc mật khẩu SMTP ra Terminal.
 */

const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");
const nodemailer = require("nodemailer");

const ENV_PATH = path.resolve(__dirname, "../.env");

/**
 * Đọc cấu hình SMTP mới nhất (tự động đồng bộ từ server/.env nếu process chưa kịp nạp)
 */
const getSmtpConfig = () => {
  if (fs.existsSync(ENV_PATH)) {
    dotenv.config({ path: ENV_PATH, override: true, quiet: true });
  }

  const user = String(
    process.env.SMTP_USER || process.env.EMAIL_USER || ""
  ).trim();

  // Google App Password thường được copy kèm khoảng trắng (19 ký tự -> chuẩn hóa về 16 ký tự)
  const rawPass = String(
    process.env.SMTP_PASS || process.env.EMAIL_PASS || ""
  ).trim();
  const pass = rawPass.replace(/\s+/g, "");

  const host = String(
    process.env.SMTP_HOST ||
      process.env.EMAIL_HOST ||
      (user ? "smtp.gmail.com" : "")
  ).trim();

  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT) || 465;

  // Gmail cổng 465 bắt buộc secure: true
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? String(process.env.SMTP_SECURE).trim().toLowerCase() === "true"
      : port === 465;

  const from =
    process.env.SMTP_FROM ||
    (user
      ? `"Movie Booking Cinema" <${user}>`
      : '"Movie Booking Cinema" <no-reply@moviebooking.vn>');

  return {
    host,
    port,
    secure,
    user,
    pass,
    from,
    isConfigured: Boolean(host && port && user && pass),
  };
};

/**
 * Khởi tạo Nodemailer Transporter chuẩn cho Gmail SMTP
 */
const createSmtpTransporter = () => {
  const config = getSmtpConfig();

  if (!config.isConfigured) {
    const err = new Error("Chưa cấu hình đầy đủ biến môi trường SMTP.");
    err.code = "SMTP_NOT_CONFIGURED";
    throw err;
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  });

  return { transporter, config };
};

/**
 * Kiểm tra kết nối và xác thực SMTP (chỉ trả về thông tin và mã lỗi an toàn, không lộ secret)
 */
const verifySmtpConnection = async () => {
  try {
    const { transporter, config } = createSmtpTransporter();
    await transporter.verify();
    return {
      ok: true,
      host: config.host,
      port: config.port,
      secure: config.secure,
    };
  } catch (error) {
    return {
      ok: false,
      code: error.code || "SMTP_VERIFY_FAILED",
      responseCode: error.responseCode || null,
      command: error.command || null,
    };
  }
};

/**
 * Gửi email hướng dẫn đặt lại mật khẩu qua SMTP thật
 * - Ném lỗi (throw) nếu SMTP chưa cấu hình hoặc gửi thất bại để Controller xử lý trả lỗi 500
 * - Tuyệt đối không in resetUrl hoặc token ra Terminal
 * @param {{ to: string, fullName: string, resetUrl: string, expiresInMinutes?: number }} options
 */
const sendPasswordResetEmail = async ({
  to,
  fullName,
  resetUrl,
  expiresInMinutes = 15,
}) => {
  const { transporter, config } = createSmtpTransporter();

  const subject = "[Movie Booking] Yêu cầu đặt lại mật khẩu tài khoản";

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #0c0c0e; color: #f5f5f5; border: 1px solid #e50914; border-radius: 12px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #e50914, #8a0610); padding: 20px 24px;">
        <h2 style="margin: 0; color: #ffffff; font-size: 20px;">★ MOVIE BOOKING CINEMA</h2>
      </div>
      <div style="padding: 24px;">
        <p style="margin-top: 0;">Xin chào <strong>${fullName || "Thành viên"}</strong>,</p>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản liên kết với địa chỉ email này.</p>
        <p>Vui lòng nhấn vào nút bên dưới để thiết lập mật khẩu mới (liên kết chỉ sử dụng 1 lần và có hiệu lực trong <strong>${expiresInMinutes} phút</strong>):</p>
        <div style="margin: 26px 0; text-align: center;">
          <a href="${resetUrl}" style="display: inline-block; padding: 12px 26px; background: #e50914; color: #ffffff; text-decoration: none; font-weight: 700; border-radius: 999px;">
            Đặt lại mật khẩu
          </a>
        </div>
        <p style="font-size: 13px; color: #a1a1aa;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này. Tài khoản của bạn vẫn an toàn.</p>
      </div>
    </div>
  `;

  const info = await transporter.sendMail({
    from: config.from,
    to,
    subject,
    html,
  });

  if (process.env.NODE_ENV !== "test") {
    console.info(
      `[EmailService] Đã gửi email đặt lại mật khẩu qua SMTP (host=${config.host}, port=${config.port}, secure=${config.secure}, messageId=${info.messageId || "ok"})`
    );
  }

  return {
    sent: true,
    mode: "smtp",
    messageId: info.messageId || null,
  };
};

/**
 * Gửi email phản hồi yêu cầu liên hệ của khách hàng từ Admin
 * @param {{ to: string, fullName: string, subject: string, customerMessage: string, adminReply: string }} options
 */
const sendContactReplyEmail = async ({
  to,
  fullName,
  subject,
  customerMessage,
  adminReply,
}) => {
  if (process.env.NODE_ENV === "test") {
    return { sent: false, mode: "mock_not_sent" };
  }

  const config = getSmtpConfig();
  if (!config.isConfigured) {
    return { sent: false, mode: "mock_not_sent" };
  }

  const { transporter } = createSmtpTransporter();
  const mailSubject = `[Movie Booking] Phản hồi yêu cầu hỗ trợ: ${subject}`;

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: 0 auto; background: #0c0c0e; color: #f5f5f5; border: 1px solid #e50914; border-radius: 12px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #e50914, #8a0610); padding: 18px 24px;">
        <h2 style="margin: 0; color: #ffffff; font-size: 19px;">★ BỘ PHẬN HỖ TRỢ MOVIE BOOKING</h2>
      </div>
      <div style="padding: 24px;">
        <p style="margin-top: 0;">Xin chào <strong>${fullName || "Quý khách"}</strong>,</p>
        <p>Chúng tôi gửi phản hồi đối với yêu cầu liên hệ của bạn về chủ đề <strong>"${subject}"</strong>:</p>
        <div style="padding: 16px; border-radius: 10px; background: #16161a; border-left: 3px solid #e50914; margin: 18px 0; white-space: pre-line; color: #ffffff;">
          ${adminReply}
        </div>
        <p style="font-size: 13px; color: #a1a1aa; margin-bottom: 6px;">Nội dung bạn đã gửi trước đó:</p>
        <blockquote style="margin: 0; padding: 10px 14px; background: #111114; border-radius: 8px; color: #a1a1aa; font-size: 13px;">
          ${customerMessage}
        </blockquote>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: config.from,
    to,
    subject: mailSubject,
    html,
  });

  return { sent: true, mode: "smtp_sent" };
};

module.exports = {
  sendPasswordResetEmail,
  sendContactReplyEmail,
  verifySmtpConnection,
  getSmtpConfig,
};

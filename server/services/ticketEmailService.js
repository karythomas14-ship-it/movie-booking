// TV4
// Soạn và gửi email vé kèm mã QR
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
require("../models/User");
require("../models/Movie");
require("../models/Cinema");
require("../models/Room");
require("../models/Showtime");
const { sendMail } = require("./mailService");
const { ticketCodeOf, generateQrBuffer } = require("../utils/ticketUtils");

const QR_CONTENT_ID = "ticket-qr";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatMoney = (value) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;

const formatDateTime = (value) =>
  new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

const loadBookingForEmail = (bookingId) =>
  Booking.findById(bookingId)
    .populate({ path: "userId", select: "fullName email" })
    .populate({
      path: "showtimeId",
      select: "-seats",
      populate: [
        { path: "movieId", select: "title" },
        { path: "cinemaId", select: "name address" },
        { path: "roomId", select: "name roomType" },
      ],
    });

const row = (label, value) =>
  `<tr><td style="padding:6px 0;color:#666;width:140px;vertical-align:top">${escapeHtml(label)}</td>` +
  `<td style="padding:6px 0;font-weight:600">${value}</td></tr>`;

const buildEmailContent = ({ booking, payment, ticketCode }) => {
  const user = booking.userId;
  const showtime = booking.showtimeId;
  const movie = showtime?.movieId;
  const cinema = showtime?.cinemaId;
  const room = showtime?.roomId;

  const comboLines = (booking.combos || []).map(
    (combo) => `${escapeHtml(combo.name)} x${combo.quantity} (${formatMoney(combo.price * combo.quantity)})`
  );

  const rows = [
    row("Mã vé", escapeHtml(ticketCode)),
    row("Phim", escapeHtml(movie?.title || "—")),
    row("Rạp", escapeHtml([cinema?.name, cinema?.address].filter(Boolean).join(" - ") || "—")),
    row(
      "Phòng",
      escapeHtml(room ? `${room.name}${room.roomType ? ` (${room.roomType})` : ""}` : "—")
    ),
    row("Giờ chiếu", showtime?.startTime ? escapeHtml(formatDateTime(showtime.startTime)) : "—"),
    row("Ghế", escapeHtml(booking.seats.join(", "))),
  ];
  if (comboLines.length > 0) rows.push(row("Combo", comboLines.join("<br/>")));
  if (booking.voucherCode) {
    rows.push(
      row(
        "Mã giảm giá",
        `${escapeHtml(booking.voucherCode)} (-${escapeHtml(formatMoney(booking.discountAmount))})`
      )
    );
  }
  rows.push(row("Tổng thanh toán", escapeHtml(formatMoney(booking.totalAmount))));
  if (payment) {
    rows.push(row("Mã giao dịch", escapeHtml(payment.transactionCode || "—")));
  }
  if (booking.pointsEarned > 0) {
    rows.push(row("Điểm tích lũy", `+${booking.pointsEarned} điểm`));
  }

  const html = `<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#111">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e5">
      <div style="background:#e50914;color:#fff;padding:20px 24px">
        <div style="font-size:12px;letter-spacing:2px">MOVIE BOOKING</div>
        <h1 style="margin:6px 0 0;font-size:22px">Đặt vé thành công</h1>
      </div>
      <div style="padding:24px">
        <p style="margin:0 0 16px">Xin chào ${escapeHtml(user?.fullName || "quý khách")}, vé của bạn đã được xác nhận. Vui lòng xuất trình mã QR bên dưới tại quầy soát vé.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px">${rows.join("")}</table>
        <div style="text-align:center;margin-top:24px">
          <img src="cid:${QR_CONTENT_ID}" alt="Mã QR vé ${escapeHtml(ticketCode)}" width="200" height="200" style="border:1px solid #e5e5e5;border-radius:8px"/>
          <div style="margin-top:8px;font-family:monospace;font-size:18px;letter-spacing:3px">${escapeHtml(ticketCode)}</div>
        </div>
      </div>
      <div style="padding:14px 24px;background:#fafafa;color:#888;font-size:12px">Cảm ơn bạn đã đặt vé tại Movie Booking.</div>
    </div>
  </body>
</html>`;

  const text = [
    `Đặt vé thành công - Mã vé ${ticketCode}`,
    `Phim: ${movie?.title || "—"}`,
    `Giờ chiếu: ${showtime?.startTime ? formatDateTime(showtime.startTime) : "—"}`,
    `Ghế: ${booking.seats.join(", ")}`,
    `Tổng thanh toán: ${formatMoney(booking.totalAmount)}`,
  ].join("\n");

  return { html, text };
};

const sendTicketEmail = async (bookingId) => {
  const booking = await loadBookingForEmail(bookingId);
  if (!booking) return { sent: false, skipped: true, reason: "Không tìm thấy đơn đặt vé" };
  if (booking.status !== "confirmed") {
    return { sent: false, skipped: true, reason: "Đơn chưa được thanh toán" };
  }

  const recipient = booking.userId?.email;
  const payment = await Payment.findOne({ bookingId: booking._id, status: "success" }).sort({
    paidAt: -1,
  });
  const ticketCode = ticketCodeOf(booking._id);
  const { html, text } = buildEmailContent({ booking, payment, ticketCode });
  const qrBuffer = await generateQrBuffer(booking._id);

  return sendMail({
    to: recipient,
    subject: `Vé xem phim ${ticketCode} - ${booking.showtimeId?.movieId?.title || "Movie Booking"}`,
    html,
    text,
    attachments: [
      {
        filename: `ve-${ticketCode}.png`,
        content: qrBuffer,
        cid: QR_CONTENT_ID,
        contentType: "image/png",
      },
    ],
  });
};

module.exports = { sendTicketEmail, escapeHtml };

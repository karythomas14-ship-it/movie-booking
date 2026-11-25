import { useState } from "react";
import { sendContactMessage } from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-auth.css";
import "../../styles/tv1-content.css";

function Contact() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });
  const [errors, setErrors] = useState({});
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errs = {};
    if (!form.fullName.trim()) {
      errs.fullName = "Vui lòng nhập họ và tên";
    }
    if (!form.email.trim()) {
      errs.email = "Vui lòng nhập địa chỉ email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = "Địa chỉ email không đúng định dạng";
    }
    if (!form.subject.trim()) {
      errs.subject = "Vui lòng nhập tiêu đề liên hệ";
    }
    if (!form.message.trim() || form.message.trim().length < 10) {
      errs.message = "Nội dung liên hệ cần ít nhất 10 ký tự";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setStatusMsg({ type: "", text: "" });
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await sendContactMessage(form);
      setStatusMsg({
        type: "success",
        text:
          res?.message ||
          "Cảm ơn bạn đã gửi phản hồi! Bộ phận hỗ trợ khách hàng sẽ phản hồi qua email sớm nhất.",
      });
      setForm({
        fullName: "",
        email: "",
        phone: "",
        subject: "",
        message: "",
      });
    } catch (error) {
      setStatusMsg({
        type: "error",
        text:
          error.response?.data?.message ||
          "Không thể gửi biểu mẫu liên hệ lúc này. Vui lòng thử lại sau.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="tv1-content-page">
      <div className="tv1-subpage-hero">
        <div className="tv1-container">
          <span className="tv1-section-kicker">★ HỖ TRỢ KHÁCH HÀNG</span>
          <h1 className="tv1-subpage-title">Liên Hệ &amp; Góp Ý</h1>
          <p className="tv1-subpage-desc">
            Gửi câu hỏi về đặt vé, thẻ thành viên M&apos;Friends hoặc góp ý chất
            lượng dịch vụ. Đội ngũ hỗ trợ luôn sẵn sàng lắng nghe bạn.
          </p>
        </div>
      </div>

      <div className="tv1-container">
        <div className="tv1-two-col-grid">
          {/* CỘT TRÁI: KÊNH TIẾP NHẬN HỖ TRỢ */}
          <div className="tv1-account-card">
            <h2 style={{ fontSize: 22, color: "#fff", marginTop: 0 }}>
              Thông Tin Hỗ Trợ Hệ Thống
            </h2>
            <p style={{ color: "#a1a1aa", fontSize: 14, lineHeight: 1.6 }}>
              Các kênh tiếp nhận phản hồi dành cho thành viên sử dụng hệ thống
              Movie Booking:
            </p>

            <div style={{ display: "grid", gap: 14, marginTop: 18 }}>
              <div style={{ padding: 14, borderRadius: 12, background: "#18181c" }}>
                <strong style={{ color: "#ff5c66", display: "block" }}>
                  🕒 Khung giờ hỗ trợ trực tuyến
                </strong>
                <span style={{ color: "#d4d4d8", fontSize: 14 }}>
                  08:00 – 23:00 (Tất cả các ngày trong tuần)
                </span>
              </div>

              <div style={{ padding: 14, borderRadius: 12, background: "#18181c" }}>
                <strong style={{ color: "#ff5c66", display: "block" }}>
                  🎟️ Hỗ trợ sự cố đặt vé &amp; vé điện tử QR
                </strong>
                <span style={{ color: "#d4d4d8", fontSize: 14 }}>
                  Vui lòng ghi rõ mã đơn đặt vé hoặc email tài khoản trong nội
                  dung liên hệ để được kiểm tra nhanh nhất.
                </span>
              </div>

              <div style={{ padding: 14, borderRadius: 12, background: "#18181c" }}>
                <strong style={{ color: "#ff5c66", display: "block" }}>
                  ★ Chính sách tài khoản &amp; điểm thành viên
                </strong>
                <span style={{ color: "#d4d4d8", fontSize: 14 }}>
                  Hỗ trợ khôi phục tài khoản, giải đáp quy tắc cộng điểm
                  M&apos;Friends và nâng hạng thẻ.
                </span>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: BIỂU MẪU LIÊN HỆ */}
          <div className="tv1-account-card">
            <h2 style={{ fontSize: 22, color: "#fff", marginTop: 0 }}>
              Gửi Yêu Cầu Hỗ Trợ
            </h2>

            {statusMsg.text && (
              <div
                className={`tv1-alert ${
                  statusMsg.type === "success"
                    ? "tv1-alert-success"
                    : "tv1-alert-error"
                }`}
                role="alert"
              >
                <span className="tv1-alert-icon">
                  {statusMsg.type === "success" ? "✓" : "⚠"}
                </span>
                <span>{statusMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="tv1-form" noValidate>
              <div className="tv1-form-row">
                <div className="tv1-field">
                  <label htmlFor="contact-name">
                    Họ và tên <span className="tv1-required">*</span>
                  </label>
                  <div
                    className={`tv1-input-wrap ${
                      errors.fullName ? "tv1-input-error" : ""
                    }`}
                  >
                    <input
                      id="contact-name"
                      type="text"
                      placeholder="Nhập họ tên của bạn"
                      value={form.fullName}
                      onChange={(e) => {
                        setForm({ ...form, fullName: e.target.value });
                        if (errors.fullName) setErrors({ ...errors, fullName: "" });
                      }}
                      disabled={submitting}
                    />
                  </div>
                  {errors.fullName && (
                    <p className="tv1-field-error">{errors.fullName}</p>
                  )}
                </div>

                <div className="tv1-field">
                  <label htmlFor="contact-email">
                    Địa chỉ Email <span className="tv1-required">*</span>
                  </label>
                  <div
                    className={`tv1-input-wrap ${
                      errors.email ? "tv1-input-error" : ""
                    }`}
                  >
                    <input
                      id="contact-email"
                      type="email"
                      placeholder="email@example.com"
                      value={form.email}
                      onChange={(e) => {
                        setForm({ ...form, email: e.target.value });
                        if (errors.email) setErrors({ ...errors, email: "" });
                      }}
                      disabled={submitting}
                    />
                  </div>
                  {errors.email && (
                    <p className="tv1-field-error">{errors.email}</p>
                  )}
                </div>
              </div>

              <div className="tv1-form-row">
                <div className="tv1-field">
                  <label htmlFor="contact-phone">Số điện thoại</label>
                  <div className="tv1-input-wrap">
                    <input
                      id="contact-phone"
                      type="tel"
                      placeholder="Tùy chọn (VD: 0987654321)"
                      value={form.phone}
                      onChange={(e) =>
                        setForm({ ...form, phone: e.target.value })
                      }
                      disabled={submitting}
                    />
                  </div>
                </div>

                <div className="tv1-field">
                  <label htmlFor="contact-subject">
                    Chủ đề cần hỗ trợ <span className="tv1-required">*</span>
                  </label>
                  <div
                    className={`tv1-input-wrap ${
                      errors.subject ? "tv1-input-error" : ""
                    }`}
                  >
                    <input
                      id="contact-subject"
                      type="text"
                      placeholder="VD: Hỗ trợ vé điện tử / Điểm thành viên"
                      value={form.subject}
                      onChange={(e) => {
                        setForm({ ...form, subject: e.target.value });
                        if (errors.subject) setErrors({ ...errors, subject: "" });
                      }}
                      disabled={submitting}
                    />
                  </div>
                  {errors.subject && (
                    <p className="tv1-field-error">{errors.subject}</p>
                  )}
                </div>
              </div>

              <div className="tv1-field">
                <label htmlFor="contact-message">
                  Nội dung chi tiết <span className="tv1-required">*</span>
                </label>
                <textarea
                  id="contact-message"
                  className="tv1-textarea"
                  placeholder="Mô tả chi tiết câu hỏi hoặc vấn đề bạn cần hỗ trợ..."
                  value={form.message}
                  onChange={(e) => {
                    setForm({ ...form, message: e.target.value });
                    if (errors.message) setErrors({ ...errors, message: "" });
                  }}
                  disabled={submitting}
                />
                {errors.message && (
                  <p className="tv1-field-error">{errors.message}</p>
                )}
              </div>

              <button
                type="submit"
                className="tv1-btn-neon"
                disabled={submitting}
              >
                {submitting ? "Đang gửi..." : "Gửi yêu cầu liên hệ"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Contact;

// TV4
// Staff quét QR hoặc nhập mã để soát vé
import { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

import {
  checkInTicket,
  getErrorMessage,
  verifyTicket,
} from "../../services/bookingService";
import Notice from "./Notice";
import { STATUS_LABEL, formatDateTime, formatPrice } from "./bookingUtils";
import "../../styles/tv4.css";

const READER_ID = "tv4-qr-reader";

function CheckIn() {
  const [code, setCode] = useState("");
  const [ticket, setTicket] = useState(null);
  const [lookupError, setLookupError] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const inputRef = useRef(null);

  const lookup = useCallback(async (value) => {
    const text = String(value || "").trim();
    if (!text) return;
    setBusy(true);
    setNotice(null);
    setLookupError("");
    try {
      setTicket(await verifyTicket(text));
    } catch (err) {
      setTicket(null);
      setLookupError(getErrorMessage(err, "Không kiểm tra được vé"));
    } finally {
      setBusy(false);
    }
  }, []);

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setCameraOn(false);
    if (!scanner) return;
    try {
      if (scanner.isScanning) await scanner.stop();
      scanner.clear();
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setNotice(null);
    const scanner = new Html5Qrcode(READER_ID);
    scannerRef.current = scanner;
    try {
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decoded) => {
          setCode(decoded);
          stopCamera();
          lookup(decoded);
        },
        () => undefined
      );
      setCameraOn(true);
    } catch (err) {
      scannerRef.current = null;
      setNotice({
        type: "error",
        text: `Không mở được camera: ${err?.message || err}. Hãy cấp quyền camera hoặc nhập mã thủ công.`,
      });
    }
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const scanner = new Html5Qrcode(READER_ID);
    try {
      const decoded = await scanner.scanFile(file, false);
      setCode(decoded);
      await lookup(decoded);
    } catch {
      setNotice({ type: "error", text: "Không đọc được mã QR trong ảnh này" });
    } finally {
      try {
        scanner.clear();
      } catch {
        setCode((current) => current);
      }
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    lookup(code);
  };

  const handleCheckIn = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const updated = await checkInTicket(code || ticket.ticketCode);
      setTicket(updated);
      setNotice({ type: "success", text: `Soát vé thành công: ${updated.ticketCode}` });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không soát được vé") });
      await lookup(code || ticket.ticketCode);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setTicket(null);
    setCode("");
    setNotice(null);
    setLookupError("");
    inputRef.current?.focus();
  };

  const showtime = ticket?.showtime || {};
  const check = ticket?.check;

  return (
    <div className="page-container">
      <h1 className="page-title">Soát vé</h1>

      <div className="tv4-checkin">
        <div className="tv4-card">
          <h2 className="tv4-card-title">Quét hoặc nhập mã vé</h2>
          <div id={READER_ID} className={`tv4-reader ${cameraOn ? "on" : ""}`} />

          <div className="tv4-actions">
            {cameraOn ? (
              <button type="button" className="btn btn-outline" onClick={stopCamera}>
                Tắt camera
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={startCamera} disabled={busy}>
                📷 Bật camera quét QR
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={cameraOn || busy}
            >
              🖼 Quét từ ảnh
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleFile} />
          </div>

          <form className="tv4-voucher-form" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              className="tv4-input"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="Nhập mã vé (MBxxxxxxxx) hoặc dùng máy quét mã"
              autoFocus
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !code.trim()}>
              Kiểm tra
            </button>
          </form>
        </div>

        <div className="tv4-card">
          <h2 className="tv4-card-title">Thông tin vé</h2>
          {notice && <Notice type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Notice>}
          {lookupError && <Notice type="error">{lookupError}</Notice>}

          {!ticket && !lookupError && (
            <div className="tv4-empty">Chưa có vé nào được kiểm tra.</div>
          )}

          {ticket && (
            <>
              <div className={`tv4-check-result ${check?.valid ? "valid" : "invalid"}`}>
                {check?.valid ? "✓ Vé hợp lệ" : `✕ ${check?.reason || "Vé không hợp lệ"}`}
              </div>

              <div className="tv4-row">
                <span className="tv4-muted">Mã vé</span>
                <strong>{ticket.ticketCode}</strong>
              </div>
              <div className="tv4-row">
                <span className="tv4-muted">Trạng thái đơn</span>
                <span className={`tv4-badge tv4-badge-${ticket.status}`}>{STATUS_LABEL[ticket.status]}</span>
              </div>
              <div className="tv4-row">
                <span className="tv4-muted">Phim</span>
                <span>{showtime.movie?.title || "—"}</span>
              </div>
              <div className="tv4-row">
                <span className="tv4-muted">Giờ chiếu</span>
                <span>{showtime.startTime ? formatDateTime(showtime.startTime) : "—"}</span>
              </div>
              <div className="tv4-row">
                <span className="tv4-muted">Phòng</span>
                <span>{showtime.room?.name || "—"}</span>
              </div>
              <div className="tv4-row">
                <span className="tv4-muted">Ghế</span>
                <span className="tv4-chips">
                  {ticket.seats.map((seat) => (
                    <span key={seat} className="tv4-chip">{seat}</span>
                  ))}
                </span>
              </div>
              {ticket.combos.length > 0 && (
                <div className="tv4-row">
                  <span className="tv4-muted">Combo</span>
                  <span>{ticket.combos.map((c) => `${c.name} × ${c.quantity}`).join(", ")}</span>
                </div>
              )}
              <div className="tv4-row">
                <span className="tv4-muted">Khách hàng</span>
                <span>{ticket.user ? `${ticket.user.fullName}` : "—"}</span>
              </div>
              <div className="tv4-row">
                <span className="tv4-muted">Tổng tiền</span>
                <strong>{formatPrice(ticket.totalAmount)}</strong>
              </div>
              {ticket.checkedInAt && (
                <div className="tv4-row">
                  <span className="tv4-muted">Đã soát lúc</span>
                  <span>{formatDateTime(ticket.checkedInAt)}</span>
                </div>
              )}

              <div className="tv4-actions">
                {check?.valid && (
                  <button type="button" className="btn btn-primary" onClick={handleCheckIn} disabled={busy}>
                    {busy ? "Đang xử lý..." : "Xác nhận soát vé"}
                  </button>
                )}
                <button type="button" className="btn btn-outline" onClick={reset}>
                  Soát vé tiếp
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default CheckIn;

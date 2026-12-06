// TV4
// Khung thông báo thành công hoặc lỗi

function Notice({ type = "success", children, onClose }) {
  if (!children) return null;
  return (
    <div className={`tv4-alert tv4-alert-${type === "error" ? "error" : "success"} tv4-notice`}>
      <span>{children}</span>
      {onClose && (
        <button type="button" className="tv4-notice-close" onClick={onClose} aria-label="Đóng">
          ×
        </button>
      )}
    </div>
  );
}

export default Notice;

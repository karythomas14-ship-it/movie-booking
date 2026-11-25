import { useState, useRef } from "react";
import { uploadAdminImage } from "../../services/contentService";

const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const formatFileSize = (bytes) => {
  if (!bytes || Number(bytes) <= 0) return "";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
};

/**
 * Khu vực quản lý & Upload ảnh trực quan dùng chung cho Banner, Khuyến mãi và Tin tức (TV1)
 *
 * Tính năng:
 * 1. Hai chế độ chuyển đổi: "Tải ảnh từ máy tính" (mặc định) và "Nhập URL ảnh".
 * 2. Hỗ trợ Kéo thả (Drag & Drop) hoặc nhấn nút "Chọn ảnh".
 * 3. Kiểm tra định dạng (JPEG, PNG, WebP) và giới hạn dung lượng (5MB cho Banner, 3MB cho Khuyến mãi/Tin tức).
 * 4. Hiển thị tiến trình upload (%), tên file, dung lượng, khung xem trước đúng tỷ lệ (không kéo giãn).
 * 5. Nút "Thay ảnh" và "Bỏ ảnh" rõ ràng.
 */
function ImageUploadField({
  label = "Hình ảnh",
  category = "banner",
  maxSizeMB = 5,
  imageUrl = "",
  imagePublicId = "",
  onChange,
  aspectHint = "16:9",
}) {
  const [mode, setMode] = useState("upload"); // "upload" | "url"
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fileMeta, setFileMeta] = useState({
    name: "",
    size: 0,
    provider: "",
  });
  const [uploadError, setUploadError] = useState("");
  const [previewBroken, setPreviewBroken] = useState(false);
  const fileInputRef = useRef(null);

  const handleSelectFile = async (file) => {
    if (!file) return;

    setUploadError("");
    setPreviewBroken(false);

    // 1. Kiểm tra định dạng MIME ở Frontend
    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError(
        "Định dạng file không hợp lệ. Vui lòng chọn ảnh JPEG (.jpg), PNG (.png) hoặc WebP (.webp)."
      );
      return;
    }

    // 2. Kiểm tra dung lượng tối đa
    const maxBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      setUploadError(
        `Dung lượng ảnh (${formatFileSize(
          file.size
        )}) vượt quá giới hạn tối đa ${maxSizeMB}MB.`
      );
      return;
    }

    setUploading(true);
    setProgress(10);

    try {
      const res = await uploadAdminImage(file, category, (pct) => {
        setProgress(pct);
      });

      const uploaded = res?.data || {};
      if (!uploaded.url) {
        throw new Error("Không nhận được đường dẫn ảnh từ máy chủ");
      }

      setFileMeta({
        name: file.name,
        size: uploaded.bytes || file.size,
        provider:
          uploaded.provider === "cloudinary"
            ? "Cloudinary Cloud"
            : "Server Storage",
      });

      onChange({
        imageUrl: uploaded.url,
        imagePublicId: uploaded.publicId || "",
      });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Tải ảnh lên thất bại. Vui lòng thử lại.";
      setUploadError(msg);
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      handleSelectFile(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading) return;

    const droppedFiles = e.dataTransfer?.files;
    if (!droppedFiles || droppedFiles.length === 0) return;

    if (droppedFiles.length > 1) {
      setUploadError("Mỗi lần chỉ được kéo thả tối đa 1 file hình ảnh.");
      return;
    }

    handleSelectFile(droppedFiles[0]);
  };

  const handleRemoveImage = () => {
    setFileMeta({ name: "", size: 0, provider: "" });
    setUploadError("");
    setPreviewBroken(false);
    onChange({
      imageUrl: "",
      imagePublicId: "",
    });
  };

  return (
    <div className="tv1-upload-field">
      <div className="tv1-upload-top-row">
        <label className="tv1-upload-label">
          {label} <span className="tv1-required">*</span>
        </label>

        {/* Hai tùy chọn: Tải ảnh từ máy tính (mặc định) & Nhập URL ảnh */}
        <div className="tv1-upload-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "upload"}
            className={`tv1-upload-mode-btn ${
              mode === "upload" ? "is-active" : ""
            }`}
            onClick={() => {
              setMode("upload");
              setUploadError("");
            }}
          >
            ⬆ Tải ảnh từ máy tính
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "url"}
            className={`tv1-upload-mode-btn ${
              mode === "url" ? "is-active" : ""
            }`}
            onClick={() => {
              setMode("url");
              setUploadError("");
            }}
          >
            🔗 Nhập URL ảnh
          </button>
        </div>
      </div>

      {/* Input file ẩn dùng cho nút Chọn ảnh & Thay ảnh */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileInputChange}
        style={{ display: "none" }}
      />

      {mode === "upload" ? (
        <>
          {!imageUrl ? (
            <div
              className={`tv1-upload-dropzone ${
                isDragging ? "is-dragging" : ""
              } ${uploading ? "is-uploading" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!uploading) setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
            >
              <div className="tv1-upload-icon-circle" aria-hidden="true">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              </div>

              {uploading ? (
                <div className="tv1-upload-progress-wrap">
                  <strong>
                    Đang tải ảnh lên máy chủ...{" "}
                    {progress > 0 ? `${progress}%` : ""}
                  </strong>
                  <div className="tv1-upload-progress-bar">
                    <div
                      className="tv1-upload-progress-fill"
                      style={{ width: `${Math.max(15, progress)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="tv1-upload-drop-title">
                    Kéo thả hình ảnh vào đây hoặc{" "}
                    <span className="tv1-upload-pick-btn">
                      Chọn ảnh từ máy tính
                    </span>
                  </div>
                  <div className="tv1-upload-drop-hints">
                    <span>Định dạng hỗ trợ: JPEG, PNG, WebP</span>
                    <span>•</span>
                    <span>Dung lượng tối đa: {maxSizeMB} MB</span>
                    <span>•</span>
                    <span>Tỷ lệ khuyên dùng: {aspectHint}</span>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </>
      ) : (
        <div className="tv1-input-wrap">
          <input
            type="url"
            placeholder="https://example.com/image.jpg"
            value={imageUrl}
            onChange={(e) => {
              setPreviewBroken(false);
              setFileMeta({ name: "Liên kết URL ngoài", size: 0, provider: "URL" });
              onChange({
                imageUrl: e.target.value,
                imagePublicId: "",
              });
            }}
          />
        </div>
      )}

      {/* Thông báo lỗi định dạng / dung lượng / upload */}
      {uploadError && (
        <div
          className="tv1-alert tv1-alert-error"
          style={{ marginTop: 8, marginBottom: 0, padding: "10px 12px" }}
          role="alert"
        >
          <span>⚠</span>
          <span>{uploadError}</span>
        </div>
      )}

      {/* Khu vực Xem trước (Preview) khi đã có ảnh */}
      {imageUrl && (
        <div className="tv1-upload-preview-card">
          <div className="tv1-upload-preview-frame">
            {!previewBroken ? (
              <img
                src={imageUrl}
                alt="Xem trước hình ảnh"
                onError={() => setPreviewBroken(true)}
              />
            ) : (
              <div className="tv1-upload-preview-broken">
                <span>⚠ Không thể tải hình ảnh từ đường dẫn này</span>
              </div>
            )}
          </div>

          <div className="tv1-upload-preview-footer">
            <div className="tv1-upload-meta-info">
              <strong className="tv1-upload-file-name">
                {fileMeta.name ||
                  (imagePublicId
                    ? `Đã lưu (${imagePublicId.split("/").pop()})`
                    : "Hình ảnh hiện tại")}
              </strong>
              <div className="tv1-upload-file-sub">
                {fileMeta.size > 0 && (
                  <span>{formatFileSize(fileMeta.size)} • </span>
                )}
                <span className="tv1-upload-status-ok">
                  {uploading
                    ? `Đang tải lên (${progress}%)...`
                    : fileMeta.provider
                    ? `✓ Đã tải lên (${fileMeta.provider})`
                    : "✓ Sẵn sàng hiển thị"}
                </span>
              </div>
            </div>

            <div className="tv1-upload-preview-actions">
              <button
                type="button"
                className="tv1-action-btn tv1-action-role"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                ↻ Thay ảnh
              </button>
              <button
                type="button"
                className="tv1-action-btn tv1-action-lock"
                onClick={handleRemoveImage}
                disabled={uploading}
              >
                ✕ Bỏ ảnh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ImageUploadField;

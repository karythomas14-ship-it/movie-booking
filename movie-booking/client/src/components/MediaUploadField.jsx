import { useRef, useState } from "react";
import { uploadService } from "../services/uploadService";
import { errMsg } from "../services/catalogService";
import "../styles/tv2.css";

const CONFIG = {
  poster: { accept: "image/jpeg,image/png,image/webp", maxMB: 5, button: "Tải ảnh lên", placeholder: "https://... (hoặc bấm Tải ảnh lên)" },
  trailer: { accept: "video/mp4,video/webm", maxMB: 100, button: "Tải video lên", placeholder: "Link YouTube hoặc link video (hoặc bấm Tải video lên)" },
};

/**
 * Ô nhập link + nút upload file (poster / trailer) dùng trong form Quản lý phim.
 * <MediaUploadField type="poster" label="Poster" value={form.posterUrl} onChange={(url) => setForm({ ...form, posterUrl: url })} />
 */
export default function MediaUploadField({ type = "poster", label, value = "", onChange, disabled = false }) {
  const cfg = CONFIG[type];
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  const onPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    if (file.size > cfg.maxMB * 1024 * 1024) {
      setError(`File quá lớn, tối đa ${cfg.maxMB}MB`);
      return;
    }
    setProgress(0);
    try {
      const res = await uploadService.upload(type, file, setProgress);
      onChange(res.data.url);
    } catch (err) {
      setError(errMsg(err, "Tải file lên thất bại"));
    } finally {
      setProgress(null);
    }
  };

  const uploading = progress !== null;
  return (
    <div className="tv2-upload">
      {label && <span className="tv2-upload__label">{label}</span>}
      <div className="tv2-upload__row">
        <input className="tv2-field" type="text" inputMode="url" value={value} placeholder={cfg.placeholder} disabled={disabled || uploading} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="tv2-btn" disabled={disabled || uploading} onClick={() => inputRef.current?.click()}>
          {uploading ? `${progress}%` : cfg.button}
        </button>
        <input ref={inputRef} type="file" accept={cfg.accept} hidden onChange={onPick} />
      </div>
      {uploading && <div className="tv2-upload__progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>}
      {error && <div className="tv2-note tv2-note--error" role="alert">{error}</div>}
      {type === "poster" && value && <img className="tv2-upload__preview" src={value} alt="Xem trước poster" />}
    </div>
  );
}

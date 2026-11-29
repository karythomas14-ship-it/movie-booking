import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "../styles/tv2.css";

const getYouTubeId = (url = "") => {
  const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|v\/))([\w-]{11})/);
  return m ? m[1] : null;
};
const isVideoFile = (url = "") => /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
const isYouTubeSearch = (url = "") => /^https?:\/\/(?:www\.)?youtube\.com\/results\?search_query=/i.test(url);

export function TrailerModal({ url, title, onClose }) {
  const closeRef = useRef(null);
  const youtubeId = getYouTubeId(url);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div className="tv2-modal" role="dialog" aria-modal="true" aria-label={`Trailer ${title || ""}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="tv2-modal__box">
        <h2 className="tv2-modal__title">Trailer: {title}</h2>
        <button ref={closeRef} type="button" className="tv2-modal__close" aria-label="Đóng trailer" onClick={onClose}>×</button>

        {youtubeId ? (
          <>
            <iframe
              className="tv2-modal__frame"
              src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&playsinline=1&vq=hd720`}
              title={`Trailer ${title || ""}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
            <div className="tv2-modal__actions">
              <a
                className="tv2-btn tv2-btn--primary"
                href={`https://www.youtube.com/watch?v=${youtubeId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Mở trên YouTube
              </a>
            </div>
          </>
        ) : isVideoFile(url) ? (
          <video className="tv2-modal__frame" src={url} controls autoPlay playsInline />
        ) : (
          <div className="tv2-modal__fallback">
            <p>{isYouTubeSearch(url) ? "Chọn video trailer trên YouTube." : "Trailer này không phát trực tiếp được trên trang."}</p>
            <a className="tv2-btn tv2-btn--primary" href={url} target="_blank" rel="noopener noreferrer">
              {isYouTubeSearch(url) ? "Tìm trailer trên YouTube" : "Mở trailer ở tab mới"}
            </a>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/**
 * Nút "Xem trailer" + popup phát video. Hỗ trợ link YouTube và file mp4/webm đã upload.
 * Dùng trong MovieDetail: <TrailerButton url={movie.trailerUrl} title={movie.title} />
 */
export default function TrailerButton({ url, title, className = "tv2-btn tv2-btn--primary", children = "Xem trailer" }) {
  const [open, setOpen] = useState(false);
  if (!url) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      {open && <TrailerModal url={url} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

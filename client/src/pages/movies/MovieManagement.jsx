/**
 * MovieManagement.jsx
 * Trang quản trị phim cho Admin.
 * - Hiển thị danh sách tất cả các phim (kể cả đã ngừng chiếu)
 * - Thêm mới phim (modal)
 * - Sửa thông tin phim (modal)
 * - Ngừng chiếu phim (soft-delete chuyển status sang 'ended')
 */

import React, { useState, useEffect, useCallback } from "react";
import {
  getAllMoviesAdmin,
  createMovie,
  updateMovie,
  deleteMovie,
} from "../../services/movieService";
import "./MovieManagement.css";

/* ================================================================
   SVG Icons (inline – không dùng thư viện icon ngoài)
   ================================================================ */
const IconPlus = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const IconEdit = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M16.474 5.408l2.118 2.118m-.756-3.982L12.109 9.27a2.118 2.118 0 00-.58 1.082l-.634 2.97 2.97-.634a2.118 2.118 0 001.082-.58l5.727-5.727a1.853 1.853 0 00-2.621-2.621z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M19 15v3a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2h3"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconStop = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
    <path d="M9 9h6v6H9z" fill="currentColor" />
  </svg>
);

const IconClose = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const IconAlert = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 9v4m0 4h.01M12 3L2 21h20L12 3z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconFilm = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="2.18" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const IconCheck = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ================================================================
   Helper formatters
   ================================================================ */
const STATUS_LABELS = {
  now_showing: "Đang chiếu",
  upcoming: "Sắp chiếu",
  ended: "Ngừng chiếu",
};

const formatDateForInput = (dateStr) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    return d.toISOString().split("T")[0];
  } catch {
    return "";
  }
};

const initialFormData = {
  title: "",
  description: "",
  duration: "",
  genre: "",
  director: "",
  actors: "",
  posterUrl: "",
  trailerUrl: "",
  releaseDate: "",
  ageRating: "P",
  status: "now_showing",
};

export default function MovieManagement() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal thêm / sửa
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMovie, setEditingMovie] = useState(null);
  const [formData, setFormData] = useState(initialFormData);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Modal xác nhận ngừng chiếu
  const [deletingMovie, setDeletingMovie] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  /* ---------- Tải danh sách phim ---------- */
  const fetchMovies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAllMoviesAdmin();
      setMovies(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Không thể tải danh sách phim. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMovies();
  }, [fetchMovies]);

  /* ---------- Mở modal Thêm mới ---------- */
  const handleOpenCreateModal = () => {
    setEditingMovie(null);
    setFormData(initialFormData);
    setFormError("");
    setIsModalOpen(true);
  };

  /* ---------- Mở modal Chỉnh sửa ---------- */
  const handleOpenEditModal = (movie) => {
    setEditingMovie(movie);
    setFormData({
      title: movie.title || "",
      description: movie.description || "",
      duration: movie.duration || "",
      genre: Array.isArray(movie.genre) ? movie.genre.join(", ") : movie.genre || "",
      director: movie.director || "",
      actors: Array.isArray(movie.actors) ? movie.actors.join(", ") : movie.actors || "",
      posterUrl: movie.posterUrl || "",
      trailerUrl: movie.trailerUrl || "",
      releaseDate: formatDateForInput(movie.releaseDate),
      ageRating: movie.ageRating || "P",
      status: movie.status || "now_showing",
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (formSubmitting) return;
    setIsModalOpen(false);
    setEditingMovie(null);
  };

  /* ---------- Thay đổi input form ---------- */
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  /* ---------- Submit Form (Thêm / Sửa) ---------- */
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError("");

    // Validate frontend sơ bộ
    if (!formData.title.trim()) return setFormError("Tên phim không được để trống.");
    if (!formData.description.trim()) return setFormError("Nội dung phim không được để trống.");
    if (!formData.duration || Number(formData.duration) < 1)
      return setFormError("Thời lượng phải là số nguyên lớn hơn hoặc bằng 1.");
    if (!formData.genre.trim()) return setFormError("Thể loại phim không được để trống.");
    if (!formData.director.trim()) return setFormError("Tên đạo diễn không được để trống.");
    if (!formData.posterUrl.trim()) return setFormError("Link poster không được để trống.");
    if (!formData.releaseDate) return setFormError("Vui lòng chọn ngày khởi chiếu.");

    // Chuẩn bị payload khớp với Model Movie.js
    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      duration: parseInt(formData.duration, 10),
      genre: formData.genre
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      director: formData.director.trim(),
      actors: formData.actors
        ? formData.actors
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      posterUrl: formData.posterUrl.trim(),
      trailerUrl: formData.trailerUrl.trim() || undefined,
      releaseDate: new Date(formData.releaseDate).toISOString(),
      ageRating: formData.ageRating,
      status: formData.status,
    };

    setFormSubmitting(true);
    try {
      if (editingMovie) {
        await updateMovie(editingMovie._id, payload);
        showToast("Cập nhật phim thành công!");
      } else {
        await createMovie(payload);
        showToast("Thêm phim mới thành công!");
      }
      setIsModalOpen(false);
      fetchMovies();
    } catch (err) {
      setFormError(err?.message || "Có lỗi xảy ra khi lưu phim.");
    } finally {
      setFormSubmitting(false);
    }
  };

  /* ---------- Ngừng chiếu (Soft delete) ---------- */
  const handleOpenDeleteModal = (movie) => {
    setDeletingMovie(movie);
  };

  const handleCloseDeleteModal = () => {
    if (deleteSubmitting) return;
    setDeletingMovie(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingMovie) return;
    setDeleteSubmitting(true);
    try {
      await deleteMovie(deletingMovie._id);
      showToast(`Đã chuyển trạng thái phim sang "Ngừng chiếu".`);
      setDeletingMovie(null);
      fetchMovies();
    } catch (err) {
      showToast(err?.message || "Không thể ngừng chiếu phim.", "error");
    } finally {
      setDeleteSubmitting(false);
    }
  };

  return (
    <div className="mm-container">
      {/* Toast thông báo */}
      {toast && (
        <aside className="mm-toast-container" aria-live="polite">
          <div className={`mm-toast mm-toast--${toast.type}`}>
            <div className={`mm-toast__icon mm-toast__icon--${toast.type}`}>
              {toast.type === "success" ? <IconCheck /> : <IconAlert />}
            </div>
            <span>{toast.message}</span>
          </div>
        </aside>
      )}

      {/* Header trang */}
      <header className="mm-header">
        <h1 className="mm-header__title">Quản lý phim</h1>
        <button
          type="button"
          className="mm-btn-add"
          onClick={handleOpenCreateModal}
        >
          <IconPlus />
          <span>Thêm phim mới</span>
        </button>
      </header>

      {/* Main Content */}
      <main>
        {loading ? (
          <div className="mm-table-wrap" aria-busy="true" aria-label="Đang tải danh sách phim">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="mm-skeleton-row">
                <div className="mm-skeleton mm-skeleton--poster" />
                <div className="mm-skeleton mm-skeleton--text" />
                <div className="mm-skeleton mm-skeleton--text-sm" />
                <div className="mm-skeleton mm-skeleton--badge" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="mm-state" role="alert">
            <div className="mm-state__icon">
              <IconAlert />
            </div>
            <p className="mm-state__text">{error}</p>
            <button type="button" className="mm-btn-retry" onClick={fetchMovies}>
              Thử lại
            </button>
          </div>
        ) : movies.length === 0 ? (
          <div className="mm-state">
            <div className="mm-state__icon">
              <IconFilm />
            </div>
            <p className="mm-state__text">Chưa có phim nào trong hệ thống.</p>
            <button
              type="button"
              className="mm-btn-add"
              onClick={handleOpenCreateModal}
            >
              <IconPlus />
              <span>Thêm phim đầu tiên</span>
            </button>
          </div>
        ) : (
          <div className="mm-table-wrap">
            <table className="mm-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: 70 }}>Poster</th>
                  <th scope="col">Tên phim</th>
                  <th scope="col">Thể loại</th>
                  <th scope="col">Thời lượng</th>
                  <th scope="col">Độ tuổi</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col" style={{ width: 100, textAlign: "center" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {movies.map((movie) => (
                  <tr key={movie._id}>
                    <td>
                      {movie.posterUrl ? (
                        <img
                          src={movie.posterUrl}
                          alt={movie.title}
                          className="mm-poster"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                            e.currentTarget.nextElementSibling.style.display = "flex";
                          }}
                        />
                      ) : null}
                      <div
                        className="mm-poster-fallback"
                        style={{ display: movie.posterUrl ? "none" : "flex" }}
                        aria-hidden="true"
                      >
                        N/A
                      </div>
                    </td>
                    <td className="mm-cell-title">{movie.title}</td>
                    <td className="mm-cell-genre">
                      {Array.isArray(movie.genre) ? movie.genre.join(", ") : movie.genre}
                    </td>
                    <td>{movie.duration} phút</td>
                    <td>
                      <span className="mm-badge-age">{movie.ageRating}</span>
                    </td>
                    <td>
                      <span className={`mm-badge mm-badge--${movie.status}`}>
                        {STATUS_LABELS[movie.status] || movie.status}
                      </span>
                    </td>
                    <td>
                      <div className="mm-actions">
                        <button
                          type="button"
                          className="mm-btn-icon"
                          title="Sửa phim"
                          aria-label={`Sửa phim ${movie.title}`}
                          onClick={() => handleOpenEditModal(movie)}
                        >
                          <IconEdit />
                        </button>
                        {movie.status !== "ended" && (
                          <button
                            type="button"
                            className="mm-btn-icon mm-btn-icon--danger"
                            title="Ngừng chiếu"
                            aria-label={`Ngừng chiếu phim ${movie.title}`}
                            onClick={() => handleOpenDeleteModal(movie)}
                          >
                            <IconStop />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* ================================================================
          Modal Thêm / Sửa phim
          ================================================================ */}
      {isModalOpen && (
        <div
          className="mm-overlay"
          onClick={handleCloseModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mm-modal-title"
        >
          <div className="mm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mm-modal__header">
              <h2 id="mm-modal-title">
                {editingMovie ? "Sửa thông tin phim" : "Thêm phim mới"}
              </h2>
              <button
                type="button"
                className="mm-modal__close"
                onClick={handleCloseModal}
                aria-label="Đóng"
              >
                <IconClose />
              </button>
            </div>

            <form onSubmit={handleSubmitForm}>
              <div className="mm-modal__body">
                {formError && (
                  <div
                    style={{
                      padding: "10px 14px",
                      marginBottom: 18,
                      borderRadius: "6px",
                      background: "rgba(229, 9, 20, 0.15)",
                      border: "1px solid rgba(229, 9, 20, 0.4)",
                      color: "#FF8A90",
                      fontSize: "13px",
                    }}
                    role="alert"
                  >
                    {formError}
                  </div>
                )}

                <div className="mm-form-grid">
                  {/* Tên phim */}
                  <div className="mm-field mm-field--full">
                    <label htmlFor="mm-title">Tên phim *</label>
                    <input
                      id="mm-title"
                      name="title"
                      type="text"
                      placeholder="VD: Mai, Dune 2..."
                      value={formData.title}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Nội dung phim */}
                  <div className="mm-field mm-field--full">
                    <label htmlFor="mm-description">Nội dung phim *</label>
                    <textarea
                      id="mm-description"
                      name="description"
                      rows="4"
                      placeholder="Mô tả tóm tắt nội dung phim..."
                      value={formData.description}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Thời lượng */}
                  <div className="mm-field">
                    <label htmlFor="mm-duration">Thời lượng (phút) *</label>
                    <input
                      id="mm-duration"
                      name="duration"
                      type="number"
                      min="1"
                      placeholder="VD: 120"
                      value={formData.duration}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Thể loại */}
                  <div className="mm-field">
                    <label htmlFor="mm-genre">Thể loại (cách nhau dấu phẩy) *</label>
                    <input
                      id="mm-genre"
                      name="genre"
                      type="text"
                      placeholder="Hành động, Hài hước..."
                      value={formData.genre}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Đạo diễn */}
                  <div className="mm-field">
                    <label htmlFor="mm-director">Đạo diễn *</label>
                    <input
                      id="mm-director"
                      name="director"
                      type="text"
                      placeholder="VD: Trấn Thành"
                      value={formData.director}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Diễn viên */}
                  <div className="mm-field">
                    <label htmlFor="mm-actors">Diễn viên (cách nhau dấu phẩy)</label>
                    <input
                      id="mm-actors"
                      name="actors"
                      type="text"
                      placeholder="Diễn viên A, Diễn viên B..."
                      value={formData.actors}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Poster URL */}
                  <div className="mm-field mm-field--full">
                    <label htmlFor="mm-posterUrl">Link ảnh Poster *</label>
                    <input
                      id="mm-posterUrl"
                      name="posterUrl"
                      type="url"
                      placeholder="https://example.com/poster.jpg"
                      value={formData.posterUrl}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Trailer URL */}
                  <div className="mm-field mm-field--full">
                    <label htmlFor="mm-trailerUrl">Link Trailer (YouTube...)</label>
                    <input
                      id="mm-trailerUrl"
                      name="trailerUrl"
                      type="url"
                      placeholder="https://youtube.com/watch?v=..."
                      value={formData.trailerUrl}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Ngày khởi chiếu */}
                  <div className="mm-field">
                    <label htmlFor="mm-releaseDate">Ngày khởi chiếu *</label>
                    <input
                      id="mm-releaseDate"
                      name="releaseDate"
                      type="date"
                      value={formData.releaseDate}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Độ tuổi */}
                  <div className="mm-field">
                    <label htmlFor="mm-ageRating">Độ tuổi *</label>
                    <select
                      id="mm-ageRating"
                      name="ageRating"
                      value={formData.ageRating}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="P">P (Mọi lứa tuổi)</option>
                      <option value="T13">T13 (Từ 13 tuổi trở lên)</option>
                      <option value="T16">T16 (Từ 16 tuổi trở lên)</option>
                      <option value="T18">T18 (Từ 18 tuổi trở lên)</option>
                    </select>
                  </div>

                  {/* Trạng thái */}
                  <div className="mm-field mm-field--full">
                    <label htmlFor="mm-status">Trạng thái phim *</label>
                    <select
                      id="mm-status"
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="now_showing">Đang chiếu (now_showing)</option>
                      <option value="upcoming">Sắp chiếu (upcoming)</option>
                      <option value="ended">Ngừng chiếu (ended)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="mm-modal__footer">
                <button
                  type="button"
                  className="mm-btn-cancel"
                  onClick={handleCloseModal}
                  disabled={formSubmitting}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="mm-btn-save"
                  disabled={formSubmitting}
                >
                  {formSubmitting ? "Đang lưu..." : "Lưu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================
          Modal Xác nhận ngừng chiếu
          ================================================================ */}
      {deletingMovie && (
        <div
          className="mm-overlay"
          onClick={handleCloseDeleteModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mm-confirm-title"
        >
          <div className="mm-confirm" onClick={(e) => e.stopPropagation()}>
            <div className="mm-confirm__icon">
              <IconAlert />
            </div>
            <h2 id="mm-confirm-title" className="mm-confirm__title">
              Xác nhận ngừng chiếu?
            </h2>
            <p className="mm-confirm__text">
              Bạn có chắc chắn muốn ngừng chiếu bộ phim{" "}
              <strong>"{deletingMovie.title}"</strong>? Phim sẽ không còn hiển thị
              trong danh sách phim đang hoặc sắp chiếu ngoài trang chủ.
            </p>
            <div className="mm-confirm__actions">
              <button
                type="button"
                className="mm-btn-cancel"
                onClick={handleCloseDeleteModal}
                disabled={deleteSubmitting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="mm-btn-save"
                onClick={handleConfirmDelete}
                disabled={deleteSubmitting}
              >
                {deleteSubmitting ? "Đang xử lý..." : "Ngừng chiếu"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

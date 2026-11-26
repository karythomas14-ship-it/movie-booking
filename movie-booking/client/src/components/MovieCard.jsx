import React from "react";
import { Link } from "react-router-dom";

function MovieCard({ movie }) {
  if (!movie) return null;

  const {
    _id,
    id,
    title,
    posterUrl,
    duration,
    genre,
    releaseDate,
    rating,
    status
  } = movie;

  const movieId = _id || id;

  const formatDate = (date) => {
    if (!date) return "Đang cập nhật";

    return new Date(date).toLocaleDateString("vi-VN");
  };

  return (
    <div className="movie-card">

      <Link
        to={movieId ? `/movies/${movieId}` : "/movies"}
        className="movie-card-poster"
      >
        <img
          src={posterUrl || "/images/no-poster.png"}
          alt={title || "Poster phim"}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/images/no-poster.png";
          }}
        />

        {status && (
          <span className="movie-status">
            {status === "now_showing"
              ? "ĐANG CHIẾU"
              : status === "coming_soon"
              ? "SẮP CHIẾU"
              : status}
          </span>
        )}

        <div className="movie-card-overlay">
          <span>▶ XEM CHI TIẾT</span>
        </div>
      </Link>

      <div className="movie-card-info">

        <Link
          to={movieId ? `/movies/${movieId}` : "/movies"}
          className="movie-card-title"
        >
          {title || "Chưa có tên phim"}
        </Link>

        <div className="movie-card-meta">
          <span>⏱ {duration ? `${duration} phút` : "Chưa cập nhật"}</span>
          <span>⭐ {rating || "N/A"}</span>
        </div>

        <p className="movie-card-genre">
          {Array.isArray(genre)
            ? genre.join(", ")
            : genre || "Đang cập nhật thể loại"}
        </p>

        <p className="movie-card-date">
          Khởi chiếu: {formatDate(releaseDate)}
        </p>

        <Link
          to={movieId ? `/movies/${movieId}` : "/movies"}
          className="movie-card-button"
        >
          XEM CHI TIẾT
        </Link>

      </div>
    </div>
  );
}

export default MovieCard;
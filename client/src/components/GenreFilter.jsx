import "../styles/tv2.css";

/** Hàng chip lọc (thể loại, khu vực...). value = "" nghĩa là Tất cả. */
export default function GenreFilter({ genres = [], value = "", onChange, label = "Lọc theo thể loại" }) {
  if (!genres.length) return null;
  return (
    <div className="tv2-chips" role="group" aria-label={label}>
      <button type="button" className="tv2-chip" aria-pressed={value === ""} onClick={() => onChange("")}>Tất cả</button>
      {genres.map((g) => (
        <button key={g} type="button" className="tv2-chip" aria-pressed={value === g} onClick={() => onChange(g)}>{g}</button>
      ))}
    </div>
  );
}

import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Mỗi lần đổi trang (pathname đổi) thì cuộn về đầu trang.
 * Tránh lỗi bấm "chi tiết phim" từ cuối trang danh sách → trang mới hiện ngay footer.
 * Nếu URL có #hash thì để trình duyệt tự cuộn tới đúng mục đó.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    if (hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

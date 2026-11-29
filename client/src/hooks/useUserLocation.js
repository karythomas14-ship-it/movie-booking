import { useCallback, useState } from "react";

// Lấy vị trí người dùng (chỉ khi bấm nút "Gần tôi") để tính khoảng cách tới rạp
export default function useUserLocation() {
  const [position, setPosition] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | loading | granted | denied | unsupported

  const request = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unsupported");
      return;
    }
    setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setStatus("granted");
      },
      () => setStatus("denied"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

  return { position, status, request };
}

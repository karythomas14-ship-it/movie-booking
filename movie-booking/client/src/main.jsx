import React from "react";
import ReactDOM from "react-dom/client";

// Component chính
import App from "./App";

// Context quản lý đăng nhập
import { AuthProvider } from "./contexts/AuthContext";

// CSS toàn cục
import "./styles/global.css";
import "./App.css";

// Kiểm tra phần tử root trong index.html
const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Không tìm thấy phần tử root trong index.html");
}

// Khởi chạy ứng dụng React
ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);
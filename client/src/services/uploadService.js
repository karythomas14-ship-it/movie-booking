import api from "./api";

const body = (res) => (res && res.config ? res.data : res);

export const uploadService = {
  // type: "poster" | "trailer"  ->  { success, data: { url, filename, size } }
  upload: (type, file, onProgress) => {
    const form = new FormData();
    form.append("file", file);
    return api
      .post(`/upload/${type}`, form, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => onProgress?.(Math.round((e.loaded * 100) / (e.total || e.loaded || 1))),
      })
      .then(body);
  },
};

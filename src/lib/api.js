import axios from "axios";

const api = axios.create({
  baseURL: "/",
  withCredentials: true,
  headers: {
    "ngrok-skip-browser-warning": "true",
  },
});

// Remove the legacy bearer token once; authentication now lives in an HttpOnly cookie.
try {
  localStorage.removeItem("token");
} catch {
  // Storage can be unavailable in restricted browser contexts.
}

const readCookie = (name) => {
  const prefix = `${name}=`;
  const cookie = document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : "";
};

api.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (!["get", "head", "options"].includes(method)) {
    const csrfToken = readCookie("apengjers_csrf");
    if (csrfToken) config.headers["X-CSRF-Token"] = csrfToken;
  }
  return config;
});

export default api;

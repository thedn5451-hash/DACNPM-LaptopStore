
import axios from "axios";

const api = axios.create({
  baseURL: "http://127.0.0.1:8000/api",
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("admin_access_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// XAC THUC ADMIN

export const loginAdmin = (data) => {
  return api.post("/accounts/token/", data);
};

export const checkAdmin = () => {
  return api.get("/accounts/admin-only/");
};

export const getProfile = () => {
  return api.get("/accounts/profile/");
};

// DASHBOARD

export const getDashboard = () => {
  return api.get("/accounts/admin/dashboard/");
};

// QUAN LY SAN PHAM

export const getAdminProducts = (params = {}) => {
  return api.get("/accounts/admin/products/", { params });
};

// QUAN LY DON HANG

export const getAdminOrders = (params = {}) => {
  return api.get("/accounts/admin/orders/", { params });
};

// QUAN LY NGUOI DUNG

export const getAdminUsers = (params = {}) => {
  return api.get("/accounts/admin/users/", { params });
};

// QUAN LY KHUYEN MAI

export const getAdminPromotions = (params = {}) => {
  return api.get("/accounts/admin/promotions/", { params });
};

// QUAN LY KHO HANG

export const getAdminStock = (params = {}) => {
  return api.get("/accounts/admin/stock/", { params });
};

// THONG KE VA BAO CAO

export const getAdminReport = (report, params = {}) => {
  return api.get(`/accounts/admin/reports/${report}/`, { params });
};

export default api;


import axios from 'axios'

const api = axios.create({
  baseURL: 'http://127.0.0.1:8000/api',
  timeout: 10000,
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token')

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error)
)

// TAI KHOAN

export const registerUser = (data) => {
  return api.post('/accounts/register/', data)
}

export const loginUser = (data) => {
  return api.post('/accounts/token/', data)
}

export const getProfile = () => {
  return api.get('/accounts/profile/')
}

export const refreshAccessToken = (refresh) => {
  return api.post('/accounts/token/refresh/', {
    refresh,
  })
}

// GIO HANG

export const getCart = () => {
  return api.get('/cart/')
}

export const addCartItem = (data) => {
  return api.post('/cart/items/', data)
}

export const updateCartItem = (itemId, data) => {
  return api.put(`/cart/items/${itemId}`, data)
}

export const deleteCartItem = (itemId) => {
  return api.delete(`/cart/items/${itemId}`)
}

// SAN PHAM

export const getProducts = (params = {}) => {
  return api.get('/products/', { params })
}

export const getProductDetail = (productId) => {
  return api.get(`/products/${productId}/`)
}

// DON HANG

export const checkoutOrder = (data) => {
  return api.post('/orders/', data)
}

export const getMyOrders = () => {
  return api.get('/orders/')
}

export const getOrderDetail = (orderId) => {
  return api.get(`/orders/${orderId}/`)
}

// THANH TOAN PAYOS

export const createPayment = (orderId) => {
  return api.post(`/orders/${orderId}/payment/`)
}

export const getPaymentStatus = (orderId) => {
  return api.post(`/orders/${orderId}/payment/status/`)
}

export const quoteCart = (couponCode = '') => {
  return api.post('/cart/quote/', {
    coupon_code: couponCode,
  })
}

export default api

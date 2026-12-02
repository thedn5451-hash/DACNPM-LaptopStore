
import {
  checkoutOrder,
  getOrderDetail,
  createPayment,
  quoteCart,
} from '../services/api'

import { useState } from 'react'

import {
  ArrowLeft,
  CreditCard,
  MapPin,
  Phone,
  ShoppingBag,
  UserRound,
  QrCode,
  TicketPercent,
} from 'lucide-react'

import './Checkout.css'

const money = (value) =>
  Number(value || 0).toLocaleString('vi-VN') + 'đ'

function getError(err, fallback) {
  const data = err.response?.data

  if (typeof data === 'string') return data
  if (data?.message) return data.message
  if (data?.detail) return data.detail

  if (Array.isArray(data)) {
    return data.join(', ')
  }

  if (data) {
    return JSON.stringify(data.errors || data)
  }

  return fallback
}

function Checkout({ cart, onBack, onSuccess }) {
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    address: '',
    note: '',
  })

  const [paymentMethod, setPaymentMethod] =
    useState('cod')

  const [checkoutKey] =
    useState(() => crypto.randomUUID())

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // MA GIAM GIA

  const [couponCode, setCouponCode] = useState('')
  const [quote, setQuote] = useState(null)

  const [couponLoading, setCouponLoading] =
    useState(false)

  const [couponError, setCouponError] = useState('')
  const [couponSuccess, setCouponSuccess] = useState('')

  const [createdOrderId, setCreatedOrderId] =
    useState(null)

  const [pendingPayload, setPendingPayload] =
    useState(null)

  const total = cart.reduce(
    (sum, item) =>
      sum + Number(item.price) * item.quantity,
    0
  )

  const cartSignature = JSON.stringify(
    cart.map(item => [
      item.id,
      item.quantity,
      Number(item.price),
    ])
  )

  const validQuote =
    quote?.cartSignature === cartSignature
      ? quote
      : null

  const subtotal = validQuote
    ? Number(validQuote.subtotal)
    : total

  const discount = validQuote
    ? Number(validQuote.discount)
    : 0

  const finalTotal = validQuote
    ? Number(validQuote.total_amount)
    : total

  const locked = Boolean(
    createdOrderId || pendingPayload
  )

  // THONG TIN GIAO HANG

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm(current => ({
      ...current,
      [name]: value,
    }))
  }

  // AP DUNG MA GIAM GIA

  const handleApplyCoupon = async () => {
    if (loading || couponLoading || locked) return

    const code = couponCode.trim().toUpperCase()

    setCouponError('')
    setCouponSuccess('')
    setQuote(null)

    if (!code) {
      setCouponError('Vui lòng nhập mã giảm giá.')
      return
    }

    if (cart.length === 0) {
      setCouponError('Giỏ hàng đang trống.')
      return
    }

    setCouponLoading(true)

    try {
      const { data } = await quoteCart(code)

      const amounts = [
        data.subtotal,
        data.discount,
        data.total_amount,
      ].map(Number)

      if (
        amounts.some(
          value =>
            !Number.isSafeInteger(value) ||
            value < 0
        ) ||
        amounts[0] - amounts[1] !== amounts[2] ||
        data.coupon_code !== code
      ) {
        throw new Error('Dữ liệu báo giá không hợp lệ.')
      }

      setQuote({
        ...data,
        cartSignature,
      })

      setCouponCode(data.coupon_code)

      setCouponSuccess(
        `Áp dụng mã ${data.coupon_code} thành công!`
      )

    } catch (err) {
      setQuote(null)

      setCouponError(
        getError(
          err,
          'Mã giảm giá không hợp lệ hoặc không thể áp dụng.'
        )
      )

    } finally {
      setCouponLoading(false)
    }
  }

  const handleRemoveCoupon = () => {
    if (loading || couponLoading || locked) return

    setCouponCode('')
    setQuote(null)
    setCouponError('')
    setCouponSuccess('')
  }

  // DAT HANG

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (
      loading ||
      couponLoading ||
      createdOrderId
    ) return

    setError('')

    if (!pendingPayload && cart.length === 0) {
      setError('Giỏ hàng đang trống.')
      return
    }

    if (
      !pendingPayload &&
      couponCode.trim() &&
      !validQuote
    ) {
      setError(
        'Vui lòng áp dụng lại mã giảm giá hoặc xóa mã.'
      )
      return
    }

    const payload = pendingPayload || {
      receiver_name: form.full_name.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      note: form.note.trim(),

      payment_method:
        paymentMethod === 'cod' ? 'COD' : 'PAYOS',

      checkout_key: checkoutKey,

      coupon_code: validQuote?.coupon_code || '',

      expected_total: finalTotal,
    }

    setLoading(true)
    setPendingPayload(payload)

    let orderId = null

    try {
      const { data } = await checkoutOrder(payload)

      orderId = data.order_id

      setCreatedOrderId(orderId)

      const { data: orderData } =
        await getOrderDetail(orderId)

      let payment = null

      if (payload.payment_method === 'PAYOS') {
        const { data: paymentData } =
          await createPayment(orderId)

        payment = paymentData
      }

      onSuccess({
        ...(orderData.order ?? orderData),

        id: orderId,

        payment_method:
          payload.payment_method === 'COD'
            ? 'cod'
            : 'qr',

        payment,
      })

    } catch (err) {
      const message = getError(
        err,
        'Không thể đặt hàng. Vui lòng kiểm tra lại.'
      )

      if (orderId) {
        setError(
          `Đơn hàng #${orderId} đã được tạo. ` +
          `${message} Không đặt lại đơn hàng.`
        )

      } else if (
        [400, 401, 403, 409, 422].includes(
          err.response?.status
        )
      ) {
        setPendingPayload(null)

        if (err.response?.status === 409) {
          setQuote(null)
          setCouponSuccess('')
        }

        setError(message)

      } else {
        setError(
          `${message} Chưa xác định được đơn đã tạo hay chưa. ` +
          'Hãy thử lại bằng cùng thông tin đơn hàng.'
        )
      }

    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="checkout-page">

      <button
        type="button"
        className="checkout-back"
        onClick={onBack}
        disabled={loading || couponLoading || Boolean(pendingPayload && !createdOrderId)}
      >
        <ArrowLeft size={19} />
        Quay lại giỏ hàng
      </button>

      <div className="checkout-heading">
        <ShoppingBag size={30} />

        <div>
          <h1>Thanh toán đơn hàng</h1>

          <p>
            Hoàn tất thông tin để đặt hàng tại LaptopStore.
          </p>
        </div>
      </div>

      <div className="checkout-layout">

        {/* THONG TIN GIAO HANG */}

        <form
          className="checkout-form"
          onSubmit={handleSubmit}
        >
          <h2>Thông tin giao hàng</h2>

          <label htmlFor="checkout-name">
            <UserRound size={18} />
            Họ và tên
          </label>

          <input
            id="checkout-name"
            name="full_name"
            value={form.full_name}
            onChange={handleChange}
            placeholder="Nhập họ tên người nhận"
            minLength={2}
            maxLength={150}
            disabled={loading || locked}
            required
          />

          <label htmlFor="checkout-phone">
            <Phone size={18} />
            Số điện thoại
          </label>

          <input
            id="checkout-phone"
            name="phone"
            type="tel"
            value={form.phone}
            onChange={handleChange}
            placeholder="Nhập số điện thoại"
            maxLength={30}
            disabled={loading || locked}
            required
          />

          <label htmlFor="checkout-address">
            <MapPin size={18} />
            Địa chỉ giao hàng
          </label>

          <input
            id="checkout-address"
            name="address"
            value={form.address}
            onChange={handleChange}
            placeholder="Nhập địa chỉ nhận hàng"
            maxLength={500}
            disabled={loading || locked}
            required
          />

          <label htmlFor="checkout-note">
            Ghi chú đơn hàng
          </label>

          <textarea
            id="checkout-note"
            name="note"
            value={form.note}
            onChange={handleChange}
            placeholder="Ghi chú thêm nếu có"
            rows={3}
            maxLength={2000}
            disabled={loading || locked}
          />

          {/* PHUONG THUC THANH TOAN */}

          <h2>Phương thức thanh toán</h2>

          <div
            style={{
              display: 'grid',
              gap: 12,
              marginBottom: 20,
            }}
          >

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 15,
                border: paymentMethod === 'cod'
                  ? '2px solid #dc2626'
                  : '1px solid #ddd',
                borderRadius: 10,
                cursor: 'pointer',
              }}
            >
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === 'cod'}
                onChange={() => setPaymentMethod('cod')}
                disabled={loading || locked}
                style={{ width: 'auto' }}
              />

              <CreditCard size={23} />

              <div>
                <strong>Thanh toán khi nhận hàng</strong>
                <p>Thanh toán tiền mặt COD</p>
              </div>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 15,
                border: paymentMethod === 'qr'
                  ? '2px solid #dc2626'
                  : '1px solid #ddd',
                borderRadius: 10,
                cursor: 'pointer',
              }}
            >
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === 'qr'}
                onChange={() => setPaymentMethod('qr')}
                disabled={loading || locked}
                style={{ width: 'auto' }}
              />

              <QrCode size={23} />

              <div>
                <strong>Thanh toán PayOS</strong>
                <p>Chuyển khoản qua mã QR</p>
              </div>
            </label>

          </div>

          {error && (
            <div
              role="alert"
              style={{
                padding: 12,
                color: '#b91c1c',
                background: '#fef2f2',
                borderRadius: 8,
                marginBottom: 15,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="checkout-submit"
            disabled={
              loading ||
              couponLoading ||
              Boolean(createdOrderId) ||
              (cart.length === 0 && !pendingPayload)
            }
          >
            {loading
              ? 'Đang xử lý...'
              : createdOrderId
                ? `Đã tạo đơn #${createdOrderId}`
                : pendingPayload
                  ? 'Thử lại cùng đơn hàng'
                  : paymentMethod === 'qr'
                    ? 'Tạo đơn hàng và mã QR'
                    : 'Xác nhận đặt hàng COD'}
          </button>

        </form>

        {/* TOM TAT DON HANG */}

        <div className="checkout-summary">
          <h2>Đơn hàng của bạn</h2>

          {cart.map(item => (
            <div
              className="checkout-product"
              key={item.id}
            >
              {item.image && (
                <img
                  src={item.image}
                  alt={item.name}
                />
              )}

              <div>
                <strong>{item.name}</strong>
                <p>Số lượng: {item.quantity}</p>

                <span>
                  {money(
                    Number(item.price) * item.quantity
                  )}
                </span>
              </div>
            </div>
          ))}

          {/* MA GIAM GIA */}

          <div
            style={{
              borderTop: '1px solid #e5e7eb',
              borderBottom: '1px solid #e5e7eb',
              padding: '18px 0',
              margin: '16px 0',
            }}
          >

            <label
              htmlFor="coupon-code"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 600,
                marginBottom: 10,
              }}
            >
              <TicketPercent size={20} />
              Mã giảm giá
            </label>

            <div
              style={{
                display: 'flex',
                gap: 8,
              }}
            >

              <input
                id="coupon-code"
                value={couponCode}
                placeholder="Nhập mã giảm giá"
                maxLength={40}
                disabled={loading || couponLoading || locked}

                onChange={event => {
                  setCouponCode(
                    event.target.value.toUpperCase()
                  )

                  setQuote(null)
                  setCouponError('')
                  setCouponSuccess('')
                  setError('')
                }}

                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: 12,
                  border: '1px solid #ddd',
                  borderRadius: 8,
                  outline: 'none',
                }}
              />

              <button
                type="button"
                onClick={handleApplyCoupon}
                disabled={loading || couponLoading || locked}
                style={{
                  padding: '10px 14px',
                  background: '#dc2626',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {couponLoading
                  ? 'Đang kiểm tra...'
                  : 'Áp dụng'}
              </button>

            </div>

            {couponError && (
              <p
                role="alert"
                style={{
                  color: '#dc2626',
                  fontSize: 14,
                  marginTop: 10,
                }}
              >
                {couponError}
              </p>
            )}

            {validQuote && couponSuccess && (
              <div
                style={{
                  background: '#f0fdf4',
                  padding: 12,
                  borderRadius: 8,
                  marginTop: 10,
                  color: '#15803d',
                }}
              >
                <strong>{couponSuccess}</strong>

                <p>
                  Bạn được giảm {money(discount)}
                </p>

                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  disabled={loading || couponLoading || locked}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#dc2626',
                    cursor: 'pointer',
                    padding: 0,
                    textDecoration: 'underline',
                  }}
                >
                  Xóa mã giảm giá
                </button>
              </div>
            )}

            {quote && !validQuote && (
              <p style={{ color: '#b45309' }}>
                Giỏ hàng đã thay đổi.
                Vui lòng áp dụng lại mã giảm giá.
              </p>
            )}

          </div>

          {/* TINH TONG TIEN */}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              margin: '12px 0',
            }}
          >
            <span>Tạm tính</span>
            <strong>{money(subtotal)}</strong>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              margin: '12px 0',
              color: '#15803d',
            }}
          >
            <span>Giảm giá</span>
            <strong>-{money(discount)}</strong>
          </div>

          <div className="checkout-total">
            <span>Tổng thanh toán</span>
            <strong>{money(finalTotal)}</strong>
          </div>

          <p className="checkout-shipping">
            Phí vận chuyển sẽ được thông báo
            khi xác nhận đơn.
          </p>

        </div>
      </div>
    </div>
  )
}

export default Checkout

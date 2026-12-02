
import { useState, useEffect } from "react";

import {
  Search,
  Eye,
  X,
  ShoppingBag,
  Clock,
  Truck,
  CheckCircle,
  Download
} from "lucide-react";

import api from "../services/api";

const BASE = "/accounts/admin/orders";

const statusLabels = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy"
};

const statusClasses = {
  pending: "order-pending",
  confirmed: "order-confirmed",
  shipping: "order-shipping",
  completed: "order-completed",
  cancelled: "order-cancelled"
};

function formatMoney(value) {
  if (value == null) return "—";

  return Number(value).toLocaleString("vi-VN") + " đ";
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh"
  });
}

function getError(error) {
  const data = error.response?.data;

  if (typeof data === "string") return data;

  if (data?.message) return data.message;

  if (data?.detail) return data.detail;

  if (data && !(data instanceof Blob)) {
    return JSON.stringify(data);
  }

  return error.message || "Không kết nối được máy chủ.";
}

function StatusBadge({ status }) {
  return (
    <span
      className={`order-status ${statusClasses[status] || ""}`}
    >
      {statusLabels[status] || status}
    </span>
  );
}

function Orders() {
  const [orders, setOrders] = useState([]);
  const [count, setCount] = useState(0);

  const [statsData, setStatsData] = useState({
    total: null,
    pending: null,
    shipping: null,
    completed: null
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);

  const [serialCandidates, setSerialCandidates] = useState([]);
  const [selectedSerials, setSelectedSerials] = useState([]);

  const [showSerials, setShowSerials] = useState(false);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const PAGE_SIZE = 20;

  // TAI DANH SACH DON HANG

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      setLoading(true);
      setError("");

      try {
        const { data } = await api.get(
          `${BASE}/`,
          {
            params: {
              page,
              q: search.trim(),
              status: statusFilter
            }
          }
        );

        if (!active) return;

        if (!Array.isArray(data.results)) {
          throw new Error("Dữ liệu đơn hàng không hợp lệ.");
        }

        setOrders(data.results);
        setCount(data.count ?? 0);
        setHasNext(Boolean(data.next));

      } catch (err) {
        if (active) {
          setOrders([]);
          setCount(0);
          setHasNext(false);
          setError(getError(err));
        }

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOrders();

    return () => {
      active = false;
    };

  }, [page, search, statusFilter, reloadKey]);

  // THONG KE TOAN BO DON HANG

  useEffect(() => {
    let active = true;

    async function loadStats() {
      const filters = [
        "",
        "pending",
        "shipping",
        "completed"
      ];

      const results = await Promise.allSettled(
        filters.map(status =>
          api.get(`${BASE}/`, {
            params: {
              page: 1,
              status
            }
          })
        )
      );

      if (!active) return;

      function readCount(index) {
        const result = results[index];

        return result.status === "fulfilled"
          ? result.value.data.count ?? null
          : null;
      }

      setStatsData({
        total: readCount(0),
        pending: readCount(1),
        shipping: readCount(2),
        completed: readCount(3)
      });
    }

    loadStats();

    return () => {
      active = false;
    };

  }, [reloadKey]);

  const stats = [
    {
      title: "Tổng đơn hàng",
      value: statsData.total,
      icon: ShoppingBag,
      color: "#e57373"
    },
    {
      title: "Chờ xác nhận",
      value: statsData.pending,
      icon: Clock,
      color: "#e9ad55"
    },
    {
      title: "Đang giao",
      value: statsData.shipping,
      icon: Truck,
      color: "#6495ed"
    },
    {
      title: "Hoàn thành",
      value: statsData.completed,
      icon: CheckCircle,
      color: "#66bb8a"
    }
  ];

  // XEM CHI TIET DON HANG

  async function handleView(order) {
    if (detailLoading || saving) return;

    setDetailLoading(true);
    setDetailError("");
    setShowSerials(false);
    setSerialCandidates([]);
    setSelectedSerials([]);

    try {
      const { data } = await api.get(
        `${BASE}/${order.id}/`
      );

      setSelectedOrder(data);

    } catch (err) {
      alert(getError(err));

    } finally {
      setDetailLoading(false);
    }
  }

  function handleClose() {
    if (saving) return;

    setSelectedOrder(null);
    setShowSerials(false);
    setSerialCandidates([]);
    setSelectedSerials([]);
    setDetailError("");
  }

  // XU LY TRANG THAI DON HANG

  async function handleAction(action, payload = {}) {
    if (!selectedOrder || saving) return;

    const messages = {
      confirm: "Bạn có chắc muốn xác nhận đơn hàng?",
      cancel: "Bạn có chắc muốn hủy đơn hàng?",
      paid: "Xác nhận đã thực sự thu đủ tiền COD?",
      ship: "Xác nhận xuất giao các máy đã chọn?",
      complete: "Xác nhận đơn đã giao thành công và hoàn tất?"
    };

    if (
      messages[action] &&
      !window.confirm(messages[action])
    ) {
      return;
    }

    setSaving(true);
    setDetailError("");

    try {
      const { data } = await api.post(
        `${BASE}/${selectedOrder.id}/${action}/`,
        payload
      );

      setSelectedOrder(data);
      setShowSerials(false);
      setSerialCandidates([]);
      setSelectedSerials([]);

      setReloadKey(old => old + 1);

      alert("Cập nhật đơn hàng thành công!");

    } catch (err) {
      setDetailError(getError(err));

    } finally {
      setSaving(false);
    }
  }

  // TAI DANH SACH SERIAL CO THE GIAO

  async function handleLoadSerials() {
    if (!selectedOrder || saving) return;

    setSaving(true);
    setDetailError("");
    setShowSerials(false);
    setSerialCandidates([]);
    setSelectedSerials([]);

    try {
      const { data } = await api.get(
        `${BASE}/${selectedOrder.id}/serials/`
      );

      if (!Array.isArray(data)) {
        throw new Error("Dữ liệu serial không hợp lệ.");
      }

      setSerialCandidates(data);
      setShowSerials(true);

    } catch (err) {
      setDetailError(getError(err));

    } finally {
      setSaving(false);
    }
  }

  function toggleSerial(serial) {
    setSelectedSerials(old =>
      old.includes(serial)
        ? old.filter(item => item !== serial)
        : [...old, serial]
    );
  }

  function handleShip() {
    if (!selectedOrder) return;

    const items = selectedOrder.items || [];

    if (items.length === 0) {
      setDetailError("Đơn hàng không có sản phẩm.");
      return;
    }

    for (const item of items) {
      const selectedCount = serialCandidates.filter(
        serial =>
          serial.sku === item.product_id &&
          selectedSerials.includes(serial.serial)
      ).length;

      if (selectedCount !== Number(item.quantity)) {
        setDetailError(
          `Sản phẩm ${item.product_name} cần chọn đúng ` +
          `${item.quantity} serial.`
        );

        return;
      }
    }

    const totalQuantity = items.reduce(
      (sum, item) => sum + Number(item.quantity),
      0
    );

    if (selectedSerials.length !== totalQuantity) {
      setDetailError(
        "Số serial không khớp số lượng sản phẩm."
      );

      return;
    }

    handleAction("ship", {
      serials: selectedSerials
    });
  }

  // TAI HOA DON PDF

  async function handleInvoice() {
    if (!selectedOrder || saving) return;

    setSaving(true);
    setDetailError("");

    try {
      const response = await api.get(
        `${BASE}/${selectedOrder.id}/invoice/`,
        {
          responseType: "blob"
        }
      );

      const blob = new Blob(
        [response.data],
        { type: "application/pdf" }
      );

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;
      link.download = `invoice-${selectedOrder.id}.pdf`;

      document.body.appendChild(link);

      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

    } catch (err) {
      let message = getError(err);

      if (err.response?.data instanceof Blob) {
        try {
          const data = JSON.parse(
            await err.response.data.text()
          );

          message =
            data.message ||
            data.detail ||
            JSON.stringify(data);

        } catch {
          // Giu thong bao loi ban dau.
        }
      }

      setDetailError(message);

    } finally {
      setSaving(false);
    }
  }

  const totalPages = Math.max(
    1,
    Math.ceil(count / PAGE_SIZE)
  );

  const isCOD =
    selectedOrder?.payment_method === "COD";

  const isPaid =
    selectedOrder?.payment_status === "paid";

  const canShip =
    selectedOrder?.status === "confirmed" &&
    (isCOD || isPaid);

  const canComplete =
    selectedOrder?.status === "shipping" &&
    isPaid;

  return (
    <div>
      <h1>Quản lý đơn hàng</h1>

      <p className="page-description">
        Theo dõi và xử lý đơn hàng của khách hàng.
      </p>

      {/* THE THONG KE */}

      <div className="stats-grid order-stats">
        {stats.map(item => (
          <div
            className="stat-card"
            key={item.title}
            style={{ "--stat-color": item.color }}
          >
            <item.icon size={28} />
            <p>{item.title}</p>
            <h2>{item.value ?? "—"}</h2>
          </div>
        ))}
      </div>

      {/* TIM KIEM VA LOC */}

      <div className="product-toolbar">
        <div className="search-box">
          <Search size={20} />

          <input
            type="text"
            placeholder="Tìm mã đơn, khách hàng, số điện thoại..."
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <select
          className="brand-filter"
          value={statusFilter}
          onChange={e => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">
            Tất cả trạng thái
          </option>

          {Object.entries(statusLabels).map(
            ([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            )
          )}
        </select>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#b91c1c",
            padding: 12,
            borderRadius: 8,
            marginBottom: 16
          }}
        >
          {error}

          <button
            className="btn-primary"
            style={{ marginLeft: 12 }}
            onClick={() => setReloadKey(old => old + 1)}
          >
            Thử lại
          </button>
        </div>
      )}

      {/* DANH SACH DON HANG */}

      <div className="product-table-wrapper">
        <table className="product-table">
          <thead>
            <tr>
              <th>Mã đơn hàng</th>
              <th>Khách hàng</th>
              <th>Ngày đặt</th>
              <th>Tổng tiền</th>
              <th>Phương thức</th>
              <th>Thanh toán</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {!loading && !error && orders.map(order => (
              <tr key={order.id}>
                <td className="order-id">
                  #{order.id}
                </td>

                <td>
                  {order.receiver_name || order.username}
                </td>

                <td>
                  {formatDate(order.created_at)}
                </td>

                <td>
                  {formatMoney(order.total_amount)}
                </td>

                <td>{order.payment_method}</td>

                <td>
                  <span
                    className={
                      order.payment_status === "paid"
                        ? "status-available"
                        : "status-unavailable"
                    }
                  >
                    {order.payment_status === "paid"
                      ? "Đã thanh toán"
                      : "Chưa thanh toán"}
                  </span>
                </td>

                <td>
                  <StatusBadge status={order.status} />
                </td>

                <td>
                  <button
                    className="btn-edit"
                    title="Xem chi tiết"
                    aria-label={`Xem đơn ${order.id}`}
                    disabled={detailLoading || saving}
                    onClick={() => handleView(order)}
                  >
                    <Eye size={18} />
                  </button>
                </td>
              </tr>
            ))}

            {loading && (
              <tr>
                <td colSpan={8} className="empty-table">
                  Đang tải đơn hàng từ máy chủ...
                </td>
              </tr>
            )}

            {!loading && !error && orders.length === 0 && (
              <tr>
                <td colSpan={8} className="empty-table">
                  Không tìm thấy đơn hàng.
                </td>
              </tr>
            )}

            {!loading && error && (
              <tr>
                <td colSpan={8} className="empty-table">
                  Không tải được danh sách đơn hàng.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="table-footer">
          {!error && !loading && (
            <span>
              Hiển thị {orders.length}/{count} đơn hàng
            </span>
          )}

          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              marginTop: 12
            }}
          >
            <button
              className="btn-cancel"
              disabled={page <= 1 || loading}
              onClick={() => setPage(old => old - 1)}
            >
              Trang trước
            </button>

            <span>
              Trang {page}/{totalPages}
            </span>

            <button
              className="btn-primary"
              disabled={!hasNext || loading || Boolean(error)}
              onClick={() => setPage(old => old + 1)}
            >
              Trang sau
            </button>
          </div>
        </div>
      </div>

      {/* CHI TIET DON HANG */}

      {selectedOrder && (
        <div className="modal-overlay">
          <div
            className="product-modal order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-title"
            style={{
              maxHeight: "90vh",
              overflowY: "auto",
              width: "min(850px, 95vw)"
            }}
          >
            <div className="modal-header">
              <h2 id="order-title">
                Chi tiết đơn #{selectedOrder.id}
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                disabled={saving}
                onClick={handleClose}
              >
                <X size={24} />
              </button>
            </div>

            {detailError && (
              <div
                role="alert"
                style={{
                  padding: 12,
                  background: "#fef2f2",
                  color: "#b91c1c",
                  borderRadius: 8,
                  marginBottom: 16
                }}
              >
                {detailError}
              </div>
            )}

            <div className="order-detail">
              <h3>Thông tin khách hàng</h3>

              <p>
                <strong>Họ tên: </strong>
                {selectedOrder.receiver_name}
              </p>

              <p>
                <strong>Tài khoản: </strong>
                {selectedOrder.username}
              </p>

              <p>
                <strong>Số điện thoại: </strong>
                {selectedOrder.phone}
              </p>

              <p>
                <strong>Địa chỉ: </strong>
                {selectedOrder.address}
              </p>

              <p>
                <strong>Ghi chú: </strong>
                {selectedOrder.note || "Không có"}
              </p>
            </div>

            <div className="order-detail">
              <h3>Thông tin đơn hàng</h3>

              <p>
                <strong>Ngày đặt: </strong>
                {formatDate(selectedOrder.created_at)}
              </p>

              <p>
                <strong>Phương thức: </strong>
                {selectedOrder.payment_method}
              </p>

              <p>
                <strong>Thanh toán: </strong>
                {isPaid
                  ? "Đã thanh toán"
                  : "Chưa thanh toán"}
              </p>

              <p>
                <strong>Trạng thái: </strong>
                <StatusBadge status={selectedOrder.status} />
              </p>
            </div>

            {/* SAN PHAM TRONG DON */}

            <div className="order-detail">
              <h3>Sản phẩm trong đơn hàng</h3>

              <div className="product-table-wrapper">
                <table className="product-table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Sản phẩm</th>
                      <th>SL</th>
                      <th>Đơn giá</th>
                      <th>Thành tiền</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(selectedOrder.items || []).map(
                      (item, index) => (
                        <tr key={`${item.product_id}-${index}`}>
                          <td>{item.product_id}</td>

                          <td>{item.product_name}</td>

                          <td>{item.quantity}</td>

                          <td>
                            {formatMoney(item.unit_price)}
                          </td>

                          <td>
                            {formatMoney(item.subtotal)}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>

              {selectedOrder.subtotal != null && (
                <p>
                  <strong>Tạm tính: </strong>
                  {formatMoney(selectedOrder.subtotal)}
                </p>
              )}

              <p>
                <strong>Giảm giá: </strong>
                {formatMoney(selectedOrder.discount ?? 0)}
              </p>

              <p>
                <strong>Mã giảm giá: </strong>
                {selectedOrder.coupon_code || "Không có"}
              </p>

              <p>
                <strong>Tổng thanh toán: </strong>

                <strong style={{ color: "#b91c1c" }}>
                  {formatMoney(selectedOrder.total_amount)}
                </strong>
              </p>
            </div>

            {/* SERIAL DA PHAN BO */}

            {selectedOrder.allocations?.length > 0 && (
              <div className="order-detail">
                <h3>Thông tin xuất kho</h3>

                <div className="product-table-wrapper">
                  <table className="product-table">
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Lô hàng</th>
                        <th>Serial</th>
                        <th>Số lượng</th>
                      </tr>
                    </thead>

                    <tbody>
                      {selectedOrder.allocations.map(
                        (item, index) => (
                          <tr key={index}>
                            <td>{item.sku}</td>
                            <td>{item.batch || "—"}</td>
                            <td>{item.serial || "—"}</td>
                            <td>{item.quantity}</td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* CHON SERIAL DE GIAO HANG */}

            {showSerials && canShip && (
              <div className="order-detail">
                <h3>Chọn serial laptop để giao hàng</h3>

                {(selectedOrder.items || []).map(item => {
                  const candidates = serialCandidates.filter(
                    serial => serial.sku === item.product_id
                  );

                  const selectedCount = candidates.filter(
                    serial =>
                      selectedSerials.includes(serial.serial)
                  ).length;

                  return (
                    <div
                      key={item.product_id}
                      style={{
                        padding: 12,
                        border: "1px solid #e2e8f0",
                        borderRadius: 8,
                        marginBottom: 12
                      }}
                    >
                      <strong>{item.product_name}</strong>

                      <p>
                        SKU: {item.product_id}
                      </p>

                      <p>
                        Đã chọn: {selectedCount}/{item.quantity}
                      </p>

                      {candidates.length === 0 && (
                        <p style={{ color: "#b91c1c" }}>
                          Không có serial khả dụng.
                        </p>
                      )}

                      <div
                        style={{
                          maxHeight: 180,
                          overflowY: "auto"
                        }}
                      >
                        {candidates.map(serial => {
                          const checked =
                            selectedSerials.includes(
                              serial.serial
                            );

                          return (
                            <label
                              key={serial.serial}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                padding: "6px 0"
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={
                                  saving ||
                                  (
                                    !checked &&
                                    selectedCount >= item.quantity
                                  )
                                }
                                onChange={() =>
                                  toggleSerial(serial.serial)
                                }
                                style={{ width: "auto" }}
                              />

                              <span>
                                {serial.serial}
                                {" — Lô: "}
                                {serial.batch}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                <button
                  className="btn-primary"
                  disabled={
                    saving ||
                    selectedSerials.length === 0
                  }
                  onClick={handleShip}
                >
                  <Truck size={18} />
                  Xác nhận giao hàng
                </button>
              </div>
            )}

            {/* CANH BAO THANH TOAN */}

            {selectedOrder.status === "confirmed" &&
              !isCOD &&
              !isPaid && (
                <p style={{ color: "#b45309" }}>
                  Đơn PayOS chưa thanh toán,
                  chưa thể giao hàng.
                </p>
              )}

            {selectedOrder.status === "shipping" &&
              !isPaid && (
                <p style={{ color: "#b45309" }}>
                  Cần xác nhận thanh toán trước
                  khi hoàn thành đơn hàng.
                </p>
              )}

            {/* CAC NUT XU LY DON HANG */}

            <div
              className="modal-footer"
              style={{
                flexWrap: "wrap",
                gap: 10
              }}
            >
              <button
                className="btn-cancel"
                disabled={saving}
                onClick={handleClose}
              >
                Đóng
              </button>

              {selectedOrder.status === "pending" && (
                <button
                  className="btn-primary"
                  disabled={saving}
                  onClick={() =>
                    handleAction("confirm")
                  }
                >
                  Xác nhận đơn hàng
                </button>
              )}

              {(
                selectedOrder.status === "pending" ||
                selectedOrder.status === "confirmed"
              ) && !isPaid && (
                <button
                  className="btn-delete"
                  disabled={saving}
                  onClick={() =>
                    handleAction("cancel")
                  }
                >
                  Hủy đơn hàng
                </button>
              )}

              {canShip && !showSerials && (
                <button
                  className="btn-primary"
                  disabled={saving}
                  onClick={handleLoadSerials}
                >
                  <Truck size={18} />
                  Chuẩn bị giao hàng
                </button>
              )}

              {isCOD &&
                !isPaid &&
                selectedOrder.status === "shipping" && (
                  <button
                    className="btn-primary"
                    disabled={saving}
                    onClick={() =>
                      handleAction("paid")
                    }
                  >
                    Xác nhận đã thu tiền COD
                  </button>
                )}

              {canComplete && (
                <button
                  className="btn-primary"
                  disabled={saving}
                  onClick={() =>
                    handleAction("complete")
                  }
                >
                  <CheckCircle size={18} />
                  Hoàn thành đơn hàng
                </button>
              )}

              {selectedOrder.status === "completed" &&
                isPaid && (
                  <button
                    className="btn-primary"
                    disabled={saving}
                    onClick={handleInvoice}
                  >
                    <Download size={18} />
                    Xuất hóa đơn PDF
                  </button>
                )}
            </div>

            {saving && (
              <p className="page-description">
                Đang xử lý yêu cầu...
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Orders;

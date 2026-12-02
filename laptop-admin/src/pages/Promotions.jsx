
import { useEffect, useState } from "react";

import {
  TicketPercent,
  Ticket,
  CalendarClock,
  CheckCircle,
  Gift,
  Search,
  Plus,
  Pencil,
  Trash2,
  X
} from "lucide-react";

import api from "../services/api";

const BASE = "/accounts/admin";

const emptyPromotion = {
  name: "",
  starts_at: "",
  ends_at: "",
  is_active: true
};

const emptyCoupon = {
  promotion: "",
  code: "",
  kind: "percent",
  value: "",
  min_total: "0",
  max_uses: "0",
  per_user: "1",
  is_active: true
};

function getError(error) {
  const data = error.response?.data;

  if (typeof data === "string") return data;
  if (data?.message) return data.message;
  if (data?.detail) return data.detail;
  if (data) return JSON.stringify(data);

  return error.message ||
    "Không kết nối được máy chủ.";
}

function formatMoney(value) {
  return Number(value).toLocaleString("vi-VN") + " đ";
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function toInputDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return new Date(
    date.getTime() + 7 * 60 * 60 * 1000
  ).toISOString().slice(0, 16);
}

function toBackendDate(value) {
  return new Date(
    value + ":00+07:00"
  ).toISOString();
}

function getPromotionStatus(promotion) {
  if (!promotion) return "Chưa xác định";

  if (!promotion.is_active) {
    return "Ngừng hoạt động";
  }

  const now = Date.now();

  const start = new Date(
    promotion.starts_at
  ).getTime();

  const end = new Date(
    promotion.ends_at
  ).getTime();

  if (now < start) return "Sắp diễn ra";
  if (now >= end) return "Hết hạn";

  return "Đang diễn ra";
}

function StatusBadge({ status }) {
  const colors = {
    "Đang diễn ra": "#15803d",
    "Hoạt động": "#15803d",
    "Sắp diễn ra": "#2563eb",
    "Hết hạn": "#b45309",
    "Ngừng hoạt động": "#dc2626",
    "Chưa xác định": "#64748b"
  };

  return (
    <span
      style={{
        color: colors[status] || "#64748b",
        fontWeight: 600
      }}
    >
      {status}
    </span>
  );
}

async function getAll(resource) {
  const rows = [];

  for (let page = 1; page <= 1000; page++) {
    const { data } = await api.get(
      `${BASE}/${resource}/`,
      { params: { page } }
    );

    if (Array.isArray(data)) {
      return data;
    }

    if (!Array.isArray(data.results)) {
      throw new Error(
        `Dữ liệu ${resource} không hợp lệ.`
      );
    }

    rows.push(...data.results);

    if (!data.next) return rows;
  }

  throw new Error("Danh sách vượt giới hạn tải.");
}

function Promotions() {
  const [promotions, setPromotions] = useState([]);
  const [coupons, setCoupons] = useState([]);

  const [activeTab, setActiveTab] =
    useState("promotions");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState("");

  const [promotionFilter, setPromotionFilter] =
    useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [showPromotionModal, setShowPromotionModal] =
    useState(false);

  const [editingPromotionId, setEditingPromotionId] =
    useState(null);

  const [promotionForm, setPromotionForm] =
    useState(emptyPromotion);

  const [showCouponModal, setShowCouponModal] =
    useState(false);

  const [editingCouponId, setEditingCouponId] =
    useState(null);

  const [couponForm, setCouponForm] =
    useState(emptyCoupon);

  // TAI DU LIEU TU BACKEND

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [promotionData, couponData] =
        await Promise.all([
          getAll("promotions"),
          getAll("coupons")
        ]);

      setPromotions(promotionData);
      setCoupons(couponData);

    } catch (err) {
      setError(getError(err));

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function getPromotion(id) {
    return promotions.find(
      item => String(item.id) === String(id)
    );
  }

  function getPromotionName(id) {
    return getPromotion(id)?.name || "—";
  }

  function getCouponStatus(coupon) {
    if (!coupon.is_active) {
      return "Ngừng hoạt động";
    }

    return getPromotionStatus(
      getPromotion(coupon.promotion)
    );
  }

  // THONG KE

  const stats = [
    {
      title: "Tổng khuyến mãi",
      value: promotions.length,
      icon: Gift,
      color: "#e57373"
    },
    {
      title: "Đang diễn ra",
      value: promotions.filter(
        item =>
          getPromotionStatus(item) === "Đang diễn ra"
      ).length,
      icon: CheckCircle,
      color: "#66bb8a"
    },
    {
      title: "Sắp diễn ra",
      value: promotions.filter(
        item =>
          getPromotionStatus(item) === "Sắp diễn ra"
      ).length,
      icon: CalendarClock,
      color: "#6495ed"
    },
    {
      title: "Tổng mã giảm giá",
      value: coupons.length,
      icon: TicketPercent,
      color: "#e9ad55"
    }
  ];

  // TIM KIEM VA LOC

  const keyword = search.trim().toLowerCase();

  const filteredPromotions = promotions.filter(
    item =>
      item.name.toLowerCase().includes(keyword) &&
      (
        !statusFilter ||
        getPromotionStatus(item) === statusFilter
      )
  );

  const filteredCoupons = coupons.filter(item => {
    const text = [
      item.code,
      getPromotionName(item.promotion)
    ].join(" ").toLowerCase();

    return (
      text.includes(keyword) &&
      (
        !promotionFilter ||
        String(item.promotion) === promotionFilter
      ) &&
      (
        !statusFilter ||
        getCouponStatus(item) === statusFilter
      )
    );
  });

  function changeTab(tab) {
    setActiveTab(tab);
    setSearch("");
    setStatusFilter("");
    setPromotionFilter("");
  }

  // QUAN LY CHUONG TRINH KHUYEN MAI

  function handleAddPromotion() {
    setEditingPromotionId(null);

    setPromotionForm({
      ...emptyPromotion
    });

    setShowPromotionModal(true);
  }

  function handleEditPromotion(promotion) {
    setEditingPromotionId(promotion.id);

    setPromotionForm({
      name: promotion.name,
      starts_at: toInputDate(promotion.starts_at),
      ends_at: toInputDate(promotion.ends_at),
      is_active: promotion.is_active
    });

    setShowPromotionModal(true);
  }

  function handlePromotionChange(e) {
    const { name, value, type, checked } = e.target;

    setPromotionForm(old => ({
      ...old,
      [name]: type === "checkbox" ? checked : value
    }));
  }

  async function handleSavePromotion(e) {
    e.preventDefault();

    if (saving) return;

    const name = promotionForm.name.trim();

    if (
      !name ||
      !promotionForm.starts_at ||
      !promotionForm.ends_at
    ) {
      alert("Vui lòng nhập đầy đủ thông tin!");
      return;
    }

    const start = new Date(
      promotionForm.starts_at + ":00+07:00"
    ).getTime();

    const end = new Date(
      promotionForm.ends_at + ":00+07:00"
    ).getTime();

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end <= start
    ) {
      alert(
        "Thời gian kết thúc phải sau thời gian bắt đầu!"
      );

      return;
    }

    const payload = {
      name,
      starts_at: toBackendDate(
        promotionForm.starts_at
      ),
      ends_at: toBackendDate(
        promotionForm.ends_at
      ),
      is_active: promotionForm.is_active
    };

    setSaving(true);

    try {
      if (editingPromotionId !== null) {
        await api.patch(
          `${BASE}/promotions/${editingPromotionId}/`,
          payload
        );

      } else {
        await api.post(
          `${BASE}/promotions/`,
          payload
        );
      }

      setShowPromotionModal(false);

      alert("Lưu chương trình khuyến mãi thành công!");

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePromotion(promotion) {
    if (saving) return;

    const nextStatus = !promotion.is_active;

    const confirmed = window.confirm(
      nextStatus
        ? `Kích hoạt lại ${promotion.name}?`
        : `Ngừng ${promotion.name} và hiệu lực các mã thuộc chương trình?`
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      await api.patch(
        `${BASE}/promotions/${promotion.id}/`,
        {
          is_active: nextStatus
        }
      );

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  // QUAN LY MA GIAM GIA

  function handleAddCoupon() {
    setEditingCouponId(null);

    setCouponForm({
      ...emptyCoupon,
      promotion: promotionFilter || ""
    });

    setShowCouponModal(true);
  }

  function handleEditCoupon(coupon) {
    setEditingCouponId(coupon.id);

    setCouponForm({
      promotion: String(coupon.promotion),
      code: coupon.code,
      kind: coupon.kind,
      value: String(coupon.value),
      min_total: String(coupon.min_total ?? 0),
      max_uses: String(coupon.max_uses ?? 0),
      per_user: String(coupon.per_user ?? 1),
      is_active: coupon.is_active
    });

    setShowCouponModal(true);
  }

  function handleCouponChange(e) {
    const { name, value, type, checked } = e.target;

    setCouponForm(old => ({
      ...old,
      [name]: type === "checkbox" ? checked : value
    }));
  }

  async function handleSaveCoupon(e) {
    e.preventDefault();

    if (saving) return;

    const code = couponForm.code
      .trim()
      .toUpperCase();

    const value = Number(couponForm.value);
    const minTotal = Number(couponForm.min_total);
    const maxUses = Number(couponForm.max_uses);
    const perUser = Number(couponForm.per_user);

    if (!couponForm.promotion) {
      alert("Vui lòng chọn chương trình khuyến mãi!");
      return;
    }

    if (!/^[A-Z0-9_-]{1,40}$/.test(code)) {
      alert(
        "Mã giảm giá chỉ gồm chữ, số, dấu _ hoặc -."
      );

      return;
    }

    if (
      couponForm.value === "" ||
      !Number.isSafeInteger(value) ||
      value <= 0
    ) {
      alert("Giá trị giảm giá không hợp lệ!");
      return;
    }

    if (
      couponForm.kind === "percent" &&
      value > 100
    ) {
      alert("Phần trăm giảm giá tối đa là 100%!");
      return;
    }

    if (
      couponForm.min_total === "" ||
      couponForm.max_uses === "" ||
      couponForm.per_user === "" ||
      !Number.isSafeInteger(minTotal) ||
      minTotal < 0 ||
      !Number.isInteger(maxUses) ||
      maxUses < 0 ||
      maxUses > 2147483647 ||
      !Number.isInteger(perUser) ||
      perUser < 0 ||
      perUser > 2147483647
    ) {
      alert("Vui lòng kiểm tra điều kiện sử dụng mã!");
      return;
    }

    const payload = {
      promotion: Number(couponForm.promotion),
      code,
      kind: couponForm.kind,
      value,
      min_total: minTotal,
      max_uses: maxUses,
      per_user: perUser,
      is_active: couponForm.is_active
    };

    setSaving(true);

    try {
      if (editingCouponId !== null) {
        await api.patch(
          `${BASE}/coupons/${editingCouponId}/`,
          payload
        );

      } else {
        await api.post(
          `${BASE}/coupons/`,
          payload
        );
      }

      setShowCouponModal(false);

      alert("Lưu mã giảm giá thành công!");

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  async function handleToggleCoupon(coupon) {
    if (saving) return;

    const nextStatus = !coupon.is_active;

    const confirmed = window.confirm(
      nextStatus
        ? `Kích hoạt lại mã ${coupon.code}?`
        : `Ngừng sử dụng mã ${coupon.code}?`
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      await api.patch(
        `${BASE}/coupons/${coupon.id}/`,
        {
          is_active: nextStatus
        }
      );

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  const numericFields = [
    {
      name: "value",
      label:
        couponForm.kind === "percent"
          ? "Mức giảm (%)"
          : "Mức giảm (VNĐ)",
      min: 1,
      max:
        couponForm.kind === "percent"
          ? 100
          : Number.MAX_SAFE_INTEGER
    },
    {
      name: "min_total",
      label: "Giá trị đơn hàng tối thiểu (VNĐ)",
      min: 0,
      max: Number.MAX_SAFE_INTEGER
    },
    {
      name: "max_uses",
      label: "Tổng giới hạn sử dụng",
      min: 0,
      max: 2147483647
    },
    {
      name: "per_user",
      label: "Giới hạn mỗi khách hàng",
      min: 0,
      max: 2147483647
    }
  ];

  return (
    <div>
      <h1>Quản lý khuyến mãi</h1>

      <p className="page-description">
        Quản lý chương trình khuyến mãi và mã giảm giá.
      </p>

      {/* THE THONG KE */}

      <div className="stats-grid colored-stats">
        {stats.map(item => (
          <div
            className="stat-card"
            key={item.title}
            style={{ "--stat-color": item.color }}
          >
            <item.icon size={28} />
            <p>{item.title}</p>

            <h2>
              {loading || error ? "—" : item.value}
            </h2>
          </div>
        ))}
      </div>

      {/* TAB QUAN LY */}

      <div className="management-tabs">

        <button
          className={
            activeTab === "promotions"
              ? "active"
              : ""
          }
          onClick={() => changeTab("promotions")}
        >
          <Gift size={20} />
          Chương trình khuyến mãi
        </button>

        <button
          className={
            activeTab === "coupons"
              ? "active"
              : ""
          }
          onClick={() => changeTab("coupons")}
        >
          <Ticket size={20} />
          Mã giảm giá
        </button>

      </div>

      {loading && (
        <p>Đang tải dữ liệu từ máy chủ...</p>
      )}

      {error && (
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
          {error}

          <button
            className="btn-primary"
            onClick={loadData}
            disabled={loading}
            style={{ marginLeft: 12 }}
          >
            Thử lại
          </button>
        </div>
      )}

      {/* THANH TIM KIEM */}

      {!loading && !error && (
        <div className="product-toolbar">
          <div className="product-filters">

            <div className="search-box">
              <Search size={20} />

              <input
                placeholder={
                  activeTab === "promotions"
                    ? "Tìm chương trình khuyến mãi..."
                    : "Tìm mã giảm giá..."
                }
                value={search}
                onChange={e =>
                  setSearch(e.target.value)
                }
              />
            </div>

            <select
              className="brand-filter"
              value={statusFilter}
              onChange={e =>
                setStatusFilter(e.target.value)
              }
            >
              <option value="">
                Tất cả trạng thái
              </option>

              {[
                "Đang diễn ra",
                "Sắp diễn ra",
                "Hết hạn",
                "Ngừng hoạt động"
              ].map(status => (
                <option
                  key={status}
                  value={status}
                >
                  {status}
                </option>
              ))}
            </select>

            {activeTab === "coupons" && (
              <select
                className="brand-filter"
                value={promotionFilter}
                onChange={e =>
                  setPromotionFilter(e.target.value)
                }
              >
                <option value="">
                  Tất cả chương trình
                </option>

                {promotions.map(promotion => (
                  <option
                    key={promotion.id}
                    value={promotion.id}
                  >
                    {promotion.name}
                  </option>
                ))}
              </select>
            )}

          </div>

          <button
            className="btn-primary"
            disabled={saving}
            onClick={
              activeTab === "promotions"
                ? handleAddPromotion
                : handleAddCoupon
            }
          >
            <Plus size={20} />

            {activeTab === "promotions"
              ? "Thêm khuyến mãi"
              : "Thêm mã giảm giá"}
          </button>
        </div>
      )}

      {/* BANG CHUONG TRINH KHUYEN MAI */}

      {!loading && !error &&
        activeTab === "promotions" && (
          <div className="product-table-wrapper">

            <table className="product-table">
              <thead>
                <tr>
                  <th>STT</th>
                  <th>Tên chương trình</th>
                  <th>Bắt đầu</th>
                  <th>Kết thúc</th>
                  <th>Số mã giảm giá</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredPromotions.map(
                  (promotion, index) => (
                    <tr key={promotion.id}>

                      <td>{index + 1}</td>

                      <td>{promotion.name}</td>

                      <td>
                        {formatDate(promotion.starts_at)}
                      </td>

                      <td>
                        {formatDate(promotion.ends_at)}
                      </td>

                      <td>
                        {coupons.filter(
                          coupon =>
                            String(coupon.promotion) ===
                            String(promotion.id)
                        ).length}
                      </td>

                      <td>
                        <StatusBadge
                          status={
                            getPromotionStatus(promotion)
                          }
                        />
                      </td>

                      <td>
                        <div className="action-buttons">

                          <button
                            className="btn-edit"
                            title="Chỉnh sửa"
                            disabled={saving}
                            onClick={() =>
                              handleEditPromotion(promotion)
                            }
                          >
                            <Pencil size={18} />
                          </button>

                          <button
                            className={
                              promotion.is_active
                                ? "btn-delete"
                                : "btn-edit"
                            }
                            title={
                              promotion.is_active
                                ? "Ngừng hoạt động"
                                : "Kích hoạt lại"
                            }
                            disabled={saving}
                            onClick={() =>
                              handleTogglePromotion(promotion)
                            }
                          >
                            {promotion.is_active
                              ? <Trash2 size={18} />
                              : <Plus size={18} />}
                          </button>

                        </div>
                      </td>

                    </tr>
                  )
                )}

                {filteredPromotions.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="empty-table"
                    >
                      Không tìm thấy chương trình khuyến mãi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="table-footer">
              Hiển thị {filteredPromotions.length}/
              {promotions.length} chương trình
            </div>

          </div>
        )}

      {/* BANG MA GIAM GIA */}

      {!loading && !error &&
        activeTab === "coupons" && (
          <div className="product-table-wrapper">

            <table className="product-table">
              <thead>
                <tr>
                  <th>Mã giảm giá</th>
                  <th>Chương trình</th>
                  <th>Mức giảm</th>
                  <th>Đơn tối thiểu</th>
                  <th>Giới hạn tổng</th>
                  <th>Mỗi khách hàng</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredCoupons.map(coupon => (
                  <tr key={coupon.id}>

                    <td>
                      <strong>{coupon.code}</strong>
                    </td>

                    <td>
                      {getPromotionName(coupon.promotion)}
                    </td>

                    <td>
                      {coupon.kind === "percent"
                        ? `${coupon.value}%`
                        : formatMoney(coupon.value)}
                    </td>

                    <td>
                      {formatMoney(coupon.min_total)}
                    </td>

                    <td>
                      {Number(coupon.max_uses) === 0
                        ? "Không giới hạn"
                        : coupon.max_uses}
                    </td>

                    <td>{coupon.per_user}</td>

                    <td>
                      <StatusBadge
                        status={getCouponStatus(coupon)}
                      />
                    </td>

                    <td>
                      <div className="action-buttons">

                        <button
                          className="btn-edit"
                          title="Chỉnh sửa mã"
                          disabled={saving}
                          onClick={() =>
                            handleEditCoupon(coupon)
                          }
                        >
                          <Pencil size={18} />
                        </button>

                        <button
                          className={
                            coupon.is_active
                              ? "btn-delete"
                              : "btn-edit"
                          }
                          title={
                            coupon.is_active
                              ? "Ngừng sử dụng"
                              : "Kích hoạt lại"
                          }
                          disabled={saving}
                          onClick={() =>
                            handleToggleCoupon(coupon)
                          }
                        >
                          {coupon.is_active
                            ? <Trash2 size={18} />
                            : <Plus size={18} />}
                        </button>

                      </div>
                    </td>

                  </tr>
                ))}

                {filteredCoupons.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="empty-table"
                    >
                      Không tìm thấy mã giảm giá.
                    </td>
                  </tr>
                )}

              </tbody>
            </table>

            <div className="table-footer">
              Hiển thị {filteredCoupons.length}/
              {coupons.length} mã giảm giá
            </div>

          </div>
        )}

      {/* FORM CHUONG TRINH KHUYEN MAI */}

      {showPromotionModal && (
        <div className="modal-overlay">

          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="promotion-title"
            style={{
              maxHeight: "90vh",
              overflowY: "auto"
            }}
          >

            <div className="modal-header">
              <h2 id="promotion-title">
                {editingPromotionId !== null
                  ? "Chỉnh sửa khuyến mãi"
                  : "Thêm khuyến mãi"}
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                disabled={saving}
                onClick={() =>
                  setShowPromotionModal(false)
                }
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSavePromotion}>

              <div className="form-group">
                <label>Tên chương trình</label>

                <input
                  name="name"
                  value={promotionForm.name}
                  onChange={handlePromotionChange}
                  placeholder="Nhập tên khuyến mãi"
                  maxLength={200}
                  required
                />
              </div>

              <div className="form-group">
                <label>Thời gian bắt đầu</label>

                <input
                  type="datetime-local"
                  name="starts_at"
                  value={promotionForm.starts_at}
                  onChange={handlePromotionChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Thời gian kết thúc</label>

                <input
                  type="datetime-local"
                  name="ends_at"
                  value={promotionForm.ends_at}
                  onChange={handlePromotionChange}
                  required
                />
              </div>

              <p className="page-description">
                Thời gian sử dụng múi giờ Việt Nam (UTC+7).
              </p>

              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={promotionForm.is_active}
                    onChange={handlePromotionChange}
                    style={{
                      width: "auto",
                      marginRight: 8
                    }}
                  />

                  Kích hoạt chương trình
                </label>
              </div>

              <div className="modal-footer">

                <button
                  type="button"
                  className="btn-cancel"
                  disabled={saving}
                  onClick={() =>
                    setShowPromotionModal(false)
                  }
                >
                  Hủy bỏ
                </button>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Đang lưu..."
                    : "Lưu khuyến mãi"}
                </button>

              </div>
            </form>

          </div>
        </div>
      )}

      {/* FORM MA GIAM GIA */}

      {showCouponModal && (
        <div className="modal-overlay">

          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="coupon-title"
            style={{
              maxHeight: "90vh",
              overflowY: "auto"
            }}
          >

            <div className="modal-header">

              <h2 id="coupon-title">
                {editingCouponId !== null
                  ? "Chỉnh sửa mã giảm giá"
                  : "Thêm mã giảm giá"}
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                disabled={saving}
                onClick={() =>
                  setShowCouponModal(false)
                }
              >
                <X size={24} />
              </button>

            </div>

            <form onSubmit={handleSaveCoupon}>

              <div className="form-group">
                <label>Chương trình khuyến mãi</label>

                <select
                  name="promotion"
                  value={couponForm.promotion}
                  onChange={handleCouponChange}
                  required
                >
                  <option value="">
                    Chọn chương trình
                  </option>

                  {promotions.map(promotion => (
                    <option
                      key={promotion.id}
                      value={promotion.id}
                    >
                      {promotion.name}
                      {" - "}
                      {getPromotionStatus(promotion)}
                    </option>
                  ))}

                </select>
              </div>

              {promotions.length === 0 && (
                <p style={{ color: "#b45309" }}>
                  Bạn cần tạo chương trình khuyến mãi trước.
                </p>
              )}

              <div className="form-group">
                <label>Mã giảm giá</label>

                <input
                  name="code"
                  value={couponForm.code}
                  onChange={e =>
                    setCouponForm(old => ({
                      ...old,
                      code: e.target.value.toUpperCase()
                    }))
                  }
                  placeholder="Ví dụ: LAPTOP10"
                  maxLength={40}
                  required
                />
              </div>

              <div className="form-group">
                <label>Loại giảm giá</label>

                <select
                  name="kind"
                  value={couponForm.kind}
                  onChange={handleCouponChange}
                >
                  <option value="percent">
                    Theo phần trăm (%)
                  </option>

                  <option value="fixed">
                    Theo số tiền (VNĐ)
                  </option>
                </select>
              </div>

              {numericFields.map(field => (
                <div
                  className="form-group"
                  key={field.name}
                >
                  <label>{field.label}</label>

                  <input
                    type="number"
                    name={field.name}
                    min={field.min}
                    max={field.max}
                    step="1"
                    value={couponForm[field.name]}
                    onChange={handleCouponChange}
                    required
                  />

                  {field.name === "max_uses" && (
                    <small>
                      Nhập 0 nếu không giới hạn tổng lượt sử dụng.
                    </small>
                  )}

                </div>
              ))}

              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={couponForm.is_active}
                    onChange={handleCouponChange}
                    style={{
                      width: "auto",
                      marginRight: 8
                    }}
                  />

                  Kích hoạt mã giảm giá
                </label>
              </div>

              <div className="modal-footer">

                <button
                  type="button"
                  className="btn-cancel"
                  disabled={saving}
                  onClick={() =>
                    setShowCouponModal(false)
                  }
                >
                  Hủy bỏ
                </button>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={
                    saving || promotions.length === 0
                  }
                >
                  {saving
                    ? "Đang lưu..."
                    : "Lưu mã giảm giá"}
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default Promotions;

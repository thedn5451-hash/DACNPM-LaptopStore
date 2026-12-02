
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  Wallet,
  ShoppingBag,
  Laptop,
  Users,
  Package,
  TicketPercent,
  ChartColumn,
  ChartBar,
  ArrowRight
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

import {
  getDashboard,
  getAdminOrders,
  getAdminPromotions,
  getAdminReport
} from "../services/api";

function formatMoney(value) {
  if (value == null) return "—";
  return Number(value).toLocaleString("vi-VN") + " đ";
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh"
  });
}

function dateKey(date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const get = type =>
    parts.find(p => p.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function normalizeStatus(status) {
  const key = String(status || "")
    .trim()
    .toLowerCase();

  const statuses = {
    pending: "Chờ xác nhận",
    confirmed: "Đã xác nhận",
    shipping: "Đang giao",
    shipped: "Đang giao",
    completed: "Hoàn thành",
    cancelled: "Đã hủy",
    canceled: "Đã hủy"
  };

  return statuses[key] || status || "Chưa xác định";
}

const orderStatuses = [
  {
    name: "Chờ xác nhận",
    color: "#e9ad55",
    className: "order-pending"
  },
  {
    name: "Đã xác nhận",
    color: "#94a3b8",
    className: "order-confirmed"
  },
  {
    name: "Đang giao",
    color: "#6495ed",
    className: "order-shipping"
  },
  {
    name: "Hoàn thành",
    color: "#66bb8a",
    className: "order-completed"
  },
  {
    name: "Đã hủy",
    color: "#e57373",
    className: "order-cancelled"
  }
];

function DashboardPanel({
  title,
  icon: Icon,
  children,
  link,
  linkText
}) {
  return (
    <section className="dashboard-panel">
      <div className="dashboard-panel-header">
        <Icon size={22} />
        <h3>{title}</h3>
      </div>

      {children}

      {link && (
        <div className="dashboard-panel-footer">
          <Link to={link}>
            {linkText}
            <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </section>
  );
}

function SummaryList({ items }) {
  return (
    <div className="dashboard-summary">
      {items.map(item => (
        <div className="summary-row" key={item.title}>
          <span>{item.title}</span>

          <strong style={{ color: item.color }}>
            {item.value ?? "—"}
          </strong>
        </div>
      ))}
    </div>
  );
}

function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [orders, setOrders] = useState([]);
  const [orderCount, setOrderCount] = useState(null);
  const [salesReport, setSalesReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [stockReport, setStockReport] = useState(null);
  const [promotionCount, setPromotionCount] = useState(null);

  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setErrors([]);

      const today = new Date();

      const sevenDaysAgo = new Date(
        today.getTime() - 6 * 86400000
      );

      const end = dateKey(today);
      const start = dateKey(sevenDaysAgo);
      const monthStart = end.slice(0, 7) + "-01";

      const requests = [
        {
          name: "Tổng quan",
          request: getDashboard(),
          apply: data => setDashboard(data)
        },
        {
          name: "Đơn hàng",
          request: getAdminOrders({ page: 1 }),
          apply: data => {
            setOrders(
              Array.isArray(data.results)
                ? data.results
                : []
            );

            setOrderCount(data.count ?? null);
          }
        },
        {
          name: "Doanh thu 7 ngày",
          request: getAdminReport("sales", {
            start,
            end,
            group: "day"
          }),
          apply: data => setSalesReport(data)
        },
        {
          name: "Doanh thu tháng",
          request: getAdminReport("sales", {
            start: monthStart,
            end,
            group: "day"
          }),
          apply: data => setMonthlyReport(data)
        },
        {
          name: "Tồn kho",
          request: getAdminReport("stock"),
          apply: data => setStockReport(data)
        },
        {
          name: "Khuyến mãi",
          request: getAdminPromotions(),
          apply: data => {
            setPromotionCount(
              data.count ??
              (Array.isArray(data) ? data.length : null)
            );
          }
        }
      ];

      const results = await Promise.allSettled(
        requests.map(item => item.request)
      );

      if (!active) return;

      const failed = [];

      results.forEach((result, index) => {
        const item = requests[index];

        if (result.status === "fulfilled") {
          item.apply(result.value.data);
        } else {
          const status =
            result.reason?.response?.status;

          failed.push(
            item.name +
            (status ? ` (HTTP ${status})` : "")
          );

          console.error(
            `Lỗi tải ${item.name}:`,
            result.reason
          );
        }
      });

      setErrors(failed);
      setLoading(false);
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const stats = [
    {
      title: "Doanh thu tháng",
      value: formatMoney(
        monthlyReport?.summary?.revenue
      ),
      icon: Wallet,
      color: "#e57373"
    },
    {
      title: "Tổng đơn hàng",
      value: orderCount ?? "—",
      icon: ShoppingBag,
      color: "#6495ed"
    },
    {
      title: "Tổng sản phẩm",
      value: dashboard?.products ?? "—",
      icon: Laptop,
      color: "#e9ad55"
    },
    {
      title: "Khách hàng",
      value: dashboard?.customers ?? "—",
      icon: Users,
      color: "#66bb8a"
    }
  ];

  // DOANH THU 7 NGAY

  const revenueData = (
    salesReport?.series || []
  ).map(item => ({
    date: formatDate(item.period).slice(0, 5),
    revenue: Number(item.revenue)
  }));

  const weeklyRevenue =
    salesReport?.summary?.revenue;

  // TRANG THAI DON HANG TRONG THANG

  const statusCounts = {};

  Object.entries(
    monthlyReport?.statuses || {}
  ).forEach(([status, count]) => {
    const name = normalizeStatus(status);

    statusCounts[name] =
      (statusCounts[name] || 0) + Number(count);
  });

  const monthlyOrderCount = Object.values(
    statusCounts
  ).reduce((sum, count) => sum + count, 0);

  const extraStatuses = Object.keys(statusCounts)
    .filter(name =>
      !orderStatuses.some(item => item.name === name)
    )
    .map(name => ({
      name,
      color: "#64748b",
      className: ""
    }));

  const orderStatusData = [
    ...orderStatuses,
    ...extraStatuses
  ].map(item => {
    const count = statusCounts[item.name] || 0;

    return {
      ...item,
      count,
      percentage: monthlyOrderCount
        ? (count / monthlyOrderCount) * 100
        : 0
    };
  });

  // DON HANG GAN DAY

  const recentOrders = orders.slice(0, 5).map(order => ({
    id: order.id,
    customer:
      order.receiver_name ||
      order.username ||
      "—",
    date: formatDate(order.created_at),
    total: order.total_amount,
    status: normalizeStatus(order.status)
  }));

  // THONG KE KHO HANG

  const stockRows = stockReport?.rows || [];

  const knownStockRows = stockRows.filter(
    item => item.available != null
  );

  const inventoryStats = [
    {
      title: "Tổng số sản phẩm",
      value: dashboard?.products
    },
    {
      title: "Sản phẩm đang kinh doanh",
      value: dashboard?.active_products,
      color: "#15803d"
    },
    {
      title: "Sản phẩm còn hàng",
      value: stockReport
        ? knownStockRows.filter(
            item => Number(item.available) > 0
          ).length
        : null,
      color: "#15803d"
    },
    {
      title: "Sản phẩm sắp hết hàng",
      value: stockReport
        ? knownStockRows.filter(
            item =>
              Number(item.available) > 0 &&
              item.low
          ).length
        : null,
      color: "#b45309"
    },
    {
      title: "Sản phẩm hết hàng",
      value: stockReport
        ? knownStockRows.filter(
            item => Number(item.available) <= 0
          ).length
        : null,
      color: "#dc2626"
    },
    {
      title: "Tổng laptop tồn kho",
      value: stockReport?.summary?.on_hand
    },
    {
      title: "Số lượng đang giữ",
      value: stockReport?.summary?.reserved
    },
    {
      title: "Số lượng có thể bán",
      value: stockReport?.summary?.available,
      color: "#15803d"
    },
    {
      title: "Sản phẩm thiếu dữ liệu kho",
      value: stockReport?.summary?.missing_stock,
      color: "#b45309"
    }
  ];

  // THONG KE KHUYEN MAI

  const promotionStats = [
    {
      title: "Tổng khuyến mãi",
      value: promotionCount
    }
  ];

  if (loading) {
    return (
      <div className="dashboard-page">
        <h1>Tổng quan hệ thống</h1>

        <p className="page-description">
          Đang tải dữ liệu từ máy chủ...
        </p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <h1>Tổng quan hệ thống</h1>

      <p className="page-description">
        Theo dõi hoạt động kinh doanh của LaptopStore.
      </p>

      {errors.length > 0 && (
        <div
          role="alert"
          style={{
            padding: "12px",
            marginBottom: "16px",
            background: "#fef2f2",
            color: "#b91c1c",
            borderRadius: "8px"
          }}
        >
          Không tải được: {errors.join(", ")}.
          Vui lòng kiểm tra kết nối hoặc quyền truy cập.
        </div>
      )}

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
            <h2>{item.value}</h2>
          </div>
        ))}
      </div>

      <div className="dashboard-sections">

        {/* DOANH THU 7 NGAY */}

        <DashboardPanel
          title="Doanh thu 7 ngày gần nhất"
          icon={ChartColumn}
        >
          <div className="dashboard-revenue">
            <span>Tổng doanh thu trong 7 ngày</span>

            <h2>{formatMoney(weeklyRevenue)}</h2>
          </div>

          {salesReport ? (
            <div className="dashboard-chart">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={revenueData}
                  margin={{
                    top: 10,
                    right: 15,
                    left: 10,
                    bottom: 10
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="4 4"
                    vertical={false}
                    stroke="#e2e8f0"
                  />

                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#64748b",
                      fontSize: 13
                    }}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={65}
                    tick={{
                      fill: "#64748b",
                      fontSize: 12
                    }}
                    tickFormatter={value =>
                      value >= 1000000
                        ? `${value / 1000000}tr`
                        : value.toLocaleString("vi-VN")
                    }
                  />

                  <Tooltip
                    formatter={value => [
                      formatMoney(value),
                      "Doanh thu"
                    ]}
                    cursor={{ fill: "#fef2f2" }}
                  />

                  <Bar
                    dataKey="revenue"
                    fill="#dc2626"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={55}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p>Chưa tải được dữ liệu doanh thu.</p>
          )}
        </DashboardPanel>

        {/* TRANG THAI DON HANG */}

        <DashboardPanel
          title="Trạng thái đơn hàng trong tháng"
          icon={ChartBar}
        >
          {monthlyReport ? (
            <div className="order-progress-list">
              {orderStatusData.map(item => (
                <div
                  className="order-progress-item"
                  key={item.name}
                >
                  <div className="order-progress-label">
                    <span>{item.name}</span>

                    <strong>
                      {item.count} đơn
                      {" ("}
                      {Number(
                        item.percentage.toFixed(1)
                      )}
                      {"%)"}
                    </strong>
                  </div>

                  <div className="order-progress-track">
                    <div
                      className="order-progress-fill"
                      style={{
                        width: `${item.percentage}%`,
                        background: item.color
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p>Chưa tải được trạng thái đơn hàng.</p>
          )}
        </DashboardPanel>

        {/* DON HANG GAN DAY */}

        <DashboardPanel
          title="Đơn hàng gần đây"
          icon={ShoppingBag}
          link="/orders"
          linkText="Xem tất cả đơn hàng"
        >
          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Mã đơn hàng</th>
                  <th>Khách hàng</th>
                  <th>Ngày đặt</th>
                  <th>Tổng tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>

              <tbody>
                {recentOrders.map(order => (
                  <tr key={order.id}>
                    <td className="order-id">
                      #{order.id}
                    </td>

                    <td>{order.customer}</td>
                    <td>{order.date}</td>
                    <td>{formatMoney(order.total)}</td>

                    <td>
                      <span
                        className={`order-status ${
                          orderStatuses.find(
                            item =>
                              item.name === order.status
                          )?.className || ""
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))}

                {recentOrders.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="empty-table"
                    >
                      {orderCount === null
                        ? "Chưa tải được dữ liệu đơn hàng."
                        : "Chưa có dữ liệu đơn hàng."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DashboardPanel>

        {/* KHO HANG VA KHUYEN MAI */}

        <div className="dashboard-bottom-grid">
          <DashboardPanel
            title="Tổng quan kho hàng"
            icon={Package}
            link="/products"
            linkText="Quản lý sản phẩm"
          >
            <SummaryList items={inventoryStats} />
          </DashboardPanel>

          <DashboardPanel
            title="Tổng quan khuyến mãi"
            icon={TicketPercent}
            link="/promotions"
            linkText="Quản lý khuyến mãi"
          >
            <SummaryList items={promotionStats} />

            <p className="page-description">
              Xem chi tiết trạng thái tại trang
              quản lý khuyến mãi.
            </p>
          </DashboardPanel>
        </div>

      </div>
    </div>
  );
}

export default Dashboard;

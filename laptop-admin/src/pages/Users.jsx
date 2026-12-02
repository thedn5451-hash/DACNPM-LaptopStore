
import { useEffect, useState } from "react";

import {
  Users as UsersIcon,
  UserCheck,
  UserX,
  ShieldCheck,
  Search,
  Eye,
  Lock,
  LockOpen,
  Plus,
  Pencil,
  Trash2,
  X
} from "lucide-react";

import api from "../services/api";

const BASE = "/accounts/admin";

const emptyUser = {
  username: "",
  password: "",
  email: "",
  first_name: "",
  last_name: "",
  role: "Employee"
};

const emptyRole = {
  name: "",
  permissions: []
};

function getError(error) {
  const data = error.response?.data;

  if (typeof data === "string") return data;
  if (data?.message) return data.message;
  if (data?.detail) return data.detail;

  if (data) return JSON.stringify(data);

  return error.message || "Không kết nối được máy chủ.";
}

function roleLabel(role) {
  const labels = {
    Admin: "Quản trị viên",
    Employee: "Nhân viên",
    Customer: "Khách hàng"
  };

  return labels[role] || role;
}

function getName(user) {
  return (
    `${user.last_name || ""} ${user.first_name || ""}`
      .trim() || user.username
  );
}

function getRoles(user) {
  if (user.is_superuser) return "Quản trị viên";

  return (user.roles || [])
    .map(roleLabel)
    .join(", ") || "Chưa phân quyền";
}

function isCustomer(user) {
  return (
    !user.is_superuser &&
    (user.roles || []).includes("Customer")
  );
}

function isAssignable(role) {
  return (
    role.name === "Employee" ||
    role.name === "Customer" ||
    role.system === false
  );
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh"
  });
}

function Users() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);

  const [activeTab, setActiveTab] = useState("users");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [roleError, setRoleError] = useState("");

  const [selectedUser, setSelectedUser] = useState(null);

  const [showUserModal, setShowUserModal] =
    useState(false);

  const [editingUser, setEditingUser] =
    useState(null);

  const [userForm, setUserForm] =
    useState(emptyUser);

  const [assignedRoles, setAssignedRoles] =
    useState([]);

  const [showRoleModal, setShowRoleModal] =
    useState(false);

  const [editingRole, setEditingRole] =
    useState(null);

  const [roleForm, setRoleForm] =
    useState(emptyRole);

  const [canManageRoles, setCanManageRoles] =
    useState(false);

  // TAI DU LIEU

  async function loadData() {
    setLoading(true);
    setError("");
    setRoleError("");

    const results = await Promise.allSettled([
      api.get(`${BASE}/users/`),
      api.get(`${BASE}/roles/`),
      api.get(`${BASE}/permissions/`)
    ]);

    if (
      results[0].status === "fulfilled" &&
      Array.isArray(results[0].value.data)
    ) {
      setUsers(results[0].value.data);

    } else {
      setUsers([]);

      setError(
        results[0].status === "rejected"
          ? getError(results[0].reason)
          : "Dữ liệu người dùng không hợp lệ."
      );
    }

    if (
      results[1].status === "fulfilled" &&
      results[2].status === "fulfilled" &&
      Array.isArray(results[1].value.data) &&
      Array.isArray(results[2].value.data)
    ) {
      setRoles(results[1].value.data);
      setPermissions(results[2].value.data);
      setCanManageRoles(true);

    } else {
      setRoles([]);
      setPermissions([]);
      setCanManageRoles(false);

      setRoleError(
        "Không tải được vai trò hoặc quyền hạn. " +
        "Vui lòng kiểm tra quyền truy cập."
      );
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  // THONG KE

  const stats = [
    {
      title: "Tổng tài khoản",
      value: users.length,
      icon: UsersIcon,
      color: "#e57373"
    },
    {
      title: "Khách hàng",
      value: users.filter(isCustomer).length,
      icon: UserCheck,
      color: "#6495ed"
    },
    {
      title: "Quản trị và nhân viên",
      value: users.filter(
        user =>
          user.is_superuser ||
          (user.roles || []).some(
            role =>
              role === "Employee" ||
              role === "Admin" ||
              roles.some(
                item =>
                  item.name === role &&
                  item.system === false
              )
          )
      ).length,
      icon: ShieldCheck,
      color: "#66bb8a"
    },
    {
      title: "Tài khoản bị khóa",
      value: users.filter(
        user => !user.is_active
      ).length,
      icon: UserX,
      color: "#e9ad55"
    }
  ];

  // TIM KIEM VA LOC

  const keyword = search.trim().toLowerCase();

  const filteredUsers = users.filter(user => {
    const text = [
      user.id,
      user.username,
      getName(user),
      user.email,
      getRoles(user)
    ].join(" ").toLowerCase();

    return (
      text.includes(keyword) &&

      (
        !roleFilter ||
        (
          roleFilter === "__superuser"
            ? user.is_superuser
            : (user.roles || []).includes(roleFilter)
        )
      ) &&

      (
        !statusFilter ||
        (
          statusFilter === "active"
            ? user.is_active
            : !user.is_active
        )
      )
    );
  });

  // THEM TAI KHOAN

  function handleAddUser() {
    setEditingUser(null);
    setUserForm({ ...emptyUser });
    setAssignedRoles([]);
    setShowUserModal(true);
  }

  // CHINH SUA TAI KHOAN

  function handleEditUser(user) {
    if (user.is_superuser) {
      alert("Không được chỉnh sửa tài khoản superuser.");
      return;
    }

    setEditingUser(user);

    setUserForm({
      username: user.username || "",
      email: user.email || "",
      first_name: user.first_name || "",
      last_name: user.last_name || "",
      password: "",
      role: "Employee"
    });

    setAssignedRoles(
      (user.roles || []).filter(name =>
        roles.some(
          role =>
            role.name === name &&
            isAssignable(role)
        )
      )
    );

    setShowUserModal(true);
  }

  function handleUserChange(e) {
    const { name, value } = e.target;

    setUserForm(old => ({
      ...old,
      [name]: value
    }));
  }

  function toggleAssignedRole(name) {
    setAssignedRoles(old => {
      if (old.includes(name)) {
        return old.filter(item => item !== name);
      }

      if (name === "Customer") {
        return ["Customer"];
      }

      return [
        ...old.filter(item => item !== "Customer"),
        name
      ];
    });
  }

  async function handleSaveUser(e) {
    e.preventDefault();

    if (saving) return;

    const payload = {
      email: userForm.email.trim(),
      first_name: userForm.first_name.trim(),
      last_name: userForm.last_name.trim()
    };

    if (!editingUser) {
      if (
        userForm.username.trim().length < 3 ||
        userForm.password.length < 8
      ) {
        alert(
          "Tên đăng nhập tối thiểu 3 ký tự, " +
          "mật khẩu tối thiểu 8 ký tự."
        );

        return;
      }

      payload.username = userForm.username.trim();
      payload.password = userForm.password;
      payload.role = userForm.role;

    } else if (canManageRoles) {
      const originalRoles = (editingUser.roles || [])
        .filter(name =>
          roles.some(
            role =>
              role.name === name &&
              isAssignable(role)
          )
        )
        .sort();

      const newRoles = [...assignedRoles].sort();

      if (
        JSON.stringify(originalRoles) !==
        JSON.stringify(newRoles)
      ) {
        if (
          !window.confirm(
            "Xác nhận thay đổi quyền hạn của tài khoản?"
          )
        ) {
          return;
        }

        payload.roles = newRoles;
      }
    }

    setSaving(true);

    try {
      if (editingUser) {
        await api.patch(
          `${BASE}/users/${editingUser.id}/`,
          payload
        );

      } else {
        await api.post(
          `${BASE}/users/`,
          payload
        );
      }

      setShowUserModal(false);
      setSelectedUser(null);
      setUserForm({ ...emptyUser });

      alert("Lưu tài khoản thành công!");

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  // KHOA VA MO KHOA TAI KHOAN

  async function handleToggleStatus(user) {
    if (saving || user.is_superuser) return;

    const nextStatus = !user.is_active;

    const confirmed = window.confirm(
      nextStatus
        ? `Mở khóa tài khoản ${user.username}?`
        : `Khóa tài khoản ${user.username}?`
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      await api.patch(
        `${BASE}/users/${user.id}/`,
        { is_active: nextStatus }
      );

      setSelectedUser(null);

      alert(
        nextStatus
          ? "Mở khóa thành công!"
          : "Khóa tài khoản thành công!"
      );

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  // QUAN LY VAI TRO

  function handleAddRole() {
    setEditingRole(null);

    setRoleForm({
      name: "",
      permissions: []
    });

    setShowRoleModal(true);
  }

  function handleEditRole(role) {
    if (role.system && role.name !== "Employee") {
      return;
    }

    setEditingRole(role);

    setRoleForm({
      name: role.name,
      permissions: [...(role.permissions || [])]
    });

    setShowRoleModal(true);
  }

  function togglePermission(code) {
    setRoleForm(old => ({
      ...old,

      permissions: old.permissions.includes(code)
        ? old.permissions.filter(item => item !== code)
        : [...old.permissions, code]
    }));
  }

  async function handleSaveRole(e) {
    e.preventDefault();

    if (saving) return;

    const name = roleForm.name.trim();

    if (!name) {
      alert("Vui lòng nhập tên vai trò!");
      return;
    }

    const payload = {
      name,
      permissions: roleForm.permissions
    };

    if (
      editingRole &&
      !window.confirm(
        "Thay đổi quyền sẽ ảnh hưởng đến các tài khoản " +
        "đang sử dụng vai trò này. Bạn có muốn tiếp tục?"
      )
    ) {
      return;
    }

    setSaving(true);

    try {
      if (editingRole) {
        await api.patch(
          `${BASE}/roles/${editingRole.id}/`,
          payload
        );

      } else {
        await api.post(
          `${BASE}/roles/`,
          payload
        );
      }

      setShowRoleModal(false);

      alert("Lưu vai trò thành công!");

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRole(role) {
    if (saving || role.system) return;

    if (Number(role.member_count) > 0) {
      alert("Vai trò đang được sử dụng!");
      return;
    }

    if (
      !window.confirm(
        `Bạn có chắc muốn xóa vai trò ${role.name}?`
      )
    ) {
      return;
    }

    setSaving(true);

    try {
      await api.delete(
        `${BASE}/roles/${role.id}/`
      );

      alert("Xóa vai trò thành công!");

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1>Quản lý người dùng</h1>

      <p className="page-description">
        Quản lý tài khoản, vai trò và quyền hạn trong hệ thống.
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
          className={activeTab === "users" ? "active" : ""}
          onClick={() => setActiveTab("users")}
        >
          <UsersIcon size={20} />
          Người dùng
        </button>

        <button
          className={activeTab === "roles" ? "active" : ""}
          onClick={() => setActiveTab("roles")}
        >
          <ShieldCheck size={20} />
          Vai trò và phân quyền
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
            marginBottom: 16,
            borderRadius: 8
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

      {/* TAB NGUOI DUNG */}

      {!loading && !error && activeTab === "users" && (
        <>
          <div className="product-toolbar">
            <div className="product-filters">

              <div className="search-box">
                <Search size={20} />

                <input
                  placeholder="Tìm tên, tài khoản, email..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              <select
                className="brand-filter"
                value={roleFilter}
                onChange={e =>
                  setRoleFilter(e.target.value)
                }
              >
                <option value="">
                  Tất cả vai trò
                </option>

                <option value="__superuser">
                  Quản trị viên
                </option>

                {[...new Set([
                  "Customer",
                  "Employee",
                  ...roles.map(role => role.name)
                ])].map(name => (
                  <option key={name} value={name}>
                    {roleLabel(name)}
                  </option>
                ))}
              </select>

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

                <option value="active">
                  Hoạt động
                </option>

                <option value="inactive">
                  Đã khóa
                </option>
              </select>
            </div>

            <button
              className="btn-primary"
              disabled={saving}
              onClick={handleAddUser}
            >
              <Plus size={20} />
              Thêm tài khoản
            </button>
          </div>

          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tên đăng nhập</th>
                  <th>Họ tên</th>
                  <th>Email</th>
                  <th>Vai trò</th>
                  <th>Ngày tạo</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map(user => (
                  <tr key={user.id}>
                    <td>#{user.id}</td>

                    <td>{user.username}</td>

                    <td>{getName(user)}</td>

                    <td>{user.email || "—"}</td>

                    <td>{getRoles(user)}</td>

                    <td>{formatDate(user.date_joined)}</td>

                    <td>
                      <span
                        className={
                          user.is_active
                            ? "status-available"
                            : "status-unavailable"
                        }
                      >
                        {user.is_active
                          ? "Hoạt động"
                          : "Đã khóa"}
                      </span>
                    </td>

                    <td>
                      <div className="action-buttons">

                        <button
                          className="btn-edit"
                          title="Xem chi tiết"
                          disabled={saving}
                          onClick={() =>
                            setSelectedUser(user)
                          }
                        >
                          <Eye size={18} />
                        </button>

                        <button
                          className="btn-edit"
                          title="Chỉnh sửa"
                          disabled={
                            saving || user.is_superuser
                          }
                          onClick={() =>
                            handleEditUser(user)
                          }
                        >
                          <Pencil size={18} />
                        </button>

                        <button
                          className={
                            user.is_active
                              ? "btn-delete"
                              : "btn-edit"
                          }
                          title={
                            user.is_superuser
                              ? "Không thể khóa superuser"
                              : user.is_active
                                ? "Khóa tài khoản"
                                : "Mở khóa tài khoản"
                          }
                          disabled={
                            saving || user.is_superuser
                          }
                          onClick={() =>
                            handleToggleStatus(user)
                          }
                        >
                          {user.is_active
                            ? <Lock size={18} />
                            : <LockOpen size={18} />}
                        </button>

                      </div>
                    </td>
                  </tr>
                ))}

                {filteredUsers.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="empty-table"
                    >
                      Không tìm thấy người dùng.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="table-footer">
              Hiển thị {filteredUsers.length}/
              {users.length} tài khoản
            </div>
          </div>
        </>
      )}

      {/* TAB VAI TRO */}

      {!loading && activeTab === "roles" && (
        <>
          {roleError && (
            <p role="alert" style={{ color: "#b91c1c" }}>
              {roleError}
            </p>
          )}

          {canManageRoles && (
            <>
              <div className="product-toolbar">
                <h3>Danh sách vai trò</h3>

                <button
                  className="btn-primary"
                  disabled={saving}
                  onClick={handleAddRole}
                >
                  <Plus size={20} />
                  Thêm vai trò
                </button>
              </div>

              <div className="product-table-wrapper">
                <table className="product-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Tên vai trò</th>
                      <th>Số quyền hạn</th>
                      <th>Số thành viên</th>
                      <th>Loại vai trò</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>

                  <tbody>
                    {roles.map(role => (
                      <tr key={role.id}>
                        <td>#{role.id}</td>

                        <td>{roleLabel(role.name)}</td>

                        <td>
                          {(role.permissions || []).length}
                        </td>

                        <td>{role.member_count}</td>

                        <td>
                          {role.system
                            ? "Hệ thống"
                            : "Tùy chỉnh"}
                        </td>

                        <td>
                          <div className="action-buttons">

                            <button
                              className="btn-edit"
                              title="Chỉnh sửa quyền"
                              disabled={
                                saving ||
                                (
                                  role.system &&
                                  role.name !== "Employee"
                                )
                              }
                              onClick={() =>
                                handleEditRole(role)
                              }
                            >
                              <Pencil size={18} />
                            </button>

                            <button
                              className="btn-delete"
                              title="Xóa vai trò"
                              disabled={
                                saving ||
                                role.system ||
                                Number(role.member_count) > 0
                              }
                              onClick={() =>
                                handleDeleteRole(role)
                              }
                            >
                              <Trash2 size={18} />
                            </button>

                          </div>
                        </td>
                      </tr>
                    ))}

                    {roles.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="empty-table"
                        >
                          Chưa có vai trò.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* XEM CHI TIET NGUOI DUNG */}

      {selectedUser && (
        <div className="modal-overlay">
          <div className="product-modal">
            <div className="modal-header">
              <h2>Chi tiết người dùng</h2>

              <button
                className="btn-close"
                onClick={() => setSelectedUser(null)}
              >
                <X size={24} />
              </button>
            </div>

            <div className="order-detail">
              <p>
                <strong>ID: </strong>
                #{selectedUser.id}
              </p>

              <p>
                <strong>Tên đăng nhập: </strong>
                {selectedUser.username}
              </p>

              <p>
                <strong>Họ tên: </strong>
                {getName(selectedUser)}
              </p>

              <p>
                <strong>Email: </strong>
                {selectedUser.email || "Chưa cập nhật"}
              </p>

              <p>
                <strong>Vai trò: </strong>
                {getRoles(selectedUser)}
              </p>

              <p>
                <strong>Ngày tạo: </strong>
                {formatDate(selectedUser.date_joined)}
              </p>

              <p>
                <strong>Trạng thái: </strong>
                {selectedUser.is_active
                  ? "Hoạt động"
                  : "Đã khóa"}
              </p>
            </div>

            <div className="modal-footer">
              <button
                className="btn-cancel"
                onClick={() => setSelectedUser(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORM THEM VA SUA NGUOI DUNG */}

      {showUserModal && (
        <div className="modal-overlay">
          <div
            className="product-modal"
            style={{
              maxHeight: "90vh",
              overflowY: "auto"
            }}
          >
            <div className="modal-header">
              <h2>
                {editingUser
                  ? "Chỉnh sửa tài khoản"
                  : "Thêm tài khoản mới"}
              </h2>

              <button
                className="btn-close"
                disabled={saving}
                onClick={() => {
                  setShowUserModal(false);
                  setUserForm({ ...emptyUser });
                }}
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSaveUser}>

              <div className="form-group">
                <label>Tên đăng nhập</label>

                <input
                  name="username"
                  value={userForm.username}
                  onChange={handleUserChange}
                  readOnly={Boolean(editingUser)}
                  minLength={3}
                  required
                />
              </div>

              {!editingUser && (
                <div className="form-group">
                  <label>Mật khẩu</label>

                  <input
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    value={userForm.password}
                    onChange={handleUserChange}
                    minLength={8}
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label>Họ và tên đệm</label>

                <input
                  name="last_name"
                  value={userForm.last_name}
                  onChange={handleUserChange}
                />
              </div>

              <div className="form-group">
                <label>Tên</label>

                <input
                  name="first_name"
                  value={userForm.first_name}
                  onChange={handleUserChange}
                />
              </div>

              <div className="form-group">
                <label>Email</label>

                <input
                  type="email"
                  name="email"
                  value={userForm.email}
                  onChange={handleUserChange}
                />
              </div>

              {!editingUser && (
                <div className="form-group">
                  <label>Vai trò ban đầu</label>

                  <select
                    name="role"
                    value={userForm.role}
                    onChange={handleUserChange}
                  >
                    <option value="Employee">
                      Nhân viên
                    </option>

                    <option value="Customer">
                      Khách hàng
                    </option>
                  </select>
                </div>
              )}

              {editingUser && canManageRoles && (
                <div className="form-group">
                  <label>Gán vai trò</label>

                  {roles.filter(isAssignable).map(role => (
                    <label
                      key={role.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 0"
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={assignedRoles.includes(
                          role.name
                        )}
                        disabled={saving}
                        onChange={() =>
                          toggleAssignedRole(role.name)
                        }
                        style={{ width: "auto" }}
                      />

                      {roleLabel(role.name)}
                    </label>
                  ))}

                  <small>
                    Khách hàng không được kết hợp với
                    vai trò nhân viên.
                  </small>
                </div>
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  disabled={saving}
                  onClick={() => {
                    setShowUserModal(false);
                    setUserForm({ ...emptyUser });
                  }}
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
                    : "Lưu tài khoản"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FORM VAI TRO VA QUYEN HAN */}

      {showRoleModal && canManageRoles && (
        <div className="modal-overlay">
          <div
            className="product-modal"
            style={{
              maxHeight: "90vh",
              overflowY: "auto",
              width: "min(650px, 95vw)"
            }}
          >
            <div className="modal-header">
              <h2>
                {editingRole
                  ? "Chỉnh sửa vai trò"
                  : "Thêm vai trò mới"}
              </h2>

              <button
                className="btn-close"
                disabled={saving}
                onClick={() => setShowRoleModal(false)}
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSaveRole}>

              <div className="form-group">
                <label>Tên vai trò</label>

                <input
                  value={roleForm.name}
                  readOnly={
                    editingRole?.name === "Employee"
                  }
                  onChange={e =>
                    setRoleForm(old => ({
                      ...old,
                      name: e.target.value
                    }))
                  }
                  placeholder="Ví dụ: Nhân viên kho"
                  required
                />
              </div>

              <div className="form-group">
                <label>
                  Quyền hạn ({roleForm.permissions.length})
                </label>

                <div
                  style={{
                    border: "1px solid #e2e8f0",
                    borderRadius: 8,
                    padding: 12
                  }}
                >
                  {permissions.map(permission => (
                    <label
                      key={permission.code}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "8px 0"
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={
                          roleForm.permissions.includes(
                            permission.code
                          )
                        }
                        disabled={saving}
                        onChange={() =>
                          togglePermission(permission.code)
                        }
                        style={{ width: "auto" }}
                      />

                      <div>
                        <div>{permission.label}</div>

                        <small style={{ color: "#64748b" }}>
                          {permission.code}
                        </small>
                      </div>
                    </label>
                  ))}

                  {permissions.length === 0 && (
                    <p>Chưa có dữ liệu quyền hạn.</p>
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  disabled={saving}
                  onClick={() => setShowRoleModal(false)}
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
                    : "Lưu vai trò"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Users;

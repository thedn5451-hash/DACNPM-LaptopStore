
import { useEffect, useState } from "react";

import {
  Laptop,
  Layers,
  Search,
  Plus,
  Pencil,
  Trash2,
  X
} from "lucide-react";

import api from "../services/api";

const BASE = "/accounts/admin";

const emptyForm = {
  name: "",
  sku: "",
  model: "",
  price: "",
  stock: "0",
  is_active: true,
  cpu: "",
  ram_gb: "",
  storage_gb: "",
  gpu: "",
  screen: "",
  os: "",
  image_urls: "",
  updated_at: ""
};

const emptyCategory = {
  name: "",
  slug: "",
  parent: "",
  is_active: true
};

async function getAll(resource) {
  let page = 1;
  const rows = [];

  while (page <= 1000) {
    const { data } = await api.get(
      `${BASE}/${resource}/`,
      { params: { page } }
    );

    if (Array.isArray(data)) {
      return data;
    }

    if (!Array.isArray(data.results)) {
      throw new Error(
        `Dữ liệu ${resource} không hợp lệ`
      );
    }

    rows.push(...data.results);

    if (!data.next) return rows;

    page += 1;
  }

  throw new Error("Danh sách vượt giới hạn tải.");
}

function getError(error) {
  const data = error.response?.data;

  if (typeof data === "string") {
    return data;
  }

  if (data?.message) return data.message;
  if (data?.detail) return data.detail;

  if (data) {
    return JSON.stringify(data);
  }

  return error.message ||
    "Không kết nối được máy chủ.";
}

function formatMoney(value) {
  return Number(value).toLocaleString("vi-VN") + " đ";
}


// Quan ly thuong hieu va mau san pham, dung chung du lieu voi trang SKU.
function CatalogManager({ type, brands, models, categories, products, reload, saving, setSaving }) {
  const isBrand = type === "brands";
  const title = isBrand ? "thương hiệu" : "mẫu sản phẩm";
  const resource = isBrand ? "brands" : "product-models";
  const rows = isBrand ? brands : models;
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState("");
  const same = (a, b) => String(a) === String(b);
  const brandName = id => brands.find(b => same(b.id, id))?.name || "—";
  const categoryName = id => categories.find(c => same(c.id, id))?.name || "—";
  const dependencies = row => isBrand
    ? models.filter(m => same(m.brand, row.id))
    : products.filter(p => same(p.model, row.id));
  const canDeactivate = row => !dependencies(row).some(item => item.is_active);
  const activeParent = (brand, category) =>
    brands.some(b => same(b.id, brand) && b.is_active) &&
    categories.some(c => same(c.id, category) && c.is_active);

  function open(row = null) {
    setError("");
    setEditor({
      id: row?.id ?? null,
      name: row?.name ?? "",
      is_active: row?.is_active ?? true,
      brand: String(row?.brand ?? ""),
      category: String(row?.category ?? ""),
      description: row?.description ?? "",
      image_url: row?.image_url ?? "",
    });
  }

  function change(e) {
    const { name, value, checked, type } = e.target;
    setEditor(old => ({ ...old, [name]: type === "checkbox" ? checked : value }));
  }

  async function save(e) {
    e.preventDefault();
    if (saving || !editor) return;
    setError("");
    const original = rows.find(r => same(r.id, editor.id));
    const name = editor.name.trim();
    if (!name) { setError("Vui lòng nhập tên."); return; }
    if (original && original.is_active && !editor.is_active && !canDeactivate(original)) {
      setError("Cần ngừng hoạt động các bản ghi liên quan trước.");
      return;
    }
    const payload = { name, is_active: editor.is_active };
    if (!isBrand) {
      if (!editor.brand || !editor.category) {
        setError("Vui lòng chọn thương hiệu và danh mục."); return;
      }
      if (editor.is_active && !activeParent(editor.brand, editor.category)) {
        setError("Mẫu đang hoạt động phải thuộc thương hiệu và danh mục đang hoạt động."); return;
      }
      Object.assign(payload, {
        brand: Number(editor.brand),
        category: Number(editor.category),
        description: editor.description.trim(),
        image_url: editor.image_url.trim(),
      });
    }
    setSaving(true);
    try {
      if (editor.id === null) await api.post(`${BASE}/${resource}/`, payload);
      else await api.patch(`${BASE}/${resource}/${editor.id}/`, payload);
      setEditor(null);
      await reload();
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(row) {
    if (saving) return;
    setError("");
    if (row.is_active && !canDeactivate(row)) {
      setError("Cần ngừng hoạt động các bản ghi liên quan trước."); return;
    }
    if (!isBrand && !row.is_active && !activeParent(row.brand, row.category)) {
      setError("Hãy kích hoạt thương hiệu và danh mục trước."); return;
    }
    if (!window.confirm(`${row.is_active ? "Ngừng hoạt động" : "Kích hoạt lại"} ${row.name}?`)) return;
    setSaving(true);
    try {
      await api.patch(`${BASE}/${resource}/${row.id}/`, { is_active: !row.is_active });
      await reload();
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  const filtered = rows.filter(row =>
    [row.name, isBrand ? "" : brandName(row.brand), isBrand ? "" : categoryName(row.category)]
      .join(" ").toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <>
      <div className="product-toolbar">
        <div className="search-box">
          <Search size={20} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder={`Tìm ${title}...`} />
        </div>
        <button className="btn-primary" disabled={saving} onClick={() => open()}>
          <Plus size={20} /> Thêm {title}
        </button>
      </div>
      {error && !editor && <p role="alert" style={{color:"#b91c1c"}}>{error}</p>}
      <div className="product-table-wrapper">
        <table className="product-table">
          <thead><tr>
            <th>ID</th><th>Tên {title}</th>
            {!isBrand && <><th>Thương hiệu</th><th>Danh mục</th></>}
            <th>{isBrand ? "Số mẫu" : "Số SKU"}</th><th>Trạng thái</th><th>Thao tác</th>
          </tr></thead>
          <tbody>
            {filtered.map(row => <tr key={row.id}>
              <td>{row.id}</td><td>{row.name}</td>
              {!isBrand && <><td>{brandName(row.brand)}</td><td>{categoryName(row.category)}</td></>}
              <td>{dependencies(row).length}</td>
              <td><span className={row.is_active ? "status-available" : "status-unavailable"}>
                {row.is_active ? "Hoạt động" : "Ngừng hoạt động"}
              </span></td>
              <td><div className="action-buttons">
                <button className="btn-edit" title="Chỉnh sửa" aria-label={`Sửa ${row.name}`}
                  disabled={saving} onClick={() => open(row)}><Pencil size={18}/></button>
                <button className={row.is_active ? "btn-delete" : "btn-edit"}
                  title={row.is_active ? "Ngừng hoạt động" : "Kích hoạt lại"}
                  aria-label={`${row.is_active ? "Ngừng" : "Kích hoạt"} ${row.name}`}
                  disabled={saving} onClick={() => toggle(row)}>
                  {row.is_active ? <Trash2 size={18}/> : <Plus size={18}/>}
                </button>
              </div></td>
            </tr>)}
            {!filtered.length && <tr><td colSpan={isBrand ? 5 : 7} className="empty-table">
              Không tìm thấy {title}.
            </td></tr>}
          </tbody>
        </table>
        <div className="table-footer">Hiển thị {filtered.length}/{rows.length} {title}</div>
      </div>
      {editor && <div className="modal-overlay">
        <div className="product-modal" role="dialog" aria-modal="true" aria-labelledby="catalog-title"
          style={{maxHeight:"90vh", overflowY:"auto"}}>
          <div className="modal-header">
            <h2 id="catalog-title">{editor.id === null ? "Thêm" : "Chỉnh sửa"} {title}</h2>
            <button className="btn-close" aria-label="Đóng" disabled={saving}
              onClick={() => { setEditor(null); setError(""); }}><X size={24}/></button>
          </div>
          <form onSubmit={save}>
            <div className="form-group"><label htmlFor="catalog-name">Tên {title}</label>
              <input id="catalog-name" name="name" value={editor.name} onChange={change} required disabled={saving}/>
            </div>
            {!isBrand && <>
              <div className="form-group"><label htmlFor="catalog-brand">Thương hiệu</label>
                <select id="catalog-brand" name="brand" value={editor.brand} onChange={change} required disabled={saving}>
                  <option value="">Chọn thương hiệu</option>
                  {brands.filter(b => b.is_active || same(b.id, editor.brand)).map(b =>
                    <option key={b.id} value={b.id}>{b.name}{!b.is_active ? " (ngừng hoạt động)" : ""}</option>)}
                </select>
              </div>
              <div className="form-group"><label htmlFor="catalog-category">Danh mục</label>
                <select id="catalog-category" name="category" value={editor.category} onChange={change} required disabled={saving}>
                  <option value="">Chọn danh mục</option>
                  {categories.filter(c => c.is_active || same(c.id, editor.category)).map(c =>
                    <option key={c.id} value={c.id}>{c.name}{!c.is_active ? " (ngừng hoạt động)" : ""}</option>)}
                </select>
              </div>
              <div className="form-group"><label htmlFor="catalog-description">Mô tả</label>
                <textarea id="catalog-description" name="description" value={editor.description} onChange={change}
                  rows={4} disabled={saving} style={{width:"100%",boxSizing:"border-box"}}/>
              </div>
              <div className="form-group"><label htmlFor="catalog-image">URL ảnh mẫu</label>
                <input id="catalog-image" name="image_url" type="url" value={editor.image_url} onChange={change}
                  placeholder="https://..." disabled={saving}/>
              </div>
            </>}
            <div className="form-group"><label>
              <input type="checkbox" name="is_active" checked={editor.is_active} onChange={change}
                disabled={saving} style={{width:"auto",marginRight:8}}/> Đang hoạt động
            </label></div>
            {error && <p role="alert" style={{color:"#b91c1c"}}>{error}</p>}
            <div className="modal-footer">
              <button type="button" className="btn-cancel" disabled={saving}
                onClick={() => {setEditor(null);setError("");}}>Hủy bỏ</button>
              <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Đang lưu..." : "Lưu"}</button>
            </div>
          </form>
        </div>
      </div>}
    </>
  );
}

function Products() {
  const [activeTab, setActiveTab] =
    useState("products");

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [models, setModels] = useState([]);
  const [brands, setBrands] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] =
    useState("");

  const [categoryFilter, setCategoryFilter] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("");

  const [showModal, setShowModal] =
    useState(false);

  const [editingId, setEditingId] =
    useState(null);

  const [form, setForm] = useState(emptyForm);

  const [categorySearch, setCategorySearch] =
    useState("");

  const [showCategoryModal, setShowCategoryModal] =
    useState(false);

  const [editingCategoryId, setEditingCategoryId] =
    useState(null);

  const [categoryForm, setCategoryForm] =
    useState(emptyCategory);

  const [page, setPage] = useState(1);

  const PAGE_SIZE = 10;

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [
        productData,
        categoryData,
        modelData,
        brandData
      ] = await Promise.all([
        getAll("products"),
        getAll("categories"),
        getAll("product-models"),
        getAll("brands")
      ]);

      setProducts(productData);
      setCategories(categoryData);
      setModels(modelData);
      setBrands(brandData);

    } catch (err) {
      setError(getError(err));

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [
    search,
    brandFilter,
    categoryFilter,
    statusFilter
  ]);

  function getModel(id) {
    return models.find(
      m => String(m.id) === String(id)
    );
  }

  function getCategoryName(id) {
    return categories.find(
      c => String(c.id) === String(id)
    )?.name || "Chưa phân loại";
  }

  function getBrandName(product) {
    const model = getModel(product.model);

    return model?.brand_name ||
      brands.find(
        b => String(b.id) === String(model?.brand)
      )?.name ||
      "—";
  }

  function getProductCategory(product) {
    return getModel(product.model)?.category;
  }

  function countProducts(categoryId) {
    return products.filter(
      product =>
        String(getProductCategory(product)) ===
        String(categoryId)
    ).length;
  }

  const keyword = search.trim().toLowerCase();

  const filteredProducts = products.filter(product => {
    const model = getModel(product.model);

    const text = [
      product.name,
      product.sku,
      getBrandName(product),
      getCategoryName(model?.category)
    ].join(" ").toLowerCase();

    return (
      text.includes(keyword) &&

      (
        !brandFilter ||
        String(model?.brand) === brandFilter
      ) &&

      (
        !categoryFilter ||
        String(model?.category) === categoryFilter
      ) &&

      (
        !statusFilter ||
        (
          statusFilter === "active"
            ? product.is_active
            : !product.is_active
        )
      )
    );
  });

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const visibleProducts = filteredProducts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const filteredCategories = categories.filter(
    category =>
      category.name.toLowerCase().includes(
        categorySearch.trim().toLowerCase()
      )
  );

  function handleAdd() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setShowModal(true);
  }

  function handleEdit(product) {
    setEditingId(product.id);

    setForm({
      name: product.name || "",
      sku: product.sku || "",
      model: String(product.model ?? ""),
      price: product.price ?? "",
      stock: String(product.stock ?? 0),
      is_active: product.is_active,
      cpu: product.cpu || "",
      ram_gb: product.ram_gb ?? "",
      storage_gb: product.storage_gb ?? "",
      gpu: product.gpu || "",
      screen: product.screen || "",
      os: product.os || "",

      image_urls: Array.isArray(product.image_urls)
        ? product.image_urls.join("\n")
        : "",

      updated_at: product.updated_at || ""
    });

    setShowModal(true);
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target;

    setForm(old => ({
      ...old,
      [name]: type === "checkbox" ? checked : value
    }));
  }

  async function handleSave(e) {
    e.preventDefault();

    if (saving) return;

    const price = Number(form.price);
    const stock = Number(form.stock);

    if (
      !form.name.trim() ||
      !form.sku.trim() ||
      !form.model ||
      form.price === "" ||
      !Number.isSafeInteger(price) ||
      price < 0 ||
      price > 999999999999 ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      alert("Vui lòng kiểm tra thông tin sản phẩm!");
      return;
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      model: Number(form.model),
      price: String(price),
      is_active: form.is_active,
      cpu: form.cpu.trim(),

      ram_gb: form.ram_gb === ""
        ? null
        : Number(form.ram_gb),

      storage_gb: form.storage_gb === ""
        ? null
        : Number(form.storage_gb),

      gpu: form.gpu.trim(),
      screen: form.screen.trim(),
      os: form.os.trim(),

      image_urls: form.image_urls
        .split("\n")
        .map(url => url.trim())
        .filter(Boolean)
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        if (form.updated_at) {
          payload.expected_updated_at =
            form.updated_at;
        }

        await api.patch(
          `${BASE}/products/${editingId}/`,
          payload
        );

      } else {
        await api.post(
          `${BASE}/products/`,
          {
            ...payload,
            stock: 0
          }
        );
      }

      setShowModal(false);

      alert(
        editingId !== null
          ? "Cập nhật sản phẩm thành công!"
          : "Thêm sản phẩm thành công!"
      );

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product) {
    if (saving) return;

    const newStatus = !product.is_active;

    const confirmed = window.confirm(
      newStatus
        ? `Kinh doanh lại ${product.name}?`
        : `Ngừng kinh doanh ${product.name}?`
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      const payload = {
        is_active: newStatus
      };

      if (product.updated_at) {
        payload.expected_updated_at =
          product.updated_at;
      }

      await api.patch(
        `${BASE}/products/${product.id}/`,
        payload
      );

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  // QUAN LY DANH MUC

  function handleAddCategory() {
    setEditingCategoryId(null);
    setCategoryForm({ ...emptyCategory });
    setShowCategoryModal(true);
  }

  function handleEditCategory(category) {
    setEditingCategoryId(category.id);

    setCategoryForm({
      name: category.name || "",
      slug: category.slug || "",
      parent: String(category.parent ?? ""),
      is_active: category.is_active
    });

    setShowCategoryModal(true);
  }

  function handleCategoryChange(e) {
    const { name, value, type, checked } = e.target;

    setCategoryForm(old => ({
      ...old,
      [name]: type === "checkbox" ? checked : value
    }));
  }

  function makeSlug(value) {
    return value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  async function handleSaveCategory(e) {
    e.preventDefault();

    if (saving) return;

    const name = categoryForm.name.trim();

    if (!name) {
      alert("Vui lòng nhập tên danh mục!");
      return;
    }

    const payload = {
      name,

      slug: categoryForm.slug.trim() ||
        makeSlug(name),

      parent: categoryForm.parent
        ? Number(categoryForm.parent)
        : null,

      is_active: categoryForm.is_active
    };

    setSaving(true);

    try {
      if (editingCategoryId !== null) {
        await api.patch(
          `${BASE}/categories/${editingCategoryId}/`,
          payload
        );

      } else {
        await api.post(
          `${BASE}/categories/`,
          payload
        );
      }

      setShowCategoryModal(false);

      alert("Lưu danh mục thành công!");

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCategory(category) {
    if (saving) return;

    const newStatus = !category.is_active;

    if (!newStatus) {
      const hasModels = models.some(
        m =>
          String(m.category) ===
          String(category.id)
      );

      const hasChildren = categories.some(
        c =>
          String(c.parent) ===
          String(category.id)
      );

      if (hasModels || hasChildren) {
        alert(
          "Danh mục đang chứa mẫu sản phẩm hoặc danh mục con."
        );

        return;
      }
    }

    const confirmed = window.confirm(
      newStatus
        ? `Kích hoạt lại danh mục ${category.name}?`
        : `Ngừng sử dụng danh mục ${category.name}?`
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      await api.patch(
        `${BASE}/categories/${category.id}/`,
        { is_active: newStatus }
      );

      await loadData();

    } catch (err) {
      alert(getError(err));

    } finally {
      setSaving(false);
    }
  }

  const selectedModel = getModel(form.model);

  return (
    <div>
      <h1>Quản lý sản phẩm</h1>

      <p className="page-description">
        Quản lý sản phẩm, danh mục, thương hiệu và mẫu laptop trong hệ thống.
      </p>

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
            type="button"
            className="btn-primary"
            onClick={loadData}
            disabled={loading}
            style={{ marginLeft: 12 }}
          >
            Thử lại
          </button>
        </div>
      )}

      <div className="management-tabs">
        <button
          className={
            activeTab === "products" ? "active" : ""
          }
          onClick={() => setActiveTab("products")}
        >
          <Laptop size={20} />
          Sản phẩm
        </button>

        <button
          className={
            activeTab === "categories" ? "active" : ""
          }
          onClick={() => setActiveTab("categories")}
        >
          <Layers size={20} />
          Dan mục
        </button>
        <button className={activeTab === "brands" ? "active" : ""}
          onClick={() => setActiveTab("brands")}>
          <Layers size={20} /> Thương hiệu
        </button>
        <button className={activeTab === "models" ? "active" : ""}
          onClick={() => setActiveTab("models")}>
          <Laptop size={20} /> Mẫu sản phẩm
        </button>
      </div>

      {loading && <p>Đang tải dữ liệu từ máy chủ...</p>}

      {!loading && !error && activeTab === "products" && (
        <>
          <div className="product-toolbar">
            <div className="product-filters">

              <div className="search-box">
                <Search size={20} />

                <input
                  placeholder="Tìm tên hoặc mã SKU..."
                  value={search}
                  onChange={e =>
                    setSearch(e.target.value)
                  }
                />
              </div>

              <select
                className="brand-filter"
                value={brandFilter}
                onChange={e =>
                  setBrandFilter(e.target.value)
                }
              >
                <option value="">
                  Tất cả thương hiệu
                </option>

                {brands.map(brand => (
                  <option
                    key={brand.id}
                    value={brand.id}
                  >
                    {brand.name}
                  </option>
                ))}
              </select>

              <select
                className="brand-filter"
                value={categoryFilter}
                onChange={e =>
                  setCategoryFilter(e.target.value)
                }
              >
                <option value="">
                  Tất cả danh mục
                </option>

                {categories.map(category => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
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
                  Đang kinh doanh
                </option>

                <option value="inactive">
                  Ngừng kinh doanh
                </option>
              </select>
            </div>

            <button
              className="btn-primary"
              onClick={handleAdd}
              disabled={saving}
            >
              <Plus size={20} />
              Thêm sản phẩm
            </button>
          </div>

          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>STT</th>
                  <th>SKU</th>
                  <th>Tên sản phẩm</th>
                  <th>Thương hiệu</th>
                  <th>Danh mục</th>
                  <th>Giá bán</th>
                  <th>Tồn kho</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {visibleProducts.map((product, index) => (
                  <tr key={product.id}>

                    <td>
                      {(currentPage - 1) *
                        PAGE_SIZE + index + 1}
                    </td>

                    <td>{product.sku}</td>

                    <td>{product.name}</td>

                    <td>{getBrandName(product)}</td>

                    <td>
                      {getCategoryName(
                        getProductCategory(product)
                      )}
                    </td>

                    <td>
                      {formatMoney(product.price)}
                    </td>

                    <td>{product.stock}</td>

                    <td>
                      <span
                        className={
                          product.is_active &&
                          Number(product.stock) > 0
                            ? "status-available"
                            : "status-unavailable"
                        }
                      >
                        {!product.is_active
                          ? "Ngừng kinh doanh"
                          : Number(product.stock) > 0
                            ? "Còn hàng"
                            : "Hết hàng"}
                      </span>
                    </td>

                    <td>
                      <div className="action-buttons">

                        <button
                          className="btn-edit"
                          title="Chỉnh sửa"
                          disabled={saving}
                          onClick={() =>
                            handleEdit(product)
                          }
                        >
                          <Pencil size={18} />
                        </button>

                        <button
                          className={
                            product.is_active
                              ? "btn-delete"
                              : "btn-edit"
                          }
                          title={
                            product.is_active
                              ? "Ngừng kinh doanh"
                              : "Kinh doanh lại"
                          }
                          disabled={saving}
                          onClick={() =>
                            handleDelete(product)
                          }
                        >
                          {product.is_active
                            ? <Trash2 size={18} />
                            : <Plus size={18} />}
                        </button>

                      </div>
                    </td>
                  </tr>
                ))}

                {visibleProducts.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="empty-table"
                    >
                      Không tìm thấy sản phẩm.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="table-footer">
              <span>
                {filteredProducts.length}/
                {products.length} sản phẩm
              </span>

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
                  disabled={currentPage <= 1}
                  onClick={() =>
                    setPage(currentPage - 1)
                  }
                >
                  Trang trước
                </button>

                <span>
                  Trang {currentPage}/{totalPages}
                </span>

                <button
                  className="btn-primary"
                  disabled={
                    currentPage >= totalPages
                  }
                  onClick={() =>
                    setPage(currentPage + 1)
                  }
                >
                  Trang sau
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && !error && activeTab === "categories" && (
        <>
          <div className="product-toolbar">

            <div className="search-box">
              <Search size={20} />

              <input
                placeholder="Tìm kiếm danh mục..."
                value={categorySearch}
                onChange={e =>
                  setCategorySearch(e.target.value)
                }
              />
            </div>

            <button
              className="btn-primary"
              onClick={handleAddCategory}
              disabled={saving}
            >
              <Plus size={20} />
              Thêm danh mục
            </button>
          </div>

          <div className="product-table-wrapper">
            <table className="product-table">
              <thead>
                <tr>
                  <th>STT</th>
                  <th>Tên danh mục</th>
                  <th>Slug</th>
                  <th>Danh mục cha</th>
                  <th>Số sản phẩm</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredCategories.map(
                  (category, index) => (
                    <tr key={category.id}>
                      <td>{index + 1}</td>
                      <td>{category.name}</td>
                      <td>{category.slug}</td>

                      <td>
                        {category.parent_name || "—"}
                      </td>

                      <td>
                        {countProducts(category.id)}
                      </td>

                      <td>
                        <span
                          className={
                            category.is_active
                              ? "status-available"
                              : "status-unavailable"
                          }
                        >
                          {category.is_active
                            ? "Hoạt động"
                            : "Ngừng hoạt động"}
                        </span>
                      </td>

                      <td>
                        <div className="action-buttons">

                          <button
                            className="btn-edit"
                            title="Chỉnh sửa danh mục"
                            disabled={saving}
                            onClick={() =>
                              handleEditCategory(category)
                            }
                          >
                            <Pencil size={18} />
                          </button>

                          <button
                            className={
                              category.is_active
                                ? "btn-delete"
                                : "btn-edit"
                            }
                            title={
                              category.is_active
                                ? "Ngừng sử dụng"
                                : "Kích hoạt lại"
                            }
                            disabled={saving}
                            onClick={() =>
                              handleDeleteCategory(category)
                            }
                          >
                            {category.is_active
                              ? <Trash2 size={18} />
                              : <Plus size={18} />}
                          </button>

                        </div>
                      </td>
                    </tr>
                  )
                )}

                {filteredCategories.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="empty-table"
                    >
                      Không tìm thấy danh mục.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="table-footer">
              Hiển thị {filteredCategories.length}/
              {categories.length} danh mục
            </div>
          </div>
        </>
      )}

      {!loading && !error && (activeTab === "brands" || activeTab === "models") && (
        <CatalogManager key={activeTab} type={activeTab}
          brands={brands} models={models} categories={categories} products={products}
          reload={loadData} saving={saving} setSaving={setSaving}/>
      )}

      {/* FORM SAN PHAM */}

      {showModal && (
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
                {editingId !== null
                  ? "Chỉnh sửa sản phẩm"
                  : "Thêm sản phẩm mới"}
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                disabled={saving}
                onClick={() =>
                  setShowModal(false)
                }
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSave}>

              <div className="form-group">
                <label>Tên sản phẩm</label>

                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Mã SKU</label>

                <input
                  name="sku"
                  value={form.sku}
                  onChange={handleChange}
                  readOnly={editingId !== null}
                  required
                />
              </div>

              <div className="form-group">
                <label>Mẫu sản phẩm</label>

                <select
                  name="model"
                  value={form.model}
                  onChange={handleChange}
                  required
                >
                  <option value="">
                    Chọn mẫu sản phẩm
                  </option>

                  {models.filter(
                    model =>
                      model.is_active ||
                      String(model.id) ===
                        String(form.model)
                  ).map(model => (
                    <option
                      key={model.id}
                      value={model.id}
                    >
                      {model.name}
                      {" - "}
                      {model.brand_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Thương hiệu</label>

                <input
                  value={
                    selectedModel?.brand_name || ""
                  }
                  readOnly
                />
              </div>

              <div className="form-group">
                <label>Danh mục</label>

                <input
                  value={
                    selectedModel?.category_name || ""
                  }
                  readOnly
                />
              </div>

              <div className="form-group">
                <label>Giá bán (VNĐ)</label>

                <input
                  type="number"
                  name="price"
                  min="0"
                  step="1"
                  max="999999999999"
                  value={form.price}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Số lượng tồn kho</label>

                <input
                  type="number"
                  value={form.stock}
                  readOnly
                />

                <small>
                  Tồn kho được cập nhật qua nghiệp vụ
                  nhập kho và bán hàng.
                </small>
              </div>

              <div className="form-group">
                <label>CPU</label>

                <input
                  name="cpu"
                  value={form.cpu}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label>RAM (GB)</label>

                <input
                  type="number"
                  name="ram_gb"
                  min="1"
                  step="1"
                  value={form.ram_gb}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label>Ổ cứng (GB)</label>

                <input
                  type="number"
                  name="storage_gb"
                  min="1"
                  step="1"
                  value={form.storage_gb}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label>Card đồ họa</label>

                <input
                  name="gpu"
                  value={form.gpu}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label>Màn hình</label>

                <input
                  name="screen"
                  value={form.screen}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label>Hệ điều hành</label>

                <input
                  name="os"
                  value={form.os}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label>Đường dẫn ảnh sản phẩm</label>

                <textarea
                  name="image_urls"
                  value={form.image_urls}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Mỗi dòng một URL ảnh HTTP hoặc HTTPS"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: 10
                  }}
                />
              </div>

              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={form.is_active}
                    onChange={handleChange}
                    style={{
                      width: "auto",
                      marginRight: 8
                    }}
                  />
                  Đang kinh doanh
                </label>
              </div>

              <div className="modal-footer">

                <button
                  type="button"
                  className="btn-cancel"
                  disabled={saving}
                  onClick={() =>
                    setShowModal(false)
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
                    : "Lưu sản phẩm"}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

      {/* FORM DANH MUC */}

      {showCategoryModal && (
        <div className="modal-overlay">
          <div className="product-modal">

            <div className="modal-header">
              <h2>
                {editingCategoryId !== null
                  ? "Chỉnh sửa danh mục"
                  : "Thêm danh mục"}
              </h2>

              <button
                className="btn-close"
                aria-label="Đóng"
                disabled={saving}
                onClick={() =>
                  setShowCategoryModal(false)
                }
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSaveCategory}>

              <div className="form-group">
                <label>Tên danh mục</label>

                <input
                  name="name"
                  value={categoryForm.name}
                  onChange={handleCategoryChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Slug</label>

                <input
                  name="slug"
                  value={categoryForm.slug}
                  onChange={handleCategoryChange}
                  placeholder="Tự tạo nếu để trống"
                />
              </div>

              <div className="form-group">
                <label>Danh mục cha</label>

                <select
                  name="parent"
                  value={categoryForm.parent}
                  onChange={handleCategoryChange}
                >
                  <option value="">
                    Không có danh mục cha
                  </option>

                  {categories.filter(
                    category =>
                      String(category.id) !==
                      String(editingCategoryId)
                  ).map(category => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={categoryForm.is_active}
                    onChange={handleCategoryChange}
                    style={{
                      width: "auto",
                      marginRight: 8
                    }}
                  />
                  Đang hoạt động
                </label>
              </div>

              <div className="modal-footer">

                <button
                  type="button"
                  className="btn-cancel"
                  disabled={saving}
                  onClick={() =>
                    setShowCategoryModal(false)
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
                    : "Lưu danh mục"}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default Products;

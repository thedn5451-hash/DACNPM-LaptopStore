/* =====================================================================
   LAPTOPSTORE - NHIỆM VỤ THÀNH VIÊN 3: CƠ SỞ DỮ LIỆU & SẢN PHẨM
-------------------------------------------------------------- */

SET NAMES utf8mb4;
USE laptop_store;

DROP PROCEDURE IF EXISTS tmp_require_auth_user;
DELIMITER $$
CREATE PROCEDURE tmp_require_auth_user()
BEGIN
    IF (SELECT COUNT(*) FROM information_schema.tables
         WHERE table_schema = DATABASE() AND table_name = 'auth_user') = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Chua co bang auth_user. Hay chay: python manage.py migrate (trong laptop-backend) roi chay lai file nay.';
    END IF;
END$$
DELIMITER ;
CALL tmp_require_auth_user();
DROP PROCEDURE tmp_require_auth_user;


CREATE TABLE IF NOT EXISTS brands (
    brand_id     INT AUTO_INCREMENT NOT NULL,
    brand_name   VARCHAR(100) NOT NULL,
    country      VARCHAR(100) NULL,
    description  VARCHAR(500) NULL,
    logo_url     VARCHAR(500) NULL,
    is_active    TINYINT(1) NOT NULL DEFAULT 1,
    created_at   DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    CONSTRAINT PK_brands PRIMARY KEY (brand_id),
    CONSTRAINT UQ_brands_name UNIQUE (brand_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Danh mục (cha - con)
CREATE TABLE IF NOT EXISTS categories (
    category_id    INT AUTO_INCREMENT NOT NULL,
    category_name  VARCHAR(100) NOT NULL,
    slug           VARCHAR(120) NOT NULL,
    description    VARCHAR(500) NULL,
    parent_id      INT NULL,
    is_active      TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT PK_categories PRIMARY KEY (category_id),
    CONSTRAINT UQ_categories_name UNIQUE (category_name),
    CONSTRAINT UQ_categories_slug UNIQUE (slug),
    CONSTRAINT FK_categories_parent FOREIGN KEY (parent_id) REFERENCES categories(category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_models (
    model_id         INT AUTO_INCREMENT NOT NULL,
    brand_id         INT NOT NULL,
    category_id      INT NOT NULL,
    model_name       VARCHAR(200) NOT NULL,
    slug             VARCHAR(150) NOT NULL,
    series           VARCHAR(100) NULL,
    description      VARCHAR(1000) NULL,
    release_year     SMALLINT NULL,
    warranty_months  INT NOT NULL DEFAULT 12,
    is_active        TINYINT(1) NOT NULL DEFAULT 1,
    created_at       DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    CONSTRAINT PK_product_models PRIMARY KEY (model_id),
    CONSTRAINT UQ_models_slug UNIQUE (slug),
    CONSTRAINT FK_models_brand    FOREIGN KEY (brand_id)    REFERENCES brands(brand_id),
    CONSTRAINT FK_models_category FOREIGN KEY (category_id) REFERENCES categories(category_id),
    CONSTRAINT CK_models_warranty CHECK (warranty_months >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
    product_id         INT AUTO_INCREMENT NOT NULL,
    model_id           INT NOT NULL,
    sku                VARCHAR(50)  NOT NULL,
    variant_name       VARCHAR(200) NOT NULL,
    cpu                VARCHAR(100) NOT NULL,
    ram_gb             INT NOT NULL,
    storage_gb         INT NOT NULL,
    storage_type       VARCHAR(20)  NOT NULL DEFAULT 'SSD',
    gpu                VARCHAR(100) NULL,
    screen_size_inch   DECIMAL(3,1) NULL,
    screen_resolution  VARCHAR(50)  NULL,
    color              VARCHAR(50)  NULL,
    weight_kg          DECIMAL(4,2) NULL,
    price              DECIMAL(15,0) NOT NULL,
    pricing_mode       VARCHAR(20)  NOT NULL DEFAULT 'Auto',     
    status             VARCHAR(20)  NOT NULL DEFAULT 'Active',
    created_at         DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    updated_at         DATETIME(6) NULL,
    CONSTRAINT PK_products PRIMARY KEY (product_id),
    CONSTRAINT UQ_products_sku UNIQUE (sku),
    CONSTRAINT FK_products_model FOREIGN KEY (model_id) REFERENCES product_models(model_id),
    CONSTRAINT CK_products_price  CHECK (price >= 0),
    CONSTRAINT CK_products_ram    CHECK (ram_gb > 0),
    CONSTRAINT CK_products_pmode  CHECK (pricing_mode IN ('Auto', 'Manual', 'Clearance')),
    CONSTRAINT CK_products_status CHECK (status IN ('Active', 'Inactive', 'OutOfStock', 'Discontinued')),
    KEY IX_products_price  (price),
    KEY IX_products_filter (status, ram_gb, storage_gb)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_images (
    image_id    INT AUTO_INCREMENT NOT NULL,
    product_id  INT NOT NULL,
    image_url   VARCHAR(500) NOT NULL,
    public_id   VARCHAR(200) NULL,
    is_primary  TINYINT(1) NULL DEFAULT NULL,
    sort_order  INT NOT NULL DEFAULT 0,
    CONSTRAINT PK_product_images PRIMARY KEY (image_id),
    CONSTRAINT UQ_images_one_primary UNIQUE (product_id, is_primary),   -- tối đa 1 ảnh chính / sản phẩm
    CONSTRAINT FK_images_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
    CONSTRAINT CK_images_primary CHECK (is_primary IS NULL OR is_primary = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attributes (
    attribute_id    INT AUTO_INCREMENT NOT NULL,
    attribute_name  VARCHAR(100) NOT NULL,
    unit            VARCHAR(20) NULL,
    data_type       VARCHAR(20) NOT NULL DEFAULT 'text',
    has_options     TINYINT(1) NOT NULL DEFAULT 0,
    CONSTRAINT PK_attributes PRIMARY KEY (attribute_id),
    CONSTRAINT UQ_attributes_name UNIQUE (attribute_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attribute_options (
    option_id     INT AUTO_INCREMENT NOT NULL,
    attribute_id  INT NOT NULL,
    option_value  VARCHAR(100) NOT NULL,
    sort_order    INT NOT NULL DEFAULT 0,
    is_active     TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT PK_attribute_options PRIMARY KEY (option_id),
    CONSTRAINT UQ_options_attr_value UNIQUE (attribute_id, option_value),
    CONSTRAINT UQ_options_option_attr UNIQUE (option_id, attribute_id),
    CONSTRAINT FK_options_attribute FOREIGN KEY (attribute_id) REFERENCES attributes(attribute_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_attribute_values (
    value_id      INT AUTO_INCREMENT NOT NULL,
    product_id    INT NOT NULL,
    attribute_id  INT NOT NULL,
    option_id     INT NULL,
    attr_value    VARCHAR(255) NOT NULL,
    CONSTRAINT PK_product_attribute_values PRIMARY KEY (value_id),
    CONSTRAINT UQ_pav UNIQUE (product_id, attribute_id),
    CONSTRAINT FK_pav_product   FOREIGN KEY (product_id)   REFERENCES products(product_id) ON DELETE CASCADE,
    CONSTRAINT FK_pav_attribute FOREIGN KEY (attribute_id) REFERENCES attributes(attribute_id),
    CONSTRAINT FK_pav_option FOREIGN KEY (option_id, attribute_id) REFERENCES attribute_options(option_id, attribute_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_reviews (
    review_id      INT AUTO_INCREMENT NOT NULL,
    product_id     INT NOT NULL,
    customer_id    INT NULL,                    
    reviewer_name  VARCHAR(100) NOT NULL,
    rating         TINYINT NOT NULL,
    comment        VARCHAR(1000) NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'Pending',
    created_at     DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    CONSTRAINT PK_product_reviews PRIMARY KEY (review_id),
    CONSTRAINT UQ_reviews_customer_product UNIQUE (customer_id, product_id),  
    CONSTRAINT FK_reviews_product FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
    CONSTRAINT FK_reviews_user    FOREIGN KEY (customer_id) REFERENCES auth_user(id),
    CONSTRAINT CK_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT CK_reviews_status CHECK (status IN ('Pending', 'Approved', 'Rejected'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventory_stock (
    stock_id          INT AUTO_INCREMENT NOT NULL,
    product_id        INT NOT NULL,
    quantity_on_hand  INT NOT NULL DEFAULT 0,
    reserved_quantity INT NOT NULL DEFAULT 0,
    reorder_level     INT NOT NULL DEFAULT 3,
    updated_at        DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    CONSTRAINT PK_inventory_stock PRIMARY KEY (stock_id),
    CONSTRAINT UQ_stock_product UNIQUE (product_id),
    CONSTRAINT FK_stock_product FOREIGN KEY (product_id) REFERENCES products(product_id),
    CONSTRAINT CK_stock_qty CHECK (quantity_on_hand >= 0 AND reserved_quantity >= 0 AND reserved_quantity <= quantity_on_hand)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS suppliers (
    supplier_id   INT AUTO_INCREMENT NOT NULL,
    supplier_name VARCHAR(200) NOT NULL,
    phone         VARCHAR(20)  NULL,
    email         VARCHAR(100) NULL,
    address       VARCHAR(300) NULL,
    is_active     TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT PK_suppliers PRIMARY KEY (supplier_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_receipts (
    receipt_id    INT AUTO_INCREMENT NOT NULL,
    receipt_code  VARCHAR(30)  NOT NULL,
    supplier_id   INT NOT NULL,
    receipt_date  DATE NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'Draft',
    note          VARCHAR(300) NULL,
    created_by    INT NULL,                   
    confirmed_at  DATETIME(6) NULL,
    created_at    DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    CONSTRAINT PK_purchase_receipts PRIMARY KEY (receipt_id),
    CONSTRAINT UQ_receipts_code UNIQUE (receipt_code),
    CONSTRAINT FK_receipts_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    CONSTRAINT FK_receipts_user     FOREIGN KEY (created_by)  REFERENCES auth_user(id),
    CONSTRAINT CK_receipts_status CHECK (status IN ('Draft', 'Confirmed', 'Cancelled')),
    CONSTRAINT CK_receipts_confirmed CHECK (status <> 'Confirmed' OR confirmed_at IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_receipt_details (
    detail_id     INT AUTO_INCREMENT NOT NULL,
    receipt_id    INT NOT NULL,
    product_id    INT NOT NULL,
    quantity      INT NOT NULL,
    import_price  DECIMAL(15,0) NOT NULL,
    CONSTRAINT PK_purchase_receipt_details PRIMARY KEY (detail_id),
    CONSTRAINT UQ_details_receipt_product UNIQUE (receipt_id, product_id),
    CONSTRAINT UQ_details_detail_product  UNIQUE (detail_id, product_id),
    CONSTRAINT FK_details_receipt FOREIGN KEY (receipt_id) REFERENCES purchase_receipts(receipt_id) ON DELETE CASCADE,
    CONSTRAINT FK_details_product FOREIGN KEY (product_id) REFERENCES products(product_id),
    CONSTRAINT CK_details_qty   CHECK (quantity > 0),
    CONSTRAINT CK_details_price CHECK (import_price >= 0),
    KEY IX_receipt_details_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventory_batches (
    batch_id     INT AUTO_INCREMENT NOT NULL,
    batch_code   VARCHAR(30) NOT NULL,
    detail_id    INT NOT NULL,
    product_id   INT NOT NULL,
    quantity     INT NOT NULL,
    import_price DECIMAL(15,0) NOT NULL,
    import_date  DATE NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'Available',
    CONSTRAINT PK_inventory_batches PRIMARY KEY (batch_id),
    CONSTRAINT UQ_batches_code UNIQUE (batch_code),
    CONSTRAINT UQ_batches_detail UNIQUE (detail_id),
    CONSTRAINT UQ_batches_batch_product UNIQUE (batch_id, product_id),
    CONSTRAINT FK_batches_detail_product FOREIGN KEY (detail_id, product_id) REFERENCES purchase_receipt_details(detail_id, product_id),
    CONSTRAINT CK_batches_qty   CHECK (quantity > 0),
    CONSTRAINT CK_batches_price CHECK (import_price >= 0),
    CONSTRAINT CK_batches_status CHECK (status IN ('Available', 'Depleted'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_serials (
    serial_id      INT AUTO_INCREMENT NOT NULL,
    product_id     INT NOT NULL,
    batch_id       INT NOT NULL,
    serial_number  VARCHAR(50) NOT NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'InStock',
    CONSTRAINT PK_product_serials PRIMARY KEY (serial_id),
    CONSTRAINT UQ_serials_number UNIQUE (serial_number),
    CONSTRAINT FK_serials_batch_product FOREIGN KEY (batch_id, product_id) REFERENCES inventory_batches(batch_id, product_id),
    CONSTRAINT CK_serials_status CHECK (status IN ('InStock', 'Reserved', 'Sold', 'Defective', 'Returned'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_price_history (
    history_id  INT AUTO_INCREMENT NOT NULL,
    product_id  INT NOT NULL,
    old_price   DECIMAL(15,0) NULL,
    new_price   DECIMAL(15,0) NOT NULL,
    changed_by  INT NULL,                 
    reason      VARCHAR(255) NULL,
    changed_at  DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    CONSTRAINT PK_product_price_history PRIMARY KEY (history_id),
    CONSTRAINT FK_price_product FOREIGN KEY (product_id) REFERENCES products(product_id),
    CONSTRAINT FK_price_user    FOREIGN KEY (changed_by)  REFERENCES auth_user(id),
    CONSTRAINT CK_price_new CHECK (new_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS price_policies (
    policy_id             INT AUTO_INCREMENT NOT NULL,
    policy_name           VARCHAR(100) NOT NULL,
    category_id           INT NULL,
    min_margin_percent    DECIMAL(5,2) NOT NULL,
    max_discount_percent  DECIMAL(5,2) NOT NULL,
    slow_moving_days      INT NOT NULL,
    auto_pricing_enabled  TINYINT(1) NOT NULL DEFAULT 1,
    is_active             TINYINT(1) NOT NULL DEFAULT 1,
    updated_by            INT NULL,                 
    updated_at            DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    CONSTRAINT PK_price_policies PRIMARY KEY (policy_id),
    CONSTRAINT FK_policies_category FOREIGN KEY (category_id) REFERENCES categories(category_id),
    CONSTRAINT FK_policies_user     FOREIGN KEY (updated_by)  REFERENCES auth_user(id),
    CONSTRAINT CK_policies_margin   CHECK (min_margin_percent BETWEEN 0 AND 100),
    CONSTRAINT CK_policies_discount CHECK (max_discount_percent BETWEEN 0 AND 100),
    CONSTRAINT CK_policies_days     CHECK (slow_moving_days > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS price_alerts (
    alert_id         INT AUTO_INCREMENT NOT NULL,
    product_id       INT NOT NULL,
    batch_id         INT NULL,
    policy_id        INT NULL,
    alert_type       VARCHAR(20)  NOT NULL,
    message          VARCHAR(300) NOT NULL,
    current_price    DECIMAL(15,0) NOT NULL,
    suggested_price  DECIMAL(15,0) NULL,
    status           VARCHAR(20)  NOT NULL DEFAULT 'Open',
    resolution       VARCHAR(20)  NULL,
    resolved_by      INT NULL,                  -- auth_user.id của người xử lý
    resolved_at      DATETIME(6) NULL,
    created_at       DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    CONSTRAINT PK_price_alerts PRIMARY KEY (alert_id),
    CONSTRAINT FK_alerts_product FOREIGN KEY (product_id) REFERENCES products(product_id),
    CONSTRAINT FK_alerts_batch   FOREIGN KEY (batch_id)   REFERENCES inventory_batches(batch_id),
    CONSTRAINT FK_alerts_policy  FOREIGN KEY (policy_id)  REFERENCES price_policies(policy_id),
    CONSTRAINT FK_alerts_user    FOREIGN KEY (resolved_by) REFERENCES auth_user(id),
    CONSTRAINT CK_alerts_type   CHECK (alert_type IN ('LowMargin', 'BelowCost', 'SlowMoving')),
    CONSTRAINT CK_alerts_status CHECK (status IN ('Open', 'Resolved')),
    CONSTRAINT CK_alerts_resolution CHECK (resolution IS NULL OR resolution IN ('KeepPrice', 'Clearance', 'RestoreAuto')),
    CONSTRAINT CK_alerts_state CHECK (
        (status = 'Open' AND resolution IS NULL AND resolved_at IS NULL)
        OR (status = 'Resolved' AND resolution IS NOT NULL AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL)),
    KEY IX_alerts_status (status, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS tmp_seed_laptop_store;
DELIMITER $$
CREATE PROCEDURE tmp_seed_laptop_store()
BEGIN
    DECLARE v_kho1 INT;
    DECLARE v_kho2 INT;
    DECLARE v_gia  INT;

    IF (SELECT COUNT(*) FROM brands) = 0 THEN

        INSERT INTO auth_user (password, last_login, is_superuser, username, first_name, last_name, email, is_staff, is_active, date_joined)
        SELECT '!', NULL, 0, t.username, t.first_name, t.last_name, t.email, 0, 1, UTC_TIMESTAMP(6)
        FROM (SELECT 'nv_kho01' AS username, 'Nhân viên' AS first_name, 'Kho 01' AS last_name, 'kho01@laptopstore.example' AS email
              UNION ALL SELECT 'nv_kho02', 'Nhân viên', 'Kho 02', 'kho02@laptopstore.example'
              UNION ALL SELECT 'quanly_gia', 'Quản lý', 'Giá', 'gia@laptopstore.example') t
        WHERE NOT EXISTS (SELECT 1 FROM auth_user u WHERE u.username = t.username);

        INSERT IGNORE INTO auth_user_groups (user_id, group_id)
        SELECT u.id, g.id FROM auth_user u JOIN auth_group g ON g.name = 'Employee'
        WHERE u.username IN ('nv_kho01', 'nv_kho02', 'quanly_gia');

        SELECT id INTO v_kho1 FROM auth_user WHERE username = 'nv_kho01';
        SELECT id INTO v_kho2 FROM auth_user WHERE username = 'nv_kho02';
        SELECT id INTO v_gia  FROM auth_user WHERE username = 'quanly_gia';

    INSERT INTO brands (brand_name, country, description) VALUES
     ('ASUS',   'Đài Loan', 'Thương hiệu laptop gaming và văn phòng'),
     ('Dell',   'Hoa Kỳ',   'Laptop doanh nghiệp, mỏng nhẹ và phổ thông'),
     ('HP',     'Hoa Kỳ',   'Laptop học tập, văn phòng'),
     ('Lenovo', 'Trung Quốc', 'Laptop doanh nhân ThinkPad và gaming Legion'),
     ('Acer',   'Đài Loan', 'Laptop gaming Nitro và học tập Aspire'),
     ('Apple',  'Hoa Kỳ',   'MacBook chạy macOS, chip Apple Silicon');

    INSERT INTO categories (category_name, slug, description) VALUES
     ('Laptop gaming',            'laptop-gaming',   'Cấu hình mạnh, card đồ họa rời, tản nhiệt tốt'),
     ('Laptop văn phòng',         'laptop-van-phong', 'Học tập, làm việc văn phòng, giá hợp lý'),
     ('Laptop mỏng nhẹ',          'laptop-mong-nhe', 'Di động cao, pin tốt, thiết kế cao cấp'),
     ('Laptop đồ họa - kỹ thuật', 'laptop-do-hoa',   'Màn hình chuẩn màu, hiệu năng cao'),
     ('MacBook',                  'macbook',          'Laptop Apple chạy macOS');

    INSERT INTO product_models (brand_id, category_id, model_name, slug, series, description, release_year, warranty_months) VALUES
     (1, 1, 'ASUS TUF Gaming F15 FX507ZC4', 'asus-tuf-gaming-f15-fx507zc4', 'TUF Gaming', 'Laptop gaming bền bỉ, màn hình 144Hz', 2023, 24),
     (2, 3, 'Dell XPS 13 9340',             'dell-xps-13-9340',            'XPS',        'Laptop mỏng nhẹ cao cấp, màn hình viền mỏng', 2024, 12),
     (3, 2, 'HP Pavilion 15-eg3000',        'hp-pavilion-15-eg3000',       'Pavilion',   'Laptop học tập, văn phòng đa dụng', 2023, 12),
     (4, 2, 'Lenovo ThinkPad E14 Gen 5',    'lenovo-thinkpad-e14-gen-5',   'ThinkPad E', 'Laptop doanh nhân, bàn phím tốt, độ bền cao', 2023, 12),
     (5, 1, 'Acer Nitro 5 AN515-58',        'acer-nitro-5-an515-58',       'Nitro',      'Laptop gaming tầm trung', 2023, 12),
     (6, 5, 'MacBook Air 13 inch M3',       'macbook-air-13-inch-m3',      'MacBook Air', 'Chip Apple M3, thiết kế mỏng nhẹ, không quạt', 2024, 12),
     (4, 1, 'Lenovo Legion 5 15IRX9',       'lenovo-legion-5-15irx9',      'Legion',     'Laptop gaming hiệu năng cao, tản nhiệt tốt', 2024, 24),
     (2, 2, 'Dell Inspiron 15 3530',        'dell-inspiron-15-3530',       'Inspiron',   'Laptop văn phòng phổ thông', 2023, 12);

    INSERT INTO products
     (model_id, sku, variant_name, cpu, ram_gb, storage_gb, storage_type, gpu, screen_size_inch, screen_resolution, color, weight_kg, price) VALUES
     (1, 'ASUS-TUF-F15-I5-16-512',  'ASUS TUF F15 i5-12500H / 16GB / 512GB / RTX 3050', 'Intel Core i5-12500H', 16, 512,  'SSD', 'NVIDIA GeForce RTX 3050 4GB', 15.6, '1920x1080 144Hz', 'Xám', 2.20, 19990000),
     (2, 'DELL-XPS13-9340-U7-16-512', 'Dell XPS 13 9340 Core Ultra 7 / 16GB / 512GB',  'Intel Core Ultra 7 155H', 16, 512,  'SSD', 'Intel Arc Graphics', 13.4, '1920x1200', 'Bạc', 1.19, 42990000),
     (3, 'HP-PAV15-I5-16-512',      'HP Pavilion 15 i5-1335U / 16GB / 512GB',          'Intel Core i5-1335U', 16, 512,  'SSD', 'Intel Iris Xe Graphics', 15.6, '1920x1080', 'Bạc', 1.75, 16490000),
     (4, 'LEN-TPE14-I5-16-512',     'Lenovo ThinkPad E14 Gen 5 i5-1335U / 16GB / 512GB', 'Intel Core i5-1335U', 16, 512, 'SSD', 'Intel Iris Xe Graphics', 14.0, '1920x1200', 'Đen', 1.41, 18990000),
     (5, 'ACER-NITRO5-I5-16-512',   'Acer Nitro 5 i5-12450H / 16GB / 512GB / RTX 3050', 'Intel Core i5-12450H', 16, 512,  'SSD', 'NVIDIA GeForce RTX 3050 4GB', 15.6, '1920x1080 144Hz', 'Đen', 2.50, 18490000),
     (6, 'APPLE-MBA13-M3-8-256',    'MacBook Air 13 M3 / 8GB / 256GB',                 'Apple M3 8 nhân CPU', 8, 256,  'SSD', 'Apple M3 8 nhân GPU', 13.6, '2560x1664', 'Xám không gian', 1.24, 26990000),
     (6, 'APPLE-MBA13-M3-16-512',   'MacBook Air 13 M3 / 16GB / 512GB',                'Apple M3 8 nhân CPU', 16, 512,  'SSD', 'Apple M3 10 nhân GPU', 13.6, '2560x1664', 'Xanh đen', 1.24, 36990000),
     (7, 'LEN-LEGION5-I7-16-512',   'Lenovo Legion 5 i7-14650HX / 16GB / 512GB / RTX 4060', 'Intel Core i7-14650HX', 16, 512, 'SSD', 'NVIDIA GeForce RTX 4060 8GB', 15.6, '2560x1600 165Hz', 'Xám', 2.40, 38990000),
     (8, 'DELL-INS15-I5-8-512',     'Dell Inspiron 15 3530 i5-1335U / 8GB / 512GB',    'Intel Core i5-1335U', 8, 512,   'SSD', 'Intel Iris Xe Graphics', 15.6, '1920x1080 120Hz', 'Đen', 1.65, 14990000),
     (1, 'ASUS-TUF-F15-I7-32-1TB',  'ASUS TUF F15 i7-12700H / 32GB / 1TB / RTX 3050',  'Intel Core i7-12700H', 32, 1024, 'SSD', 'NVIDIA GeForce RTX 3050 4GB', 15.6, '1920x1080 144Hz', 'Xám', 2.20, 24990000);

    INSERT INTO product_images (product_id, image_url, public_id, is_primary, sort_order) VALUES
     (1,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/asus-tuf-f15-1.jpg',  'laptops/asus-tuf-f15-1',  1, 1),
     (1,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/asus-tuf-f15-2.jpg',  'laptops/asus-tuf-f15-2',  NULL, 2),
     (2,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/dell-xps13-1.jpg',    'laptops/dell-xps13-1',    1, 1),
     (3,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/hp-pavilion15-1.jpg', 'laptops/hp-pavilion15-1', 1, 1),
     (4,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/thinkpad-e14-1.jpg',  'laptops/thinkpad-e14-1',  1, 1),
     (5,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/acer-nitro5-1.jpg',   'laptops/acer-nitro5-1',   1, 1),
     (6,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/macbook-air-m3-1.jpg','laptops/macbook-air-m3-1',1, 1),
     (7,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/macbook-air-m3-2.jpg','laptops/macbook-air-m3-2',1, 1),
     (8,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/legion5-1.jpg',       'laptops/legion5-1',       1, 1),
     (9,  'https://res.cloudinary.com/laptopstore/image/upload/laptops/inspiron15-1.jpg',    'laptops/inspiron15-1',    1, 1),
     (10, 'https://res.cloudinary.com/laptopstore/image/upload/laptops/asus-tuf-f15-3.jpg',  'laptops/asus-tuf-f15-3',  1, 1);

    INSERT INTO attributes (attribute_name, unit, data_type, has_options) VALUES
     ('Hệ điều hành',          NULL, 'text',   1),
     ('Dung lượng pin',        'Wh', 'number', 0),
     ('Tần số quét màn hình',  'Hz', 'number', 0),
     ('Chuẩn WiFi',            NULL, 'text',   1),
     ('Bàn phím',              NULL, 'text',   0);

    INSERT INTO attribute_options (attribute_id, option_value, sort_order) VALUES
     (1, 'Windows 11 Home', 1), (1, 'Windows 11 Pro', 2), (1, 'macOS', 3),
     (4, 'WiFi 6', 1), (4, 'WiFi 6E', 2), (4, 'WiFi 7', 3);

    INSERT INTO product_attribute_values (product_id, attribute_id, option_id, attr_value) VALUES
     (1,  1, 1, 'Windows 11 Home'), (1,  2, NULL, '48'),   (1,  3, NULL, '144'), (1,  4, 4, 'WiFi 6'), (1, 5, NULL, 'Có đèn nền RGB 1 vùng'),
     (2,  1, 1, 'Windows 11 Home'), (2,  2, NULL, '55'),   (2,  4, 6, 'WiFi 7'),
     (3,  1, 1, 'Windows 11 Home'), (3,  2, NULL, '41'),   (3,  4, 4, 'WiFi 6'),
     (4,  1, 2, 'Windows 11 Pro'),  (4,  2, NULL, '47'),   (4,  4, 4, 'WiFi 6'), (4, 5, NULL, 'Chống tràn, có đèn nền'),
     (5,  1, 1, 'Windows 11 Home'), (5,  2, NULL, '57'),   (5,  3, NULL, '144'), (5,  4, 4, 'WiFi 6'),
     (6,  1, 3, 'macOS'),           (6,  2, NULL, '52.6'), (6,  4, 5, 'WiFi 6E'),
     (7,  1, 3, 'macOS'),           (7,  2, NULL, '52.6'), (7,  4, 5, 'WiFi 6E'),
     (8,  1, 1, 'Windows 11 Home'), (8,  2, NULL, '80'),   (8,  3, NULL, '165'), (8,  4, 5, 'WiFi 6E'), (8, 5, NULL, 'Có đèn nền RGB 4 vùng'),
     (9,  1, 1, 'Windows 11 Home'), (9,  2, NULL, '41'),   (9,  3, NULL, '120'), (9,  4, 4, 'WiFi 6'),
     (10, 1, 1, 'Windows 11 Home'), (10, 2, NULL, '48'),   (10, 3, NULL, '144'), (10, 4, 4, 'WiFi 6');

    INSERT INTO product_reviews (product_id, reviewer_name, rating, comment, status) VALUES
     (1, 'Nguyễn Minh Anh', 5, 'Máy chơi game mượt, màn hình 144Hz rất đã.', 'Approved'),
     (1, 'Trần Quốc Bảo',   4, 'Hiệu năng tốt trong tầm giá, quạt hơi ồn khi chơi game nặng.', 'Approved'),
     (2, 'Lê Thu Hà',       5, 'Rất nhẹ, màn hình đẹp, phù hợp mang đi làm.', 'Approved'),
     (3, 'Phạm Gia Huy',    4, 'Dùng học tập và văn phòng ổn, pin dùng được cả buổi.', 'Approved'),
     (4, 'Võ Thanh Tùng',   5, 'Bàn phím gõ rất thích, máy bền.', 'Approved'),
     (6, 'Đặng Ngọc Lan',   5, 'Pin trâu, máy chạy êm, không có tiếng quạt.', 'Approved'),
     (8, 'Hoàng Đức Long',  5, 'Cấu hình mạnh, chơi game 2K ổn định.', 'Approved'),
     (9, 'Bùi Khánh Linh',  3, 'Giá rẻ, dùng văn phòng được nhưng màn hình chỉ ở mức vừa.', 'Pending');

    INSERT INTO suppliers (supplier_name, phone, email, address) VALUES
     ('Công ty TNHH Phân phối Công nghệ Minh Phát', '02812345678', 'sales@minhphat.example.com',  'Quận 1, TP. Hồ Chí Minh'),
     ('Công ty CP Thương mại Đại Việt Tech',        '02487654321', 'contact@daiviettech.example.com', 'Quận Cầu Giấy, Hà Nội'),
     ('Công ty TNHH Nhập khẩu Hoàng Gia Digital',   '02363112233', 'info@hoanggiadigital.example.com', 'Quận Hải Châu, Đà Nẵng');

    INSERT INTO purchase_receipts (receipt_code, supplier_id, receipt_date, status, note, created_by, confirmed_at) VALUES
     ('PN2026-001', 1, '2026-09-05', 'Confirmed', 'Nhập đợt 1 tháng 9',        v_kho1, '2026-09-05 15:00:00'),
     ('PN2026-002', 2, '2026-09-15', 'Confirmed', 'Nhập MacBook và Dell XPS',  v_kho1, '2026-09-15 14:30:00'),
     ('PN2026-003', 3, '2026-09-18', 'Confirmed', 'Nhập ThinkPad và Legion',   v_kho2, '2026-09-18 16:10:00'),
     ('PN2026-004', 1, '2026-09-22', 'Confirmed', 'Bổ sung ASUS TUF cấu hình cao', v_kho1, '2026-09-22 10:20:00'),
     ('PN2026-005', 2, '2026-10-20', 'Draft',     'Phiếu nháp, chưa xác nhận', v_kho2, NULL),
     ('PN2026-006', 3, '2026-10-22', 'Cancelled', 'Nhà cung cấp hết hàng',     v_kho2, NULL);

    INSERT INTO purchase_receipt_details (receipt_id, product_id, quantity, import_price) VALUES
     (1, 1,  20, 17500000), (1, 3,  15, 14500000), (1, 5,  18, 16200000), (1, 9,  20, 13000000),
     (2, 2,   5, 38500000), (2, 6,  10, 24500000), (2, 7,   6, 33500000),
     (3, 4,  12, 16800000), (3, 8,   7, 35000000),
     (4, 10,  5, 22300000),
     (5, 2,   3, 38200000),
     (6, 4,   5, 16500000);

    INSERT INTO inventory_batches (batch_code, detail_id, product_id, quantity, import_price, import_date, status) VALUES
     ('LO2026-001',  1, 1,  20, 17500000, '2026-09-05', 'Available'),
     ('LO2026-002',  2, 3,  15, 14500000, '2026-09-05', 'Available'),
     ('LO2026-003',  3, 5,  18, 16200000, '2026-09-05', 'Available'),
     ('LO2026-004',  4, 9,  20, 13000000, '2026-09-05', 'Available'),
     ('LO2026-005',  5, 2,   5, 38500000, '2026-09-15', 'Available'),
     ('LO2026-006',  6, 6,  10, 24500000, '2026-09-15', 'Available'),
     ('LO2026-007',  7, 7,   6, 33500000, '2026-09-15', 'Available'),
     ('LO2026-008',  8, 4,  12, 16800000, '2026-09-18', 'Available'),
     ('LO2026-009',  9, 8,   7, 35000000, '2026-09-18', 'Available'),
     ('LO2026-010', 10, 10,  5, 22300000, '2026-09-22', 'Available');

    INSERT INTO inventory_stock (product_id, quantity_on_hand, reserved_quantity, reorder_level) VALUES
     (1, 20, 2, 5), (2, 5, 0, 2), (3, 15, 1, 5), (4, 12, 0, 4), (5, 18, 3, 5),
     (6, 10, 1, 3), (7, 6, 0, 2), (8, 7, 1, 2), (9, 20, 0, 6), (10, 5, 0, 2);

    INSERT INTO product_serials (product_id, batch_id, serial_number, status) VALUES
     (1, 1, 'SN-ASUSTUF-0001', 'InStock'),
     (1, 1, 'SN-ASUSTUF-0002', 'Reserved'),
     (1, 1, 'SN-ASUSTUF-0003', 'Sold'),
     (2, 5, 'SN-DELLXPS-0001', 'InStock'),
     (3, 2, 'SN-HPPAV-0001',   'InStock'),
     (6, 6, 'SN-MBAM3-0001',   'InStock'),
     (6, 6, 'SN-MBAM3-0002',   'Reserved'),
     (8, 9, 'SN-LEGION-0001',  'InStock');

    INSERT INTO product_price_history (product_id, old_price, new_price, changed_by, reason, changed_at) VALUES
     (1, NULL,     20990000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-06 09:00:00'),
     (1, 20990000, 19990000, v_gia, 'Điều chỉnh theo thị trường',    '2026-10-01 10:30:00'),
     (2, NULL,     42990000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-07 09:00:00'),
     (3, NULL,     16990000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-09 09:00:00'),
     (3, 16990000, 16490000, v_gia, 'Khuyến mãi tháng 10',           '2026-10-05 08:00:00'),
     (4, NULL,     18990000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-11 09:00:00'),
     (5, NULL,     18490000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-13 09:00:00'),
     (6, NULL,     26990000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-16 09:00:00'),
     (7, NULL,     36990000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-16 09:00:00'),
     (8, NULL,     38990000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-19 09:00:00'),
     (9, NULL,     15490000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-21 09:00:00'),
     (9, 15490000, 14990000, v_gia, 'Cạnh tranh giá',                '2026-10-10 14:00:00'),
     (10, NULL,    24990000, v_gia,      'Giá niêm yết ban đầu',          '2026-09-23 09:00:00');

    INSERT INTO price_policies (policy_name, category_id, min_margin_percent, max_discount_percent, slow_moving_days, auto_pricing_enabled, updated_by) VALUES
     ('Chính sách chung',        NULL, 8.00, 20.00, 60, 1, v_gia),
     ('Chính sách laptop gaming', 1,  10.00, 15.00, 45, 1, v_gia),
     ('Chính sách MacBook',       5,   5.00,  5.00, 90, 0, v_gia);

    INSERT INTO price_alerts (product_id, batch_id, policy_id, alert_type, message, current_price, suggested_price, status, resolution, resolved_by, resolved_at, created_at) VALUES
     (2, 5, 1, 'LowMargin',  'Biên lợi nhuận thấp hơn mức tối thiểu của chính sách chung', 42990000, 43900000, 'Resolved', 'KeepPrice', v_gia, '2026-10-13 09:15:00', '2026-10-12 08:00:00'),
     (9, 4, 1, 'SlowMoving', 'Lô 20 máy chưa bán được sau 30 ngày, đề xuất giảm giá xả hàng', 14990000, 13990000, 'Open', NULL, NULL, NULL, '2026-10-20 08:00:00');

    UPDATE products SET pricing_mode = 'Manual' WHERE product_id = 2;  

    END IF;
END$$
DELIMITER ;
CALL tmp_seed_laptop_store();
DROP PROCEDURE tmp_seed_laptop_store;
CREATE OR REPLACE VIEW vw_product_list AS
SELECT
    p.product_id, p.sku, p.variant_name,
    m.model_id, m.model_name, m.slug AS model_slug,
    b.brand_id, b.brand_name,
    c.category_id, c.category_name,
    p.cpu, p.ram_gb, p.storage_gb, p.storage_type, p.gpu,
    p.screen_size_inch, p.screen_resolution, p.color, p.weight_kg,
    p.price, p.pricing_mode, p.status,
    i.image_url AS primary_image,
    IFNULL(s.quantity_on_hand - s.reserved_quantity, 0) AS available_quantity,
    (SELECT CAST(AVG(r.rating) AS DECIMAL(3,2)) FROM product_reviews r
      WHERE r.product_id = p.product_id AND r.status = 'Approved') AS avg_rating,
    (SELECT COUNT(*) FROM product_reviews r
      WHERE r.product_id = p.product_id AND r.status = 'Approved') AS review_count
FROM products p
JOIN product_models m ON m.model_id = p.model_id
JOIN brands b         ON b.brand_id = m.brand_id
JOIN categories c     ON c.category_id = m.category_id
LEFT JOIN product_images i   ON i.product_id = p.product_id AND i.is_primary = 1
LEFT JOIN inventory_stock s  ON s.product_id = p.product_id;

CREATE OR REPLACE VIEW vw_product_stock AS
SELECT p.product_id, p.sku, p.variant_name, p.price, p.status,
       IFNULL(s.quantity_on_hand, 0) AS quantity_on_hand,
       IFNULL(s.reserved_quantity, 0) AS reserved_quantity,
       IFNULL(s.quantity_on_hand - s.reserved_quantity, 0) AS available_quantity
FROM products p
LEFT JOIN inventory_stock s ON s.product_id = p.product_id;

CREATE OR REPLACE VIEW vw_stock_report AS
SELECT p.product_id, p.sku, p.variant_name, b.brand_name,
       s.quantity_on_hand, s.reserved_quantity,
       s.quantity_on_hand - s.reserved_quantity AS available_quantity,
       s.reorder_level,
       (s.quantity_on_hand - s.reserved_quantity <= s.reorder_level) AS need_reorder
FROM inventory_stock s
JOIN products p        ON p.product_id = s.product_id
JOIN product_models m  ON m.model_id = p.model_id
JOIN brands b          ON b.brand_id = m.brand_id;

CREATE OR REPLACE VIEW vw_import_report AS
SELECT r.receipt_id, r.receipt_code, r.receipt_date, r.status AS receipt_status,
       sp.supplier_name, p.sku, p.variant_name,
       d.quantity, d.import_price, d.quantity * d.import_price AS line_total
FROM purchase_receipts r
JOIN suppliers sp                ON sp.supplier_id = r.supplier_id
JOIN purchase_receipt_details d  ON d.receipt_id = r.receipt_id
JOIN products p                  ON p.product_id = d.product_id;

DROP PROCEDURE IF EXISTS sp_search_products;
DROP PROCEDURE IF EXISTS sp_get_product_filters;
DELIMITER $$

CREATE PROCEDURE sp_search_products(
    IN p_keyword      VARCHAR(100),
    IN p_brand_id     INT,
    IN p_category_id  INT,
    IN p_min_price    DECIMAL(15,0),
    IN p_max_price    DECIMAL(15,0),
    IN p_ram_gb       INT,
    IN p_storage_gb   INT,
    IN p_gpu          VARCHAR(100),
    IN p_screen_size  DECIMAL(3,1),
    IN p_in_stock     TINYINT,          
    IN p_sort         VARCHAR(20),       
    IN p_page         INT,
    IN p_page_size    INT
)
BEGIN
    DECLARE v_page   INT DEFAULT 1;
    DECLARE v_size   INT DEFAULT 12;
    DECLARE v_offset INT DEFAULT 0;

    IF p_page IS NOT NULL AND p_page > 0 THEN SET v_page = p_page; END IF;
    IF p_page_size IS NOT NULL AND p_page_size BETWEEN 1 AND 100 THEN SET v_size = p_page_size; END IF;
    SET v_offset = (v_page - 1) * v_size;

    SELECT v.*, COUNT(*) OVER () AS total_count
    FROM vw_product_list v
    WHERE v.status = 'Active'
      AND (p_keyword IS NULL OR p_keyword = ''
           OR v.variant_name LIKE CONCAT('%', p_keyword, '%')
           OR v.model_name   LIKE CONCAT('%', p_keyword, '%')
           OR v.brand_name   LIKE CONCAT('%', p_keyword, '%')
           OR v.cpu          LIKE CONCAT('%', p_keyword, '%'))
      AND (p_brand_id    IS NULL OR v.brand_id    = p_brand_id)
      AND (p_category_id IS NULL OR v.category_id = p_category_id)
      AND (p_min_price   IS NULL OR v.price >= p_min_price)
      AND (p_max_price   IS NULL OR v.price <= p_max_price)
      AND (p_ram_gb      IS NULL OR v.ram_gb = p_ram_gb)
      AND (p_storage_gb  IS NULL OR v.storage_gb = p_storage_gb)
      AND (p_gpu         IS NULL OR v.gpu LIKE CONCAT('%', p_gpu, '%'))
      AND (p_screen_size IS NULL OR v.screen_size_inch = p_screen_size)
      AND (p_in_stock IS NULL OR p_in_stock = 0 OR v.available_quantity > 0)
    ORDER BY
      CASE WHEN p_sort = 'price_asc'  THEN v.price END ASC,
      CASE WHEN p_sort = 'price_desc' THEN v.price END DESC,
      v.product_id DESC
    LIMIT v_size OFFSET v_offset;
END$$

CREATE PROCEDURE sp_get_product_filters()
BEGIN
    SELECT b.brand_id AS id, b.brand_name AS name, COUNT(*) AS product_count
      FROM vw_product_list v JOIN brands b ON b.brand_id = v.brand_id
     WHERE v.status = 'Active' GROUP BY b.brand_id, b.brand_name ORDER BY b.brand_name;
    SELECT c.category_id AS id, c.category_name AS name, COUNT(*) AS product_count
      FROM vw_product_list v JOIN categories c ON c.category_id = v.category_id
     WHERE v.status = 'Active' GROUP BY c.category_id, c.category_name ORDER BY c.category_name;
    SELECT ram_gb AS value, COUNT(*) AS product_count FROM products WHERE status = 'Active' GROUP BY ram_gb ORDER BY ram_gb;
    SELECT storage_gb AS value, COUNT(*) AS product_count FROM products WHERE status = 'Active' GROUP BY storage_gb ORDER BY storage_gb;
    SELECT screen_size_inch AS value, COUNT(*) AS product_count FROM products
     WHERE status = 'Active' AND screen_size_inch IS NOT NULL GROUP BY screen_size_inch ORDER BY screen_size_inch;
    SELECT MIN(price) AS min_price, MAX(price) AS max_price FROM products WHERE status = 'Active';
END$$

DELIMITER ;

DROP TRIGGER IF EXISTS trg_categories_no_self_parent_insert;
DROP TRIGGER IF EXISTS trg_categories_no_self_parent;
DROP TRIGGER IF EXISTS trg_products_after_insert_stock;
DELIMITER $$
CREATE TRIGGER trg_categories_no_self_parent_insert BEFORE INSERT ON categories
FOR EACH ROW
BEGIN
    IF NEW.parent_id IS NOT NULL AND NEW.parent_id = NEW.category_id THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Danh muc cha khong duoc la chinh no';
    END IF;
END$$

CREATE TRIGGER trg_categories_no_self_parent BEFORE UPDATE ON categories
FOR EACH ROW
BEGIN
    IF NEW.parent_id IS NOT NULL AND NEW.parent_id = NEW.category_id THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Danh muc cha khong duoc la chinh no';
    END IF;
END$$

CREATE TRIGGER trg_products_after_insert_stock AFTER INSERT ON products
FOR EACH ROW
BEGIN
    INSERT IGNORE INTO inventory_stock (product_id, quantity_on_hand, reserved_quantity, reorder_level)
    VALUES (NEW.product_id, 0, 0, 3);
END$$
DELIMITER ;

SELECT DATABASE() AS database_dang_dung;

SELECT 'brands' AS bang, COUNT(*) AS so_dong FROM brands
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'product_models', COUNT(*) FROM product_models
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'product_images', COUNT(*) FROM product_images
UNION ALL SELECT 'attributes', COUNT(*) FROM attributes
UNION ALL SELECT 'attribute_options', COUNT(*) FROM attribute_options
UNION ALL SELECT 'product_attribute_values', COUNT(*) FROM product_attribute_values
UNION ALL SELECT 'product_reviews', COUNT(*) FROM product_reviews
UNION ALL SELECT 'inventory_stock', COUNT(*) FROM inventory_stock
UNION ALL SELECT 'suppliers', COUNT(*) FROM suppliers
UNION ALL SELECT 'purchase_receipts', COUNT(*) FROM purchase_receipts
UNION ALL SELECT 'purchase_receipt_details', COUNT(*) FROM purchase_receipt_details
UNION ALL SELECT 'inventory_batches', COUNT(*) FROM inventory_batches
UNION ALL SELECT 'product_serials', COUNT(*) FROM product_serials
UNION ALL SELECT 'product_price_history', COUNT(*) FROM product_price_history
UNION ALL SELECT 'price_policies', COUNT(*) FROM price_policies
UNION ALL SELECT 'price_alerts', COUNT(*) FROM price_alerts;

CALL sp_search_products(NULL, NULL, 1, NULL, 25000000, NULL, NULL, NULL, NULL, NULL, 'price_asc', 1, 12);
CALL sp_get_product_filters();

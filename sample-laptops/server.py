import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit


DATA_FILE = Path(__file__).with_name("laptops.json")
PAGE_SIZE = 6
FILTER_FIELDS = [
    {"name": "brand", "label": "Thương hiệu"},
    {"name": "category", "label": "Danh mục"},
    {"name": "processor", "label": "Bộ xử lý"},
    {"name": "ram", "label": "RAM"},
    {"name": "storage", "label": "Ổ cứng"},
    {"name": "graphics", "label": "Card đồ họa"},
    {"name": "min_price", "label": "Giá thấp nhất"},
    {"name": "max_price", "label": "Giá cao nhất"},
]
SORT_OPTIONS = [
    {"value": "relevance", "label": "Liên quan"},
    {"value": "price_asc", "label": "Giá tăng dần"},
    {"value": "price_desc", "label": "Giá giảm dần"},
    {"value": "rating_desc", "label": "Đánh giá cao"},
    {"value": "name_asc", "label": "Tên A–Z"},
]


def load_products():
    with DATA_FILE.open(encoding="utf-8") as data_file:
        products = json.load(data_file)
    if not isinstance(products, list) or not all(isinstance(item, dict) for item in products):
        raise ValueError("laptops.json phải chứa một danh sách sản phẩm.")
    return products


def facet_values(products, field):
    values = set()
    for product in products:
        value = product.get(field, [])
        if not isinstance(value, list):
            value = [value]
        values.update(str(item) for item in value if item is not None)
    return [{"value": value, "label": value} for value in sorted(values, key=str.casefold)]


def filter_products(products, query):
    filtered = list(products)
    search = query.get("q", [""])[0].strip().casefold()
    if search:
        filtered = [
            product for product in filtered
            if search in " ".join(
                [product.get("name", ""), product.get("brand", "")]
                + product.get("categories", [])
                + product.get("specs", [])
            ).casefold()
        ]

    for field in ("brand", "processor", "ram", "storage", "graphics"):
        selected = {value.casefold() for value in query.get(field, [])}
        if selected:
            filtered = [
                product for product in filtered
                if str(product.get(field, "")).casefold() in selected
            ]

    selected_categories = {value.casefold() for value in query.get("category", [])}
    if selected_categories:
        filtered = [
            product for product in filtered
            if selected_categories.intersection(
                category.casefold() for category in product.get("categories", [])
            )
        ]

    minimum = query.get("min_price", [""])[0]
    maximum = query.get("max_price", [""])[0]
    try:
        if minimum:
            filtered = [product for product in filtered if product["price"] >= float(minimum)]
        if maximum:
            filtered = [product for product in filtered if product["price"] <= float(maximum)]
    except (TypeError, ValueError, KeyError):
        raise ValueError("Khoảng giá phải là số hợp lệ.")

    sort_key = query.get("sort", ["relevance"])[0]
    sorters = {
        "price_asc": lambda product: (product.get("price", float("inf")), product["id"]),
        "price_desc": lambda product: (-product.get("price", 0), product["id"]),
        "rating_desc": lambda product: (-product.get("rating", 0), product["id"]),
        "name_asc": lambda product: product.get("name", "").casefold(),
    }
    if sort_key in sorters:
        filtered.sort(key=sorters[sort_key])
    elif sort_key != "relevance":
        raise ValueError("Kiểu sắp xếp không được hỗ trợ.")
    return filtered


class SampleLaptopHandler(BaseHTTPRequestHandler):
    def send_json(self, status_code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path.rstrip("/") == "/api/products":
            self.serve_products()
            return
        prefix = "/api/products/"
        if path.startswith(prefix):
            product_id = path[len(prefix):].strip("/")
            try:
                product = next((item for item in load_products() if item["id"] == product_id), None)
            except (OSError, json.JSONDecodeError, KeyError, ValueError) as error:
                self.send_json(500, {"detail": str(error)})
                return
            if product is None:
                self.send_json(404, {"detail": "Không tìm thấy laptop mẫu."})
            else:
                self.send_json(200, product)
            return
        self.send_json(404, {"detail": "Endpoint mẫu không tồn tại."})

    def serve_products(self):
        try:
            products = load_products()
            query = parse_qs(urlsplit(self.path).query, keep_blank_values=True)
            filtered = filter_products(products, query)
            try:
                page = int(query.get("page", ["1"])[0])
            except ValueError:
                raise ValueError("Trang phải là số nguyên dương.")
            if page < 1:
                raise ValueError("Trang phải là số nguyên dương.")

            start = (page - 1) * PAGE_SIZE
            facets = {
                field["name"]: facet_values(
                    products,
                    "categories" if field["name"] == "category" else field["name"],
                )
                for field in FILTER_FIELDS
                if field["name"] not in ("min_price", "max_price")
            }
            self.send_json(200, {
                "count": len(filtered),
                "next": start + PAGE_SIZE < len(filtered),
                "results": filtered[start:start + PAGE_SIZE],
                "facets": facets,
                "filter_fields": FILTER_FIELDS,
                "sort_options": SORT_OPTIONS,
            })
        except (OSError, json.JSONDecodeError) as error:
            self.send_json(500, {"detail": str(error)})
        except ValueError as error:
            self.send_json(400, {"detail": str(error)})

    def log_message(self, format_string, *args):
        print("%s - %s" % (self.address_string(), format_string % args))


def main():
    parser = argparse.ArgumentParser(description="Local API for sample laptop catalog.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), SampleLaptopHandler)
    print("Sample laptop API running at http://%s:%s/api/products/" % (args.host, args.port))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nSample laptop API stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

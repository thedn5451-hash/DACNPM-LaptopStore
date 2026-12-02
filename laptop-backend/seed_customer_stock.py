from decimal import Decimal
from django.db import connection, transaction
from django.contrib.auth import get_user_model
from accounts.models import Product, Supplier, PurchaseReceipt
from accounts.warehouse_services import save_receipt, transition_receipt

assert connection.vendor == "mysql"
assert connection.settings_dict["NAME"] == "laptop_store_final"

with transaction.atomic():
    admin = get_user_model().objects.get(
        username="admin", is_superuser=True, is_active=True
    )

    products = list(
        Product.objects.select_for_update()
        .filter(sku__startswith="CUSTOMER-")
        .order_by("sku")
    )

    assert len(products) == 20
    assert all(p.stock == 0 for p in products)

    assert not PurchaseReceipt.objects.filter(
        receipt_code="DEMO-CUSTOMER-001"
    ).exists(), "Phieu nhap da ton tai"

    supplier, _ = Supplier.objects.get_or_create(
        name="Nha cung cap DEMO"
    )

    details = []

    for p in products:
        details.append({
            "product": p,
            "quantity": 5,
            "unit_cost": (p.price * Decimal("0.7")).quantize(Decimal("1")),
            "serials": [
                f"DEMO-{p.sku}-{i:03d}"
                for i in range(1, 6)
            ],
        })

    receipt = save_receipt(admin, {
        "receipt_code": "DEMO-CUSTOMER-001",
        "supplier": supplier,
        "note": "Du lieu nhap kho kiem thu do an",
        "details": details,
    })

    transition_receipt(admin, receipt.pk, "confirm")

print("NHAP KHO THANH CONG")
print("20 mau laptop - 100 chiec")
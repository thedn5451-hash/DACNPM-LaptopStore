"""Run via Django manage.py shell -c; defaults to preview, no writes."""
import json
import os
import re
from pathlib import Path
from django.db import connection, transaction
from accounts.models import Brand, Category, Product, ProductModel, InventoryStock

if connection.vendor != 'mysql' or connection.settings_dict['NAME'] != 'laptop_store_final':
    raise RuntimeError('Wrong database: expected mysql laptop_store_final')
root = Path.cwd().parent / 'frontend-customer'
rows = json.loads((root / 'products-export.json').read_text(encoding='utf-8-sig'))
assert isinstance(rows, list) and len(rows) == 20, 'Expected 20 products'

def gb(value):
    m = re.search(r'(\d+)\s*(GB|TB)', value, re.I)
    if not m:
        raise ValueError(f'Invalid capacity: {value}')
    return int(m[1]) * (1024 if m[2].upper() == 'TB' else 1)

prepared = []
for p in rows:
    sku = f"CUSTOMER-{int(p['id']):03d}"
    image = p['image']
    if not image.startswith('/images/') or not (root / 'public' / image.lstrip('/')).is_file():
        raise ValueError(f'Missing image: {image}')
    s = p['specs']
    fields = dict(name=p['name'], price=int(p['price']), cpu=s['cpu'], ram_gb=gb(s['ram']), storage_gb=gb(s['ssd']), gpu=s['gpu'], screen=s['screen'], os=s['os'], image_urls=['http://localhost:5173' + image])
    for k, v in fields.items():
        field = Product._meta.get_field(k)
        if isinstance(v, str) and field.max_length and len(v) > field.max_length:
            raise ValueError(f'{sku}: {k} too long')
    if fields['price'] <= 0:
        raise ValueError(f'{sku}: invalid price')
    prepared.append((sku, p, fields))
assert len({x[0] for x in prepared}) == len(prepared), 'Duplicate source IDs'
apply = os.environ.get('CUSTOMER_IMPORT_APPLY') == '1'
with transaction.atomic():
    for sku, p, fields in prepared:
        old = Product.objects.filter(sku=sku).first()
        if old and old.name != p['name']:
            raise ValueError(f'SKU collision: {sku}')
        if not old and Product.objects.filter(name__iexact=p['name']).exists():
            raise ValueError(f'Existing product with same name: {p["name"]}; review before importing')
        print(('SKIP' if old else 'NEW'), sku, p['name'])
        if apply and not old:
            brand, _ = Brand.objects.get_or_create(name=p['brand'])
            category, _ = Category.objects.get_or_create(name=p['type'])
            model, _ = ProductModel.objects.get_or_create(name=p['name'], brand=brand, defaults={'category': category})
            product = Product.objects.create(sku=sku, model=model, stock=0, **fields)
            InventoryStock.objects.create(product=product, quantity_on_hand=0)
    print('IMPORT COMPLETE' if apply else 'PREVIEW ONLY - no database changes')
    print('Total products:', Product.objects.count())

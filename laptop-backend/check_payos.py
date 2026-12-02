import json
import os
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from accounts.models import PaymentLink

link = PaymentLink.objects.get(order_id=3)

url = (
    "https://api-merchant.payos.vn/v2/payment-requests/"
    + str(link.order_code)
)

headers = {
    "x-client-id": os.environ["PAYOS_CLIENT_ID"],
    "x-api-key": os.environ["PAYOS_API_KEY"],
    "Accept": "application/json"
}

try:
    with urlopen(Request(url, headers=headers), timeout=15) as response:
        result = json.loads(response.read())
        print("HTTP:", response.status)
        print("CODE:", result.get("code"))
        print("DESC:", result.get("desc"))
        print("STATUS:", (result.get("data") or {}).get("status"))

except HTTPError as error:
    print("HTTP ERROR:", error.code)
    print("SERVER:", error.headers.get("Server"))
    print("CONTENT TYPE:", error.headers.get("Content-Type"))
    print("CF-RAY:", error.headers.get("CF-Ray"))

    body = error.read().decode("utf-8", errors="replace")
    print("BODY:", body[:1000])

except URLError as error:
    print("CONNECTION ERROR:", error.reason)
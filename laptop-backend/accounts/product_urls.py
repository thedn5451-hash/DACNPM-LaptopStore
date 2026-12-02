from django.urls import path

from .views import PublicProductDetailView, PublicProductListView


urlpatterns = [
    path("", PublicProductListView.as_view(), name="public_product_list"),
    path("<str:product_id>/", PublicProductDetailView.as_view(), name="public_product_detail"),
]

from django.urls import path
from . import views

urlpatterns = [
    path('predict/', views.predict_demand, name='predict_demand'),
    path('products/', views.product_list, name='product_list'),
    path('health/', views.health_check, name='health_check'),
    path('product-history/<int:sku>/', views.product_history, name='product_history'),
]

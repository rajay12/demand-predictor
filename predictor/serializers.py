from rest_framework import serializers


class PredictionRequestSerializer(serializers.Serializer):
    """Serializer for prediction request with all 15 engineered features"""
    sku = serializers.IntegerField()
    month = serializers.IntegerField(default=16)
    # Basic features
    lag_1 = serializers.FloatField()
    lag_2 = serializers.FloatField()
    lag_3 = serializers.FloatField()
    roll_mean = serializers.FloatField()
    # Cyclical encoding
    month_sin = serializers.FloatField()
    month_cos = serializers.FloatField()
    # Kinetic features
    velocity = serializers.FloatField()
    acceleration = serializers.FloatField()
    # Volatility
    volatility = serializers.FloatField()
    # EWMA
    ewma_3 = serializers.FloatField()
    # Expanding window statistics
    expanding_mean = serializers.FloatField()
    expanding_std = serializers.FloatField()
    expanding_min = serializers.FloatField()
    expanding_max = serializers.FloatField()


class PredictionResponseSerializer(serializers.Serializer):
    """Serializer for prediction response"""
    sku = serializers.IntegerField()
    item_name = serializers.CharField()
    predicted_demand = serializers.FloatField()
    month = serializers.IntegerField()
    confidence = serializers.FloatField(required=False)


class ProductListSerializer(serializers.Serializer):
    """Serializer for product list"""
    sku = serializers.IntegerField()
    item_name = serializers.CharField()
    latest_demand_value = serializers.FloatField()


class ProductHistorySerializer(serializers.Serializer):
    """Serializer for product history with computed features"""
    # Use a simple approach: just pass through the dict directly
    # This allows dynamic field names for consumption data
    
    def to_representation(self, instance):
        """Pass through all instance data as-is"""
        if isinstance(instance, dict):
            return instance
        return super().to_representation(instance)

import pickle
import numpy as np
import pandas as pd
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .serializers import (
    PredictionRequestSerializer, 
    PredictionResponseSerializer, 
    ProductListSerializer,
    ProductHistorySerializer
)
import os
import math

# Load model and metadata
MODEL_PATH = os.path.join(os.path.dirname(__file__), '..', 'demand_model.pkl')
METADATA_PATH = os.path.join(os.path.dirname(__file__), '..', 'model_metadata.pkl')

# Load model globally
with open(MODEL_PATH, 'rb') as f:
    MODEL = pickle.load(f)

with open(METADATA_PATH, 'rb') as f:
    METADATA = pickle.load(f)


@api_view(['POST'])
def predict_demand(request):
    """
    Predict demand for a product using LightGBM model with all 15 engineered features
    
    Request body:
    {
        "sku": 111602,
        "month": 16,
        "lag_1": 61.75, "lag_2": 37.833, "lag_3": 24.333, "roll_mean": 41.32,
        "month_sin": 0.866, "month_cos": 0.5,
        "velocity": 23.917, "acceleration": 12.75,
        "volatility": 0.45,
        "ewma_3": 48.5,
        "expanding_mean": 41.5, "expanding_std": 12.5, "expanding_min": 24.333, "expanding_max": 85.0
    }
    """
    serializer = PredictionRequestSerializer(data=request.data)
    
    if serializer.is_valid():
        data = serializer.validated_data
        
        try:
            # Extract features in correct order (must match model training order)
            # This order is critical - must match: advanced_features list in notebook
            features = [
                data['month'],              # 1
                data['lag_1'],              # 2
                data['lag_2'],              # 3
                data['lag_3'],              # 4
                data['roll_mean'],          # 5
                data['month_sin'],          # 6
                data['month_cos'],          # 7
                data['velocity'],           # 8
                data['acceleration'],       # 9
                data['volatility'],         # 10
                data['ewma_3'],             # 11
                data['expanding_mean'],     # 12
                data['expanding_std'],      # 13
                data['expanding_min'],      # 14
                data['expanding_max']       # 15
            ]
            
            # Make prediction
            predicted_demand = MODEL.predict([features])[0]
            
            # Ensure non-negative predictions
            if predicted_demand < 0:
                predicted_demand = 0
            
            # Get product name
            sku = data['sku']
            item_name = METADATA['product_names'].get(sku, f"Product {sku}")
            
            response_data = {
                'sku': sku,
                'item_name': item_name,
                'predicted_demand': float(predicted_demand),
                'month': data['month']
            }
            
            response_serializer = PredictionResponseSerializer(response_data)
            return Response(response_serializer.data, status=status.HTTP_200_OK)
        
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
def product_list(request):
    """
    Get list of all products
    """
    try:
        products = []
        for sku in METADATA['products']:
            item_name = METADATA['product_names'].get(sku, f"Product {sku}")
            products.append({
                'sku': sku,
                'item_name': item_name,
                'latest_demand_value': 0.0  # Placeholder
            })
        
        return Response(products, status=status.HTTP_200_OK)
    
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['GET'])
def health_check(request):
    """
    Health check endpoint
    """
    return Response({
        'status': 'healthy',
        'model_loaded': MODEL is not None,
        'total_products': len(METADATA['products']),
        'features': METADATA['features']
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def product_history(request, sku):
    """
    Get historical consumption data for a product and compute all 15 engineered features
    Returns: 3 preceding months demand values and all computed ML features for forecast month
    
    Query Parameters:
    - forecast_month (int, optional): Target forecast month (default: 16)
                    Uses the 3 months preceding this month as lags
    """
    try:
        # Load Excel data
        excel_data = pd.read_excel(
            os.path.join(os.path.dirname(__file__), '..', 'inv_update_120_closing.xlsx')
        )
        
        # Get consumption columns
        consumption_cols = sorted(
            [c for c in excel_data.columns if "Consumption" in c],
            key=lambda x: int(x.split()[1])
        )
        
        # Find product
        product = excel_data[excel_data['SKU'] == int(sku)]
        
        if product.empty:
            return Response(
                {'error': f'Product SKU {sku} not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Get forecast month from query parameters (default: 15)
        forecast_month = int(request.query_params.get('forecast_month', 15))
        
        # Validate forecast month (must have 3 preceding months available)
        # With 15 consumption columns (months 1-15), max forecast is month 15
        # For month 15: uses months 12, 13, 14 (indices 11, 12, 13)
        # For month 4: uses months 1, 2, 3 (indices 0, 1, 2)
        if forecast_month < 4 or forecast_month > len(consumption_cols):
            return Response(
                {'error': f'Forecast month must be between 4 and {len(consumption_cols)} (need 3 preceding months). Available months: 1-{len(consumption_cols)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get 3 months preceding forecast month
        # For month 16: use months 13, 14, 15 (indices 12, 13, 14)
        # For month 11: use months 8, 9, 10 (indices 7, 8, 9)
        # For month N: use months (N-3), (N-2), (N-1) (indices N-4, N-3, N-2)
        lag_3_idx = forecast_month - 4  # e.g., month 16 -> idx 12 (month 13)
        lag_2_idx = forecast_month - 3  # e.g., month 16 -> idx 13 (month 14)
        lag_1_idx = forecast_month - 2  # e.g., month 16 -> idx 14 (month 15)
        
        # Extract the 3 months of data
        month_3_back = float(product[consumption_cols[lag_3_idx]].values[0])  # 3 months before
        month_2_back = float(product[consumption_cols[lag_2_idx]].values[0])  # 2 months before
        month_1_back = float(product[consumption_cols[lag_1_idx]].values[0])  # 1 month before
        
        # Calculate lag features (for forecast month prediction)
        lag_1 = month_1_back  # Most recent
        lag_2 = month_2_back
        lag_3 = month_3_back
        roll_mean = (month_3_back + month_2_back + month_1_back) / 3
        
        # ============ COMPUTE ALL 15 ENGINEERED FEATURES ============
        # For the forecast month
        month = forecast_month
        
        # 1. Cyclical encoding (sine/cosine)
        month_sin = math.sin(2 * math.pi * month / 12)
        month_cos = math.cos(2 * math.pi * month / 12)
        
        # 2. Kinetic features (velocity and acceleration)
        # velocity = lag_1 - lag_2 (first difference)
        velocity = lag_1 - lag_2
        # acceleration = velocity - (lag_2 - lag_3) (second difference)
        acceleration = velocity - (lag_2 - lag_3)
        
        # 3. Volatility (coefficient of variation)
        # Calculated on 3-month window
        values = [month_3_back, month_2_back, month_1_back]
        mean_val = (month_3_back + month_2_back + month_1_back) / 3
        variance = sum((x - mean_val) ** 2 for x in values) / 3
        std_val = math.sqrt(variance) if variance >= 0 else 0
        volatility = std_val / (mean_val + 1e-8) if mean_val > 0 else 0
        
        # 4. EWMA (Exponentially Weighted Moving Average with span=3)
        # Alpha = 2 / (span + 1) = 2 / 4 = 0.5, but for span=3 typically ~0.4
        alpha = 0.4
        ewma_3 = alpha * lag_1 + (1 - alpha) * (alpha * lag_2 + (1 - alpha) * lag_3)
        
        # 5. Expanding window statistics
        # These are cumulative stats from month 1 to the preceding month
        # For simplicity in API, we compute from available 3-month window
        # In production, these should be fetched from database with full history
        expanding_mean = roll_mean  # Use rolling mean as approximation
        expanding_std = std_val if mean_val > 0 else 0
        expanding_min = min(month_3_back, month_2_back, month_1_back)
        expanding_max = max(month_3_back, month_2_back, month_1_back)
        
        response_data = {
            'sku': int(sku),
            'item_name': product['Item Name'].values[0],
            'forecast_month': forecast_month,
            f'month_{forecast_month - 3}_consumption': float(month_3_back),
            f'month_{forecast_month - 2}_consumption': float(month_2_back),
            f'month_{forecast_month - 1}_consumption': float(month_1_back),
            'lag_1': float(lag_1),
            'lag_2': float(lag_2),
            'lag_3': float(lag_3),
            'roll_mean': float(roll_mean),
            'month_sin': float(month_sin),
            'month_cos': float(month_cos),
            'velocity': float(velocity),
            'acceleration': float(acceleration),
            'volatility': float(volatility),
            'ewma_3': float(ewma_3),
            'expanding_mean': float(expanding_mean),
            'expanding_std': float(expanding_std),
            'expanding_min': float(expanding_min),
            'expanding_max': float(expanding_max),
            'suggested_month': forecast_month
        }
        
        response_serializer = ProductHistorySerializer(response_data)
        return Response(response_serializer.data, status=status.HTTP_200_OK)
    
    except ValueError:
        return Response(
            {'error': 'Invalid SKU format'},
            status=status.HTTP_400_BAD_REQUEST
        )
    except Exception as e:
        return Response(
            {'error': str(e)},
            status=status.HTTP_400_BAD_REQUEST
        )

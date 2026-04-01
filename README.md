# LIKWID Demand Prediction System

A full-stack machine learning application that predicts product demand using advanced feature engineering and LightGBM gradient boosting. Built with Django backend and React frontend.

## 🎯 Quick Overview

**LIKWID** is an intelligent demand forecasting system that:
- 📊 Predicts demand for **48 products (SKUs)** based on 15 months of historical data
- 🤖 Uses **LightGBM with Linear Trees** for accurate trend extrapolation
- 📈 Achieves **77% improvement** over baseline (MAE: 65.16 vs 282.87)
- 🌐 Provides a web-based interface for easy predictions
- 🔧 Offers advanced feature engineering with 15 engineered features

## ✨ Key Features

- **Advanced ML Model**: LightGBM Regressor with linear trees for better extrapolation
- **15 Engineered Features**: Cyclical encoding, kinetic features, volatility, EWMA, expanding windows
- **Dynamic Forecasting**: Forecast for any month (4-15) with automatic lag data loading
- **Real-time Computation**: All features calculated on-the-fly in the frontend
- **RESTful API**: Complete API with endpoints for predictions, product history, and health checks
- **Responsive UI**: Clean, minimalist interface with organized feature display

## 📊 Performance Metrics

| Metric | Value |
|--------|-------|
| **Model** | LightGBM with Linear Trees |
| **MAE** | 65.16 (77% improvement over baseline) |
| **wMAPE** | 10.73% (weighted mean absolute percentage error) |
| **sMAPE** | 30.58% (symmetric MAPE) |
| **Training Data** | 384 rows (13 months × 48 products) |
| **Test Data** | 96 rows (2 months × 48 products) |

## 🚀 Quick Start

### Prerequisites
- Python 3.9+
- Node.js (LTS)
- pip and npm

### Backend Setup

```bash
# Navigate to project root
cd /run/media/rajay/New Volume/Internship/LIKWID

# Start Django development server
python3 manage.py runserver 0.0.0.0:8000
```

Backend will be available at: **http://localhost:8000**

### Frontend Setup

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start Vite development server
npm run dev
```

Frontend will be available at: **http://localhost:5173**

## 📁 Project Structure

```
LIKWID/
├── likwid_backend/              # Django project
│   ├── predictor/               # ML prediction app
│   │   ├── views.py            # API endpoints
│   │   ├── serializers.py       # DRF serializers
│   │   └── urls.py             # URL routing
│   ├── settings.py             # Django configuration
│   ├── demand_model.pkl        # Trained ML model
│   └── model_metadata.pkl      # Model metadata
├── frontend/                    # React/Vite application
│   ├── src/
│   │   ├── App.jsx            # Root component
│   │   ├── PredictionForm.jsx  # Form component
│   │   ├── PredictionTable.jsx # Results display
│   │   └── api.js             # API client
│   ├── vite.config.js         # Vite configuration
│   └── package.json           # Dependencies
├── SYSTEM_SUMMARY.md          # Comprehensive technical documentation
└── README.md                  # This file
```

## 🔌 API Endpoints

### Prediction
- **POST** `/api/predict/` - Generate demand prediction
  - Requires all 15 features
  - Returns: `{sku, item_name, predicted_demand, month}`

### Products
- **GET** `/api/products/` - List all 48 products
  - Returns: `[{sku, item_name}, ...]`

### Product History
- **GET** `/api/product-history/<sku>/?forecast_month=<month>` - Get product history with computed features
  - Query param: `forecast_month` (default: 15)
  - Returns: All 15 features + 3 months of historical data

### Health Check
- **GET** `/api/health/` - Model status and metadata
  - Returns: `{status, model_loaded, total_products, features}`

**📖 [See full API documentation in SYSTEM_SUMMARY.md](SYSTEM_SUMMARY.md#13-api-response-examples)**

## 🧠 Machine Learning Model

### Features (15 Total)

**Basic Features (5)**:
- `month` - Forecast month (4-15)
- `lag_1`, `lag_2`, `lag_3` - Previous 3 months demand
- `roll_mean` - 3-month rolling average

**Advanced Features (10)**:
- **Cyclical** (2): `month_sin`, `month_cos` - Seasonal phase encoding
- **Kinetic** (2): `velocity`, `acceleration` - Demand momentum and trends
- **Volatility** (1): `volatility` - Demand erraticity (std/mean)
- **Smoothing** (1): `ewma_3` - Exponentially weighted moving average
- **Expanding Windows** (4): `expanding_mean`, `expanding_std`, `expanding_min`, `expanding_max` - Long-term baselines

### Why LightGBM with Linear Trees?

Standard tree-based models struggle with extrapolation (predicting outside training range). **Linear Trees** perform local linear regression in leaf nodes, enabling:
- ✅ Better trend extrapolation
- ✅ 77% improvement over baseline
- ✅ 67.7% improvement over basic LightGBM

**[Full model details →](SYSTEM_SUMMARY.md#62-model-details)**

## 📖 Documentation

- **[SYSTEM_SUMMARY.md](SYSTEM_SUMMARY.md)** - Complete technical documentation
  - Architecture diagrams
  - Feature engineering details
  - API response examples
  - Deployment checklist
  - Performance metrics

## 🎨 Frontend Features

### User Workflow

1. **Product Selection** - Choose from 48 products via dropdown
2. **Auto-Population** - History and features load automatically
3. **Month Selection** - Pick forecast month (4-15)
4. **Dynamic Lag Loading** - Features update based on selected month
5. **Feature Review** - See all 15 features organized in sections:
   - Kinetic & Volatility
   - Cyclical Encoding
   - Expanding Windows
6. **Prediction** - Submit and get instant forecast
7. **Results** - Display in formatted table

### Design
- **Minimalist**: White/grey/black color scheme
- **Responsive**: Single column on mobile, two columns on desktop
- **Clean**: Organized feature display with helpful labels

## 🔧 Technology Stack

### Backend
- **Framework**: Django 6.0.3
- **API**: Django REST Framework 3.17.1
- **CORS**: django-cors-headers 4.9.0
- **Language**: Python 3.9+

### Frontend
- **Framework**: React 19.2.4
- **Build Tool**: Vite 8.0.1
- **Node.js**: LTS version

### Machine Learning
- **Algorithm**: LightGBM
- **Serialization**: Pickle
- **Data Source**: Excel (.xlsx)

## 📊 Data Pipeline

```
Excel File (48 SKUs × 15 months)
    ↓
Extract & Reshape
    ↓
Feature Engineering (15 features)
    ↓
Train/Test Split (13 months / 2 months)
    ↓
LightGBM Model Training
    ↓
Serialize Models (pickle)
    ↓
Deploy in Django API
```

## 🌐 Running the System

### Terminal 1: Backend
```bash
cd /run/media/rajay/New Volume/Internship/LIKWID
python3 manage.py runserver 0.0.0.0:8000
# Runs on: http://localhost:8000
```

### Terminal 2: Frontend
```bash
cd /run/media/rajay/New Volume/Internship/LIKWID/frontend
npm run dev
# Runs on: http://localhost:5173
```

### Access Application
Open browser to: **http://localhost:5173**

The frontend automatically proxies `/api/` requests to the Django backend.

## ✅ Status

**Production Ready** ✅

All components are fully functional:
- ✅ Backend API with all endpoints
- ✅ ML Model loaded and serving predictions
- ✅ Frontend UI responsive and feature-complete
- ✅ 15 engineered features implemented
- ✅ Dynamic month-based lag loading
- ✅ Advanced metrics computation

## 🔮 Future Enhancements

- [ ] Production deployment (Gunicorn + Nginx)
- [ ] Database integration (replace pickle files)
- [ ] Batch API for multiple SKU predictions
- [ ] CSV export of forecasts
- [ ] Confidence intervals and prediction bounds
- [ ] Automated model retraining pipeline
- [ ] Advanced analytics dashboard
- [ ] Mobile app version (React Native)
- [ ] Integration with ERP/inventory systems

## 📝 System Architecture

```
┌─────────────────────────────────────────────────────┐
│  React Frontend (Port 5173)                          │
│  ├─ Product Selection                               │
│  ├─ Dynamic Month-Based Lag Loading                 │
│  ├─ All 15 Features Display                         │
│  └─ Responsive UI (Vite + Hot Reload)              │
└────────────────────┬────────────────────────────────┘
                     │ HTTP REST API
                     ↓
┌─────────────────────────────────────────────────────┐
│  Django Backend (Port 8000)                          │
│  ├─ /api/predict/ - Make predictions                │
│  ├─ /api/products/ - List products                  │
│  ├─ /api/product-history/ - Get features            │
│  └─ /api/health/ - Health check                     │
└────────────────────┬────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────┐
│  ML Model & Features                                 │
│  ├─ demand_model.pkl (LightGBM)                     │
│  ├─ 15 Engineered Features                          │
│  └─ Model Metadata                                  │
└─────────────────────────────────────────────────────┘
```

## 🤝 Contributing

For detailed technical information, refer to [SYSTEM_SUMMARY.md](SYSTEM_SUMMARY.md).

## 📮 Support

For questions or issues:
1. Check [SYSTEM_SUMMARY.md](SYSTEM_SUMMARY.md) for comprehensive documentation
2. Review API response examples in the documentation
3. Verify backend and frontend are running on correct ports

---

**Last Updated**: April 1, 2026  
**System Status**: ✅ Production Ready  
**Model Performance**: 77% improvement over baseline  
**Forecast Accuracy**: MAE = 65.16 (vs baseline 282.87)

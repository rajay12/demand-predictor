import { useState, useEffect } from 'react';
import { api } from './api';

export default function PredictionForm({ onPredictionSuccess }) {
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState({
    sku: '',
    month: 15,
    lag_1: 0,
    lag_2: 0,
    lag_3: 0,
    roll_mean: 0,
    // All 15 features
    month_sin: 0,
    month_cos: 0,
    velocity: 0,
    acceleration: 0,
    volatility: 0,
    ewma_3: 0,
    expanding_mean: 0,
    expanding_std: 0,
    expanding_min: 0,
    expanding_max: 0,
  });
  const [calculatedMetrics, setCalculatedMetrics] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState('');

  // Compute all 15 engineered features from lag values
  const computeAllFeatures = (lag1, lag2, lag3, month = 15) => {
    if (lag1 === 0 && lag2 === 0 && lag3 === 0) return null;

    // 1. Cyclical encoding (sine/cosine)
    const monthSin = Math.sin(2 * Math.PI * month / 12);
    const monthCos = Math.cos(2 * Math.PI * month / 12);
    
    // 2. Kinetic features
    const velocity = lag1 - lag2;
    const acceleration = velocity - (lag2 - lag3);
    
    // 3. Volatility (coefficient of variation)
    const values = [lag1, lag2, lag3];
    const mean = (lag1 + lag2 + lag3) / 3;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / 3;
    const stdDev = Math.sqrt(variance);
    const volatility = mean > 0 ? stdDev / mean : 0;
    
    // 4. EWMA (Exponentially Weighted Moving Average)
    const alpha = 0.4;
    const ewma3 = alpha * lag1 + (1 - alpha) * (alpha * lag2 + (1 - alpha) * lag3);
    
    // 5. Expanding window statistics
    const expandingMean = mean; // Using rolling mean as approximation
    const expandingStd = stdDev;
    const expandingMin = Math.min(lag1, lag2, lag3);
    const expandingMax = Math.max(lag1, lag2, lag3);
    
    return {
      month_sin: parseFloat(monthSin.toFixed(6)),
      month_cos: parseFloat(monthCos.toFixed(6)),
      velocity: parseFloat(velocity.toFixed(2)),
      acceleration: parseFloat(acceleration.toFixed(2)),
      volatility: parseFloat(volatility.toFixed(4)),
      ewma_3: parseFloat(ewma3.toFixed(2)),
      expanding_mean: parseFloat(expandingMean.toFixed(2)),
      expanding_std: parseFloat(expandingStd.toFixed(2)),
      expanding_min: parseFloat(expandingMin.toFixed(2)),
      expanding_max: parseFloat(expandingMax.toFixed(2)),
    };
  };

  useEffect(() => {
    // Fetch products on mount
    api
      .getProducts()
      .then((data) => {
        console.log('Products fetched:', data);
        const productList = Array.isArray(data) ? data : data.products || [];
        if (productList.length > 0) {
          setProducts(productList);
          const firstSku = String(productList[0].sku);
          setFormData((prev) => ({
            ...prev,
            sku: firstSku,
          }));
          // Load history for first product
          loadProductHistory(productList[0].sku);
        } else {
          setError('No products available');
        }
      })
      .catch((err) => {
        console.error('Error fetching products:', err);
        setError(`Failed to load products: ${err.message}`);
      });
  }, []);

  const loadProductHistory = async (sku, forecastMonth = 15) => {
    setLoadingHistory(true);
    try {
      // Pass the forecast month to get appropriate lag data
      const history = await api.getProductHistory(sku, forecastMonth);
      console.log('History data:', history);
      setHistoryData(history);
      
      const lag1 = parseFloat(history.lag_1);
      const lag2 = parseFloat(history.lag_2);
      const lag3 = parseFloat(history.lag_3);
      const month = history.suggested_month;
      
      // Compute all features
      const allFeatures = computeAllFeatures(lag1, lag2, lag3, month);
      
      // Auto-populate form with historical data and computed features
      setFormData((prev) => ({
        ...prev,
        sku: String(sku),
        month: month,
        lag_1: lag1,
        lag_2: lag2,
        lag_3: lag3,
        roll_mean: parseFloat(history.roll_mean),
        ...allFeatures,
      }));
      
      setCalculatedMetrics(allFeatures);
    } catch (err) {
      console.error('Error loading history:', err);
      setError(`Failed to load product history: ${err.message}`);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'sku') {
      const newSku = String(value);
      setFormData(prev => ({ ...prev, sku: newSku }));
      if (newSku) {
        loadProductHistory(parseInt(newSku, 10), 15); // Load history for month 15 by default
      }
    } else if (name === 'month') {
      // When month changes, re-fetch history for the new month
      const newMonth = parseInt(value) || 15;
      setFormData(prev => ({ ...prev, month: newMonth }));
      
      if (formData.sku) {
        // Re-fetch history with new forecast month
        loadProductHistory(parseInt(formData.sku, 10), newMonth);
      }
    } else {
      setFormData((prev) => {
        const updated = {
          ...prev,
          [name]: name === 'month' ? parseInt(value) || 15 : parseFloat(value) || 0,
        };
        
        // Auto-calculate rolling mean and all features from lags
        if (name === 'lag_1' || name === 'lag_2' || name === 'lag_3') {
          const lag1 = name === 'lag_1' ? parseFloat(value) || 0 : prev.lag_1;
          const lag2 = name === 'lag_2' ? parseFloat(value) || 0 : prev.lag_2;
          const lag3 = name === 'lag_3' ? parseFloat(value) || 0 : prev.lag_3;
          const month = prev.month;
          
          updated.roll_mean = (lag1 + lag2 + lag3) / 3;
          
          // Compute all features
          const allFeatures = computeAllFeatures(lag1, lag2, lag3, month);
          Object.assign(updated, allFeatures);
          setCalculatedMetrics(allFeatures);
        }
        
        return updated;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (!formData.sku) {
      setError('Please select a product');
      setLoading(false);
      return;
    }

    try {
      // Build payload with all 15 features
      const payload = {
        sku: parseInt(formData.sku, 10),
        month: parseInt(formData.month, 10),
        lag_1: parseFloat(formData.lag_1),
        lag_2: parseFloat(formData.lag_2),
        lag_3: parseFloat(formData.lag_3),
        roll_mean: parseFloat(formData.roll_mean),
        month_sin: parseFloat(formData.month_sin),
        month_cos: parseFloat(formData.month_cos),
        velocity: parseFloat(formData.velocity),
        acceleration: parseFloat(formData.acceleration),
        volatility: parseFloat(formData.volatility),
        ewma_3: parseFloat(formData.ewma_3),
        expanding_mean: parseFloat(formData.expanding_mean),
        expanding_std: parseFloat(formData.expanding_std),
        expanding_min: parseFloat(formData.expanding_min),
        expanding_max: parseFloat(formData.expanding_max),
      };
      console.log('Submitting prediction with 15 features:', payload);
      const result = await api.predictDemand(payload);
      onPredictionSuccess(result);
    } catch (err) {
      setError(`Prediction error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="prediction-form">
      <h2>Demand Prediction</h2>
      
      {error && <div className="error">{error}</div>}

      <div className="form-group">
        <label htmlFor="sku">Product (SKU)</label>
        <select
          id="sku"
          name="sku"
          value={formData.sku}
          onChange={handleChange}
          required
          disabled={loadingHistory}
        >
          <option value="">-- Select a product --</option>
          {products.map((p) => (
            <option key={p.sku} value={String(p.sku)}>
              {p.sku} - {p.item_name}
            </option>
          ))}
        </select>
      </div>

      {historyData && (
        <div className="history-section">
          <h3>Recent History</h3>
          <div className="history-display">
            {Object.keys(historyData).filter(k => k.endsWith('_consumption')).sort((a, b) => {
              const monthA = parseInt(a.split('_')[1]);
              const monthB = parseInt(b.split('_')[1]);
              return monthA - monthB;
            }).map((key, idx) => {
              const month = parseInt(key.split('_')[1]);
              return (
                <div key={idx} className="history-item">
                  <span className="history-label">Month {month}:</span>
                  <span className="history-value">{Number(historyData[key]).toFixed(2)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="form-group">
        <label htmlFor="month">Forecast Month</label>
        <input
          id="month"
          type="number"
          name="month"
          value={formData.month}
          onChange={handleChange}
          min="4"
          max="15"
          title="Month 4-15 available. Uses 3 preceding months as lag data."
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="lag_1">Lag 1 (M{formData.month - 1})</label>
          <input
            id="lag_1"
            type="number"
            name="lag_1"
            value={formData.lag_1}
            onChange={handleChange}
            step="0.01"
          />
        </div>
        <div className="form-group">
          <label htmlFor="lag_2">Lag 2 (M{formData.month - 2})</label>
          <input
            id="lag_2"
            type="number"
            name="lag_2"
            value={formData.lag_2}
            onChange={handleChange}
            step="0.01"
          />
        </div>
        <div className="form-group">
          <label htmlFor="lag_3">Lag 3 (M{formData.month - 3})</label>
          <input
            id="lag_3"
            type="number"
            name="lag_3"
            value={formData.lag_3}
            onChange={handleChange}
            step="0.01"
          />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="roll_mean">Rolling Avg (3M)</label>
        <input
          id="roll_mean"
          type="number"
          name="roll_mean"
          value={formData.roll_mean}
          onChange={() => {}}
          step="0.01"
          readOnly
        />
      </div>

      {calculatedMetrics && (
        <div className="metrics-display">
          <div className="metrics-header">Computed Features (15 Total)</div>
          
          <div className="metrics-section-title">Kinetic & Volatility</div>
          <div className="metrics-grid">
            <div className="metric">
              <span className="metric-name">Velocity</span>
              <span className="metric-val">{calculatedMetrics.velocity}</span>
            </div>
            <div className="metric">
              <span className="metric-name">Acceleration</span>
              <span className="metric-val">{calculatedMetrics.acceleration}</span>
            </div>
            <div className="metric">
              <span className="metric-name">Volatility</span>
              <span className="metric-val">{calculatedMetrics.volatility}</span>
            </div>
            <div className="metric">
              <span className="metric-name">EWMA</span>
              <span className="metric-val">{calculatedMetrics.ewma_3}</span>
            </div>
          </div>

          <div className="metrics-section-title">Cyclical Encoding</div>
          <div className="metrics-grid">
            <div className="metric">
              <span className="metric-name">Sin(Month)</span>
              <span className="metric-val">{calculatedMetrics.month_sin.toFixed(4)}</span>
            </div>
            <div className="metric">
              <span className="metric-name">Cos(Month)</span>
              <span className="metric-val">{calculatedMetrics.month_cos.toFixed(4)}</span>
            </div>
          </div>

          <div className="metrics-section-title">Expanding Windows</div>
          <div className="metrics-grid">
            <div className="metric">
              <span className="metric-name">Mean</span>
              <span className="metric-val">{calculatedMetrics.expanding_mean}</span>
            </div>
            <div className="metric">
              <span className="metric-name">Std Dev</span>
              <span className="metric-val">{calculatedMetrics.expanding_std}</span>
            </div>
            <div className="metric">
              <span className="metric-name">Min</span>
              <span className="metric-val">{calculatedMetrics.expanding_min}</span>
            </div>
            <div className="metric">
              <span className="metric-name">Max</span>
              <span className="metric-val">{calculatedMetrics.expanding_max}</span>
            </div>
          </div>
        </div>
      )}

      <button type="submit" disabled={loading || loadingHistory}>
        {loading ? 'Predicting...' : loadingHistory ? 'Loading data...' : 'Predict Demand'}
      </button>
    </form>
  );
}

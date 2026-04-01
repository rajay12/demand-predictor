const API_BASE_URL = '/api';

export const api = {
  async predictDemand(data) {
    const response = await fetch(`${API_BASE_URL}/predict/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Prediction failed');
    return response.json();
  },

  async getProducts() {
    try {
      const response = await fetch(`${API_BASE_URL}/products/`);
      if (!response.ok) throw new Error(`HTTP ${response.status}: Failed to fetch products`);
      return response.json();
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  },

  async getProductHistory(sku, forecastMonth = 15) {
    try {
      // Pass forecast month as query parameter to get appropriate lag data
      const url = `${API_BASE_URL}/product-history/${sku}/?forecast_month=${forecastMonth}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Failed to fetch history for SKU ${sku}`);
      return response.json();
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  },

  async getHealth() {
    const response = await fetch(`${API_BASE_URL}/health/`);
    if (!response.ok) throw new Error('Health check failed');
    return response.json();
  },
};

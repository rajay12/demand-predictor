import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error

# Load data
data = pd.read_excel("inv_update_120_closing.xlsx")
consumption_cols = sorted(
    [c for c in data.columns if "Consumption" in c],
    key=lambda x: int(x.split()[1])
)
print(f"Data: {data.shape[0]} products × {len(consumption_cols)} months")

# Reshape wide to long
long_df = data[["SKU", "Item Name"] + consumption_cols].melt(
    id_vars=["SKU", "Item Name"],
    value_vars=consumption_cols,
    var_name="month_col",
    value_name="demand",
)
long_df["month"] = long_df["month_col"].str.extract(r"Month\s+(\d+)").astype(int)
long_df = long_df.drop(columns=["month_col"]).sort_values(["SKU", "month"])

# Create features
for lag in [1, 2, 3]:
    long_df[f"lag_{lag}"] = long_df.groupby("SKU")["demand"].shift(lag)

long_df["roll_mean"] = (
    long_df.groupby("SKU")["demand"].rolling(3, min_periods=1).mean()
    .reset_index(level=0, drop=True)
)

# Train/test split
model_df = long_df.dropna(subset=["lag_1", "lag_2", "lag_3"])
train = model_df[model_df["month"] <= 13]
test = model_df[model_df["month"] > 13]

features = ["month", "lag_1", "lag_2", "lag_3", "roll_mean"]

# Train model
rf = RandomForestRegressor(n_estimators=200, random_state=42, n_jobs=-1)
rf.fit(train[features], train["demand"])

# Evaluate
y_pred = rf.predict(test[features])
mae = mean_absolute_error(test["demand"], y_pred)
mae_baseline = mean_absolute_error(test["demand"], test["lag_1"])
print(f"Baseline MAE: {mae_baseline:.2f}")
print(f"Model MAE: {mae:.2f}")

# Forecast next month
forecast_rows = []
for sku, grp in long_df.groupby("SKU"):
    grp = grp.sort_values("month")
    if len(grp) < 3:
        continue
    
    last_3 = grp["demand"].tail(3).values
    pred = rf.predict([[
        16,
        float(last_3[-1]),
        float(last_3[-2]),
        float(last_3[-3]),
        float(np.mean(last_3))
    ]])[0]
    
    forecast_rows.append({
        "SKU": sku,
        "Item Name": grp["Item Name"].iloc[-1],
        "predicted_demand": pred
    })

forecast = pd.DataFrame(forecast_rows).sort_values("predicted_demand", ascending=False)
forecast.to_csv("demand_forecast.csv", index=False)

print(f"\nForecast: {len(forecast)} products")
print(forecast.head(10))

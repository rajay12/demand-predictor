export default function PredictionTable({ predictions }) {
  if (predictions.length === 0) {
    return <div className="no-predictions">No predictions yet. Submit the form to get started.</div>;
  }

  return (
    <div className="predictions-container">
      <h2>Prediction Result</h2>
      <table className="predictions-table">
        <thead>
          <tr>
            <th>SKU</th>
            <th>Product Name</th>
            <th>Predicted Demand</th>
            <th>Month</th>
          </tr>
        </thead>
        <tbody>
          {predictions.map((pred, idx) => (
            <tr key={idx}>
              <td>{pred.sku}</td>
              <td>{pred.item_name}</td>
              <td className="demand-value">{pred.predicted_demand.toFixed(2)}</td>
              <td>{pred.month}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

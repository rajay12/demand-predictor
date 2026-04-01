import { useState } from 'react'
import PredictionForm from './PredictionForm'
import PredictionTable from './PredictionTable'
import './App.css'

function App() {
  const [predictions, setPredictions] = useState([])

  const handlePredictionSuccess = (result) => {
    setPredictions([result])
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Demand Predictor</h1>
      </header>
      
      <main className="app-main">
        <PredictionForm onPredictionSuccess={handlePredictionSuccess} />
        <PredictionTable predictions={predictions} />
      </main>
    </div>
  )
}

export default App

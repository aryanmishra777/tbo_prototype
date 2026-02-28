import { useState, createContext, useContext } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import TopNav from './components/TopNav'
import AgencyDashboard from './pages/AgencyDashboard'
import BookingScreen from './pages/BookingScreen'
import RiskOpsConsole from './pages/RiskOpsConsole'
import { createAgency, generatePortfolio } from './engine/RiskEngine'
import './index.css'

// ─── Global App State Context ────────────────────────────────────────────────

export const AppContext = createContext()

export function useApp() {
  return useContext(AppContext)
}

function App() {
  // The "active" agency being viewed on the Agency Dashboard
  const [agency, setAgency] = useState(() =>
    createAgency({
      name: 'Meridian Voyages',
      creditHealth: 0.55,
      identityIntegrity: 0.92,
      eOpen: 20000,
      eClosed: 10000,
      ePendingSettlement: 7500,
      totalLimit: 50000,
      activeLimit: 50000,
      v30: 85000,
      tMax: 100000,
      provingCycles: [
        { cycle: 1, status: 'settled' },
        { cycle: 2, status: 'in-progress', endsDate: 'Nov 30' },
        { cycle: 3, status: 'pending' },
      ],
    })
  )

  // Portfolio of agencies for the Risk Ops Console
  const [portfolio, setPortfolio] = useState(() => generatePortfolio(30))

  return (
    <AppContext.Provider value={{ agency, setAgency, portfolio, setPortfolio }}>
      <BrowserRouter>
        <div className="app-layout">
          <TopNav />
          <Routes>
            <Route path="/" element={<AgencyDashboard />} />
            <Route path="/booking" element={<BookingScreen />} />
            <Route path="/risk-ops" element={<RiskOpsConsole />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AppContext.Provider>
  )
}

export default App

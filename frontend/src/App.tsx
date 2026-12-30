import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

import DashboardLayout from './layouts/DashboardLayout'

const Overview = lazy(() => import('./pages/Overview'))
const PortfolioManager = lazy(() => import('./pages/PortfolioManager'))
const RiskAnalytics = lazy(() => import('./pages/RiskAnalytics'))
const Optimization = lazy(() => import('./pages/Optimization'))
const TransitionLab = lazy(() => import('./pages/TransitionLab'))
const Backtesting = lazy(() => import('./pages/Backtesting'))
const ScenarioAnalysis = lazy(() => import('./pages/ScenarioAnalysis'))
const DocumentIntelligence = lazy(() => import('./pages/DocumentIntelligence'))
const Nexus = lazy(() => import('./pages/Nexus'))

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <Suspense
              fallback={
                <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted">
                  Loading workspace...
                </div>
              }
            >
              <DashboardLayout />
            </Suspense>
          }
        >
          <Route index element={<Overview />} />
          <Route path="portfolio" element={<PortfolioManager />} />
          <Route path="risk" element={<RiskAnalytics />} />
          <Route path="optimization" element={<Optimization />} />
          <Route path="transition" element={<TransitionLab />} />
          <Route path="backtesting" element={<Backtesting />} />
          <Route path="scenarios" element={<ScenarioAnalysis />} />
          <Route path="documents" element={<DocumentIntelligence />} />
          <Route path="nexus" element={<Nexus />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
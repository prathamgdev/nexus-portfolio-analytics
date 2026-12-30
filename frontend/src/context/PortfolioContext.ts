
import { createContext, useContext } from 'react'

import type { Holding } from '../services/api'

export interface PortfolioContextType {
  holdings: Holding[]
  weights: Record<string, number>
  portfolioValue: number
  totalCostBasis: number
  unrealizedGain: number
  riskFreeRate: number

  updatePortfolio: (
    holdings: Holding[],
    riskFreeRate: number
  ) => void

  resetPortfolio: () => void
}

export const PortfolioContext =
  createContext<PortfolioContextType | undefined>(
    undefined
  )

export function usePortfolio() {

  const context = useContext(PortfolioContext)

  if (!context) {
    throw new Error(
      'usePortfolio must be used inside PortfolioProvider'
    )
  }

  return context
}

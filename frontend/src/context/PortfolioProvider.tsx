
import {
  useState,
  useEffect,
  useMemo,
} from 'react'

import type { ReactNode } from 'react'
import type { Holding } from '../services/api'

import { PortfolioContext } from './PortfolioContext'

import {
  defaultHoldings,
  defaultRiskFreeRate,
} from '../data/defaultPortfolio'

const STORAGE_KEY = 'quantshift-portfolio-v1'

interface SavedPortfolio {
  holdings: Holding[]
  riskFreeRate: number
}

function validatePortfolio(
  holdings: Holding[],
  riskFreeRate: number
) {

  if (!Array.isArray(holdings) || holdings.length === 0) {
    throw new Error('At least one holding is required.')
  }

  const tickers = new Set<string>()

  for (const holding of holdings) {

    if (
      typeof holding.ticker !== 'string' ||
      !holding.ticker.trim()
    ) {
      throw new Error('Ticker cannot be empty.')
    }

    const ticker = holding.ticker.trim().toUpperCase()

    if (tickers.has(ticker)) {
      throw new Error(`Duplicate ticker: ${ticker}`)
    }

    tickers.add(ticker)

    if (
      !Number.isFinite(holding.market_value) ||
      holding.market_value < 0
    ) {
      throw new Error('Invalid market value.')
    }

    if (
      !Number.isFinite(holding.cost_basis) ||
      holding.cost_basis < 0
    ) {
      throw new Error('Invalid cost basis.')
    }

    if (
      !Number.isInteger(holding.holding_days) ||
      holding.holding_days < 0
    ) {
      throw new Error('Invalid holding period.')
    }
  }

  const total = holdings.reduce(
    (sum, holding) => sum + holding.market_value,
    0
  )

  if (!Number.isFinite(total) || total <= 0) {
    throw new Error('Portfolio value must be positive.')
  }

  if (
    !Number.isFinite(riskFreeRate) ||
    riskFreeRate < 0 ||
    riskFreeRate > 1
  ) {
    throw new Error('Invalid risk-free rate.')
  }
}

function loadPortfolio(): SavedPortfolio {

  try {

    const saved = localStorage.getItem(STORAGE_KEY)

    if (saved) {

      const parsed: SavedPortfolio = JSON.parse(saved)

      validatePortfolio(
        parsed.holdings,
        parsed.riskFreeRate
      )

      return parsed
    }

  } catch {

    console.warn(
      'Saved portfolio unavailable. Loading demo portfolio.'
    )

  }

  return {
    holdings: defaultHoldings,
    riskFreeRate: defaultRiskFreeRate,
  }
}

export default function PortfolioProvider({
  children,
}: {
  children: ReactNode
}) {

  const [portfolio, setPortfolio] =
    useState<SavedPortfolio>(loadPortfolio)

  const { holdings, riskFreeRate } = portfolio

  useEffect(() => {

    try {

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(portfolio)
      )

    } catch {

      console.warn('Unable to save portfolio locally.')

    }

  }, [portfolio])

  const portfolioValue = useMemo(
    () =>
      holdings.reduce(
        (sum, holding) => sum + holding.market_value,
        0
      ),
    [holdings]
  )

  const totalCostBasis = useMemo(
    () =>
      holdings.reduce(
        (sum, holding) => sum + holding.cost_basis,
        0
      ),
    [holdings]
  )

  const unrealizedGain =
    portfolioValue - totalCostBasis

  const weights = useMemo(() => {

    if (portfolioValue <= 0) {
      return {}
    }

    return Object.fromEntries(
      holdings.map((holding) => [
        holding.ticker,
        holding.market_value / portfolioValue,
      ])
    )

  }, [holdings, portfolioValue])

  const updatePortfolio = (
    newHoldings: Holding[],
    newRiskFreeRate: number
  ) => {

    const normalizedHoldings = newHoldings.map(
      (holding) => ({
        ...holding,
        ticker: holding.ticker.trim().toUpperCase(),
      })
    )

    validatePortfolio(
      normalizedHoldings,
      newRiskFreeRate
    )

    setPortfolio({
      holdings: normalizedHoldings,
      riskFreeRate: newRiskFreeRate,
    })
  }

  const resetPortfolio = () => {

    setPortfolio({
      holdings: defaultHoldings,
      riskFreeRate: defaultRiskFreeRate,
    })

  }

  return (

    <PortfolioContext.Provider
      value={{
        holdings,
        weights,
        portfolioValue,
        totalCostBasis,
        unrealizedGain,
        riskFreeRate,
        updatePortfolio,
        resetPortfolio,
      }}
    >

      {children}

    </PortfolioContext.Provider>

  )
}

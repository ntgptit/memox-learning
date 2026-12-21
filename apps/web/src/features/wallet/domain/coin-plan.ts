export interface AdminCoinPlan {
  id: string
  code: string
  name: string
  priceCoins: number
  durationDays: number | null
  isActive: boolean
  sortOrder: number
  purchaseCount: number
  updatedAt: string
}

export interface CoinPlanInput {
  id: string | null
  code: string
  name: string
  priceCoins: number
  durationDays: number | null
  isActive: boolean
  sortOrder: number
}

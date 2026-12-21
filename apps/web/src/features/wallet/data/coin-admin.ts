import type { SupabaseClient } from '@supabase/supabase-js'

import type { AdminCoinPlan, CoinPlanInput } from '../domain/coin-plan'

export type { AdminCoinPlan, CoinPlanInput } from '../domain/coin-plan'

export const COIN_TRANSACTION_PAGE_SIZE = 50

export interface AdminWallet {
  balance: number
  premiumUntil: string | null
  isLifetime: boolean
  isPremium: boolean
}

export type CoinTransactionKind = 'admin_credit' | 'admin_debit' | 'plan_purchase'

export interface AdminCoinTransaction {
  id: number
  kind: CoinTransactionKind
  delta: number
  balanceAfter: number
  reason: string | null
  durationDays: number | null
  actorEmail: string | null
  createdAt: string
}

interface WalletRecord {
  balance: number | string
  premium_until: string | null
  is_lifetime: boolean
  is_premium: boolean
}

interface TransactionRecord {
  id: number | string
  kind: CoinTransactionKind
  delta: number | string
  balance_after: number | string
  reason: string | null
  duration_days: number | null
  actor_email: string | null
  created_at: string
}

interface PlanRecord {
  id: string
  code: string
  name: string
  price_coins: number | string
  duration_days: number | null
  is_active: boolean
  sort_order: number | string
  purchase_count: number | string
  updated_at: string
}

const EMPTY_WALLET: AdminWallet = { balance: 0, premiumUntil: null, isLifetime: false, isPremium: false }

export async function getUserWallet(client: SupabaseClient, userId: string): Promise<AdminWallet> {
  const { data, error } = await client.rpc('fc_wallet_get_user_wallet', { p_user: userId })
  if (error) throw error
  return walletFrom(data)
}

export async function listCoinTransactions(client: SupabaseClient, userId: string, offset: number): Promise<AdminCoinTransaction[]> {
  const { data, error } = await client.rpc('fc_wallet_list_coin_transactions', { p_user: userId, p_limit: COIN_TRANSACTION_PAGE_SIZE, p_offset: offset })
  if (error) throw error
  return (data as TransactionRecord[]).map((record) => ({
    id: Number(record.id),
    kind: record.kind,
    delta: Number(record.delta),
    balanceAfter: Number(record.balance_after),
    reason: record.reason,
    durationDays: record.duration_days,
    actorEmail: record.actor_email,
    createdAt: record.created_at,
  }))
}

export async function adjustCoins(client: SupabaseClient, adjustment: { userId: string; delta: number; reason: string; requestId: string }): Promise<number> {
  const { data, error } = await client.rpc('fc_wallet_adjust_coins', {
    p_user: adjustment.userId,
    p_delta: adjustment.delta,
    p_reason: adjustment.reason,
    p_request_id: adjustment.requestId,
  })
  if (error) throw error
  return Number(data)
}

export async function listCoinPlans(client: SupabaseClient): Promise<AdminCoinPlan[]> {
  const { data, error } = await client.rpc('fc_wallet_list_coin_plans_admin')
  if (error) throw error
  return (data as PlanRecord[]).map((record) => ({
    id: record.id,
    code: record.code,
    name: record.name,
    priceCoins: Number(record.price_coins),
    durationDays: record.duration_days,
    isActive: record.is_active,
    sortOrder: Number(record.sort_order),
    purchaseCount: Number(record.purchase_count),
    updatedAt: record.updated_at,
  }))
}

export async function saveCoinPlan(client: SupabaseClient, plan: CoinPlanInput): Promise<string> {
  const { data, error } = await client.rpc('fc_wallet_save_coin_plan', {
    p_id: plan.id,
    p_code: plan.code,
    p_name: plan.name,
    p_price_coins: plan.priceCoins,
    p_duration_days: plan.durationDays,
    p_is_active: plan.isActive,
    p_sort_order: plan.sortOrder,
  })
  if (error) throw error
  return data as string
}

export async function deleteCoinPlan(client: SupabaseClient, planId: string): Promise<void> {
  const { error } = await client.rpc('fc_wallet_delete_coin_plan', { p_plan: planId })
  if (error) throw error
}

function walletFrom(data: unknown): AdminWallet {
  const [record] = data as WalletRecord[]
  if (record === undefined) return EMPTY_WALLET
  return { balance: Number(record.balance), premiumUntil: record.premium_until, isLifetime: record.is_lifetime, isPremium: record.is_premium }
}

export async function grantPremium(client: SupabaseClient, grant: { userId: string; days: number | null; lifetime: boolean; reason: string; requestId: string }): Promise<AdminWallet> {
  const { data, error } = await client.rpc('fc_wallet_grant_premium', {
    p_user: grant.userId,
    p_days: grant.days,
    p_lifetime: grant.lifetime,
    p_reason: grant.reason,
    p_request_id: grant.requestId,
  })
  if (error) throw error
  return walletFrom(data)
}

export async function revokePremium(client: SupabaseClient, revoke: { userId: string; reason: string; requestId: string }): Promise<AdminWallet> {
  const { data, error } = await client.rpc('fc_wallet_revoke_premium', { p_user: revoke.userId, p_reason: revoke.reason, p_request_id: revoke.requestId })
  if (error) throw error
  return walletFrom(data)
}

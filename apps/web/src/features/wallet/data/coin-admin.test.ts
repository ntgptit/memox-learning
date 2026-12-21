import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { adjustCoins, COIN_TRANSACTION_PAGE_SIZE, deleteCoinPlan, getUserWallet, grantPremium, listCoinPlans, listCoinTransactions, revokePremium, saveCoinPlan } from './coin-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('getUserWallet', () => {
  it('maps the record, numbers as numbers', async () => {
    const client = clientReturning({ data: [{ balance: '450', premium_until: '2026-12-18T00:00:00Z', is_lifetime: false, is_premium: true }], error: null })
    await expect(getUserWallet(client, 'u1')).resolves.toEqual({ balance: 450, premiumUntil: '2026-12-18T00:00:00Z', isLifetime: false, isPremium: true })
    expect(client.rpc).toHaveBeenCalledWith('fc_wallet_get_user_wallet', { p_user: 'u1' })
  })

  it('reads an empty answer as an empty wallet', async () => {
    await expect(getUserWallet(clientReturning({ data: [], error: null }), 'u1')).resolves.toEqual({ balance: 0, premiumUntil: null, isLifetime: false, isPremium: false })
  })
})

describe('listCoinTransactions', () => {
  it('asks for one page and maps the rows', async () => {
    const client = clientReturning({
      data: [{ id: '7', kind: 'admin_debit', delta: -50, balance_after: '450', reason: 'Nạp nhầm', duration_days: null, actor_email: 'super@example.com', created_at: '2026-11-18T00:00:00Z' }],
      error: null,
    })
    const rows = await listCoinTransactions(client, 'u1', 50)
    expect(client.rpc).toHaveBeenCalledWith('fc_wallet_list_coin_transactions', { p_user: 'u1', p_limit: COIN_TRANSACTION_PAGE_SIZE, p_offset: 50 })
    expect(rows).toEqual([{ id: 7, kind: 'admin_debit', delta: -50, balanceAfter: 450, reason: 'Nạp nhầm', durationDays: null, actorEmail: 'super@example.com', createdAt: '2026-11-18T00:00:00Z' }])
  })
})

describe('adjustCoins', () => {
  it('sends the request id and resolves to the new balance', async () => {
    const client = clientReturning({ data: 450, error: null })
    await expect(adjustCoins(client, { userId: 'u1', delta: -50, reason: 'Nạp nhầm', requestId: 'req-1' })).resolves.toBe(450)
    expect(client.rpc).toHaveBeenCalledWith('fc_wallet_adjust_coins', { p_user: 'u1', p_delta: -50, p_reason: 'Nạp nhầm', p_request_id: 'req-1' })
  })

  it('throws what the server refused with', async () => {
    const refusal = { code: '23514', message: 'the balance cannot go below zero' }
    await expect(adjustCoins(clientReturning({ data: null, error: refusal }), { userId: 'u1', delta: -5, reason: 'x', requestId: 'r' })).rejects.toBe(refusal)
  })
})

describe('plans', () => {
  it('lists plans with the purchase count', async () => {
    const client = clientReturning({
      data: [{ id: 'p1', code: 'premium_30d', name: 'Premium 30 days', price_coins: 100, duration_days: 30, is_active: true, sort_order: 10, purchase_count: '3', updated_at: '2026-11-18T00:00:00Z' }],
      error: null,
    })
    await expect(listCoinPlans(client)).resolves.toEqual([
      { id: 'p1', code: 'premium_30d', name: 'Premium 30 days', priceCoins: 100, durationDays: 30, isActive: true, sortOrder: 10, purchaseCount: 3, updatedAt: '2026-11-18T00:00:00Z' },
    ])
  })

  it('saves with the RPC parameter names and resolves to the id', async () => {
    const client = clientReturning({ data: 'p9', error: null })
    const id = await saveCoinPlan(client, { id: null, code: 'premium_7d', name: 'Premium 7 days', priceCoins: 30, durationDays: 7, isActive: true, sortOrder: 5 })
    expect(id).toBe('p9')
    expect(client.rpc).toHaveBeenCalledWith('fc_wallet_save_coin_plan', { p_id: null, p_code: 'premium_7d', p_name: 'Premium 7 days', p_price_coins: 30, p_duration_days: 7, p_is_active: true, p_sort_order: 5 })
  })

  it('deletes a plan by id and throws the refusal (23503: it has purchases)', async () => {
    const client = clientReturning({ data: null, error: null })
    await deleteCoinPlan(client, 'p9')
    expect(client.rpc).toHaveBeenCalledWith('fc_wallet_delete_coin_plan', { p_plan: 'p9' })
    await expect(deleteCoinPlan(clientReturning({ data: null, error: { code: '23503' } }), 'p1')).rejects.toMatchObject({ code: '23503' })
  })
})

describe('Premium grant and revoke (COIN-60..63)', () => {
  const after = [{ balance: 40, premium_until: '2027-01-11T10:00:00Z', is_lifetime: false, is_premium: true }]

  it('grants days or lifetime with the RPC parameter names and maps the state after', async () => {
    const client = clientReturning({ data: after, error: null })
    await expect(grantPremium(client, { userId: 'u1', days: 30, lifetime: false, reason: 'Bù lỗi', requestId: 'r1' })).resolves.toEqual({ balance: 40, premiumUntil: '2027-01-11T10:00:00Z', isLifetime: false, isPremium: true })
    expect(client.rpc).toHaveBeenCalledWith('fc_wallet_grant_premium', { p_user: 'u1', p_days: 30, p_lifetime: false, p_reason: 'Bù lỗi', p_request_id: 'r1' })
    await grantPremium(client, { userId: 'u1', days: null, lifetime: true, reason: 'Đối tác', requestId: 'r2' })
    expect(client.rpc).toHaveBeenCalledWith('fc_wallet_grant_premium', { p_user: 'u1', p_days: null, p_lifetime: true, p_reason: 'Đối tác', p_request_id: 'r2' })
  })

  it('revokes with the reason and request id, and throws the refusal', async () => {
    const client = clientReturning({ data: [{ ...after[0], premium_until: '2026-12-12T10:00:00Z', is_premium: false }], error: null })
    await expect(revokePremium(client, { userId: 'u1', reason: 'Lạm dụng', requestId: 'r3' })).resolves.toMatchObject({ isPremium: false })
    expect(client.rpc).toHaveBeenCalledWith('fc_wallet_revoke_premium', { p_user: 'u1', p_reason: 'Lạm dụng', p_request_id: 'r3' })
    await expect(revokePremium(clientReturning({ data: null, error: { code: '23514' } }), { userId: 'u1', reason: 'x', requestId: 'r4' })).rejects.toMatchObject({ code: '23514' })
  })
})

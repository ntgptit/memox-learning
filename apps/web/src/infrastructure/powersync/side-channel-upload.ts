import type { SupabaseClient } from '@supabase/supabase-js'

import { isRetryableLogError, type ReminderReceiptArguments } from './upload-plan'

export interface SideChannelRows {
  logRows: Record<string, unknown>[]
  noteMarks: Record<string, unknown>[]
  supportMarks: Record<string, unknown>[]
  reminderReceipts: ReminderReceiptArguments[]
}

export function emptySideChannelRows(): SideChannelRows {
  return { logRows: [], noteMarks: [], supportMarks: [], reminderReceipts: [] }
}

function chunks<T>(rows: T[], size: number): T[][] {
  const result: T[][] = []
  for (let start = 0; start < rows.length; start += size) result.push(rows.slice(start, start + size))
  return result
}

async function callEach(supabase: SupabaseClient, name: string, calls: Record<string, unknown>[], dropped: string): Promise<void> {
  for (const args of calls) {
    const { error } = await supabase.rpc(name, args)
    if (error === null) continue
    if (isRetryableLogError(error.code)) throw error
    console.error(`PowerSync dropped ${dropped}`, { code: error.code, message: error.message })
  }
}

export async function submitSideChannelRows(supabase: SupabaseClient, rows: SideChannelRows): Promise<void> {
  await callEach(supabase, 'fc_admin_submit_client_logs', chunks(rows.logRows, 100).map((entries) => ({ entries })), 'a batch of device logs')
  await callEach(supabase, 'fc_notifications_apply_marks', chunks(rows.noteMarks, 500).map((p_marks) => ({ p_marks })), 'a batch of notification marks')
  await callEach(supabase, 'fc_support_apply_marks', chunks(rows.supportMarks, 100).map((p_marks) => ({ p_marks })), 'a batch of support marks')
  await callEach(supabase, 'fc_srs_record_reminder_receipt', rows.reminderReceipts.map((receipt) => ({ ...receipt })), 'a review reminder receipt')
}

'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { BlockedDate, StaffBlockedDate } from '@/types'

export async function listBlockedDates(): Promise<BlockedDate[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('blocked_dates')
    .select('*')
    .order('blocked_date', { ascending: true })
  if (error) return []
  return data as BlockedDate[]
}

interface ActionResult {
  success: boolean
  error?: string
}

function revalidateAgenda() {
  revalidatePath('/admin/dashboard/agenda')
  revalidatePath('/admin/dashboard')
  revalidatePath('/reservar')
}

// ── Bloqueo por peluquera (migración 13). Tolerante si la tabla aún no existe. ──
export async function listStaffBlockedDates(): Promise<StaffBlockedDate[]> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('staff_blocked_dates')
      .select('*')
      .order('blocked_date', { ascending: true })
    if (error || !data) return []
    return data as StaffBlockedDate[]
  } catch {
    return []
  }
}

export async function blockStaffDate(staffId: string, date: string, reason?: string): Promise<ActionResult> {
  if (!staffId || !date) return { success: false, error: 'Falta la peluquera o la fecha.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('staff_blocked_dates')
    .insert({ staff_id: staffId, blocked_date: date, reason: reason ?? null })
  if (error) return { success: false, error: 'No se pudo bloquear (¿ya estaba bloqueado ese día?).' }
  revalidateAgenda()
  return { success: true }
}

export async function unblockStaffDate(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { error } = await supabase.from('staff_blocked_dates').delete().eq('id', id)
  if (error) return { success: false, error: error.message }
  revalidateAgenda()
  return { success: true }
}

export async function blockDate(date: string, reason?: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('blocked_dates')
    .insert({ blocked_date: date, reason: reason ?? null })
  if (error) return { success: false, error: 'No se pudo bloquear la fecha (¿ya estaba bloqueada?).' }
  revalidatePath('/admin/dashboard/agenda')
  return { success: true }
}

export async function unblockDate(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { error } = await supabase.from('blocked_dates').delete().eq('id', id)
  if (error) return { success: false, error: error.message }
  revalidatePath('/admin/dashboard/agenda')
  return { success: true }
}

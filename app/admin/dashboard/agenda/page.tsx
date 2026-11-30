import { listAppointmentsForRange } from '@/actions/appointments'
import { listBlockedDates, listStaffBlockedDates } from '@/actions/agenda'
import { getActiveStaff, getCurrentStaff } from '@/actions/staff'
import { todayInShopTz } from '@/lib/date'
import AgendaManager from '@/components/admin/AgendaManager'

export const dynamic = 'force-dynamic'

export default async function AgendaPage() {
  const today = todayInShopTz()
  const to = new Date()
  to.setDate(to.getDate() + 45)
  const toStr = to.toISOString().slice(0, 10)

  const [appointments, blockedDates, staff, staffBlocked, current] = await Promise.all([
    listAppointmentsForRange(today, toStr),
    listBlockedDates(),
    getActiveStaff(),
    listStaffBlockedDates(),
    getCurrentStaff(),
  ])

  return (
    <div>
      <h1 className="text-2xl font-black tracking-tight mb-8">Agenda</h1>
      <AgendaManager
        initialAppointments={appointments}
        initialBlockedDates={blockedDates}
        staff={staff}
        initialStaffBlocked={staffBlocked}
        currentStaffId={current?.id ?? null}
        currentRole={current?.role ?? null}
      />
    </div>
  )
}

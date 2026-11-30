'use client'

import { useEffect, useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Scissors, Droplets, Sparkles, Layers, Clock, ChevronRight, ChevronLeft, Check,
  Loader2, User, Phone, Calendar, Dog, PawPrint,
} from 'lucide-react'
import MiniCalendar from './MiniCalendar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { SIZES, isMorningOnly, type SizeCategory } from '@/lib/constants/sizes'
import { ADDONS, COAT_CONDITIONS, type AddonId, type CoatCondition } from '@/lib/constants/addons'
import { BREEDS, OTHER_BREED_OPTION } from '@/lib/constants/breeds'
import { estimateTotal } from '@/lib/pricing'
import { formatCLP } from '@/lib/date'
import { getAvailableSlotsAction, getBlockedDatesAction, createBooking } from '@/actions/booking'
import { StaffAvatar } from '@/components/StaffAvatar'
import type { Service, PublicStaff } from '@/types'
import type { PriceMap } from '@/actions/catalog'

interface Props {
  services: Service[]
  prices: PriceMap
  staff: PublicStaff[]
}

type Step = 'service' | 'size' | 'staff' | 'datetime' | 'extras' | 'details' | 'success'

const ALL_STEPS: { key: Step; label: string }[] = [
  { key: 'service', label: 'Servicio' },
  { key: 'size', label: 'Tamaño' },
  { key: 'staff', label: 'Quién' },
  { key: 'datetime', label: 'Fecha' },
  { key: 'extras', label: 'Extras' },
  { key: 'details', label: 'Datos' },
]

const SERVICE_ICONS: Record<string, typeof Scissors> = { bano_mantencion: Droplets, servicio_completo: Scissors, bano_comercial: Sparkles, deslanado: Layers }
function serviceIcon(id: string) {
  return SERVICE_ICONS[id] ?? Scissors
}

const detailsSchema = z.object({
  petName: z.string().min(1, 'Ingresa el nombre de tu mascota'),
  breedChoice: z.string().min(1, 'Selecciona una raza'),
  breedOther: z.string().optional(),
  ownerName: z.string().min(2, 'Ingresa tu nombre completo'),
  ownerPhone: z
    .string()
    .min(8, 'Teléfono inválido')
    .regex(/^[0-9+\s()-]+$/, 'El teléfono solo puede contener números'),
}).refine(
  (data) => data.breedChoice !== OTHER_BREED_OPTION || !!data.breedOther?.trim(),
  { message: 'Escribe la raza de tu mascota', path: ['breedOther'] }
)
type DetailsForm = z.infer<typeof detailsSchema>

function StepBar({ current, steps }: { current: Step; steps: { key: Step; label: string }[] }) {
  const idx = steps.findIndex((s) => s.key === current)
  if (idx === -1) return null
  return (
    <div className="flex items-center gap-0 mb-8">
      {steps.map((s, i) => {
        const done = i < idx
        const active = i === idx
        return (
          <div key={s.key} className="flex items-center flex-1 last:flex-none">
            <div className={`flex items-center gap-1.5 ${active ? 'text-primary' : done ? 'text-primary/70' : 'text-muted-foreground'}`}>
              <div className={`size-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${active ? 'bg-primary text-primary-foreground' : done ? 'bg-primary/20 text-primary' : 'bg-secondary text-muted-foreground'}`}>
                {done ? <Check className="size-3" /> : i + 1}
              </div>
              <span className="text-xs font-medium hidden sm:block">{s.label}</span>
            </div>
            {i < steps.length - 1 && <div className={`flex-1 h-px mx-2 ${i < idx ? 'bg-primary/40' : 'bg-border'}`} />}
          </div>
        )
      })}
    </div>
  )
}

export default function BookingWizard({ services, prices, staff }: Props) {
  const hasStaff = staff.length > 0
  const steps = ALL_STEPS.filter((s) => s.key !== 'staff' || hasStaff)
  const [step, setStep] = useState<Step>('service')
  const [service, setService] = useState<string | null>(null)
  const [size, setSize] = useState<SizeCategory | null>(null)
  const [staffId, setStaffId] = useState<string | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [blockedDates, setBlockedDates] = useState<string[]>([])
  const [slots, setSlots] = useState<string[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [addons, setAddons] = useState<AddonId[]>([])
  const [coatCondition, setCoatCondition] = useState<CoatCondition | null>(null)
  const [appointmentId, setAppointmentId] = useState<string | null>(null)
  const [savedOwner, setSavedOwner] = useState<{ name: string; phone: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const [serverError, setServerError] = useState<string | null>(null)

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<DetailsForm>({
    resolver: zodResolver(detailsSchema),
  })
  const breedChoice = watch('breedChoice')

  useEffect(() => {
    getBlockedDatesAction().then(setBlockedDates)
  }, [])

  function selectService(s: string) {
    setService(s)
    setStep('size')
  }

  function selectSize(s: SizeCategory) {
    setSize(s)
    setStaffId(null)
    setDate(null)
    setTime(null)
    setSlots([])
    setStep(hasStaff ? 'staff' : 'datetime')
  }

  function selectStaff(id: string) {
    setStaffId(id)
    setDate(null)
    setTime(null)
    setSlots([])
    setStep('datetime')
  }

  async function selectDate(d: string) {
    if (!size) return
    setDate(d)
    setTime(null)
    setLoadingSlots(true)
    const available = await getAvailableSlotsAction(d, size, staffId)
    setSlots(available)
    setLoadingSlots(false)
  }

  function toggleAddon(id: AddonId) {
    setAddons((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]))
  }

  function formatDate(dateStr: string) {
    const [y, m, d] = dateStr.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })
  }

  async function onSubmit(data: DetailsForm) {
    if (!service || !size || !date || !time) return
    setServerError(null)
    const breed = data.breedChoice === OTHER_BREED_OPTION ? data.breedOther!.trim() : data.breedChoice

    startTransition(async () => {
      const result = await createBooking({
        service,
        sizeCategory: size,
        addons,
        coatCondition,
        date,
        time,
        petName: data.petName.trim(),
        petBreed: breed,
        ownerName: data.ownerName.trim(),
        ownerPhone: data.ownerPhone.trim(),
        staffId,
      })
      if (result.success) {
        setAppointmentId(result.appointmentId ?? null)
        setSavedOwner({ name: data.ownerName.trim(), phone: data.ownerPhone.trim() })
        setStep('success')
      } else {
        setServerError(result.error ?? 'Error desconocido')
      }
    })
  }

  const selectedServiceObj = services.find((s) => s.id === service)
  const selectedSizeObj = SIZES.find((s) => s.id === size)
  const selectedStaffObj = staff.find((s) => s.id === staffId)

  if (step === 'success') {
    return (
      <div className="text-center py-12 animate-fade-in">
        <div className="size-20 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center mx-auto mb-6">
          <Check className="size-10 text-primary" />
        </div>
        <h2 className="text-2xl font-bold mb-2">¡Reserva confirmada!</h2>
        <p className="text-muted-foreground mb-8">Te esperamos con tu peludo en la hora agendada.</p>

        <div className="max-w-sm mx-auto bg-card border border-border rounded-2xl p-6 text-left space-y-3 mb-8">
          <div className="flex items-center gap-3">
            <PawPrint className="size-4 text-primary shrink-0" />
            <span className="text-sm"><span className="text-muted-foreground">Servicio:</span> <strong>{selectedServiceObj?.name}</strong></span>
          </div>
          <div className="flex items-center gap-3">
            <Dog className="size-4 text-primary shrink-0" />
            <span className="text-sm"><span className="text-muted-foreground">Tamaño:</span> <strong>{selectedSizeObj?.label}</strong></span>
          </div>
          {selectedStaffObj && (
            <div className="flex items-center gap-3">
              <User className="size-4 text-primary shrink-0" />
              <span className="text-sm"><span className="text-muted-foreground">Te atiende:</span> <strong>{selectedStaffObj.name}</strong></span>
            </div>
          )}
          <div className="flex items-center gap-3">
            <Calendar className="size-4 text-primary shrink-0" />
            <span className="text-sm"><span className="text-muted-foreground">Fecha:</span> <strong className="first-letter:uppercase">{date ? formatDate(date) : ''}</strong></span>
          </div>
          <div className="flex items-center gap-3">
            <Clock className="size-4 text-primary shrink-0" />
            <span className="text-sm"><span className="text-muted-foreground">Hora:</span> <strong>{time}</strong></span>
          </div>
        </div>

        {savedOwner && (
          <p className="text-sm text-muted-foreground mb-4">
            ¿Vienes con más de un perro? Agenda cada uno por separado — así cada peludo queda con su hora.
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {savedOwner && (
            <Button
              onClick={() => {
                setService(null)
                setSize(null)
                setStaffId(null)
                setDate(null)
                setTime(null)
                setAddons([])
                setCoatCondition(null)
                setAppointmentId(null)
                reset({ petName: '', breedChoice: '', breedOther: '', ownerName: savedOwner.name, ownerPhone: savedOwner.phone })
                setStep('service')
              }}
            >
              <PawPrint className="size-4" /> Agendar otro perro
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              setStep('service')
              setService(null)
              setSize(null)
              setStaffId(null)
              setDate(null)
              setTime(null)
              setAddons([])
              setCoatCondition(null)
              setAppointmentId(null)
              setSavedOwner(null)
              reset({ petName: '', breedChoice: '', breedOther: '', ownerName: '', ownerPhone: '' })
            }}
          >
            Nueva reserva (otro dueño)
          </Button>
        </div>
        {appointmentId && <p className="text-xs text-muted-foreground mt-4">ID: {appointmentId.slice(0, 8).toUpperCase()}</p>}
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      <StepBar current={step} steps={steps} />

      {/* Paso 1: Servicio */}
      {step === 'service' && (
        <div>
          <h2 className="text-3xl font-black mb-1">¿Qué servicio necesita tu peludo?</h2>
          <p className="text-lg text-muted-foreground mb-6">Elige un servicio</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {services.map((s) => {
              const Icon = serviceIcon(s.id)
              return (
                <button
                  key={s.id}
                  onClick={() => selectService(s.id)}
                  className="text-left p-5 rounded-2xl border-2 border-border bg-card hover:border-primary/60 active:border-primary transition-all"
                >
                  <div className="p-3 rounded-xl bg-primary/10 inline-flex mb-4">
                    <Icon className="size-6 text-primary" />
                  </div>
                  <p className="font-black text-lg mb-1 leading-tight">{s.name}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{s.description}</p>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Paso 2: Tamaño */}
      {step === 'size' && (
        <div>
          <button onClick={() => setStep('service')} className="flex items-center gap-1 text-base text-muted-foreground hover:text-foreground mb-4 transition-colors">
            <ChevronLeft className="size-5" /> Volver
          </button>
          <h2 className="text-3xl font-black mb-1">¿Qué tamaño tiene tu perro?</h2>
          <p className="text-lg text-muted-foreground mb-6">Perros grandes y extra grandes solo se agendan durante la mañana</p>
          <div className="grid grid-cols-2 gap-4">
            {SIZES.map((s) => (
              <button
                key={s.id}
                onClick={() => selectSize(s.id)}
                className="text-center p-5 rounded-2xl border-2 border-border bg-card hover:border-primary/60 active:border-primary transition-all"
              >
                <Dog className="size-8 text-primary mx-auto mb-3" />
                <p className="font-black text-lg mb-1">{s.label}</p>
                <p className="text-sm text-muted-foreground">{s.weightRange}</p>
                <p className="text-lg font-black text-primary mt-2">{formatCLP(s.price)}</p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-foreground">Valor referencial</p>
                {isMorningOnly(s.id) && (
                  <p className="text-xs text-primary mt-1 font-bold uppercase tracking-wide">Solo en la mañana</p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Paso 3: ¿Con quién? */}
      {step === 'staff' && (
        <div>
          <button onClick={() => setStep('size')} className="flex items-center gap-1 text-base text-muted-foreground hover:text-foreground mb-4 transition-colors">
            <ChevronLeft className="size-5" /> Volver
          </button>
          <h2 className="text-3xl font-black mb-1">¿Con quién quieres atenderte?</h2>
          <p className="text-lg text-muted-foreground mb-6">Elige a la persona que atenderá a tu peludo</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {staff.map((m) => (
              <button
                key={m.id}
                onClick={() => selectStaff(m.id)}
                className="flex flex-col items-center text-center p-6 rounded-2xl border-2 border-border bg-card hover:border-primary/60 active:border-primary transition-all"
              >
                <StaffAvatar name={m.name} photoUrl={m.photo_url} size={96} />
                <p className="font-black text-lg mt-4">{m.name}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Paso 4: Fecha y hora */}
      {step === 'datetime' && (
        <div>
          <button onClick={() => setStep(hasStaff ? 'staff' : 'size')} className="flex items-center gap-1 text-base text-muted-foreground hover:text-foreground mb-4 transition-colors">
            <ChevronLeft className="size-4" /> Volver
          </button>
          <div className="flex items-center gap-2 flex-wrap mb-5 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5 bg-secondary/60 rounded-lg px-3 py-1.5">
              <PawPrint className="size-3.5 text-primary" /> {selectedServiceObj?.name}
            </span>
            <span className="flex items-center gap-1.5 bg-secondary/60 rounded-lg px-3 py-1.5">
              <Dog className="size-3.5 text-primary" /> {selectedSizeObj?.label}
            </span>
            {selectedStaffObj && (
              <span className="flex items-center gap-1.5 bg-secondary/60 rounded-lg px-3 py-1.5">
                <User className="size-3.5 text-primary" /> {selectedStaffObj.name}
              </span>
            )}
          </div>
          <h2 className="text-3xl font-black mb-1">¿Cuándo te gustaría venir?</h2>
          <p className="text-lg text-muted-foreground mb-6">
            {size && isMorningOnly(size)
              ? 'Perros de este tamaño solo se agendan durante la mañana'
              : 'Elige fecha y horario disponible'}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <p className="text-base font-semibold mb-3">Selecciona una fecha</p>
              <MiniCalendar blockedDates={blockedDates} selected={date} onSelect={selectDate} />
            </div>
            <div>
              <p className="text-base font-semibold mb-3">
                {date ? `Horarios para ${formatDate(date)}` : 'Primero elige una fecha'}
              </p>
              {loadingSlots && (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="size-6 text-primary animate-spin" />
                </div>
              )}
              {!loadingSlots && date && slots.length === 0 && (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No hay horarios disponibles para este día.
                </div>
              )}
              {!loadingSlots && slots.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5">
                  {slots.map((slot) => (
                    <button
                      key={slot}
                      onClick={() => setTime(slot)}
                      className={`py-3.5 rounded-xl text-lg font-bold border-2 transition-all ${time === slot ? 'bg-primary text-primary-foreground border-primary' : 'border-border bg-secondary hover:border-primary/50'}`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {date && time && (
            <div className="mt-8 flex justify-end">
              <Button size="lg" onClick={() => setStep('extras')}>
                Continuar <ChevronRight className="size-5" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Paso 4: Extras (opcional) */}
      {step === 'extras' && (
        <div>
          <button onClick={() => setStep('datetime')} className="flex items-center gap-1 text-base text-muted-foreground hover:text-foreground mb-4 transition-colors">
            <ChevronLeft className="size-4" /> Volver
          </button>
          <h2 className="text-3xl font-black mb-1">¿Algo extra? (opcional)</h2>
          <p className="text-lg text-muted-foreground mb-6">Puedes dejar esto en blanco si no aplica</p>

          <p className="text-lg font-bold mb-3">Servicios adicionales</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
            {ADDONS.map((a) => (
              <Checkbox
                key={a.id}
                label={`${a.label} · ${a.from ? 'desde ' : ''}${formatCLP(a.price)}`}
                checked={addons.includes(a.id)}
                onChange={() => toggleAddon(a.id)}
              />
            ))}
          </div>

          <p className="text-lg font-bold mb-3">Estado del pelaje</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            {COAT_CONDITIONS.map((c) => (
              <Checkbox
                key={c.id}
                label={c.included ? `${c.label} · incluido, sin costo` : c.price > 0 ? `${c.label} · +${formatCLP(c.price)}` : c.label}
                checked={coatCondition === c.id}
                onChange={() => setCoatCondition(coatCondition === c.id ? null : c.id)}
              />
            ))}
          </div>

          {size && (
            <div className="flex items-center justify-between p-4 rounded-2xl bg-primary/5 border-2 border-primary/20 mb-6">
              <span className="text-base font-bold">Valor estimado</span>
              <span className="text-2xl font-black text-primary">
                {formatCLP(estimateTotal({ sizeCategory: size, addons, coatCondition }, prices))}
              </span>
            </div>
          )}
          <p className="text-sm text-muted-foreground mb-6 text-center">
            <strong className="text-foreground">Valor referencial.</strong> El precio final se confirma en el local según el estado de tu mascota.
          </p>

          <div className="flex justify-end">
            <Button size="lg" onClick={() => setStep('details')}>
              Continuar <ChevronRight className="size-5" />
            </Button>
          </div>
        </div>
      )}

      {/* Paso 5: Datos */}
      {step === 'details' && (
        <div>
          <button onClick={() => setStep('extras')} className="flex items-center gap-1 text-base text-muted-foreground hover:text-foreground mb-4 transition-colors">
            <ChevronLeft className="size-4" /> Volver
          </button>
          <h2 className="text-3xl font-black mb-1">Datos de tu mascota y tuyos</h2>
          <p className="text-lg text-muted-foreground mb-6">Sin abono — solo confirmamos tu hora</p>

          <div className="bg-card border border-border rounded-xl p-4 mb-6 text-sm space-y-1.5">
            <div className="flex items-center gap-2 text-muted-foreground flex-wrap">
              <PawPrint className="size-3.5 text-primary" /> <span>{selectedServiceObj?.name}</span>
              <span className="mx-1">·</span>
              <Dog className="size-3.5 text-primary" /> <span>{selectedSizeObj?.label}</span>
              {selectedStaffObj && (<><span className="mx-1">·</span><User className="size-3.5 text-primary" /> <span>{selectedStaffObj.name}</span></>)}
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="size-3.5 text-primary" />
              <span className="first-letter:uppercase">{date ? formatDate(date) : ''}</span>
              <span className="mx-1">·</span>
              <Clock className="size-3.5 text-primary" />
              <span>{time}</span>
            </div>
            {size && (
              <div className="flex items-center justify-between pt-2 mt-1 border-t border-border">
                <span className="text-muted-foreground">Valor estimado</span>
                <span className="font-black text-primary">{formatCLP(estimateTotal({ sizeCategory: size, addons, coatCondition }, prices))}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <Label className="text-base"><PawPrint className="size-3.5 inline mr-1.5 text-primary" />Nombre de tu mascota</Label>
              <Input {...register('petName')} placeholder="Ej: Firulais" />
              {errors.petName && <p className="text-destructive text-sm mt-1.5 font-medium">{errors.petName.message}</p>}
            </div>

            <div>
              <Label className="text-base"><Dog className="size-3.5 inline mr-1.5 text-primary" />Raza</Label>
              <Select {...register('breedChoice')} defaultValue="">
                <option value="" disabled>Selecciona una raza</option>
                {BREEDS.map((b) => <option key={b} value={b}>{b}</option>)}
                <option value={OTHER_BREED_OPTION}>{OTHER_BREED_OPTION}</option>
              </Select>
              {errors.breedChoice && <p className="text-destructive text-sm mt-1.5 font-medium">{errors.breedChoice.message}</p>}
            </div>

            {breedChoice === OTHER_BREED_OPTION && (
              <div>
                <Label className="text-base">Especifica la raza</Label>
                <Input {...register('breedOther')} placeholder="Ej: Mestizo" />
                {errors.breedOther && <p className="text-destructive text-sm mt-1.5 font-medium">{errors.breedOther.message}</p>}
              </div>
            )}

            <div>
              <Label className="text-base"><User className="size-3.5 inline mr-1.5 text-primary" />Tu nombre completo</Label>
              <Input {...register('ownerName')} placeholder="Ej: María González" />
              {errors.ownerName && <p className="text-destructive text-sm mt-1.5 font-medium">{errors.ownerName.message}</p>}
            </div>

            <div>
              <Label className="text-base"><Phone className="size-3.5 inline mr-1.5 text-primary" />Tu teléfono</Label>
              <Input {...register('ownerPhone')} type="tel" placeholder="Ej: +56 9 1234 5678" />
              {errors.ownerPhone && <p className="text-destructive text-sm mt-1.5 font-medium">{errors.ownerPhone.message}</p>}
            </div>

            {serverError && (
              <div className="p-3.5 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive text-sm">
                {serverError}
              </div>
            )}

            <Button type="submit" disabled={isPending} className="w-full" size="lg">
              {isPending ? (<><Loader2 className="size-5 animate-spin" /> Confirmando...</>) : (<><Check className="size-5" /> Confirmar reserva</>)}
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}

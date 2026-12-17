import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Eye, EyeOff, FileBadge, ImagePlus, IdCard, LoaderCircle, Utensils, X } from 'lucide-react'
import { AuthLayout } from '../../components/AuthLayout'
import { BankFields } from '../../components/BankFields'
import { LocationPicker } from '../../components/LocationPicker'
import { Select } from '../../components/Select'
import { StateLgaFields } from '../../components/StateLgaFields'
import { Button, Checkbox, Field, IconButton, Input, PhoneInput, Textarea } from '../../components/ui'
import { logout, useBankAccount, useRegister, useSaveAddress, useSaveDetails, useSubmitVerification } from '../../api/auth'
import { useMe, useRestaurant } from '../../api/restaurant'
import type { RestaurantDto } from '../../api/restaurant'
import { useApp } from '../../context/AppContext'
import { cuisines, restaurantTypes } from '../../data/mock'
import { ApiError, fileUrl, toPhone } from '../../lib/api'
import { cx } from '../../lib/format'
import { imageTypes, prepareImage } from '../../lib/image'
import { useAuthed } from '../../lib/session'

/*
 * Four short pages, each saved when the owner continues, so they can stop and come back.
 * The last one (documents and bank) can wait: the portal opens without it and keeps a reminder.
 */
const steps = ['account', 'restaurant', 'address', 'verify'] as const
type StepId = (typeof steps)[number]

const path = (id: StepId) => `/signup/${id}`

export default function Signup() {
  const { step: raw = '' } = useParams()
  const nav = useNavigate()
  const authed = useAuthed()
  const restaurant = useRestaurant()
  const saved = restaurant.data

  if (saved?.isCompleted) return <Navigate to="/dashboard" replace />

  if (authed && !saved) {
    return (
      <AuthLayout>
        <div className="mx-auto w-full max-w-[400px] text-center sm:pt-[9vh]" role="status">
          {restaurant.error && !restaurant.isFetching ? (
            <>
              <p className="text-sm">{restaurant.error.message}</p>
              <Button variant="secondary" className="mt-4" onClick={() => void restaurant.refetch()}>
                Try again
              </Button>
              <Button variant="ghost" className="ml-2 mt-4" onClick={() => void logout()}>
                Log out
              </Button>
            </>
          ) : (
            <LoaderCircle size={22} aria-label="Loading your application" className="mx-auto animate-spin text-muted" />
          )}
        </div>
      </AuthLayout>
    )
  }

  // Where the owner got to. Earlier pages stay open for corrections, except the account itself.
  const reached: StepId = !saved ? 'account' : !saved.type ? 'restaurant' : !saved.address ? 'address' : 'verify'
  const step = steps.find((s) => s === raw)
  if (!step || steps.indexOf(step) > steps.indexOf(reached) || (step === 'account' && saved)) return <Navigate to={path(reached)} replace />

  const index = steps.indexOf(step)
  const first = index < 2
  return (
    <AuthLayout
      progress={<Progress index={index} />}
      header={
        <>
          <IconButton label={first ? 'Close' : 'Back'} size="sm" className="text-ink" onClick={() => nav(first ? '/' : path(steps[index - 1]))}>
            {first ? <X size={18} /> : <ArrowLeft size={18} />}
          </IconButton>
          <span className="text-sm font-medium">
            Step {index + 1} of {steps.length}
          </span>
        </>
      }
    >
      <div key={step} className="mx-auto w-full max-w-[400px] animate-fade-in pb-8 sm:pt-[4vh]">
        {step === 'account' && <AccountPage />}
        {step === 'restaurant' && <RestaurantPage saved={saved!} next={() => nav(path('address'))} />}
        {step === 'address' && <AddressPage saved={saved!} next={() => nav(path('verify'))} />}
        {step === 'verify' && <VerifyPage />}
      </div>
    </AuthLayout>
  )
}

function Progress({ index }: { index: number }) {
  return (
    <div role="progressbar" aria-label={`Step ${index + 1} of ${steps.length}`} aria-valuenow={index + 1} aria-valuemin={1} aria-valuemax={steps.length} className="flex gap-1">
      {steps.map((s, i) => (
        <span key={s} className={cx('h-[3px] flex-1 rounded-full transition-colors duration-300', i <= index ? 'bg-brand' : 'bg-line')} />
      ))}
    </div>
  )
}

/* ============================================================================
 * Shared pieces
 * ========================================================================== */

type Errors<T> = Partial<Record<keyof T, string>>

/** Values and messages of one page. Typing in a field clears its message. */
function useForm<T extends object>(initial: T | (() => T), check: (v: T) => Errors<T>) {
  const [values, setValues] = useState<T>(initial)
  const [errors, setErrors] = useState<Errors<T>>({})
  const [formError, setFormError] = useState<string>()
  const ref = useRef<HTMLFormElement>(null)

  // Take the owner to the first thing to fix.
  useEffect(() => {
    if (Object.values(errors).some(Boolean)) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"],[data-invalid="true"] button')?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors])

  return {
    ref,
    values,
    errors,
    formError,
    set: (patch: Partial<T>) => {
      setValues((v) => ({ ...v, ...patch }))
      setFormError(undefined)
      if (Object.keys(patch).some((k) => errors[k as keyof T])) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))) as Errors<T>)
    },
    submit: (send: (v: T) => Promise<unknown>) => (e: FormEvent) => {
      e.preventDefault()
      const found = check(values)
      setErrors(found)
      setFormError(undefined)
      if (Object.values(found).some(Boolean)) return
      send(values).catch((err: Error) => {
        // Messages go next to the field they are about; the rest above the button.
        const fields = err instanceof ApiError ? err.fields : {}
        const known = Object.entries(fields).filter(([k]) => k in values)
        // "Already registered" comes back as a plain message.
        const guess = !known.length && err instanceof ApiError && err.status >= 400 && err.status < 500 ? (['email', 'phoneNumber'] as const).find((k) => k in values && new RegExp(k.slice(0, 5), 'i').test(err.message)) : undefined
        if (known.length) setErrors(Object.fromEntries(known.map(([k, m]) => [k, m[0]])) as Errors<T>)
        else if (guess) setErrors({ [guess]: err.message } as Errors<T>)
        else setFormError(err.message)
      })
    },
  }
}

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h1 className="text-[22px] font-semibold leading-7 tracking-tight">{title}</h1>
      <p className="mt-1 text-[13px] leading-5 text-muted">{children}</p>
    </>
  )
}

function Submit({ loading, error, children }: { loading: boolean; error?: string; children: ReactNode }) {
  return (
    <>
      {error && (
        <p role="alert" className="text-[13px] font-medium text-bad-fg">
          {error}
        </p>
      )}
      <Button type="submit" loading={loading} className="h-11 w-full">
        {children}
      </Button>
    </>
  )
}

const validPhone = (v: string) => /^\+234\d{10}$/.test(toPhone(v))

/* ============================================================================
 * 1. Account
 * ========================================================================== */

const passwordRules: [string, RegExp][] = [
  ['8 characters', /.{8}/],
  ['Uppercase', /[A-Z]/],
  ['Lowercase', /[a-z]/],
  ['Number', /\d/],
  ['Symbol', /[^A-Za-z0-9]/],
]

function AccountPage() {
  const register = useRegister()
  const [show, setShow] = useState(false)
  const f = useForm({ restaurantName: '', fullName: '', email: '', phoneNumber: '', password: '' }, (v) => ({
    restaurantName: v.restaurantName.trim().length < 2 ? 'Enter your restaurant name' : undefined,
    fullName: /^[\p{L}'.-]+(\s+[\p{L}'.-]+)+$/u.test(v.fullName.trim()) ? undefined : 'Enter your first and last name, letters only',
    email: /^\S+@\S+\.\S+$/.test(v.email.trim()) ? undefined : 'Enter a valid email address',
    phoneNumber: validPhone(v.phoneNumber) ? undefined : 'Enter a valid Nigerian phone number',
    password: passwordRules.every(([, rule]) => rule.test(v.password)) ? undefined : 'Your password is missing something from the list below',
  }))
  const { values: v, errors: e, set } = f

  return (
    <form ref={f.ref} noValidate onSubmit={f.submit((x) => register.mutateAsync(x))} className="space-y-5">
      <div>
        <Heading title="Create your account">Four short steps. We save each one, so you can stop and come back.</Heading>
      </div>
      <Field label="Restaurant name" error={e.restaurantName}>
        <Input autoFocus autoComplete="organization" className="h-12" placeholder="e.g. Bukka Hut Kitchen" value={v.restaurantName} invalid={!!e.restaurantName} onChange={(x) => set({ restaurantName: x.target.value })} />
      </Field>
      <Field label="Your full name" error={e.fullName}>
        <Input autoComplete="name" className="h-12" placeholder="As it appears on your ID" value={v.fullName} invalid={!!e.fullName} onChange={(x) => set({ fullName: x.target.value })} />
      </Field>
      <Field label="Email address" error={e.email}>
        <Input type="email" autoComplete="email" className="h-12" placeholder="you@example.com" value={v.email} invalid={!!e.email} onChange={(x) => set({ email: x.target.value })} />
      </Field>
      <Field label="Phone number" error={e.phoneNumber}>
        <div className="[&>div>*]:h-12!">
          <PhoneInput value={v.phoneNumber} invalid={!!e.phoneNumber} onChange={(phoneNumber) => set({ phoneNumber })} />
        </div>
      </Field>
      <div>
        <Field label="Password" error={e.password}>
          <Input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            aria-describedby="password-rules"
            className="h-12"
            value={v.password}
            invalid={!!e.password}
            onChange={(x) => set({ password: x.target.value })}
            right={
              <button type="button" className="flex p-1 text-ink" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />
        </Field>
        <ul id="password-rules" className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {passwordRules.map(([label, rule]) => {
            const met = rule.test(v.password)
            return (
              <li key={label} className={cx('flex items-center gap-1 transition-colors', met ? 'text-ok-fg' : 'text-muted')}>
                <Check size={12} className={met ? '' : 'opacity-30'} /> {label}
                {met && <span className="sr-only">done</span>}
              </li>
            )
          })}
        </ul>
      </div>
      <Submit loading={register.isPending} error={f.formError}>
        Create account
      </Submit>
      <p className="text-center text-[13px] leading-[18px] text-gray-700">
        By continuing, you agree to our{' '}
        <a href="#" className="text-brand-fg underline">
          Terms of Service
        </a>{' '}
        and{' '}
        <a href="#" className="text-brand-fg underline">
          Privacy Policy
        </a>
      </p>
      <p className="text-center text-[13px] text-muted">
        Got an account?{' '}
        <Link to="/login" className="font-medium text-brand-fg hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  )
}

/* ============================================================================
 * 2. Restaurant
 * ========================================================================== */

function RestaurantPage({ saved, next }: { saved: RestaurantDto; next: () => void }) {
  const me = useMe().data
  const save = useSaveDetails()
  const f = useForm({ type: saved.type ?? '', cuisine: saved.cuisine ?? '', description: saved.description ?? '', logo: undefined as File | undefined }, (v) => ({
    type: v.type ? undefined : 'Choose a type',
    cuisine: v.cuisine ? undefined : 'Choose a cuisine',
  }))
  const { values: v, errors: e, set } = f
  const phoneNumber = saved.phoneNumber ?? me?.phoneNumber ?? undefined

  return (
    <form ref={f.ref} noValidate onSubmit={f.submit((x) => save.mutateAsync({ ...x, phoneNumber }).then(next))} className="space-y-5">
      <div>
        <Heading title={`Tell us about ${saved.name}`}>This is what customers see in the app. You can change it later in Settings.</Heading>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
        <Field label="Type" error={e.type}>
          <Select className="h-12" placeholder="Choose type" value={v.type} invalid={!!e.type} options={restaurantTypes} onChange={(type) => set({ type })} />
        </Field>
        <Field label="Main cuisine" error={e.cuisine}>
          <Select className="h-12" placeholder="Choose cuisine" value={v.cuisine} invalid={!!e.cuisine} options={cuisines} onChange={(cuisine) => set({ cuisine })} />
        </Field>
      </div>
      <Field label="Short description" optional error={e.description}>
        <Textarea rows={3} maxLength={500} placeholder="e.g. Firewood jollof, grilled fish and fresh juice" value={v.description} aria-invalid={!!e.description || undefined} onChange={(x) => set({ description: x.target.value })} />
      </Field>
      <FileRow icon={<ImagePlus size={20} />} title="Logo" hint="Optional. You can add it later." file={v.logo} existing={fileUrl(saved.logoUrl)} error={e.logo} onFile={(logo) => set({ logo })} />
      <Submit loading={save.isPending} error={f.formError}>
        Continue
      </Submit>
    </form>
  )
}

/* ============================================================================
 * 3. Address
 * ========================================================================== */

function AddressPage({ saved, next }: { saved: RestaurantDto; next: () => void }) {
  const a = saved.address
  const save = useSaveAddress()
  const f = useForm({ state: a?.state ?? '', localGovernmentArea: a?.localGovernmentArea ?? '', address: a?.addressLine ?? '', landmark: a?.landmark ?? '', latitude: a?.latitude?.toString() ?? '', longitude: a?.longitude?.toString() ?? '' }, (v) => ({
    state: v.state ? undefined : 'Choose your state',
    localGovernmentArea: v.localGovernmentArea.trim() ? undefined : 'Choose your LGA',
    address: v.address.trim().length < 5 ? 'Enter your street address' : undefined,
    latitude: v.latitude && v.longitude ? undefined : 'Put the pin on your restaurant, so riders can find it',
  }))
  const { values: v, errors: e, set } = f

  return (
    <form ref={f.ref} noValidate onSubmit={f.submit((x) => save.mutateAsync(x).then(next))} className="space-y-5">
      <div>
        <Heading title="Where are you?">Riders collect orders from this address.</Heading>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
        <StateLgaFields
          className="h-12"
          state={v.state}
          lga={v.localGovernmentArea}
          errors={{ state: e.state, lga: e.localGovernmentArea }}
          onChange={({ state, lga }) => set({ state, localGovernmentArea: lga, ...(v.state && state !== v.state && { latitude: '', longitude: '' }) })}
        />
      </div>
      <Field label="Street address" error={e.address}>
        <Input autoComplete="street-address" className="h-12" placeholder="e.g. 12 Awolowo Avenue, Bodija" value={v.address} invalid={!!e.address} onChange={(x) => set({ address: x.target.value })} />
      </Field>
      <Field label="Nearby landmark" optional error={e.landmark}>
        <Input className="h-12" placeholder="e.g. Opposite the State Secretariat" value={v.landmark} invalid={!!e.landmark} onChange={(x) => set({ landmark: x.target.value })} />
      </Field>
      <LocationPicker state={v.state} value={v} error={e.latitude ?? e.longitude} onChange={set} />
      <Submit loading={save.isPending} error={f.formError}>
        Continue
      </Submit>
    </form>
  )
}

/* ============================================================================
 * 4. Documents and bank
 * ========================================================================== */

function VerifyPage() {
  const nav = useNavigate()
  const { notify } = useApp()
  const save = useSubmitVerification()
  const f = useForm(
    { cac: undefined as File | undefined, nin: undefined as File | undefined, foodSafetyPermit: undefined as File | undefined, bankCode: '', accountNumber: '', agree: false },
    (v) => ({
      cac: v.cac ? undefined : 'Add your CAC certificate',
      nin: v.nin ? undefined : 'Add your ID',
      bankCode: v.bankCode ? undefined : 'Choose your bank',
      accountNumber: v.accountNumber.length !== 10 ? 'Enter the 10-digit account number' : notFound ? 'Check this number and the bank' : undefined,
      agree: v.agree ? undefined : 'Tick the box to agree',
    }),
  )
  const { values: v, errors: e, set } = f
  const account = useBankAccount(v.bankCode, v.accountNumber)
  // The bank is asked again on submit, so a lookup that is down does not block the owner.
  const notFound = account.error instanceof ApiError && account.error.status >= 400 && account.error.status < 500

  const send = f.submit((x) =>
    save.mutateAsync(x).then(() => {
      notify("You're all set. We'll check your documents and let you know.")
      nav('/dashboard')
    }),
  )

  return (
    <form ref={f.ref} noValidate onSubmit={send} className="space-y-5">
      <div>
        <Heading title="Get verified and paid">We need these before you can go live. Phone photos are fine.</Heading>
      </div>
      <div className="space-y-2.5">
        <FileRow icon={<FileBadge size={20} />} title="CAC certificate" hint="Your business registration" file={v.cac} error={e.cac} onFile={(cac) => set({ cac })} />
        <FileRow icon={<IdCard size={20} />} title="Your ID" hint="NIN slip, voter's card or passport" file={v.nin} error={e.nin} onFile={(nin) => set({ nin })} />
        <FileRow icon={<Utensils size={20} />} title="Food safety permit" hint="Optional" file={v.foodSafetyPermit} error={e.foodSafetyPermit} onFile={(foodSafetyPermit) => set({ foodSafetyPermit })} />
      </div>
      <BankFields inputClass="h-12" bankCode={v.bankCode} accountNumber={v.accountNumber} errors={e} onChange={set} />
      <div data-invalid={!!e.agree}>
        <Checkbox checked={v.agree} onChange={(agree) => set({ agree })}>
          I agree to the OYO Food Merchant Terms, including commission, and to my documents being checked as the Privacy Policy describes.
        </Checkbox>
        {e.agree && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-bad-fg">
            {e.agree}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <Submit loading={save.isPending} error={f.formError}>
          Submit
        </Submit>
        <Button variant="ghost" className="h-11 w-full text-muted" disabled={save.isPending} onClick={() => nav('/dashboard')}>
          I'll do this later
        </Button>
      </div>
    </form>
  )
}

/** One file to add. The whole row opens the camera or the file picker. */
function FileRow({ icon, title, hint, file, existing, error, onFile }: { icon: ReactNode; title: string; hint: string; file?: File; existing?: string; error?: string; onFile: (file?: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [rejected, setRejected] = useState<string>()
  const [preview, setPreview] = useState<string>()
  const message = rejected ?? error

  useEffect(() => {
    if (!file) return setPreview(undefined)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const pick = async (f?: File) => {
    if (!f) return
    try {
      onFile(await prepareImage(f))
      setRejected(undefined)
    } catch (e) {
      setRejected((e as Error).message)
    }
  }
  const image = preview ?? existing

  return (
    <div data-invalid={!!message}>
      <input
        ref={input}
        type="file"
        hidden
        accept={imageTypes}
        aria-label={title}
        onChange={(e) => {
          void pick(e.target.files?.[0])
          e.target.value = '' // the same file can be picked again after removing it
        }}
      />
      <div className={cx('flex items-center rounded-xl border transition-colors', file && 'pr-3', image ? 'border-line-strong' : message ? 'border-dashed border-bad' : 'border-dashed border-line-strong hover:border-muted')}>
        <button type="button" onClick={() => input.current?.click()} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 text-left">
          <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-canvas text-muted">
            {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{title}</span>
            <span className="block truncate text-xs text-muted">{file?.name ?? (existing ? 'Added' : hint)}</span>
          </span>
          <span className="text-[13px] font-medium text-brand-fg">{image ? 'Change' : 'Add'}</span>
        </button>
        {file && (
          <IconButton label={`Remove ${title}`} size="sm" onClick={() => onFile(undefined)}>
            <X size={16} />
          </IconButton>
        )}
      </div>
      {message && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-bad-fg">
          {message}
        </p>
      )}
    </div>
  )
}

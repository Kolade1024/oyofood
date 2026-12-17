import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FileBadge, IdCard, Utensils } from 'lucide-react'
import { useDocument, useMe, useRestaurant, useUpdateMe, useUpdateAddress, useUpdateProfile, useUpdateSocial, useVendor } from '../../api/restaurant'
import type { DocumentType } from '../../api/restaurant'
import { LocationPicker } from '../../components/LocationPicker'
import { Select } from '../../components/Select'
import { StateLgaFields } from '../../components/StateLgaFields'
import { Button, Card, Field, Input, Modal, Skeleton, Textarea, useLatchedValue } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { restaurantTypes } from '../../data/mock'
import { toPhone } from '../../lib/api'
import { imageTypes, prepareImage } from '../../lib/image'
import { socials, toLink } from '../../lib/social'

export function Section({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 lg:grid-cols-[260px_1fr] lg:gap-10">
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {description && <p className="mt-1 text-[13px] leading-5 text-muted">{description}</p>}
      </div>
      {children}
    </section>
  )
}

export function CardFooter({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-end gap-2 rounded-b-xl border-t border-line bg-canvas px-5 py-3">{children}</div>
}

export function ProfileSettings() {
  return (
    <>
      <Section title="Restaurant profile" description="Shown to customers on your store page and used for account notices.">
        <DetailsCard />
      </Section>
      <Section title="Your details" description="Used to contact you. Customers don't see them.">
        <OwnerCard />
      </Section>
      <Section title="Address" description="Riders collect orders from here.">
        <AddressCard />
      </Section>
      <Section title="Social media" description="Type your username or paste a link. Leave out the ones you don't use.">
        <SocialCard />
      </Section>
      <Section title="Documents" description="These are kept private. To replace one, contact support@oyofood.ng.">
        <DocumentsCard />
      </Section>
    </>
  )
}

/** A chosen image, scaled down if needed, with a preview until it is saved. */
function useImage() {
  const { notify } = useApp()
  const [file, setFile] = useState<File>()
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!file) return setUrl(undefined)
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const pick = (f?: File) => {
    if (f) prepareImage(f).then(setFile, (e: Error) => notify(e.message, 'bad'))
  }
  return { file, url, pick, clear: () => setFile(undefined) }
}

function ImageButton({ children, onPick }: { children: string; onPick: (f?: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={imageTypes}
        aria-label={children}
        hidden
        onChange={(e) => {
          onPick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <Button variant="secondary" size="sm" onClick={() => input.current?.click()}>
        {children}
      </Button>
    </>
  )
}

function DetailsCard() {
  const { notify } = useApp()
  const vendor = useVendor()
  const update = useUpdateProfile()
  const [v, setV] = useState({ type: vendor.type, phone: vendor.phone, bio: vendor.bio })
  const logo = useImage()
  const cover = useImage()
  const logoSrc = logo.url ?? vendor.logo
  const coverSrc = cover.url ?? vendor.cover
  const phoneInvalid = !/^\+234\d{10}$/.test(toPhone(v.phone))

  const save = () =>
    update.mutate(
      { type: v.type, phoneNumber: toPhone(v.phone), description: v.bio.trim(), logo: logo.file, coverImage: cover.file },
      {
        onSuccess: () => {
          logo.clear()
          cover.clear()
          notify('Profile saved')
        },
      },
    )

  return (
    <Card>
      <div className="space-y-5 p-5">
        <div>
          <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl bg-canvas sm:h-44">
            {coverSrc ? <img src={coverSrc} alt="Cover" className="h-full w-full object-cover" /> : <p className="text-[13px] text-muted">No cover photo yet</p>}
            <span className="absolute inset-0 rounded-xl outline-1 -outline-offset-1 outline-black/10" />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <span className="relative h-16 w-16 shrink-0">
              {logoSrc ? (
                <img src={logoSrc} alt="Restaurant logo" className="h-16 w-16 rounded-xl object-cover" />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-canvas text-lg font-semibold text-muted">{vendor.brand.charAt(0)}</span>
              )}
              <span className="absolute inset-0 rounded-xl outline-1 -outline-offset-1 outline-black/10" />
            </span>
            <div className="flex flex-wrap gap-2">
              <ImageButton onPick={logo.pick}>{logoSrc ? 'Change logo' : 'Add logo'}</ImageButton>
              <ImageButton onPick={cover.pick}>{coverSrc ? 'Change cover photo' : 'Add cover photo'}</ImageButton>
            </div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Restaurant name">
            <Input value={vendor.brand} disabled />
          </Field>
          <Field label="Main cuisine">
            <Input value={vendor.cuisine} disabled />
          </Field>
          <Field label="Type">
            <Select placeholder="Choose type" value={v.type} options={restaurantTypes} onChange={(type) => setV({ ...v, type })} />
          </Field>
          <Field label="Restaurant phone" error={phoneInvalid ? 'Enter a valid Nigerian phone number' : undefined}>
            <Input type="tel" value={v.phone} invalid={phoneInvalid} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </Field>
        </div>
        <Field label="Description">
          <Textarea rows={3} maxLength={500} value={v.bio} onChange={(e) => setV({ ...v, bio: e.target.value })} />
        </Field>
        <p className="text-[13px] text-muted">To change your restaurant name or cuisine, contact support@oyofood.ng.</p>
      </div>
      <CardFooter>
        <Button loading={update.isPending} disabled={phoneInvalid} onClick={save}>
          Save changes
        </Button>
      </CardFooter>
    </Card>
  )
}

const nameOk = (s: string) => /^[\p{L}'.-]+(\s+[\p{L}'.-]+)*$/u.test(s.trim())

function OwnerCard() {
  const { notify } = useApp()
  const me = useMe().data
  const update = useUpdateMe()
  const [v, setV] = useState({ firstName: me?.firstName ?? '', lastName: me?.lastName ?? '', phone: me?.phoneNumber ?? '', gender: me?.gender ?? '' })
  const [tried, setTried] = useState(false)
  const errors = {
    firstName: nameOk(v.firstName) ? undefined : 'Enter your first name, letters only',
    lastName: nameOk(v.lastName) ? undefined : 'Enter your last name, letters only',
    phone: /^\+234\d{10}$/.test(toPhone(v.phone)) ? undefined : 'Enter a valid Nigerian phone number',
    gender: v.gender ? undefined : 'Choose one',
  }
  const show = (k: keyof typeof errors) => (tried ? errors[k] : undefined)

  return (
    <Card>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const wrong = Object.values(errors).some(Boolean)
          setTried(wrong)
          if (wrong || update.isPending) return
          update.mutate({ firstName: v.firstName.trim(), lastName: v.lastName.trim(), phoneNumber: toPhone(v.phone), gender: v.gender }, { onSuccess: () => notify('Your details are saved') })
        }}
      >
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="First name" error={show('firstName')}>
            <Input autoComplete="given-name" value={v.firstName} invalid={!!show('firstName')} onChange={(e) => setV({ ...v, firstName: e.target.value })} />
          </Field>
          <Field label="Last name" error={show('lastName')}>
            <Input autoComplete="family-name" value={v.lastName} invalid={!!show('lastName')} onChange={(e) => setV({ ...v, lastName: e.target.value })} />
          </Field>
          <Field label="Your phone" error={show('phone')}>
            <Input type="tel" autoComplete="tel" value={v.phone} invalid={!!show('phone')} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </Field>
          <Field label="Gender" error={show('gender')}>
            <Select placeholder="Choose one" value={v.gender} options={['Male', 'Female', 'Other']} onChange={(gender) => setV({ ...v, gender })} />
          </Field>
          <Field label="Email" className="sm:col-span-2" hint="To change your email, contact support@oyofood.ng.">
            <Input type="email" value={me?.email ?? ''} disabled />
          </Field>
        </div>
        <CardFooter>
          <Button type="submit" loading={update.isPending}>
            Save your details
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

function AddressCard() {
  const { notify } = useApp()
  const saved = useRestaurant().data?.address ?? null
  const update = useUpdateAddress()
  const [v, setV] = useState({ state: saved?.state ?? '', lga: saved?.localGovernmentArea ?? '', line: saved?.addressLine ?? '', landmark: saved?.landmark ?? '', latitude: saved?.latitude?.toString() ?? '', longitude: saved?.longitude?.toString() ?? '' })
  const lineInvalid = v.line.trim().length < 5

  return (
    <Card>
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <StateLgaFields state={v.state} lga={v.lga} onChange={(x) => setV({ ...v, ...x, ...(x.state !== v.state && { latitude: '', longitude: '' }) })} />
        <Field label="Street address" className="sm:col-span-2" error={lineInvalid ? 'Enter your street address' : undefined}>
          <Input autoComplete="street-address" value={v.line} invalid={lineInvalid} onChange={(e) => setV({ ...v, line: e.target.value })} />
        </Field>
        <Field label="Nearby landmark" optional className="sm:col-span-2">
          <Input placeholder="e.g. Opposite the State Secretariat" value={v.landmark} onChange={(e) => setV({ ...v, landmark: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <LocationPicker state={v.state} value={v} onChange={(x) => setV((v) => ({ ...v, ...x }))} />
        </div>
      </div>
      <CardFooter>
        <Button
          loading={update.isPending}
          disabled={lineInvalid || !v.state || !v.lga.trim()}
          onClick={() =>
            update.mutate(
              { saved, state: v.state, localGovernmentArea: v.lga.trim(), addressLine: v.line.trim(), landmark: v.landmark.trim() || null, latitude: v.latitude, longitude: v.longitude },
              { onSuccess: () => notify('Address saved') },
            )
          }
        >
          Save address
        </Button>
      </CardFooter>
    </Card>
  )
}

function SocialCard() {
  const { notify } = useApp()
  const saved = useRestaurant().data?.socialMedia ?? null
  const update = useUpdateSocial()
  const [v, setV] = useState(() => Object.fromEntries(socials.map((s) => [s.key, saved?.[s.key] ?? ''])))
  const [tried, setTried] = useState(false)
  const links = Object.fromEntries(socials.map((s) => [s.key, toLink(s, v[s.key])]))
  const nothingToSave = !saved && Object.values(v).every((x) => !x.trim())

  return (
    <Card>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const wrong = socials.find((s) => links[s.key] === undefined)
          setTried(!!wrong)
          if (wrong) return (e.currentTarget.elements.namedItem(wrong.key) as HTMLElement | null)?.focus()
          update.mutate(
            { saved, links },
            {
              onSuccess: () => {
                setV(Object.fromEntries(socials.map((s) => [s.key, links[s.key] ?? ''])))
                notify('Social media links saved')
              },
            },
          )
        }}
      >
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {socials.map((s) => {
            const invalid = tried && links[s.key] === undefined
            return (
              <Field key={s.key} label={s.label} error={invalid ? (s.key === 'whatsAppUrl' ? 'Enter a valid WhatsApp number or link' : `Enter a valid ${s.label} link${s.base ? ' or username' : ''}`) : undefined}>
                <Input name={s.key} autoCapitalize="none" spellCheck={false} placeholder={s.placeholder} value={v[s.key]} invalid={invalid} onChange={(e) => setV({ ...v, [s.key]: e.target.value })} />
              </Field>
            )
          })}
        </div>
        <CardFooter>
          <Button type="submit" loading={update.isPending} disabled={nothingToSave}>
            Save links
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

function DocumentPicture({ type, file, title }: { type: DocumentType; file: string; title: string }) {
  const { data, error, refetch, isFetching } = useDocument(type, file)
  const [url, setUrl] = useState<string>()
  const [broken, setBroken] = useState(false)
  useEffect(() => {
    if (!data) return
    const u = URL.createObjectURL(data)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [data])

  if (broken) return <p className="py-10 text-center text-sm text-muted">This picture couldn't be shown.</p>
  if (error && !isFetching)
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted">
        <p>{error.message}</p>
        <Button variant="secondary" size="sm" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    )
  if (!url) return <Skeleton className="h-64 w-full rounded-lg" />
  return <img src={url} alt={title} onError={() => setBroken(true)} className="mx-auto max-h-[70dvh] rounded-lg" />
}

function DocumentsCard() {
  const r = useRestaurant().data
  const rows = [
    { type: 'cac' as const, title: 'CAC certificate', icon: FileBadge, file: r?.businessRegistrationCertificate },
    { type: 'nin' as const, title: 'Your ID', icon: IdCard, file: r?.governmentIssuedIdentification },
    { type: 'food-safety-permit' as const, title: 'Food safety permit', icon: Utensils, file: r?.foodSafetyPermit },
  ]
  const [open, setOpen] = useState<{ type: DocumentType; title: string; file: string }>()
  const shown = useLatchedValue(open)
  return (
    <Card>
      <ul className="divide-y divide-line">
        {rows.map(({ type, title, icon: Icon, file }) => (
          <li key={title} className="flex items-center gap-3 px-5 py-4">
            <Icon size={20} aria-hidden className="text-muted" />
            <span className="flex-1 text-sm font-medium">{title}</span>
            {file ? (
              <Button variant="secondary" size="sm" aria-label={`View ${title}`} onClick={() => setOpen({ type, title, file })}>
                View
              </Button>
            ) : (
              <span className="text-[13px] text-muted">Not added</span>
            )}
          </li>
        ))}
      </ul>
      {r && !r.isCompleted && (
        <CardFooter>
          <Link to="/signup/verify" className="text-sm font-medium text-brand-fg hover:underline">
            Add documents and bank details
          </Link>
        </CardFooter>
      )}
      <Modal open={!!open} onClose={() => setOpen(undefined)} title={shown?.title} size="lg">
        {shown && <DocumentPicture key={shown.type} {...shown} />}
      </Modal>
    </Card>
  )
}

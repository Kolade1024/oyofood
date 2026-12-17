import { useEffect, useRef, useState } from 'react'
import { LocateFixed, MapPin } from 'lucide-react'
import type { Map } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { cx } from '../lib/format'
import { Button } from './ui'

/** As text, the way the API takes them. Both empty until the owner has placed the pin. */
export interface Coords {
  latitude: string
  longitude: string
}

type Point = [number, number]

/** Closer than this, the middle of the map is one building and not a whole area. */
const CLOSE = 15
const NIGERIA: Point = [9.08, 8.68]
/** Where the map opens for each state: its capital, or main city. */
const stateCentres: Record<string, Point> = {
  Abia: [5.525, 7.492], Adamawa: [9.208, 12.481], 'Akwa Ibom': [5.038, 7.909], Anambra: [6.21, 7.067], Bauchi: [10.315, 9.844], Bayelsa: [4.925, 6.264],
  Benue: [7.733, 8.521], Borno: [11.833, 13.151], 'Cross River': [4.958, 8.327], Delta: [6.2, 6.733], Ebonyi: [6.325, 8.113], Edo: [6.335, 5.603],
  Ekiti: [7.623, 5.221], Enugu: [6.452, 7.51], FCT: [9.057, 7.495], Gombe: [10.289, 11.167], Imo: [5.485, 7.035], Jigawa: [11.756, 9.339],
  Kaduna: [10.523, 7.44], Kano: [12.002, 8.52], Katsina: [12.989, 7.601], Kebbi: [12.454, 4.197], Kogi: [7.802, 6.743], Kwara: [8.497, 4.542],
  Lagos: [6.565, 3.37], Nasarawa: [8.494, 8.515], Niger: [9.615, 6.557], Ogun: [7.155, 3.345], Ondo: [7.25, 5.195], Osun: [7.771, 4.557],
  Oyo: [7.387, 3.896], Plateau: [9.897, 8.858], Rivers: [4.815, 7.05], Sokoto: [13.06, 5.24], Taraba: [8.893, 11.36], Yobe: [11.747, 11.961], Zamfara: [12.162, 6.661],
}

const toCoords = (lat: number, lng: number): Coords => ({ latitude: lat.toFixed(6), longitude: lng.toFixed(6) })

/** The pin stays in the middle and the owner moves the map under it. Their current location is one tap. */
export function LocationPicker({ state, value, error, onChange }: { state: string; value: Coords; error?: string; onChange: (v: Coords) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<Map | null>(null)
  /** True while this code moves the map, so only the owner's own moves count. */
  const auto = useRef(false)
  const latest = useRef({ state, value, onChange })
  const [hint, setHint] = useState<string>()
  const [locating, setLocating] = useState(false)
  const placed = !!value.latitude && !!value.longitude

  useEffect(() => {
    latest.current = { state, value, onChange }
  })

  const go = (point: Point, zoom: number) => {
    auto.current = true
    map.current?.setView(point, zoom, { animate: false })
    auto.current = false
  }

  useEffect(() => {
    let gone = false
    import('leaflet')
      .then(({ default: L }) => {
        if (gone || !box.current) return
        const { state, value } = latest.current
        const start: Point = value.latitude ? [Number(value.latitude), Number(value.longitude)] : (stateCentres[state] ?? NIGERIA)
        // Scrolling the page must not zoom the map, so the wheel is off.
        const m = L.map(box.current, { center: start, zoom: value.latitude ? 17 : stateCentres[state] ? 12 : 6, scrollWheelZoom: false, touchZoom: 'center', doubleClickZoom: 'center' })
        m.attributionControl.setPrefix(false)
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>' }).addTo(m)
        m.on('moveend', () => {
          if (auto.current) return
          const c = m.getCenter()
          const { value, onChange } = latest.current
          if (m.getZoom() >= CLOSE) {
            setHint(undefined)
            onChange(toCoords(c.lat, c.lng))
          } else if (!value.latitude || c.distanceTo([Number(value.latitude), Number(value.longitude)]) > 20) {
            setHint('Zoom in until you can see your street.')
            if (value.latitude) onChange({ latitude: '', longitude: '' })
          }
        })
        map.current = m
      })
      .catch(() => setHint("The map didn't load. Use your current location, or refresh the page."))
    return () => {
      gone = true
      map.current?.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    if (!latest.current.value.latitude && stateCentres[state]) go(stateCentres[state], 12)
  }, [state])

  const locate = () => {
    if (!navigator.geolocation) return setHint("This browser can't share your location. Move the map instead.")
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        setLocating(false)
        // Computers often only know the area. The owner then has to finish on the map.
        const rough = c.accuracy > 200
        go([c.latitude, c.longitude], rough ? CLOSE - 1 : 17)
        setHint(rough ? 'We only found your area. Zoom in and move the map to your exact spot.' : undefined)
        onChange(rough ? { latitude: '', longitude: '' } : toCoords(c.latitude, c.longitude))
      },
      (e) => {
        setLocating(false)
        setHint(e.code === e.PERMISSION_DENIED ? 'Location is blocked in your browser. Allow it, or move the map instead.' : "We couldn't find your location. Move the map instead.")
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }

  return (
    <div data-invalid={!!error}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-[13px] font-medium">Location on the map</p>
        <Button variant="secondary" size="sm" icon={<LocateFixed size={15} />} loading={locating} onClick={locate}>
          Use my current location
        </Button>
      </div>
      <div className={cx('relative isolate h-60 overflow-hidden rounded-xl border', error ? 'border-bad' : 'border-line-strong')}>
        <div ref={box} role="application" aria-label="Map. Move it until the pin is on your restaurant. Arrow keys move it, plus and minus zoom." className="h-full w-full bg-canvas font-sans!" />
        <MapPin
          aria-hidden
          size={38}
          strokeWidth={1.75}
          className={cx('pointer-events-none absolute left-1/2 top-1/2 z-[1000] -translate-x-1/2 -translate-y-[92%] text-white drop-shadow-md', placed ? 'fill-brand' : 'fill-gray-500')}
        />
      </div>
      <p role={error ? 'alert' : 'status'} className={cx('mt-1.5 text-xs', error ? 'font-medium text-bad-fg' : 'text-muted')}>
        {hint ?? error ?? (placed ? 'Pin set. Move the map to adjust it.' : 'Move and zoom the map until the pin is on your restaurant.')}
      </p>
    </div>
  )
}

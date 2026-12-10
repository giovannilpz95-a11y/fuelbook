import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { fmt } from './nutrients'

// ---------- navigation ----------
export type Tab = 'discover' | 'diary' | 'foods' | 'more'
export interface SheetItem { label: string; icon?: IconName; onClick: () => void; danger?: boolean }
export interface Nav {
  push(el: ReactNode, opts?: { modal?: boolean }): void
  pop(): void
  popAll(): void
  tab: Tab; setTab(t: Tab): void
  date: string; setDate(d: string): void
  sheet(items: SheetItem[], title?: string): void
  toast(msg: string): void
}
export const NavCtx = createContext<Nav>(null!)
export const useNav = () => useContext(NavCtx)

// ---------- icons ----------
const P = {
  discover: 'M5 20V10h3v10zm5.5 0V4h3v16zM16 20v-7h3v7z',
  diary: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm3 5h6M9 12h6M9 16h4',
  foods: 'M12 7c-1-2-3-3-5-2.5C4 5.5 3.5 9 4.5 12.5 5.5 16 8 20 10 20c1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 4.5-4 5.5-7.5 1-3.5.5-7-2.5-8-2-.5-4 .5-5 2.5zm0 0c0-2 .5-3.5 2-4.5',
  more: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM7 12h.01M12 12h.01M17 12h.01',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', checkCircle: 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM7.5 12.5l3 3 6-6.5',
  chevL: 'M15 5l-7 7 7 7', chevR: 'M9 5l7 7-7 7', chevD: 'M5 9l7 7 7-7', chevU: 'M5 15l7-7 7 7',
  dots: 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM7.5 12h.01M12 12h.01M16.5 12h.01',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
  barcode: 'M4 6v12M7 6v12M10 6v12M13 6v12M15 6v12M18 6v12M20 6v12M3 4h3M18 4h3M3 20h3M18 20h3',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z',
  x: 'M6 6l12 12M18 6L6 18', trash: 'M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  scale: 'M5 4h14l1 16H4zM9 9a3 3 0 0 1 6 0M12 9l1.5-2', note: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h5',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  timer: 'M10 2h4M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9v4l2.5 2',
  burger: 'M4 10a8 5 0 0 1 16 0zM3.5 13h17M4 16h16a0 0 0 0 1 0 0 3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 14H3a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.7 3.6V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.1a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.1 1.3z',
  copy: 'M8 8h11v12H8zM5 16V4h11', sort: 'M4 7h16M7 12h10M10 17h4', multi: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M8 12h8',
  report: 'M6 3h9l4 4v14H6zM9 12h6M9 16h6M9 8h3', calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  phone: 'M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2', data: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  repeat: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4', recipe: 'M7 3v8a2 2 0 0 0 4 0V3M9 11v10M16 21V3c-2 1-3 4-3 8h3',
  meal: 'M3 12h18M5 12a7 7 0 0 0 14 0M12 5v2', drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z', share: 'M12 3v12M8 7l4-4 4 4M5 12v8h14v-8',
  filter: 'M4 5h16l-6 8v6l-4-2v-4z', swap: 'M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
}
export type IconName = keyof typeof P
export function Icon({ n, fill, size }: { n: IconName; fill?: boolean; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={fill ? 0 : 1.9} strokeLinecap="round" strokeLinejoin="round"><path d={P[n]} /></svg>
}

// ---------- layout ----------
export function Top({ title, left, right, big }: { title: ReactNode; left?: ReactNode; right?: ReactNode; big?: boolean }) {
  const nav = useNav()
  return <div className={'top' + (big ? ' big' : '')}>
    {left === undefined ? <button className="ib" aria-label="Back" onClick={nav.pop}><Icon n="chevL" /></button> : left}
    <div className="title">{title}</div>
    {right ?? (big ? null : <span style={{ width: 44 }} />)}
  </div>
}
export function Page({ title, children, right, left, big }: { title: ReactNode; children: ReactNode; right?: ReactNode; left?: ReactNode; big?: boolean }) {
  return <><Top title={title} right={right} left={left} big={big} /><div className="page">{children}</div></>
}
export function Row({ label, value, onClick, sub, icon, chevron = !!onClick }: { label: ReactNode; value?: ReactNode; onClick?: () => void; sub?: ReactNode; icon?: IconName; chevron?: boolean }) {
  const C = onClick ? 'button' : 'div'
  return <C className={'row' + (onClick ? ' tap' : '')} onClick={onClick}>
    {icon && <span style={{ width: 24, color: 'var(--muted)' }}><Icon n={icon} size={22} /></span>}
    <div className="grow"><div>{label}</div>{sub && <div className="sub">{sub}</div>}</div>
    {value != null && <div className="val">{value}</div>}
    {chevron && <span className="chev"><Icon n="chevR" size={18} /></span>}
  </C>
}
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <button role="switch" aria-checked={on} aria-label={label} className={'toggle' + (on ? ' on' : '')} onClick={() => onChange(!on)} />
}
export function ToggleRow({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) {
  return <div className="row"><div className="grow"><div>{label}</div>{sub && <div className="sub">{sub}</div>}</div><Toggle on={on} onChange={onChange} label={label} /></div>
}
export function Seg<T extends string>({ value, options, onChange }: { value: T | undefined; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="seg">{options.map(([v, l]) => <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}</div>
}
/** Number field that saves on blur/enter (so typing "1." does not get eaten). */
export function NumIn({ value, onChange, step = 'any', className, placeholder }: { value: number | undefined; onChange: (v: number | undefined) => void; step?: string; className?: string; placeholder?: string }) {
  const [txt, setTxt] = useState<string | null>(null)
  return <input className={className} inputMode="decimal" type="text" placeholder={placeholder} data-step={step}
    value={txt ?? (value == null || isNaN(value) ? '' : String(+value.toFixed(3)))}
    onChange={e => setTxt(e.target.value)}
    onBlur={() => { if (txt != null) { const v = parseFloat(txt); onChange(txt.trim() === '' || isNaN(v) ? undefined : v); setTxt(null) } }}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
}
export function NumRow({ label, value, onChange, unit, sub }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; unit?: string; sub?: string }) {
  return <div className="input-row"><label><div>{label}</div>{sub && <div className="sub">{sub}</div>}</label><NumIn className="narrow" value={value} onChange={onChange} />{unit && <span className="sub" style={{ width: 34 }}>{unit}</span>}</div>
}

// ---------- bars & rings ----------
export function Bar({ pct, color, preview }: { pct: number; color: string; preview?: number }) {
  return <div className="bar">
    {preview != null && <b style={{ width: `${Math.min(100, (pct + preview) * 100)}%`, background: color }} />}
    <i style={{ width: `${Math.min(100, pct * 100)}%`, background: color }} />
  </div>
}
export function MacroBar({ name, value, target, unit, color, right, preview }: { name: string; value: number; target: number; unit: string; color: string; right?: 'remaining' | 'target' | 'pct'; preview?: number }) {
  // with a preview (a food about to be logged) the numbers show the day after adding it, and the right side what this serving is of the target
  const shown = value + (preview ?? 0)
  const r = preview != null ? `+${Math.round((preview / (target || 1)) * 100)}%` : right === 'pct' ? `${Math.round((value / (target || 1)) * 100)}%` : right === 'target' ? `${fmt(target)} ${unit}` : `${fmt(target - value)} ${unit}`
  return <div className="macro">
    <div className="between"><span><b>{name}</b> <span className="muted">- {fmt(shown)} / {fmt(target)} {unit}</span></span><b>{r}</b></div>
    <Bar pct={target ? value / target : 0} color={color} preview={preview != null && target ? preview / target : undefined} />
  </div>
}
export function Ring({ pct, size = 96, color, children, stroke = 9 }: { pct: number; size?: number; color: string; children?: ReactNode; stroke?: number }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  return <div className="ring" style={{ width: size, height: size }}>
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--card2)" strokeWidth={stroke} />
      {pct > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * Math.max(0, Math.min(1, pct))} ${c}`} style={{ transition: "stroke-dasharray .4s" }} />}
    </svg>
    <div className="lbl">{children}</div>
  </div>
}

// ---------- sheet ----------
export function Sheet({ items, title, onClose }: { items: SheetItem[]; title?: string; onClose: () => void }) {
  return <div className="sheet-bg" onClick={onClose}>
    <div className="sheet" onClick={e => e.stopPropagation()}>
      {title && <div className="sheet-title">{title}</div>}
      {items.map(i => <button key={i.label} className={'row tap' + (i.danger ? ' danger' : '')} onClick={() => { onClose(); i.onClick() }}>
        <div className="grow">{i.label}</div>{i.icon && <Icon n={i.icon} />}
      </button>)}
      <button className="row tap" onClick={onClose}><div className="grow center muted">Cancel</div></button>
    </div>
  </div>
}

/** Swipe left to reveal Edit / Delete. */
export function SwipeRow({ children, onEdit, onDelete, onTap }: { children: ReactNode; onEdit?: () => void; onDelete?: () => void; onTap?: () => void }) {
  const [x, setX] = useState(0)
  const start = useRef<{ x: number; y: number; base: number; dir?: 'h' | 'v' } | null>(null)
  const W = (onEdit ? 76 : 0) + (onDelete ? 76 : 0)
  return <div className="swipe">
    <div className="acts">
      {onEdit && <button style={{ background: 'var(--link)' }} onClick={() => { setX(0); onEdit() }}>Edit</button>}
      {onDelete && <button style={{ background: 'var(--danger)' }} onClick={() => { setX(0); onDelete() }}>Delete</button>}
    </div>
    <div className="front" style={{ transform: `translateX(${x}px)` }}
      onTouchStart={e => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, base: x } }}
      onTouchMove={e => {
        const s = start.current; if (!s) return
        const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y
        s.dir ??= Math.abs(dx) > Math.abs(dy) + 4 ? 'h' : Math.abs(dy) > 6 ? 'v' : undefined
        if (s.dir === 'h') setX(Math.max(-W, Math.min(0, s.base + dx)))
      }}
      onTouchEnd={() => { if (start.current?.dir === 'h') setX(x < -W / 2 ? -W : 0); start.current = null }}
      onClick={() => { if (x) setX(0); else onTap?.() }}>
      {children}
    </div>
  </div>
}

// ---------- charts ----------
const short = (d: string) => new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
export function LineChart({ points, target, color = 'var(--accent)', unit = '' }: { points: { x: string; y: number }[]; target?: number; color?: string; unit?: string }) {
  const W = 340, H = 170, L = 38, B = 22
  if (!points.length) return <div className="empty">No data in this range</div>
  const ys = points.map(p => p.y).concat(target != null ? [target] : [])
  let lo = Math.min(...ys), hi = Math.max(...ys)
  if (hi - lo < 1) { lo -= 1; hi += 1 }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad
  const xs = points.map((_, i) => L + (points.length === 1 ? (W - L) / 2 : (i / (points.length - 1)) * (W - L - 8)))
  const Y = (v: number) => 6 + (1 - (v - lo) / (hi - lo)) * (H - B - 6)
  return <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%">
    {[hi, (hi + lo) / 2, lo].map((v, i) => <g key={i}><line x1={L} x2={W} y1={Y(v)} y2={Y(v)} stroke="var(--line)" /><text x={0} y={Y(v) + 3}>{fmt(v)}</text></g>)}
    {target != null && <line x1={L} x2={W} y1={Y(target)} y2={Y(target)} stroke="var(--text)" strokeDasharray="3 4" strokeWidth={1.5} />}
    <polyline fill="none" stroke={color} strokeWidth={2.5} points={points.map((p, i) => `${xs[i]},${Y(p.y)}`).join(' ')} />
    {points.map((p, i) => <circle key={i} cx={xs[i]} cy={Y(p.y)} r={3} fill={color} />)}
    <text x={L} y={H - 4}>{short(points[0].x)}</text>
    {points.length > 1 && <text x={W - 40} y={H - 4}>{short(points[points.length - 1].x)}</text>}
    <title>{unit}</title>
  </svg>
}
export function BarChart({ bars, target, stackColors }: { bars: { x: string; v: number[] }[]; target?: number; stackColors: string[] }) {
  const W = 340, H = 170, L = 38, B = 22
  if (!bars.length) return <div className="empty">No data in this range</div>
  const hi = Math.max(1, target ?? 0, ...bars.map(b => b.v.reduce((a, c) => a + c, 0))) * 1.1
  const bw = Math.max(2, ((W - L) / bars.length) * 0.65)
  const Y = (v: number) => 6 + (1 - v / hi) * (H - B - 6)
  return <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%">
    {[hi, hi / 2, 0].map((v, i) => <g key={i}><line x1={L} x2={W} y1={Y(v)} y2={Y(v)} stroke="var(--line)" /><text x={0} y={Y(v) + 3}>{fmt(v)}</text></g>)}
    {bars.map((b, i) => {
      const x = L + ((i + 0.5) / bars.length) * (W - L) - bw / 2
      let acc = 0
      return <g key={i}>{b.v.map((v, j) => { const y0 = Y(acc), y1 = Y(acc + v); acc += v; return <rect key={j} x={x} width={bw} y={y1} height={Math.max(0, y0 - y1)} fill={stackColors[j]} /> })}</g>
    })}
    {target != null && <line x1={L} x2={W} y1={Y(target)} y2={Y(target)} stroke="var(--text)" strokeDasharray="3 4" strokeWidth={1.5} />}
    <text x={L} y={H - 4}>{short(bars[0].x)}</text>
    {bars.length > 1 && <text x={W - 40} y={H - 4}>{short(bars[bars.length - 1].x)}</text>}
  </svg>
}

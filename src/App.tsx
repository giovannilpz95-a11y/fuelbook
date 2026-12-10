import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { NavCtx, Icon, Sheet, type Nav, type SheetItem, type Tab } from './ui'
import { today, useSettings } from './db'
import { Diary, plusMenu } from './Diary'
import { Discover } from './Discover'
import { FoodsTab } from './Foods'
import { MoreTab } from './More'
import { checkScheduledFast } from './Fasting'
import { loadUSDA } from './fooddata'

export default function App() {
  const [tab, setTab] = useState<Tab>('diary')
  const [stack, setStack] = useState<{ el: ReactNode; modal?: boolean; key: number }[]>([])
  const [date, setDate] = useState(today())
  const [sheet, setSheet] = useState<{ items: SheetItem[]; title?: string } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const s = useSettings()

  useEffect(() => {
    navigator.storage?.persist?.()
    loadUSDA()
    checkScheduledFast()
    const t = setInterval(checkScheduledFast, 60_000)
    // a new day while the app stays open: follow it if we were on "today"
    let last = today()
    const d = setInterval(() => { const t2 = today(); if (t2 !== last) { setDate(cur => (cur === last ? t2 : cur)); last = t2 } }, 30_000)
    return () => { clearInterval(t); clearInterval(d) }
  }, [])

  useEffect(() => {
    const r = document.documentElement.style
    for (const [k, v] of Object.entries(s.colors)) r.setProperty(`--${k}`, v)
    document.documentElement.classList.toggle('black', s.theme === 'black')
  }, [s.colors, s.theme])

  const nav: Nav = useMemo(() => ({
    push: (el, o) => setStack(st => [...st, { el, modal: o?.modal, key: Date.now() + Math.random() }]),
    pop: () => setStack(st => st.slice(0, -1)),
    popAll: () => setStack([]),
    tab, setTab: t => { setStack([]); setTab(t) },
    date, setDate,
    sheet: (items, title) => setSheet({ items, title }),
    toast: m => { setToast(m); setTimeout(() => setToast(null), 2200) },
  }), [tab, date])

  const top = stack[stack.length - 1]
  return <NavCtx.Provider value={nav}>
    <div className="app">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {tab === 'diary' && <Diary />}
        {tab === 'discover' && <Discover />}
        {tab === 'foods' && <FoodsTab />}
        {tab === 'more' && <MoreTab />}
      </div>
      {/* screens opened from a full-screen (modal) one stay full-screen, so the Meal Maker never shows the tab bar */}
      {stack.map((l, i) => <div key={l.key} className={'layer' + (stack.slice(0, i + 1).some(x => x.modal) ? ' modal' : ' under-tabs')} style={{ visibility: l === top ? 'visible' : 'hidden' }}>{l.el}</div>)}
      <nav className="tabs">
        <TabBtn t="discover" icon="discover" label="Discover" cur={tab} set={nav.setTab} />
        <TabBtn t="diary" icon="diary" label="Diary" cur={tab} set={nav.setTab} />
        <button className="plus" aria-label="Add" onClick={() => plusMenu(nav)}><Icon n="plus" /></button>
        <TabBtn t="foods" icon="foods" label="Foods" cur={tab} set={nav.setTab} />
        <TabBtn t="more" icon="more" label="More" cur={tab} set={nav.setTab} />
      </nav>
      {sheet && <Sheet items={sheet.items} title={sheet.title} onClose={() => setSheet(null)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  </NavCtx.Provider>
}

function TabBtn({ t, icon, label, cur, set }: { t: Tab; icon: 'discover' | 'diary' | 'foods' | 'more'; label: string; cur: Tab; set: (t: Tab) => void }) {
  return <button className={'tab' + (cur === t ? ' on' : '')} onClick={() => set(t)}><Icon n={icon} />{label}</button>
}

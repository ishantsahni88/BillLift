'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Search,
  X,
  MapPin,
  Phone,
  CheckCircle,
  Eye,
  DollarSign,
  Share2,
  Layers,
  LayoutGrid,
  BookOpen,
  Home,
  Zap,
  Droplets,
  Stethoscope,
  FileText,
  AlertTriangle,
  Smartphone,
  MoreHorizontal,
  SortAsc,
  SortDesc,
  DollarSign as DollarIcon,
  Clock as ClockIcon,
  Globe,
  Undo2,
} from 'lucide-react'
import type { Bill } from '@/lib/types'
import { formatMoney, progressPercent, maskPhone, evidenceHref } from '@/lib/utils'
import { SwipeDeck } from '@/components/SwipeDeck'
import { RegionMap } from '@/components/RegionMap'
import { TaxNote } from '@/components/TaxNote'
import { PaidStamp } from '@/components/PaidStamp'
import { filterAndSortBills } from '@/lib/filters'
import type { SortOption, DueWindow, HouseholdBucket } from '@/lib/filters'
import { SUBDIVISIONS, provinceName } from '@/lib/regions'
import { addSwipedBillId, removeSwipedBillId } from '@/lib/storage'

const BILL_TYPES = [
  'All',
  'School fees',
  'Rent',
  'Electricity / Power',
  'Water Bill',
  'Medical Bill',
  'General Bill',
  'Emergency',
  'Miscellaneous',
  'Phone bill',
]

const CATEGORY_META: Record<string, { icon: typeof BookOpen; accent: string }> = {
  'School fees': { icon: BookOpen, accent: 'text-primary' },
  'Rent': { icon: Home, accent: 'text-warning' },
  'Electricity / Power': { icon: Zap, accent: 'text-warning' },
  'Water Bill': { icon: Droplets, accent: 'text-primary' },
  'Medical Bill': { icon: Stethoscope, accent: 'text-error' },
  'General Bill': { icon: FileText, accent: 'text-slate-500' },
  'Emergency': { icon: AlertTriangle, accent: 'text-error' },
  'Phone bill': { icon: Smartphone, accent: 'text-primary' },
  'Miscellaneous': { icon: MoreHorizontal, accent: 'text-slate-500' },
}

const SORT_OPTIONS = [
  { key: 'newest', label: 'Newest first' },
  { key: 'most-funded', label: 'Most funded %' },
  { key: 'most-needed', label: 'Most needed' },
  { key: 'remaining-asc', label: 'Smallest remaining' },
  { key: 'name-asc', label: 'Name A-Z' },
  { key: 'name-desc', label: 'Name Z-A' },
]

const FILTER_META: Record<string, { icon: typeof SortAsc; label: string }> = {
  'newest': { icon: SortDesc, label: 'Newest first' },
  'most-funded': { icon: DollarIcon, label: 'Most funded %' },
  'most-needed': { icon: ClockIcon, label: 'Most needed' },
  'name-asc': { icon: SortAsc, label: 'Name A-Z' },
  'name-desc': { icon: SortDesc, label: 'Name Z-A' },
}

export default function HomePage() {
  const router = useRouter()
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('All')
  const [view, setView] = useState<'swipe' | 'grid'>('grid')
  const [sort, setSort] = useState<SortOption>('newest')
  const [amountMin, setAmountMin] = useState<number | null>(null)
  const [amountMax, setAmountMax] = useState<number | null>(null)
  const [passedIds, setPassedIds] = useState<string[]>([])
  const [province, setProvince] = useState<string | null>(null)
  const [dueWindow, setDueWindow] = useState<DueWindow>(null)
  const [household, setHousehold] = useState<HouseholdBucket>('all')
  const [budget, setBudget] = useState<number | null>(null)
  const [lastPassed, setLastPassed] = useState<Bill | null>(null)
  const [stats, setStats] = useState<{
    approvedCount: number
    clearedCount: number
    totalPaid: number
    totalRemainingApproved: number
    currency: string
  } | null>(null)

  // When the swipe deck opens (category card or Swipe toggle near the top
  // of the page), scroll it into view — otherwise it renders far below
  // the fold and looks hidden.
  const deckRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  // Jump the screen straight to the swipe card, positioned exactly below
  // the sticky nav. Instant (no animation to wait through), and works
  // even when already in swipe view (e.g. tapping another category).
  function scrollToDeck() {
    const deck = deckRef.current
    if (!deck) return
    const headerH = headerRef.current?.getBoundingClientRect().height ?? 64
    const y = deck.getBoundingClientRect().top + window.scrollY - headerH - 8
    window.scrollTo({ top: Math.max(0, y), behavior: 'auto' })
  }
  function jumpToDeck() {
    requestAnimationFrame(() => setTimeout(scrollToDeck, 30))
  }
  useEffect(() => {
    if (view === 'swipe') scrollToDeck()
  }, [view])

  // Restore globe region choice
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('swipedebt_region')
      if (saved) setProvince(saved === 'ALL' ? null : saved)
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function pickProvince(code: string | null) {
    setProvince(code)
    try {
      window.localStorage.setItem('swipedebt_region', code ?? 'ALL')
    } catch {}
    // Jump straight to the filtered results so the tap visibly responds —
    // the results render below the map and would otherwise be off-screen.
    if (code) {
      requestAnimationFrame(() =>
        setTimeout(() => {
          const el = resultsRef.current
          if (!el) return
          const headerH = headerRef.current?.getBoundingClientRect().height ?? 64
          const y = el.getBoundingClientRect().top + window.scrollY - headerH - 8
          window.scrollTo({ top: Math.max(0, y), behavior: 'auto' })
        }, 30)
      )
    }
  }

  // Live counts strip — poll every 60s
  useEffect(() => {
    let cancelled = false
    async function loadStats() {
      try {
        const res = await fetch('/api/stats', { cache: 'no-store' })
        if (res.ok && !cancelled) setStats(await res.json())
      } catch {}
    }
    loadStats()
    const t = setInterval(loadStats, 60000)
    return () => {
      cancelled = true
      clearInterval(t)
    }
  }, [])

  async function fetchBills() {
    setLoading(true)
    try {
      const res = await fetch('/api/bills')
      const data = await res.json()
      setBills(data.bills ?? [])
    } catch {
      setBills([])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchBills()
  }, [])

  const sortedBills = useMemo(
    () =>
      filterAndSortBills(bills, {
        search,
        typeFilter,
        amountMin,
        amountMax,
        province,
        dueWindow,
        household,
        budget,
        sort,
      }),
    [bills, search, typeFilter, amountMin, amountMax, province, dueWindow, household, budget, sort]
  )

  const provinceCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const b of bills) {
      if (b.province) counts[b.province.toUpperCase()] = (counts[b.province.toUpperCase()] ?? 0) + 1
    }
    return counts
  }, [bills])

  function clearAllFilters() {
    setSearch('')
    setTypeFilter('All')
    setAmountMin(null)
    setAmountMax(null)
    pickProvince(null)
    setDueWindow(null)
    setHousehold('all')
    setBudget(null)
  }

  function undoGridPass() {
    if (!lastPassed) return
    removeSwipedBillId(lastPassed.id)
    setPassedIds(prev => prev.filter(id => id !== lastPassed.id))
    setLastPassed(null)
  }

  const categoryStats = useMemo(() => {
    const realBills = bills.filter(b => !b.isTest && b.status === 'approved')
    return BILL_TYPES.filter(t => t !== 'All').map(type => {
      const catBills = realBills.filter(b => b.billType === type)
      const totalRemaining = catBills.reduce(
        (s, b) => s + Math.max(0, Number(b.amount) - Number(b.amountPaid || 0)),
        0
      )
      return { type, count: catBills.length, remaining: totalRemaining }
    })
  }, [bills])

  function handleHelp(bill: Bill) {
    router.push(`/pay/${bill.id}`)
  }

  function handlePass(bill: Bill) {
    // Just removed from deck
  }

  return (
    <main className="min-h-screen bg-background text-slate-900">
      {/* Header — only the slim nav row sticks; search/filters/categories
          scroll away so they never cover the swipe deck */}
      <div ref={headerRef} className="sticky top-0 z-20 bg-background/90 backdrop-blur border-b border-subtle px-4 py-2">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-4 flex-wrap">
          <div>
            <Link href="/" className="flex items-center gap-2">
              <h1 className="text-xl font-black">BillionaireSwipe</h1>
              <span className="text-warning text-sm font-black">One bill. One helping hand.</span>
            </Link>
            <p className="text-[11px] text-slate-500">
              Only verified approved bills • Evidence checked • Canada CAD
            </p>
          </div>
          <div className="flex gap-2 items-center">
            <div className="flex bg-surface border border-subtle rounded-full p-1">
              <button
                onClick={() => {
                  setView('swipe')
                  jumpToDeck()
                }}
                className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-1 ${view === 'swipe' ? 'bg-warning text-white font-bold' : 'text-slate-500'}`}
              >
                <Layers className="w-3.5 h-3.5" />
                Swipe
              </button>
              <button
                onClick={() => setView('grid')}
                className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-1 ${view === 'grid' ? 'bg-warning text-white font-bold' : 'text-slate-500'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Grid
              </button>
            </div>
            <Link
              href="/post"
              className="px-4 py-2 bg-primary text-white rounded-full text-sm font-black"
            >
              Post Bill
            </Link>
            <Link href="/matches" className="px-4 py-2 bg-surface border border-subtle rounded-full text-sm text-slate-700">
              Contributions
            </Link>
            <Link href="/admin" className="px-4 py-2 bg-surface border border-subtle rounded-full text-sm text-slate-700">
              Admin
            </Link>
          </div>
        </div>
      </div>
      <div className="px-4 pt-4">
        <div className="max-w-6xl mx-auto flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search bills, name, school, power..."
              className="w-full bg-surface border border-subtle rounded-full pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>
        <div className="max-w-6xl mx-auto mt-3 flex gap-2 items-center">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {SORT_OPTIONS.map(o => (
              <button
                key={o.key}
                onClick={() => setSort(o.key as SortOption)}
                className={`px-3 py-2 rounded-full text-xs border whitespace-nowrap ${
                  sort === o.key
                    ? 'bg-primary text-white font-bold border-primary'
                    : 'bg-surface border-subtle text-slate-600'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div className="max-w-6xl mx-auto mt-3 flex gap-2 items-center">
          <input
            type="number"
            min={0}
            value={amountMin ?? ''}
            onChange={e => setAmountMin(e.target.value === '' ? null : Number(e.target.value))}
            placeholder="Min $"
            className="w-24 bg-surface border border-subtle rounded-full px-3 py-2 text-xs text-slate-900"
          />
          <span className="text-xs text-slate-500">to</span>
          <input
            type="number"
            min={0}
            value={amountMax ?? ''}
            onChange={e => setAmountMax(e.target.value === '' ? null : Number(e.target.value))}
            placeholder="Max $"
            className="w-24 bg-surface border border-subtle rounded-full px-3 py-2 text-xs text-slate-900"
          />
        </div>
        <div className="max-w-6xl mx-auto mt-3 flex gap-2 items-center flex-wrap">
          <label className="flex items-center gap-1.5 text-xs text-slate-500">
            <Globe className="w-4 h-4 text-primary" />
            <select
              aria-label="Region"
              value={province ?? ''}
              onChange={e => pickProvince(e.target.value || null)}
              className="bg-surface border border-subtle rounded-full px-3 py-2 text-xs text-slate-900"
            >
              <option value="">All Canada</option>
              {SUBDIVISIONS.map(s => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </label>
          <select
            aria-label="Due date"
            value={dueWindow ?? ''}
            onChange={e => setDueWindow((e.target.value || null) as DueWindow)}
            className="bg-surface border border-subtle rounded-full px-3 py-2 text-xs text-slate-900"
          >
            <option value="">Any due date</option>
            <option value="7">Due in 7 days</option>
            <option value="30">Due in 30 days</option>
            <option value="overdue">Overdue</option>
          </select>
          <select
            aria-label="Household size"
            value={household}
            onChange={e => setHousehold(e.target.value as HouseholdBucket)}
            className="bg-surface border border-subtle rounded-full px-3 py-2 text-xs text-slate-900"
          >
            <option value="all">Any household</option>
            <option value="1">Household of 1</option>
            <option value="2-4">Household 2–4</option>
            <option value="5+">Household 5+</option>
          </select>
          <input
            type="number"
            min={0}
            aria-label="My budget"
            value={budget ?? ''}
            onChange={e => {
              const v = e.target.value === '' ? null : Number(e.target.value)
              setBudget(v)
              if (v !== null) setSort('remaining-asc')
            }}
            placeholder="My budget $"
            className="w-28 bg-surface border border-subtle rounded-full px-3 py-2 text-xs text-slate-900"
          />
          {(province || dueWindow || household !== 'all' || budget !== null) && (
            <button onClick={clearAllFilters} className="text-xs font-bold text-primary underline">
              Clear filters
            </button>
          )}
        </div>

        {/* Category Cards — the single category selector (rectangular cards) */}
        {!loading && categoryStats.some(c => c.count > 0) && (
          <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              onClick={() => {
                setTypeFilter('All')
                setView('swipe')
                jumpToDeck()
              }}
              className={`flex flex-col gap-1 px-3 py-2 rounded-xl text-xs border whitespace-nowrap transition min-w-[110px] text-left ${
                typeFilter === 'All'
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface border-subtle text-slate-600 hover:border-primary/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <LayoutGrid className={`w-4 h-4 ${typeFilter === 'All' ? 'text-white' : 'text-primary'}`} />
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    typeFilter === 'All' ? 'bg-white/20 text-white' : 'bg-secondary/60 text-slate-600'
                  }`}
                >
                  {categoryStats.reduce((s, c) => s + c.count, 0)}
                </span>
              </div>
              <span className="font-bold truncate">All</span>
              <span className={`text-[10px] ${typeFilter === 'All' ? 'text-white/80' : 'text-slate-500'}`}>
                {formatMoney(categoryStats.reduce((s, c) => s + c.remaining, 0), 'CAD')} left
              </span>
            </button>
            {categoryStats.map(c => {
              const Icon = CATEGORY_META[c.type]?.icon ?? FileText
              const accent = CATEGORY_META[c.type]?.accent ?? 'text-slate-500'
              const active = typeFilter === c.type
              return (
                <button
                  key={c.type}
                  onClick={() => {
                    setTypeFilter(active ? 'All' : c.type)
                    // Open the swipe deck so users can drag left to pass
                    // and right to help on this category's bills, and jump
                    // the screen straight to the card.
                    setView('swipe')
                    jumpToDeck()
                  }}
                  className={`flex flex-col gap-1 px-3 py-2 rounded-xl text-xs border whitespace-nowrap transition min-w-[110px] text-left ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface border-subtle text-slate-600 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className={`w-4 h-4 ${active ? 'text-white' : accent}`} />
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        active ? 'bg-white/20 text-white' : 'bg-secondary/60 text-slate-600'
                      }`}
                    >
                      {c.count}
                    </span>
                  </div>
                  <span className="font-bold truncate">{c.type}</span>
                  <span className={`text-[10px] ${active ? 'text-white/80' : 'text-slate-500'}`}>
                    {c.count > 0 ? `${formatMoney(c.remaining, 'CAD')} left` : 'No bills'}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Bills View */}
      <div className="max-w-6xl mx-auto p-4">
        <div className="mb-4 flex flex-wrap gap-2 items-center">
          <span className="text-xs bg-surface border border-subtle rounded-full px-3 py-2 text-slate-700">
            <strong>{stats?.approvedCount ?? bills.filter(b => b.status === 'approved').length}</strong> approved bills
          </span>
          <span className="text-xs bg-surface border border-subtle rounded-full px-3 py-2 text-slate-700">
            <strong>{stats?.clearedCount ?? bills.filter(b => b.status === 'paid').length}</strong> cleared
          </span>
          <span className="text-xs bg-surface border border-subtle rounded-full px-3 py-2 text-slate-700">
            <strong>{formatMoney(stats?.totalPaid ?? bills.reduce((s, b) => s + Number(b.amountPaid || 0), 0), 'CAD')}</strong> paid by helpers
          </span>
          {province && (
            <span className="text-xs bg-primary/10 text-primary border border-primary/20 rounded-full px-3 py-2 font-bold">
              {provinceName(province) ?? province} ({province})
            </span>
          )}
        </div>
        <div className="mb-5 max-w-xl">
          <h2 className="text-sm font-bold mb-2">Browse by province</h2>
          <RegionMap counts={provinceCounts} selected={province} onSelect={pickProvince} />
        </div>
        <div ref={resultsRef}>
        {loading ? (
          <div className="text-center py-20 text-slate-400">Loading verified bills...</div>
        ) : sortedBills.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-2xl font-bold text-slate-900">No more bills</div>
            <div className="text-sm text-slate-500 mt-2">
              {bills.length === 0
                ? 'No approved bills yet. Post your bill and get verified.'
                : 'No bills match your filter. Clear filters.'}
            </div>
            <div className="mt-4 flex gap-2 justify-center">
              <button
                onClick={clearAllFilters}
                className="px-4 py-2 bg-surface border border-subtle rounded-full text-sm text-slate-700"
              >
                Clear Filters
              </button>
              <Link
                href="/post"
                className="px-4 py-2 bg-primary text-white rounded-full text-sm font-bold"
              >
                Post Your Bill
              </Link>
            </div>
          </div>
        ) : view === 'swipe' ? (
          <div ref={deckRef} className="max-w-6xl mx-auto p-4 scroll-mt-24">
            <SwipeDeck bills={sortedBills} onHelp={handleHelp} onPass={handlePass} />
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedBills
              .filter(bill => !passedIds.includes(bill.id))
              .map(bill => {
              const total = Number(bill.amount)
              const paid = Number(bill.amountPaid || 0)
              const left = Math.max(0, total - paid)
              const pct = progressPercent(bill)
              return (
                <div
                  key={bill.id}
                  className="bg-surface rounded-xl border border-subtle overflow-hidden flex flex-col"
                >
                  <div className="p-4 flex-1 space-y-3">
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] bg-secondary text-warning border border-warning/20 px-2 py-1 rounded-full">
                        {bill.billType || 'General Bill'}
                      </span>
                      <span className="text-[10px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {bill.country}
                      </span>
                    </div>
                    <div>
                      <div className="font-bold text-[15px] text-slate-900 flex items-center gap-2">
                        {bill.studentName}
                        {left === 0 && <PaidStamp />}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {bill.school} • {bill.billId}
                      </div>
                      {(bill.province || bill.city || bill.dueDate || bill.householdSize) && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {[bill.city, bill.province ? `${provinceName(bill.province) ?? bill.province} (${bill.province})` : null]
                            .filter(Boolean)
                            .join(' • ')}
                          {bill.dueDate && ` • Due ${new Date(bill.dueDate).toLocaleDateString()}`}
                          {bill.householdSize ? ` • Household of ${bill.householdSize}` : ''}
                        </div>
                      )}
                    </div>
                    <div className="text-[13px] text-slate-700 line-clamp-3">
                      {bill.description}
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">
                          Total: {formatMoney(bill.amount, bill.currency)}
                        </span>
                        <span className="text-warning font-bold">
                          {left === 0
                            ? 'Cleared!'
                            : `${bill.currency} ${left.toLocaleString()} left`}
                        </span>
                      </div>
                      <div className="h-2 bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full bg-pay transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500">
                        <span>
                          {bill.currency} {paid.toLocaleString()} paid
                        </span>
                        <span>{pct}%</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] bg-secondary/30 rounded-full px-3 py-2 border border-subtle">
                      <Phone className="w-3 h-3 text-slate-700" />
                      <span className="text-slate-700">Owner: {maskPhone(bill.ownerPhone)}</span>
                      <span className="ml-auto text-[10px] bg-pay/10 text-pay border border-pay/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        Verified
                      </span>
                    </div>
                    {bill.evidenceUrl && (
                      <a
                        href={evidenceHref(bill.evidenceUrl) ?? undefined}
                        target="_blank"
                        className="flex items-center gap-1 text-warning underline"
                      >
                        <Eye className="w-3 h-3" />
                        View Evidence
                      </a>
                    )}
                    {bill.fundraiserUrl && (
                      <a
                        href={bill.fundraiserUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-primary underline text-[11px]"
                      >
                        External fundraiser
                      </a>
                    )}
                  </div>
                  <div className="p-3 bg-secondary/30 border-t border-subtle flex gap-2">
                    <button
                      onClick={() => {
                        addSwipedBillId(bill.id)
                        setPassedIds(prev => [...prev, bill.id])
                        setLastPassed(bill)
                      }}
                      className="px-4 bg-pass/10 text-pass border border-pass/30 font-bold rounded-full text-sm flex items-center justify-center gap-1"
                    >
                      <X className="w-4 h-4" />
                      Pass
                    </button>
                    <Link
                      href={`/pay/${bill.id}`}
                      className="flex-1 bg-primary text-white font-bold py-3 rounded-full text-center text-sm flex items-center justify-center gap-1"
                    >
                      <DollarSign className="w-4 h-4" />
                      Swipe to Help
                    </Link>
                    <button
                      onClick={() => {
                        const url = `${window.location.origin}/pay/${bill.id}`
                        if (navigator.share) {
                          navigator.share({ title: bill.studentName, text: bill.description || '', url })
                        } else {
                          navigator.clipboard.writeText(url)
                        }
                      }}
                      aria-label="Share bill"
                      className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center shrink-0"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <a
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`Help clear this bill: ${bill.description || ''}`)}&url=${encodeURIComponent(`${typeof window !== 'undefined' ? window.location.origin : ''}/pay/${bill.id}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Share to X"
                      className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center shrink-0 text-xs font-black text-slate-600"
                    >
                      X
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        </div>
      </div>

      {lastPassed && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bg-surface border border-subtle shadow-lg rounded-full px-4 py-2 flex items-center gap-3">
          <span className="text-xs text-slate-600">Passed {lastPassed.studentName}</span>
          <button
            onClick={undoGridPass}
            className="text-xs font-bold text-primary flex items-center gap-1"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
        </div>
      )}

      <div className="text-center text-[11px] text-slate-500 py-10 space-y-2">
        <div>BillionaireSwipe • Evidence verified • Test bills hidden • {sortedBills.length} approved bills</div>
        <TaxNote />
      </div>
    </main>
  )
}

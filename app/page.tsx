'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Task {
  id: string
  text: string
  done: boolean
  createdAt: string
}

interface DayStats {
  date: string
  focusSessions: number
  tasksCompleted: number
  totalFocusMinutes: number
}

type TimerMode = 'focus' | 'shortBreak' | 'longBreak'

const TIMER_DURATIONS: Record<TimerMode, number> = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
}

const MODES: { id: TimerMode; label: string; emoji: string }[] = [
  { id: 'focus', label: 'Focus', emoji: '🎯' },
  { id: 'shortBreak', label: 'Short Break', emoji: '☕' },
  { id: 'longBreak', label: 'Long Break', emoji: '🌿' },
]

const FLOW_THRESHOLD = 2 // consecutive focus sessions to enter Flow State

// ─── Utility ─────────────────────────────────────────────────────────────────

function todayKey() {
  return new Date().toISOString().split('T')[0]
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${pad(m)}:${pad(s)}`
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 5) return { text: 'Working late', emoji: '🌙' }
  if (h < 12) return { text: 'Good morning', emoji: '☀️' }
  if (h < 17) return { text: 'Good afternoon', emoji: '⚡' }
  if (h < 21) return { text: 'Good evening', emoji: '🌅' }
  return { text: 'Night shift', emoji: '🌙' }
}

const FLOW_QUOTES = [
  'Flow state activated. You are operating at peak capacity.',
  'Consecutive focus sessions detected. Neural pathways optimized.',
  'Deep work mode: ON. Distractions: BLOCKED.',
  'Two sessions strong. The zone is yours.',
  'Momentum building. This is where breakthroughs happen.',
]

// ─── SVG Circle Timer ─────────────────────────────────────────────────────────

function CircleTimer({
  progress,
  mode,
  isRunning,
  isFlowState,
}: {
  progress: number
  mode: TimerMode
  isRunning: boolean
  isFlowState: boolean
}) {
  const size = 220
  const strokeWidth = 6
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - progress)

  const modeColors: Record<TimerMode, string> = {
    focus: isFlowState ? '#8b5cf6' : '#6366f1',
    shortBreak: '#10b981',
    longBreak: '#06b6d4',
  }

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      {/* Background circle */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth={strokeWidth}
      />
      {/* Progress circle */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={modeColors[mode]}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{
          transition: isRunning ? 'stroke-dashoffset 1s linear' : 'stroke-dashoffset 0.3s ease',
          filter: isFlowState ? `drop-shadow(0 0 8px ${modeColors[mode]})` : 'none',
        }}
      />
    </svg>
  )
}

// ─── Task Item ────────────────────────────────────────────────────────────────

function TaskItem({
  task,
  onToggle,
  onDelete,
}: {
  task: Task
  onToggle: (id: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <div
      className={`group flex items-center gap-3 p-3 rounded-xl transition-all duration-300 glass glass-hover
        ${task.done ? 'opacity-60' : ''}`}
    >
      <button
        onClick={() => onToggle(task.id)}
        className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-300
          ${task.done
            ? 'bg-green-500 border-green-500 scale-110'
            : 'border-white/30 hover:border-green-400'
          }`}
      >
        {task.done && (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>

      <span className={`flex-1 text-sm font-medium transition-all duration-300 ${task.done ? 'line-through text-white/40' : 'text-white/90'}`}>
        {task.text}
      </span>

      <button
        onClick={() => onDelete(task.id)}
        className="opacity-0 group-hover:opacity-100 text-white/30 hover:text-red-400 transition-all text-lg leading-none"
      >
        ×
      </button>
    </div>
  )
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, emoji }: { label: string; value: string | number; emoji: string }) {
  return (
    <div className="glass rounded-2xl p-4 text-center">
      <div className="text-2xl mb-1">{emoji}</div>
      <div className="text-2xl font-bold text-white">{value}</div>
      <div className="text-xs text-white/50 mt-1">{label}</div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function FocusFlow() {
  // Timer state
  const [mode, setMode] = useState<TimerMode>('focus')
  const [timeLeft, setTimeLeft] = useState(TIMER_DURATIONS.focus)
  const [isRunning, setIsRunning] = useState(false)
  const [consecutiveFocus, setConsecutiveFocus] = useState(0)

  // Tasks state
  const [tasks, setTasks] = useState<Task[]>([])
  const [newTaskText, setNewTaskText] = useState('')

  // Stats state
  const [dayStats, setDayStats] = useState<DayStats>({
    date: todayKey(),
    focusSessions: 0,
    tasksCompleted: 0,
    totalFocusMinutes: 0,
  })

  // UI state
  const [flashCompleted, setFlashCompleted] = useState(false)
  const [flowQuote, setFlowQuote] = useState('')
  const [mounted, setMounted] = useState(false)

  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const isFlowState = consecutiveFocus >= FLOW_THRESHOLD

  // ── Hydration guard ───────────────────────────────────────────────────────
  useEffect(() => {
    setMounted(true)

    // Load from localStorage
    try {
      const savedTasks = localStorage.getItem('focusflow-tasks')
      if (savedTasks) setTasks(JSON.parse(savedTasks))

      const savedStats = localStorage.getItem(`focusflow-stats-${todayKey()}`)
      if (savedStats) setDayStats(JSON.parse(savedStats))

      const savedConsec = localStorage.getItem('focusflow-consecutive')
      if (savedConsec) setConsecutiveFocus(parseInt(savedConsec))
    } catch {
      // ignore
    }
  }, [])

  // ── Persist tasks ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!mounted) return
    localStorage.setItem('focusflow-tasks', JSON.stringify(tasks))
  }, [tasks, mounted])

  // ── Persist stats ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!mounted) return
    localStorage.setItem(`focusflow-stats-${todayKey()}`, JSON.stringify(dayStats))
  }, [dayStats, mounted])

  // ── Timer logic ───────────────────────────────────────────────────────────
  const handleTimerComplete = useCallback(() => {
    setIsRunning(false)

    if (mode === 'focus') {
      const newConsec = consecutiveFocus + 1
      setConsecutiveFocus(newConsec)
      localStorage.setItem('focusflow-consecutive', String(newConsec))

      setDayStats(prev => ({
        ...prev,
        focusSessions: prev.focusSessions + 1,
        totalFocusMinutes: prev.totalFocusMinutes + 25,
      }))

      if (newConsec >= FLOW_THRESHOLD) {
        const quote = FLOW_QUOTES[Math.floor(Math.random() * FLOW_QUOTES.length)]
        setFlowQuote(quote)
      }

      setFlashCompleted(true)
      setTimeout(() => setFlashCompleted(false), 2000)
    } else {
      setConsecutiveFocus(0)
      localStorage.setItem('focusflow-consecutive', '0')
    }
  }, [mode, consecutiveFocus])

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleTimerComplete()
            return 0
          }
          return prev - 1
        })
      }, 1000)
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isRunning, handleTimerComplete])

  // ── Timer controls ────────────────────────────────────────────────────────
  const toggleTimer = () => setIsRunning(p => !p)

  const resetTimer = () => {
    setIsRunning(false)
    setTimeLeft(TIMER_DURATIONS[mode])
  }

  const switchMode = (newMode: TimerMode) => {
    setIsRunning(false)
    setMode(newMode)
    setTimeLeft(TIMER_DURATIONS[newMode])
  }

  // ── Task management ───────────────────────────────────────────────────────
  const addTask = () => {
    const text = newTaskText.trim()
    if (!text || tasks.length >= 3) return
    const task: Task = {
      id: crypto.randomUUID(),
      text,
      done: false,
      createdAt: new Date().toISOString(),
    }
    setTasks(prev => [...prev, task])
    setNewTaskText('')
    inputRef.current?.focus()
  }

  const toggleTask = (id: string) => {
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t
      const newDone = !t.done
      if (newDone) {
        setDayStats(s => ({ ...s, tasksCompleted: s.tasksCompleted + 1 }))
      } else {
        setDayStats(s => ({ ...s, tasksCompleted: Math.max(0, s.tasksCompleted - 1) }))
      }
      return { ...t, done: newDone }
    }))
  }

  const deleteTask = (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  const clearDone = () => {
    setTasks(prev => prev.filter(t => !t.done))
  }

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Space = toggle timer (when not in input)
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault()
        toggleTimer()
      }
      // R = reset
      if (e.code === 'KeyR' && e.target === document.body) {
        resetTimer()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  // ── Computed ──────────────────────────────────────────────────────────────
  const progress = timeLeft / TIMER_DURATIONS[mode]
  const greeting = getGreeting()
  const allTasksDone = tasks.length > 0 && tasks.every(t => t.done)
  const streak = dayStats.focusSessions

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white/50 text-sm">Loading FocusFlow...</div>
      </div>
    )
  }

  return (
    <div
      className={`min-h-screen transition-all duration-1000 ${isFlowState ? '' : ''}`}
      style={isFlowState ? {
        background: 'radial-gradient(ellipse at 50% 0%, rgba(139,92,246,0.15) 0%, transparent 60%), linear-gradient(to bottom, #0a0a14, #050510)'
      } : {
        background: 'linear-gradient(to bottom, #0a0a14, #050510)'
      }}
    >
      <div className="max-w-2xl mx-auto px-4 py-8 md:py-12">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="text-2xl">{greeting.emoji}</span>
            <span className="text-white/60 text-sm font-medium tracking-wide uppercase">
              {greeting.text}, Pengu
            </span>
          </div>
          <h1 className="text-4xl font-bold text-white tracking-tight">
            Focus<span className={`${isFlowState ? 'text-violet-400' : 'text-indigo-400'} transition-colors duration-500`}>Flow</span>
          </h1>
          {isFlowState && (
            <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-500/20 border border-violet-500/40">
              <span className="text-violet-300 text-sm font-medium">⚡ Flow State</span>
              <span className="text-violet-400/70 text-xs">× {consecutiveFocus}</span>
            </div>
          )}
        </div>

        {/* ── Flow State Banner ───────────────────────────────────────────── */}
        {isFlowState && flowQuote && (
          <div className="mb-6 p-4 rounded-2xl bg-violet-500/10 border border-violet-500/30 text-center">
            <p className="text-violet-300 text-sm italic">&ldquo;{flowQuote}&rdquo;</p>
          </div>
        )}

        {/* ── Mode Selector ──────────────────────────────────────────────── */}
        <div className="flex gap-2 mb-8 glass rounded-2xl p-1.5">
          {MODES.map(m => (
            <button
              key={m.id}
              onClick={() => switchMode(m.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200
                ${mode === m.id
                  ? m.id === 'focus'
                    ? isFlowState
                      ? 'bg-violet-600 text-white shadow-lg shadow-violet-900/50'
                      : 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50'
                    : m.id === 'shortBreak'
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/50'
                    : 'bg-cyan-600 text-white shadow-lg shadow-cyan-900/50'
                  : 'text-white/50 hover:text-white/80'
                }`}
            >
              <span>{m.emoji}</span>
              <span className="hidden sm:inline">{m.label}</span>
            </button>
          ))}
        </div>

        {/* ── Timer ──────────────────────────────────────────────────────── */}
        <div className="flex flex-col items-center mb-8">
          <div className={`relative transition-all duration-500 ${isRunning && mode === 'focus' ? 'scale-105' : ''}`}>
            {/* Glow effect in flow state */}
            {isFlowState && isRunning && (
              <div className="absolute inset-0 rounded-full flow-glow" />
            )}

            <CircleTimer
              progress={progress}
              mode={mode}
              isRunning={isRunning}
              isFlowState={isFlowState}
            />

            {/* Time display in center */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div
                className={`text-5xl font-mono font-bold tabular-nums transition-colors duration-300
                  ${flashCompleted ? 'text-green-400' : 'text-white'}`}
              >
                {formatTime(timeLeft)}
              </div>
              <div className="text-white/40 text-xs mt-1 font-medium uppercase tracking-widest">
                {mode === 'focus' ? 'deep work' : mode === 'shortBreak' ? 'short break' : 'long break'}
              </div>
              {isFlowState && mode === 'focus' && (
                <div className="text-violet-400/80 text-xs mt-1">flow × {consecutiveFocus}</div>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="flex gap-4 mt-6">
            <button
              onClick={resetTimer}
              className="w-12 h-12 rounded-full glass glass-hover flex items-center justify-center text-white/50 hover:text-white transition-all"
              title="Reset (R)"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>

            <button
              onClick={toggleTimer}
              className={`w-20 h-20 rounded-full flex items-center justify-center text-white font-bold text-lg transition-all duration-200 shadow-2xl
                ${isRunning
                  ? 'bg-white/10 hover:bg-white/20 border border-white/20'
                  : isFlowState
                  ? 'bg-violet-600 hover:bg-violet-500 shadow-violet-900/50 pulse-ring'
                  : mode === 'focus'
                  ? 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-900/50'
                  : mode === 'shortBreak'
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-cyan-600 hover:bg-cyan-500'
                }`}
              title="Play/Pause (Space)"
            >
              {isRunning ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: 3 }}>
                  <polygon points="5,3 19,12 5,21" />
                </svg>
              )}
            </button>

            {/* Skip / next mode hint */}
            <button
              onClick={() => {
                const currentIdx = MODES.findIndex(m => m.id === mode)
                const nextMode = MODES[(currentIdx + 1) % MODES.length].id
                switchMode(nextMode)
              }}
              className="w-12 h-12 rounded-full glass glass-hover flex items-center justify-center text-white/50 hover:text-white transition-all"
              title="Skip to next mode"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="5,4 15,12 5,20" />
                <line x1="19" y1="5" x2="19" y2="19" />
              </svg>
            </button>
          </div>

          <p className="text-white/20 text-xs mt-4">Space to play/pause · R to reset</p>
        </div>

        {/* ── Stats Row ───────────────────────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-3 mb-8">
          <StatCard label="Focus Sessions" value={dayStats.focusSessions} emoji="🎯" />
          <StatCard label="Focus Minutes" value={dayStats.totalFocusMinutes} emoji="⏱️" />
          <StatCard label="Tasks Done" value={dayStats.tasksCompleted} emoji="✅" />
        </div>

        {/* ── MIT Tasks ───────────────────────────────────────────────────── */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-white font-bold text-lg">Today&apos;s MITs</h2>
              <p className="text-white/40 text-xs">Most Important Tasks (max 3)</p>
            </div>
            <div className="flex gap-2 items-center">
              {allTasksDone && (
                <span className="text-green-400 text-sm font-medium animate-bounce">All done! 🎉</span>
              )}
              {tasks.some(t => t.done) && (
                <button
                  onClick={clearDone}
                  className="text-white/30 hover:text-white/60 text-xs transition-colors"
                >
                  clear done
                </button>
              )}
              <span className="glass px-3 py-1 rounded-full text-white/60 text-xs font-mono">
                {tasks.length}/3
              </span>
            </div>
          </div>

          <div className="space-y-2 mb-3">
            {tasks.map(task => (
              <TaskItem
                key={task.id}
                task={task}
                onToggle={toggleTask}
                onDelete={deleteTask}
              />
            ))}

            {tasks.length === 0 && (
              <div className="glass rounded-xl p-6 text-center">
                <p className="text-white/30 text-sm">No tasks yet. What&apos;s your most important work today?</p>
              </div>
            )}
          </div>

          {tasks.length < 3 && (
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={newTaskText}
                onChange={e => setNewTaskText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addTask()}
                placeholder={`Add MIT #${tasks.length + 1}...`}
                className="flex-1 glass rounded-xl px-4 py-3 text-white text-sm placeholder:text-white/25
                  focus:outline-none focus:border-indigo-500/50 transition-colors"
              />
              <button
                onClick={addTask}
                disabled={!newTaskText.trim()}
                className="glass glass-hover rounded-xl px-4 py-3 text-white/60 hover:text-white disabled:opacity-30
                  transition-all text-sm font-medium"
              >
                Add
              </button>
            </div>
          )}
        </div>

        {/* ── Streak / Flow State Info ────────────────────────────────────── */}
        {consecutiveFocus > 0 && (
          <div className={`glass rounded-2xl p-4 mb-6 flex items-center gap-3
            ${isFlowState ? 'border-violet-500/30' : ''}`}
          >
            <div className="text-2xl">{isFlowState ? '🌊' : '🔥'}</div>
            <div>
              <div className="text-white/90 text-sm font-medium">
                {isFlowState
                  ? `Flow State active — ${consecutiveFocus} consecutive sessions`
                  : `${consecutiveFocus} consecutive session${consecutiveFocus > 1 ? 's' : ''} — ${FLOW_THRESHOLD - consecutiveFocus} more for Flow`}
              </div>
              <div className="text-white/40 text-xs mt-0.5">
                {isFlowState
                  ? 'Deep focus unlocked. Keep the momentum.'
                  : 'Take a break after this, then keep going.'}
              </div>
            </div>
            {!isFlowState && (
              <div className="ml-auto flex gap-1">
                {Array.from({ length: FLOW_THRESHOLD }).map((_, i) => (
                  <div
                    key={i}
                    className={`w-2 h-2 rounded-full transition-colors duration-300
                      ${i < consecutiveFocus ? 'bg-indigo-400' : 'bg-white/10'}`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Today&apos;s Date & Footer ────────────────────────────────────── */}
        <div className="text-center">
          <p className="text-white/20 text-xs">
            {new Date().toLocaleDateString('en-SG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
          <p className="text-white/15 text-xs mt-1">
            Built by PengPeng 🐧 · Daily Surprise Service {new Date().toISOString().split('T')[0]}
          </p>
        </div>
      </div>
    </div>
  )
}

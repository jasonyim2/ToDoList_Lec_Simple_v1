"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { cn } from "@/lib/utils"
import {
  Plus,
  Check,
  Trash2,
  Clock,
  CalendarDays,
  BookOpen,
  X,
  History,
  ChevronDown,
} from "lucide-react"
import { saveToGoogleSheet } from "@/lib/googleSheets"

// ========== Types ==========
interface Task {
  id: number
  title: string
  priority: string
  dueDate: string
  dueTime: string
  completed: boolean
  completedAt: string | null
  createdAt: string
}

type TabKey = "today" | "memento" | "long-term"

const STORAGE_KEYS: Record<TabKey, string> = {
  today: "franklin-tasks",
  memento: "franklin-memento",
  "long-term": "franklin-long-term",
}

const TAB_TITLES: Record<TabKey, string> = {
  today: "오늘의 할 일",
  memento: "Memento",
  "long-term": "장기 목표",
}

const PRIORITIES = ["N", "A1", "A2", "A3", "B", "C", "L"] as const
const PRIORITY_LABELS: Record<string, string> = {
  N: "N - Now",
  A1: "A1 - 최우선",
  A2: "A2 - 우선",
  A3: "A3 - 필수",
  B: "B - 중요",
  C: "C - 선택",
  L: "L - Later",
}

const PRIORITY_ORDER: Record<string, number> = {
  N: 0, A1: 1, A2: 2, A3: 3, A: 3, B: 4, C: 5, L: 6,
}

// ========== Helpers ==========
function formatDateDisplay(dateStr: string) {
  if (!dateStr) return ""
  const d = new Date(dateStr)
  return d.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })
}

function getWeekKey(date: Date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7))
  const week1 = new Date(d.getFullYear(), 0, 4)
  const weekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7)
  return `${d.getFullYear()}-W${String(weekNum).padStart(2, "0")}`
}

function formatWeekKey(key: string) {
  const [year, week] = key.split("-W")
  return `${year}년 ${Number(week)}주차`
}

function getHours() {
  const h: string[] = []
  for (let i = 0; i < 24; i++) h.push(String(i).padStart(2, "0"))
  return h
}

function getNowDefaults() {
  const now = new Date()
  return {
    date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    hour: "23",
    minute: "45",
  }
}

// ========== Priority Pill ==========
function PriorityBadge({ priority, size = "sm" }: { priority: string; size?: "sm" | "md" }) {
  const colorMap: Record<string, string> = {
    N: "bg-[#dc2626] text-[#fff]",
    A1: "bg-[#ea580c] text-[#fff]",
    A2: "bg-[#d97706] text-[#fff]",
    A3: "bg-[#ca8a04] text-[#fff]",
    A: "bg-[#ca8a04] text-[#fff]",
    B: "bg-[#0d9488] text-[#fff]",
    C: "bg-[#2563eb] text-[#fff]",
    L: "bg-[#64748b] text-[#fff]",
  }
  const cls = colorMap[priority] || "bg-muted text-muted-foreground"
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold flex-shrink-0 shadow-sm",
        size === "sm" ? "w-8 h-8 text-[11px]" : "w-9 h-9 text-xs",
        cls
      )}
    >
      {priority}
    </span>
  )
}

// ========== Main App ==========
export default function FranklinPlanner() {
  const [currentTab, setCurrentTab] = useState<TabKey>("today")
  const [tasks, setTasks] = useState<Task[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)

  // Form state
  const [formPriority, setFormPriority] = useState("N")
  const [formTitle, setFormTitle] = useState("")
  const [formDate, setFormDate] = useState("")
  const [formHour, setFormHour] = useState("23")
  const [formMinute, setFormMinute] = useState("45")

  const titleInputRef = useRef<HTMLInputElement>(null)

  // Load tasks from localStorage on tab change
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS[currentTab])
      setTasks(saved ? JSON.parse(saved) : [])
    } catch {
      setTasks([])
    }
  }, [currentTab])

  // Save tasks to localStorage
  const saveTasks = useCallback(
    (newTasks: Task[]) => {
      setTasks(newTasks)
      try {
        localStorage.setItem(STORAGE_KEYS[currentTab], JSON.stringify(newTasks))

        // Google Sheets Integration Removed
      } catch { /* ignore */ }
    },
    [currentTab]
  )

  // Set form defaults
  useEffect(() => {
    const d = getNowDefaults()
    setFormDate(d.date)
    setFormHour(d.hour)
    setFormMinute(d.minute)
  }, [])

  // Handle add task
  const handleAddTask = useCallback(async () => {
    if (!formTitle.trim()) return
    const newTask: Task = {
      id: Date.now(),
      title: formTitle.trim(),
      priority: formPriority,
      dueDate: formDate,
      dueTime: `${formHour}:${formMinute}`,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    }
    saveTasks([...tasks, newTask])
    setFormTitle("")
    setFormOpen(false)
    titleInputRef.current?.focus()

    // 구글 시트 연동
    if (currentTab === "today") {
      await saveToGoogleSheet("daily_tasks", {
        task_id: newTask.id.toString(),
        date: newTask.dueDate,
        cutoff_date: "",
        title: newTask.title,
        priority: newTask.priority,
        status: "Todo",
        due_time: newTask.dueTime,
        category: "",
        created_at: newTask.createdAt,
        updated_at: newTask.createdAt
      })
    } else if (currentTab === "memento") {
      await saveToGoogleSheet("memento_logs", {
        memento_id: newTask.id.toString(),
        date: newTask.dueDate,
        content: newTask.title,
        emotion_tag: newTask.priority,
        created_at: newTask.createdAt
      })
    } else if (currentTab === "long-term") {
      await saveToGoogleSheet("long_term_goals", {
        goal_id: newTask.id.toString(),
        date: newTask.dueDate,
        title: newTask.title,
        status: "Todo",
        is_changed: "false",
        last_updated: newTask.createdAt,
        created_at: newTask.createdAt
      })
    }
  }, [formTitle, formPriority, formDate, formHour, formMinute, tasks, saveTasks, currentTab])

  const toggleTask = useCallback(
    (id: number) => {
      saveTasks(
        tasks.map((t) =>
          t.id === id
            ? { ...t, completed: !t.completed, completedAt: !t.completed ? new Date().toISOString() : null }
            : t
        )
      )
    },
    [tasks, saveTasks]
  )

  const deleteTask = useCallback(
    (id: number) => {
      saveTasks(tasks.filter((t) => t.id !== id))
    },
    [tasks, saveTasks]
  )

  // Sorted tasks
  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1
      const pa = PRIORITY_ORDER[a.priority] ?? 99
      const pb = PRIORITY_ORDER[b.priority] ?? 99
      if (pa !== pb) return pa - pb
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
  }, [tasks])

  const activeCount = tasks.filter((t) => !t.completed).length

  // History grouped by week
  const historyGroups = useMemo(() => {
    const completed = tasks.filter((t) => t.completed)
    const grouped: Record<string, Task[]> = {}
    completed.forEach((t) => {
      const key = getWeekKey(new Date(t.completedAt || t.createdAt))
      if (!grouped[key]) grouped[key] = []
      grouped[key].push(t)
    })
    return Object.entries(grouped).sort(([a], [b]) => b.localeCompare(a))
  }, [tasks])

  // Current date for header
  const now = new Date()
  const headerDate = now.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
  const headerDay = now.toLocaleDateString("en-US", { weekday: "long" })

  return (
    <main className="mesh-gradient min-h-dvh flex flex-col items-center py-4 px-3 sm:py-6 sm:px-4">
      {/* Planner Container */}
      <div className="w-full max-w-4xl glass-surface rounded-2xl overflow-hidden flex flex-col min-h-[90dvh]">

        {/* Header */}
        <header className="bg-[#1e293b]/90 backdrop-blur-xl text-[#f1f5f9] px-4 py-4 sm:px-6 sm:py-5 border-b border-[#334155]/50">
          <div className="flex justify-between items-end gap-3">
            <div className="flex-1 min-w-0">
              <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-wide text-[#f8fafc]">
                Franklin Planner
              </h1>
              <p className="text-[11px] text-[#94a3b8] font-light tracking-[0.2em] uppercase mt-0.5">
                Prioritize &middot; Plan &middot; Execute
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
              <button
                onClick={() => setHistoryOpen(true)}
                className="text-[#cbd5e1]/80 hover:text-[#f1f5f9] hover:bg-[#f1f5f9]/10 px-2.5 py-1 rounded-lg transition-all text-xs flex items-center gap-1.5 border border-[#475569]/40"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Weekly History</span>
              </button>
              <div className="text-right">
                <div className="font-serif text-base sm:text-lg text-[#e2e8f0] border-b border-[#475569]/40 pb-0.5">
                  {headerDate}
                </div>
                <div className="text-[10px] text-[#64748b] mt-0.5 uppercase tracking-wider">{headerDay}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Tab Navigation */}
        <nav className="flex border-b border-border bg-secondary/40 backdrop-blur-md">
          {(["today", "memento", "long-term"] as TabKey[]).map((tab) => {
            const isActive = currentTab === tab
            const colorMap: Record<TabKey, { active: string; inactive: string }> = {
              today: {
                active: "bg-[#2563eb] text-[#fff] shadow-inner",
                inactive: "bg-[#eff6ff]/60 text-[#1e40af] hover:bg-[#dbeafe]/80",
              },
              memento: {
                active: "bg-[#0d9488] text-[#fff] shadow-inner",
                inactive: "bg-[#f0fdfa]/60 text-[#115e59] hover:bg-[#ccfbf1]/80",
              },
              "long-term": {
                active: "bg-[#16a34a] text-[#fff] shadow-inner",
                inactive: "bg-[#f0fdf4]/60 text-[#166534] hover:bg-[#dcfce7]/80",
              },
            }
            return (
              <button
                key={tab}
                onClick={() => setCurrentTab(tab)}
                className={cn(
                  "flex-1 py-2.5 text-center font-sans text-sm font-medium transition-all duration-200",
                  isActive ? cn(colorMap[tab].active, "font-bold") : colorMap[tab].inactive
                )}
                role="tab"
                aria-selected={isActive}
              >
                {TAB_TITLES[tab]}
              </button>
            )
          })}
        </nav>

        {/* Input Section - Compact inline form or expandable panel */}
        <InputSection
          formOpen={formOpen}
          setFormOpen={setFormOpen}
          formPriority={formPriority}
          setFormPriority={setFormPriority}
          formTitle={formTitle}
          setFormTitle={setFormTitle}
          formDate={formDate}
          setFormDate={setFormDate}
          formHour={formHour}
          setFormHour={setFormHour}
          formMinute={formMinute}
          setFormMinute={setFormMinute}
          onSubmit={handleAddTask}
          titleInputRef={titleInputRef}
        />

        {/* Task List */}
        <div className="flex-1 px-4 py-4 sm:px-6 overflow-y-auto">
          <div className="flex justify-between items-center mb-3 border-b border-border pb-2">
            <h2 className="font-sans text-lg sm:text-xl font-bold text-foreground">
              {TAB_TITLES[currentTab]}
            </h2>
            <span className="text-xs font-semibold bg-secondary text-secondary-foreground px-3 py-1 rounded-full">
              {activeCount}개 남음
            </span>
          </div>

          {sortedTasks.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground italic font-sans text-sm">
              계획된 일정이 없습니다.
              <br />
              오늘의 가장 중요한 일부터 시작해보세요.
            </div>
          ) : (
            <div className="flex flex-col">
              {sortedTasks.map((task) => (
                <TaskRow key={task.id} task={task} onToggle={toggleTask} onDelete={deleteTask} />
              ))}
            </div>
          )}
        </div>

        {/* Footer Quote */}
        <footer className="px-4 py-3 border-t border-border text-center bg-secondary/30 backdrop-blur-sm">
          <p className="font-serif italic text-muted-foreground text-xs sm:text-sm leading-relaxed">
            {'"Planning is bringing the future into the present so that you can do something about it now."'}
          </p>
        </footer>
      </div>

      {/* Floating Add Button (mobile shortcut) */}
      <button
        onClick={() => setFormOpen(true)}
        className={cn(
          "fixed bottom-6 right-6 z-30 sm:hidden",
          "flex items-center justify-center",
          "w-14 h-14 rounded-full",
          "bg-[#1e293b] text-[#f1f5f9]",
          "shadow-xl hover:shadow-2xl",
          "transition-all duration-300 hover:scale-105 active:scale-95"
        )}
        aria-label="할 일 추가"
      >
        <Plus className="w-6 h-6" strokeWidth={2.5} />
      </button>

      {/* History Modal */}
      {historyOpen && (
        <HistoryModal
          groups={historyGroups}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </main>
  )
}

// ========== Input Section ==========
function InputSection({
  formOpen,
  setFormOpen,
  formPriority,
  setFormPriority,
  formTitle,
  setFormTitle,
  formDate,
  setFormDate,
  formHour,
  setFormHour,
  formMinute,
  setFormMinute,
  onSubmit,
  titleInputRef,
}: {
  formOpen: boolean
  setFormOpen: (v: boolean) => void
  formPriority: string
  setFormPriority: (v: string) => void
  formTitle: string
  setFormTitle: (v: string) => void
  formDate: string
  setFormDate: (v: string) => void
  formHour: string
  setFormHour: (v: string) => void
  formMinute: string
  setFormMinute: (v: string) => void
  onSubmit: () => void
  titleInputRef: React.RefObject<HTMLInputElement | null>
}) {
  const hours = getHours()

  return (
    <section className="px-4 py-3 sm:px-6 sm:py-4 border-b border-border bg-secondary/20 backdrop-blur-sm">
      {/* Always visible: compact row */}
      <div className="flex items-center gap-2">
        <input
          ref={titleInputRef}
          type="text"
          value={formTitle}
          onChange={(e) => setFormTitle(e.target.value)}
          onFocus={() => setFormOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmit()
          }}
          placeholder="오늘 해야 할 일은 무엇인가요?"
          className={cn(
            "flex-1 bg-background/60 backdrop-blur-sm border border-border",
            "rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50",
            "outline-none focus:ring-2 focus:ring-accent/30 transition-all"
          )}
        />
        <button
          onClick={onSubmit}
          disabled={!formTitle.trim()}
          className={cn(
            "flex items-center justify-center w-10 h-10 rounded-xl flex-shrink-0",
            "transition-all duration-200 active:scale-90",
            formTitle.trim()
              ? "bg-[#1e293b] text-[#f1f5f9] shadow-md hover:shadow-lg"
              : "bg-muted text-muted-foreground cursor-not-allowed"
          )}
          aria-label="추가"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} />
        </button>
      </div>

      {/* Expandable detail row */}
      <div
        className={cn(
          "overflow-hidden transition-all duration-300 ease-out",
          formOpen ? "max-h-40 opacity-100 mt-3" : "max-h-0 opacity-0 mt-0"
        )}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Priority */}
          <div className="relative">
            <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
              우선순위
            </label>
            <div className="relative">
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value)}
                className={cn(
                  "w-full appearance-none bg-background/60 backdrop-blur-sm border border-border",
                  "rounded-lg px-3 py-2 text-sm text-foreground font-sans",
                  "outline-none focus:ring-2 focus:ring-accent/30 transition-all pr-8"
                )}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          {/* Due Date */}
          <div>
            <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
              마감 날짜
            </label>
            <input
              type="date"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
              className={cn(
                "w-full bg-background/60 backdrop-blur-sm border border-border",
                "rounded-lg px-3 py-2 text-sm text-foreground",
                "outline-none focus:ring-2 focus:ring-accent/30 transition-all"
              )}
            />
          </div>

          {/* Time */}
          <div>
            <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
              마감 시간
            </label>
            <div className="flex items-center gap-1">
              <div className="relative flex-1">
                <select
                  value={formHour}
                  onChange={(e) => setFormHour(e.target.value)}
                  className={cn(
                    "w-full appearance-none bg-background/60 backdrop-blur-sm border border-border",
                    "rounded-lg px-2 py-2 text-sm text-foreground text-center",
                    "outline-none focus:ring-2 focus:ring-accent/30 transition-all"
                  )}
                >
                  {hours.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
              <span className="text-muted-foreground text-sm">:</span>
              <div className="relative flex-1">
                <select
                  value={formMinute}
                  onChange={(e) => setFormMinute(e.target.value)}
                  className={cn(
                    "w-full appearance-none bg-background/60 backdrop-blur-sm border border-border",
                    "rounded-lg px-2 py-2 text-sm text-foreground text-center",
                    "outline-none focus:ring-2 focus:ring-accent/30 transition-all"
                  )}
                >
                  {["00", "15", "30", "45"].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Collapse */}
          <div className="flex items-end">
            <button
              onClick={() => setFormOpen(false)}
              className="w-full py-2 rounded-lg text-xs font-medium text-muted-foreground hover:bg-muted/50 transition-all"
            >
              접기
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

// ========== Task Row ==========
function TaskRow({
  task,
  onToggle,
  onDelete,
}: {
  task: Task
  onToggle: (id: number) => void
  onDelete: (id: number) => void
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-3 px-3 py-3",
        "border-b border-border/50",
        "hover:bg-secondary/20 transition-colors duration-150",
        task.completed && "opacity-50"
      )}
    >
      {/* Priority Badge */}
      <PriorityBadge priority={task.priority} />

      {/* Content - clickable to toggle */}
      <button
        onClick={() => onToggle(task.id)}
        className="flex-1 min-w-0 text-left"
      >
        <p
          className={cn(
            "text-sm font-medium leading-snug text-foreground",
            task.completed && "line-through text-muted-foreground"
          )}
        >
          {task.title}
        </p>
        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground">
          {task.dueDate && (
            <span className="flex items-center gap-0.5">
              <CalendarDays className="w-3 h-3" />
              {formatDateDisplay(task.dueDate)}
            </span>
          )}
          {task.dueTime && (
            <span className="flex items-center gap-0.5">
              <Clock className="w-3 h-3" />
              {task.dueTime}
            </span>
          )}
        </div>
      </button>

      {/* Actions */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          onClick={() => onToggle(task.id)}
          className={cn(
            "w-8 h-8 flex items-center justify-center rounded-full border-2 transition-all duration-200",
            task.completed
              ? "bg-[#16a34a] border-[#16a34a] text-[#fff]"
              : "border-border text-muted-foreground/40 hover:border-[#16a34a] hover:text-[#16a34a]"
          )}
          aria-label={task.completed ? "완료 취소" : "완료 하기"}
        >
          <Check className="w-3.5 h-3.5" strokeWidth={3} />
        </button>
        <button
          onClick={() => onDelete(task.id)}
          className="w-8 h-8 flex items-center justify-center rounded-full text-muted-foreground/30 hover:text-destructive transition-colors"
          aria-label="삭제"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

// ========== History Modal ==========
function HistoryModal({
  groups,
  onClose,
}: {
  groups: [string, Task[]][]
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/15 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="glass-surface w-full max-w-2xl h-[80vh] rounded-2xl flex flex-col overflow-hidden mx-4 animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="bg-[#1e293b]/90 backdrop-blur-xl text-[#f1f5f9] px-5 py-4 flex justify-between items-center">
          <h3 className="font-serif text-lg font-bold flex items-center gap-2 text-[#f8fafc]">
            <History className="w-5 h-5" />
            Weekly History
          </h3>
          <button
            onClick={onClose}
            className="text-[#94a3b8] hover:text-[#f1f5f9] transition-colors p-1"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 bg-background/50 backdrop-blur-sm">
          {groups.length === 0 ? (
            <div className="text-center text-muted-foreground italic font-serif py-10 text-sm">
              No completed tasks in history.
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {groups.map(([weekKey, weekTasks]) => (
                <div key={weekKey}>
                  <h4 className="font-serif text-base font-bold text-foreground border-b-2 border-accent pb-1 mb-3 inline-block">
                    {formatWeekKey(weekKey)}
                  </h4>
                  <div className="glass-surface-subtle rounded-xl overflow-hidden">
                    {weekTasks.map((task, i) => (
                      <div
                        key={task.id}
                        className={cn(
                          "flex items-center justify-between px-4 py-3",
                          i < weekTasks.length - 1 && "border-b border-border/40"
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <PriorityBadge priority={task.priority} size="sm" />
                          <span className="text-sm text-muted-foreground line-through truncate">
                            {task.title}
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground flex-shrink-0 ml-2">
                          {new Date(task.completedAt || task.createdAt).toLocaleDateString("ko-KR")} 완료
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

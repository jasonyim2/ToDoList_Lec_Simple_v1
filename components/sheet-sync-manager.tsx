"use client"
import { useEffect, useRef } from "react"

export default function SheetSyncManager() {
    const syncedRef = useRef(false)

    useEffect(() => {
        if (syncedRef.current) return
        syncedRef.current = true

        const syncYesterdayData = async () => {
            try {
                const today = new Date()
                const yesterday = new Date(today)
                yesterday.setDate(today.getDate() - 1)
                const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`

                const lastSyncedDate = localStorage.getItem("last_synced_date")
                if (lastSyncedDate && lastSyncedDate >= yStr) {
                    return // Already synced
                }

                const getItems = (key: string) => {
                    try {
                        return JSON.parse(localStorage.getItem(key) || "[]")
                    } catch {
                        return []
                    }
                }

                const rawTasks = getItems("franklin-tasks")
                const rawMementos = getItems("franklin-memento")
                const rawGoals = getItems("franklin-long-term")

                // Filter for yesterday
                const filterYesterday = (item: any) => {
                    return item.dueDate === yStr || item.createdAt.startsWith(yStr) || (item.completedAt && item.completedAt.startsWith(yStr))
                }

                const tasks = rawTasks.filter(filterYesterday).map((t: any) => ({
                    task_id: String(t.id),
                    date: t.dueDate || yStr,
                    title: t.title,
                    priority: t.priority,
                    status: t.completed ? "Completed" : "Pending",
                    due_time: t.dueTime || "",
                    category: "Task",
                    created_at: t.createdAt,
                    updated_at: t.completedAt || t.createdAt
                }))

                const mementos = rawMementos.filter(filterYesterday).map((m: any) => ({
                    memento_id: String(m.id),
                    date: m.dueDate || yStr,
                    content: m.title,
                    created_at: m.createdAt,
                }))

                const goals = rawGoals.filter(filterYesterday).map((g: any) => ({
                    goal_id: String(g.id),
                    date: g.dueDate || yStr,
                    title: g.title,
                    status: g.completed ? "Completed" : "In Progress",
                    is_changed: "false",
                    created_at: g.createdAt,
                }))

                if (tasks.length === 0 && mementos.length === 0 && goals.length === 0) {
                    localStorage.setItem("last_synced_date", yStr)
                    return
                }

                const res = await fetch("/api/sync-sheets", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ tasks, mementos, goals })
                })

                if (res.ok) {
                    localStorage.setItem("last_synced_date", yStr)
                } else {
                    console.error("Failed to sync sheets:", await res.text())
                }
            } catch (err) {
                console.error("Failed to sync yesterday's data:", err)
            }
        }

        // Attempt sync after a small delay to avoid blocking render
        setTimeout(syncYesterdayData, 5000)
    }, [])

    return null
}

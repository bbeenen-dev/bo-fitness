'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export type HistoryItem = {
  id: string
  scheduled_date: string
  status: string
  total_duration_min: number | null
  session_workouts: {
    id: string
    is_completed: boolean
    workouts: {
      name: string
      estimated_duration_min: number
      muscle_groups: {
        name: string
      } | null
    } | null
  }[]
}

function calculateSessionScore(session: HistoryItem): number {
  const items = session.session_workouts ?? []
  if (items.length === 0) return 0

  const completedCount = items.filter((i) => i.is_completed).length
  const completionRatio = completedCount / items.length
  const durationMin =
    session.total_duration_min ??
    items.reduce((sum, i) => sum + (i.workouts?.estimated_duration_min ?? 0), 0)

  const completionPoints = Math.round(completionRatio * 50)
  const durationPoints = Math.min(30, Math.round((durationMin / 60) * 30))
  const statusPoints = session.status === 'completed' ? 20 : 10

  return Math.min(100, completionPoints + durationPoints + statusPoints)
}

export function HistorieClient({
  initialSessions,
}: {
  initialSessions: HistoryItem[]
}) {
  const [sessions, setSessions] = useState<HistoryItem[]>(initialSessions)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(initialSessions.length === 10)

  async function loadOlderSessions() {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)

    const supabase = createClient()
    const from = sessions.length
    const to = from + 9

    const { data } = await supabase
      .from('training_sessions')
      .select(
        `
        id,
        scheduled_date,
        status,
        total_duration_min,
        session_workouts (
          id,
          is_completed,
          workouts (
            name,
            estimated_duration_min,
            muscle_groups ( name )
          )
        )
      `
      )
      .order('scheduled_date', { ascending: false })
      .range(from, to)

    const nextItems = (data ?? []) as unknown as HistoryItem[]

    setSessions((prev) => [...prev, ...nextItems])
    setHasMore(nextItems.length === 10)
    setLoadingMore(false)
  }

  return (
    <div className="space-y-3.5 text-white">
      {sessions.length === 0 ? (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900 px-6 py-5 text-lg font-black tracking-wide text-white uppercase">
          GEEN TRAININGEN
        </div>
      ) : (
        sessions.map((session) => {
          const muscles = Array.from(
            new Set(
              (session.session_workouts ?? [])
                .map((sw) => sw.workouts?.muscle_groups?.name)
                .filter((name): name is string => Boolean(name))
            )
          )
          const score = calculateSessionScore(session)

          return (
            <article
              key={session.id}
              className="space-y-3 rounded-3xl border border-zinc-800 bg-zinc-900 p-5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xl font-black tracking-wide text-white uppercase tabular-nums">
                  {session.scheduled_date}
                </span>
                <span className="text-sm font-black tracking-wider text-zinc-300 uppercase tabular-nums">
                  SCORE {score}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold tracking-wider text-zinc-400 uppercase">
                <span>
                  {muscles.length > 0 ? muscles.join(' • ') : 'GEEN SPIERGROEP'}
                </span>
                <span>
                  {session.status === 'completed' ? 'AFGEROND' : 'GEPLAND'}
                </span>
              </div>

              {(session.session_workouts ?? []).length > 0 && (
                <div className="space-y-2 border-t border-zinc-800 pt-3">
                  {session.session_workouts.map((sw) => (
                    <Link
                      key={sw.id}
                      href={`/dashboard/log/${sw.id}`}
                      className="flex min-h-12 items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-sm font-black tracking-wide text-white uppercase transition-colors hover:border-white hover:bg-zinc-800"
                    >
                      <span>{sw.workouts?.name ?? 'WORKOUT'}</span>
                      <span className="text-xs font-extrabold tracking-wider text-zinc-300 uppercase">
                        {sw.is_completed ? 'GEREED' : 'OPEN'}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </article>
          )
        })
      )}

      {hasMore && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={() => void loadOlderSessions()}
          className="flex min-h-14 w-full items-center justify-center rounded-3xl border border-zinc-700 bg-zinc-900 px-5 py-3 text-base font-black tracking-wide text-white uppercase transition-colors hover:border-white hover:bg-zinc-800 disabled:opacity-40"
        >
          {loadingMore ? 'LADEN...' : 'MEER LADEN'}
        </button>
      )}
    </div>
  )
}
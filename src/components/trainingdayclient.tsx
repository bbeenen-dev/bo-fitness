'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export type PlannedWorkoutItem = {
  sessionWorkoutId: string
  workoutName: string
  muscleGroupName: string | null
  isCompleted: boolean
}

export function TrainingDayClient({
  dateStr,
  initialWorkouts,
}: {
  dateStr: string
  initialWorkouts: PlannedWorkoutItem[]
}) {
  const router = useRouter()
  const [workouts, setWorkouts] = useState<PlannedWorkoutItem[]>(initialWorkouts)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleDelete(sessionWorkoutId: string) {
    if (deletingId) return
    if (!window.confirm('WEET JE HET ZEKER?')) return

    setErrorMsg(null)
    setDeletingId(sessionWorkoutId)

    const supabase = createClient()
    const { data: deletedRows, error } = await supabase
      .from('session_workouts')
      .delete()
      .eq('id', sessionWorkoutId)
      .select('id')

    setDeletingId(null)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    if (!deletedRows || deletedRows.length === 0) {
      setErrorMsg('NIET VERWIJDERD (CONTROLEER RLS)')
      return
    }

    setWorkouts((prev) =>
      prev.filter((w) => w.sessionWorkoutId !== sessionWorkoutId)
    )
    router.refresh()
  }

  if (workouts.length === 0) {
    return (
      <div className="space-y-4">
        {errorMsg && (
          <div className="rounded-3xl border border-rose-500/60 bg-zinc-900 px-5 py-4 text-sm font-black tracking-wide text-white uppercase">
            {errorMsg}
          </div>
        )}

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900 px-6 py-6">
          <p className="text-xl font-black tracking-wide text-white uppercase">
            GEEN TRAINING GEPLAND
          </p>
        </div>

        <Link
          href={`/dashboard/plannen?date=${dateStr}`}
          className="flex min-h-20 w-full items-center rounded-3xl border-2 border-white bg-zinc-900 px-6 py-5 text-xl font-black tracking-wide text-white uppercase transition-colors hover:bg-zinc-800 sm:text-2xl"
        >
          <span>TRAINING SAMENSTELLEN</span>
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-3.5">
      {errorMsg && (
        <div className="rounded-3xl border border-rose-500/60 bg-zinc-900 px-5 py-4 text-sm font-black tracking-wide text-white uppercase">
          {errorMsg}
        </div>
      )}

      <nav aria-label="Workouts van deze dag" className="space-y-3.5">
        {workouts.map((item) => (
          <div
            key={item.sessionWorkoutId}
            className="flex min-h-20 w-full items-center justify-between gap-3 rounded-3xl border border-zinc-800 bg-zinc-900 px-5 py-4 text-white"
          >
            <Link
              href={`/dashboard/log/${item.sessionWorkoutId}`}
              className="flex min-w-0 flex-1 flex-col justify-center text-left"
            >
              <span className="truncate text-xl font-black tracking-wide text-white uppercase sm:text-2xl">
                {item.workoutName}
              </span>

              <div className="mt-1 flex items-center gap-3 text-sm font-extrabold tracking-wider uppercase">
                {item.muscleGroupName && (
                  <span className="text-zinc-400">{item.muscleGroupName}</span>
                )}
                {item.isCompleted && (
                  <span className="text-white">AFGEROND</span>
                )}
              </div>
            </Link>

            {!item.isCompleted && (
              <button
                type="button"
                disabled={deletingId === item.sessionWorkoutId}
                onClick={() => void handleDelete(item.sessionWorkoutId)}
                className="flex min-h-12 shrink-0 items-center justify-center rounded-2xl border-2 border-rose-500 bg-zinc-950 px-4 py-2 text-xs font-black tracking-wider text-white uppercase transition-colors hover:bg-rose-950/50 disabled:opacity-40"
              >
                {deletingId === item.sessionWorkoutId ? '...' : 'VERWIJDER'}
              </button>
            )}
          </div>
        ))}
      </nav>

      <Link
        href={`/dashboard/plannen?date=${dateStr}`}
        className="flex min-h-20 w-full items-center rounded-3xl border border-zinc-800 bg-zinc-900/70 px-6 py-5 text-lg font-black tracking-wide text-zinc-200 uppercase transition-colors hover:border-white hover:bg-zinc-800"
      >
        <span>+ WORKOUT TOEVOEGEN</span>
      </Link>
    </div>
  )
}
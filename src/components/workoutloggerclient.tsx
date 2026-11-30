'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type SetPrefill = {
  set_number: number
  weight_kg: number | null
  reps: number | null
}

type SetInputRow = {
  set_number: number
  weight_kg: string
  reps: string
  prefillWeight: string
  prefillReps: string
}

type Props = {
  userId: string
  sessionWorkoutId: string
  trainingSessionId: string
  scheduledDate: string
  workoutName: string
  muscleGroupName: string
  defaultSets: number
  initialStartedAt: string | null
  initialEndedAt: string | null
  initialEffort: 'light' | 'neutral' | 'heavy' | null
  existingSets: SetPrefill[]
  previousSets: SetPrefill[]
}

export function WorkoutLoggerClient({
  userId,
  sessionWorkoutId,
  trainingSessionId,
  scheduledDate,
  workoutName,
  defaultSets,
  initialStartedAt,
  initialEndedAt,
  initialEffort,
  existingSets,
  previousSets,
}: Props) {
  const router = useRouter()
  const [startedAt, setStartedAt] = useState<string | null>(initialStartedAt)
  const [endedAt, setEndedAt] = useState<string | null>(initialEndedAt)
  const [isPaused, setIsPaused] = useState<boolean>(false)
  const [accumulatedSeconds, setAccumulatedSeconds] = useState<number>(() => {
    if (!initialStartedAt) return 0
    const startMs = new Date(initialStartedAt).getTime()
    const endMs = initialEndedAt ? new Date(initialEndedAt).getTime() : Date.now()
    return Math.max(0, Math.floor((endMs - startMs) / 1000))
  })
  const [segmentStartMs, setSegmentStartMs] = useState<number | null>(() =>
    initialStartedAt && !initialEndedAt
      ? new Date(initialStartedAt).getTime()
      : null
  )
  const [effort, setEffort] = useState<'light' | 'neutral' | 'heavy'>(
    initialEffort ?? 'neutral'
  )
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(accumulatedSeconds)

  const totalSets = Math.max(defaultSets || 3, 3)

  const [rows, setRows] = useState<SetInputRow[]>(() =>
    Array.from({ length: totalSets }, (_, idx) => {
      const setNum = idx + 1
      const current = existingSets.find((s) => s.set_number === setNum)
      const prev = previousSets.find((s) => s.set_number === setNum)

      return {
        set_number: setNum,
        weight_kg: current?.weight_kg != null ? String(current.weight_kg) : '',
        reps: current?.reps != null ? String(current.reps) : '',
        prefillWeight: prev?.weight_kg != null ? String(prev.weight_kg) : '',
        prefillReps: prev?.reps != null ? String(prev.reps) : '',
      }
    })
  )

  useEffect(() => {
    if (isPaused || segmentStartMs === null || endedAt) {
      setElapsedSeconds(accumulatedSeconds)
      return
    }

    const update = () => {
      const currentSegment = Math.max(
        0,
        Math.floor((Date.now() - segmentStartMs) / 1000)
      )
      setElapsedSeconds(accumulatedSeconds + currentSegment)
    }

    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [accumulatedSeconds, segmentStartMs, isPaused, endedAt])

  function formatDuration(sec: number) {
    const mins = Math.floor(sec / 60)
    const rem = sec % 60
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
  }

  function formatPrevSet(row: SetInputRow) {
    if (!row.prefillWeight && !row.prefillReps) return '—'
    return `${row.prefillWeight || '0'}×${row.prefillReps || '0'}`
  }

  async function handleStart() {
    const nowIso = new Date().toISOString()
    const nowMs = Date.now()
    setEndedAt(null)
    setIsPaused(false)
    setSegmentStartMs(nowMs)

    const effectiveStart = startedAt ?? nowIso
    if (!startedAt) {
      setStartedAt(nowIso)
    }

    const supabase = createClient()
    await supabase
      .from('session_workouts')
      .update({ started_at: effectiveStart, ended_at: null })
      .eq('id', sessionWorkoutId)
  }

  function handlePause() {
    if (isPaused || segmentStartMs === null || endedAt) return
    const currentSegment = Math.max(
      0,
      Math.floor((Date.now() - segmentStartMs) / 1000)
    )
    const nextTotal = accumulatedSeconds + currentSegment
    setAccumulatedSeconds(nextTotal)
    setElapsedSeconds(nextTotal)
    setSegmentStartMs(null)
    setIsPaused(true)
  }

  async function handleStop() {
    const nowIso = new Date().toISOString()
    let finalSeconds = accumulatedSeconds
    if (!isPaused && segmentStartMs !== null && !endedAt) {
      finalSeconds += Math.max(0, Math.floor((Date.now() - segmentStartMs) / 1000))
    }

    setAccumulatedSeconds(finalSeconds)
    setElapsedSeconds(finalSeconds)
    setSegmentStartMs(null)
    setIsPaused(false)
    setEndedAt(nowIso)

    const supabase = createClient()
    await supabase
      .from('session_workouts')
      .update({ ended_at: nowIso })
      .eq('id', sessionWorkoutId)
  }

  function updateRow(index: number, field: 'weight_kg' | 'reps', value: string) {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r))
    )
  }

  async function handleSave() {
    setErrorMsg(null)
    setSaving(true)
    const supabase = createClient()

    const now = new Date().toISOString()
    const finalStart = startedAt ?? now
    const finalEnd = endedAt ?? now

    await supabase
      .from('workout_sets')
      .delete()
      .eq('session_workout_id', sessionWorkoutId)

    const setsPayload = rows.map((r) => {
      const rawWeight = r.weight_kg !== '' ? r.weight_kg : r.prefillWeight
      const rawReps = r.reps !== '' ? r.reps : r.prefillReps
      return {
        session_workout_id: sessionWorkoutId,
        user_id: userId,
        set_number: r.set_number,
        weight_kg: rawWeight !== '' ? Number(rawWeight) : 0,
        reps: rawReps !== '' ? Number(rawReps) : 0,
        completed_at: finalEnd,
      }
    })

    const { error: setsErr } = await supabase.from('workout_sets').insert(setsPayload)
    if (setsErr) {
      setSaving(false)
      setErrorMsg(setsErr.message)
      return
    }

    const { error: swErr } = await supabase
      .from('session_workouts')
      .update({
        started_at: finalStart,
        ended_at: finalEnd,
        perceived_effort: effort,
        is_completed: true,
      })
      .eq('id', sessionWorkoutId)

    if (swErr) {
      setSaving(false)
      setErrorMsg(swErr.message)
      return
    }

    const { data: siblingWorkouts } = await supabase
      .from('session_workouts')
      .select('is_completed')
      .eq('training_session_id', trainingSessionId)

    const allDone =
      siblingWorkouts &&
      siblingWorkouts.length > 0 &&
      siblingWorkouts.every((sw) => sw.is_completed)

    if (allDone) {
      await supabase
        .from('training_sessions')
        .update({ status: 'completed' })
        .eq('id', trainingSessionId)
    }

    setSaving(false)
    router.push(`/dashboard/training?date=${scheduledDate}`)
    router.refresh()
  }

  const isRunning = Boolean(segmentStartMs !== null && !isPaused && !endedAt)

  return (
    <div className="mx-auto max-w-2xl space-y-3 px-2 py-2 text-white">
      <h1 className="text-2xl font-black tracking-wide text-white uppercase">
        {workoutName}
      </h1>

      {/* Gecentreerde klok */}
      <div className="rounded-3xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-center">
        <p className="font-mono text-4xl font-black tracking-wider text-white tabular-nums">
          {formatDuration(elapsedSeconds)}
        </p>
      </div>

      {/* Start / Pauze / Stop */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleStart}
          disabled={isRunning}
          className={`flex min-h-12 items-center justify-center rounded-2xl px-2 py-2.5 text-sm font-black tracking-wide text-white uppercase transition-colors disabled:opacity-40 ${
            isRunning
              ? 'border-2 border-white bg-zinc-800'
              : 'border border-zinc-700 bg-zinc-900 hover:bg-zinc-800'
          }`}
        >
          START
        </button>

        <button
          type="button"
          onClick={handlePause}
          disabled={!isRunning}
          className={`flex min-h-12 items-center justify-center rounded-2xl px-2 py-2.5 text-sm font-black tracking-wide text-white uppercase transition-colors disabled:opacity-40 ${
            isPaused
              ? 'border-2 border-white bg-zinc-800'
              : 'border border-zinc-700 bg-zinc-900 hover:bg-zinc-800'
          }`}
        >
          PAUZE
        </button>

        <button
          type="button"
          onClick={handleStop}
          disabled={!startedAt && !isRunning}
          className="flex min-h-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-900 px-2 py-2.5 text-sm font-black tracking-wide text-white uppercase transition-colors hover:bg-zinc-800 disabled:opacity-40"
        >
          STOP
        </button>
      </div>

      {/* Kolomkoppen: #, KG, REPS, VORIGE */}
      <div className="grid grid-cols-12 items-center gap-2 px-2 pt-1 text-xs font-black tracking-wider text-white uppercase">
        <span className="col-span-2 text-center">#</span>
        <span className="col-span-3 text-center">KG</span>
        <span className="col-span-3 text-center">REPS</span>
        <span className="col-span-4 text-center">VORIGE</span>
      </div>

      {/* Sets */}
      <div className="space-y-2">
        {rows.map((row, idx) => (
          <div
            key={row.set_number}
            className="grid grid-cols-12 items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 px-2.5 py-2"
          >
            <div className="col-span-2 text-center text-lg font-black text-white tabular-nums">
              {row.set_number}
            </div>

            <div className="col-span-3">
              <input
                type="number"
                step="0.5"
                inputMode="decimal"
                aria-label={`Set ${row.set_number} KG`}
                value={row.weight_kg}
                placeholder={row.prefillWeight || '0'}
                onChange={(e) => updateRow(idx, 'weight_kg', e.target.value)}
                className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-center text-base font-black text-white tabular-nums placeholder:font-bold placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />
            </div>

            <div className="col-span-3">
              <input
                type="number"
                inputMode="numeric"
                aria-label={`Set ${row.set_number} REPS`}
                value={row.reps}
                placeholder={row.prefillReps || '0'}
                onChange={(e) => updateRow(idx, 'reps', e.target.value)}
                className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-center text-base font-black text-white tabular-nums placeholder:font-bold placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />
            </div>

            <div className="col-span-4 text-center text-sm font-black text-zinc-300 tabular-nums">
              {formatPrevSet(row)}
            </div>
          </div>
        ))}
      </div>

      {/* Ervaren zwaarte */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        {(
          [
            { value: 'light', label: 'LICHT' },
            { value: 'neutral', label: 'NEUTRAAL' },
            { value: 'heavy', label: 'ZWAAR' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setEffort(opt.value)}
            className={`min-h-12 rounded-2xl px-2 py-2.5 text-sm font-black tracking-wide text-white uppercase transition-colors ${
              effort === opt.value
                ? 'border-2 border-white bg-zinc-800'
                : 'border border-zinc-800 bg-zinc-900 hover:border-zinc-600'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/50 bg-zinc-900 px-4 py-3 text-sm font-black text-white uppercase">
          {errorMsg}
        </div>
      )}

      {/* Opslaan & Annuleren */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="flex min-h-12 items-center justify-center rounded-2xl border-2 border-white bg-zinc-900 px-4 py-3 text-base font-black tracking-wide text-white uppercase transition-colors hover:bg-zinc-800 disabled:opacity-40"
        >
          {saving ? 'OPSLAAN...' : 'OPSLAAN'}
        </button>

        <button
          type="button"
          onClick={() => {
            router.push(`/dashboard/training?date=${scheduledDate}`)
            router.refresh()
          }}
          className="flex min-h-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-base font-black tracking-wide text-white uppercase transition-colors hover:bg-zinc-800"
        >
          ANNULEREN
        </button>
      </div>
    </div>
  )
}
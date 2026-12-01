'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export type LibraryMuscleGroup = {
  id: string
  name: string
  allows_frequent_repeat: boolean
  sort_order: number
}

export type LibraryWorkout = {
  id: string
  muscle_group_id: string
  name: string
  estimated_duration_min: number
  estimated_kcal: number | null
  default_sets: number
}

type Props = {
  initialMuscleGroups: LibraryMuscleGroup[]
  initialWorkouts: LibraryWorkout[]
}

export function BibliotheekClient({
  initialMuscleGroups,
  initialWorkouts,
}: Props) {
  const router = useRouter()

  const [muscleGroups, setMuscleGroups] =
    useState<LibraryMuscleGroup[]>(initialMuscleGroups)
  const [workouts, setWorkouts] = useState<LibraryWorkout[]>(initialWorkouts)

  const [activeGroupId, setActiveGroupId] = useState<string | null>(null)

  const [showAddGroup, setShowAddGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupFrequent, setNewGroupFrequent] = useState(false)

  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [groupDraftName, setGroupDraftName] = useState('')
  const [groupDraftFrequent, setGroupDraftFrequent] = useState(false)

  const [editingWorkoutId, setEditingWorkoutId] = useState<string | 'new' | null>(
    null
  )
  const [wName, setWName] = useState('')
  const [wDuration, setWDuration] = useState('15')
  const [wKcal, setWKcal] = useState('')
  const [wSets, setWSets] = useState('3')

  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const activeGroup = useMemo(
    () => muscleGroups.find((g) => g.id === activeGroupId) ?? null,
    [muscleGroups, activeGroupId]
  )

  const groupWorkouts = useMemo(() => {
    if (!activeGroupId) return []
    return workouts
      .filter((w) => w.muscle_group_id === activeGroupId)
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [workouts, activeGroupId])

  const isGroupDirty = useMemo(() => {
    if (!editingGroupId) return false
    const orig = muscleGroups.find((g) => g.id === editingGroupId)
    if (!orig) return false
    return (
      groupDraftName.trim() !== orig.name ||
      groupDraftFrequent !== orig.allows_frequent_repeat
    )
  }, [editingGroupId, muscleGroups, groupDraftName, groupDraftFrequent])

  const isWorkoutDirty = useMemo(() => {
    if (!editingWorkoutId) return false
    if (editingWorkoutId === 'new') {
      return (
        wName.trim() !== '' ||
        wDuration !== '15' ||
        wKcal.trim() !== '' ||
        wSets !== '3'
      )
    }
    const orig = workouts.find((w) => w.id === editingWorkoutId)
    if (!orig) return false
    return (
      wName.trim() !== orig.name ||
      Number(wDuration || 0) !== orig.estimated_duration_min ||
      (wKcal.trim() === '' ? null : Number(wKcal)) !== orig.estimated_kcal ||
      Number(wSets || 0) !== orig.default_sets
    )
  }, [editingWorkoutId, workouts, wName, wDuration, wKcal, wSets])

  const hasUnsavedChanges = isGroupDirty || isWorkoutDirty

  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (!hasUnsavedChanges) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [hasUnsavedChanges])

  function confirmDiscardIfDirty(): boolean {
    if (!hasUnsavedChanges) return true
    return window.confirm(
      'WIJZIGINGEN ZIJN NOG NIET OPGESLAGEN. VERDERGAAN ZONDER OPSLAAN?'
    )
  }

  function openGroup(groupId: string) {
    if (!confirmDiscardIfDirty()) return
    setEditingGroupId(null)
    setEditingWorkoutId(null)
    setFeedback(null)
    setErrorMsg(null)
    setActiveGroupId(groupId)
  }

  function backToGroups() {
    if (!confirmDiscardIfDirty()) return
    setEditingWorkoutId(null)
    setEditingGroupId(null)
    setFeedback(null)
    setErrorMsg(null)
    setActiveGroupId(null)
  }

  function startEditGroup(group: LibraryMuscleGroup) {
    if (!confirmDiscardIfDirty()) return
    setEditingGroupId(group.id)
    setGroupDraftName(group.name)
    setGroupDraftFrequent(group.allows_frequent_repeat)
    setFeedback(null)
    setErrorMsg(null)
  }

  function startNewWorkout() {
    if (!confirmDiscardIfDirty()) return
    setEditingWorkoutId('new')
    setWName('')
    setWDuration('15')
    setWKcal('')
    setWSets('3')
    setFeedback(null)
    setErrorMsg(null)
  }

  function startEditWorkout(workout: LibraryWorkout) {
    if (!confirmDiscardIfDirty()) return
    setEditingWorkoutId(workout.id)
    setWName(workout.name)
    setWDuration(String(workout.estimated_duration_min ?? 15))
    setWKcal(workout.estimated_kcal !== null ? String(workout.estimated_kcal) : '')
    setWSets(String(workout.default_sets ?? 3))
    setFeedback(null)
    setErrorMsg(null)
  }

  async function handleCreateMuscleGroup(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = newGroupName.trim()
    if (!trimmed) return

    setSaving(true)
    setErrorMsg(null)
    setFeedback(null)

    const supabase = createClient()

    const nextOrder =
      muscleGroups.reduce((max, g) => Math.max(max, g.sort_order ?? 0), 0) + 1

    const { data, error } = await supabase
      .from('muscle_groups')
      .insert({
        name: trimmed,
        allows_frequent_repeat: newGroupFrequent,
        sort_order: nextOrder,
      })
      .select('id, name, allows_frequent_repeat, sort_order')
      .single()

    setSaving(false)

    if (error || !data) {
      setErrorMsg(error?.message ?? 'OPSLAAN MISLUKT.')
      return
    }

    setMuscleGroups((prev) => [...prev, data as LibraryMuscleGroup])
    setNewGroupName('')
    setNewGroupFrequent(false)
    setShowAddGroup(false)
    setFeedback('SPIERGROEP TOEGEVOEGD')
    router.refresh()
  }

  async function handleSaveMuscleGroup(e: React.FormEvent) {
    e.preventDefault()
    if (!editingGroupId || !groupDraftName.trim()) return

    setSaving(true)
    setErrorMsg(null)
    setFeedback(null)

    const supabase = createClient()
    const updatedName = groupDraftName.trim()

    const { error } = await supabase
      .from('muscle_groups')
      .update({
        name: updatedName,
        allows_frequent_repeat: groupDraftFrequent,
      })
      .eq('id', editingGroupId)

    setSaving(false)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setMuscleGroups((prev) =>
      prev.map((g) =>
        g.id === editingGroupId
          ? {
              ...g,
              name: updatedName,
              allows_frequent_repeat: groupDraftFrequent,
            }
          : g
      )
    )
    setEditingGroupId(null)
    setFeedback('WIJZIGINGEN OPGESLAGEN')
    router.refresh()
  }

  async function handleSaveWorkout(e: React.FormEvent) {
    e.preventDefault()
    if (!activeGroupId || !editingWorkoutId) return

    const trimmedName = wName.trim()
    if (!trimmedName) {
      setErrorMsg('NAAM IS VERPLICHT')
      return
    }

    const durationNum = Math.max(1, Number(wDuration) || 15)
    const setsNum = Math.max(1, Number(wSets) || 3)
    const kcalNum = wKcal.trim() === '' ? null : Math.max(0, Number(wKcal) || 0)

    setSaving(true)
    setErrorMsg(null)
    setFeedback(null)

    const supabase = createClient()

    if (editingWorkoutId === 'new') {
      const { data, error } = await supabase
        .from('workouts')
        .insert({
          muscle_group_id: activeGroupId,
          name: trimmedName,
          estimated_duration_min: durationNum,
          estimated_kcal: kcalNum,
          default_sets: setsNum,
        })
        .select(
          'id, muscle_group_id, name, estimated_duration_min, estimated_kcal, default_sets'
        )
        .single()

      setSaving(false)

      if (error || !data) {
        setErrorMsg(error?.message ?? 'OPSLAAN MISLUKT.')
        return
      }

      setWorkouts((prev) => [...prev, data as LibraryWorkout])
      setEditingWorkoutId(null)
      setFeedback('WORKOUT OPGESLAGEN')
      router.refresh()
      return
    }

    const { error } = await supabase
      .from('workouts')
      .update({
        name: trimmedName,
        estimated_duration_min: durationNum,
        estimated_kcal: kcalNum,
        default_sets: setsNum,
      })
      .eq('id', editingWorkoutId)

    setSaving(false)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setWorkouts((prev) =>
      prev.map((w) =>
        w.id === editingWorkoutId
          ? {
              ...w,
              name: trimmedName,
              estimated_duration_min: durationNum,
              estimated_kcal: kcalNum,
              default_sets: setsNum,
            }
          : w
      )
    )
    setEditingWorkoutId(null)
    setFeedback('WIJZIGINGEN OPGESLAGEN')
    router.refresh()
  }

  async function handleDeleteWorkout() {
    if (!editingWorkoutId || editingWorkoutId === 'new') return
    if (!window.confirm('weet je het zeker?')) return

    setSaving(true)
    setErrorMsg(null)
    setFeedback(null)

    const supabase = createClient()
    const { error } = await supabase
      .from('workouts')
      .delete()
      .eq('id', editingWorkoutId)

    setSaving(false)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setWorkouts((prev) => prev.filter((w) => w.id !== editingWorkoutId))
    setEditingWorkoutId(null)
    setFeedback('WORKOUT VERWIJDERD')
    router.refresh()
  }

  return (
    <div className="space-y-4 text-white">
      <h1 className="text-3xl font-black tracking-wide text-white uppercase sm:text-4xl">
        BIBLIOTHEEK
      </h1>

      {hasUnsavedChanges && (
        <div className="rounded-3xl border border-amber-400/60 bg-zinc-900 px-5 py-4 text-sm font-black tracking-wide text-white uppercase">
          NIET OPGESLAGEN WIJZIGINGEN
        </div>
      )}

      {errorMsg && (
        <div className="rounded-3xl border border-rose-500/60 bg-zinc-900 px-5 py-4 text-sm font-black tracking-wide text-white uppercase">
          {errorMsg}
        </div>
      )}

      {feedback && (
        <div className="rounded-3xl border border-emerald-400/60 bg-zinc-900 px-5 py-4 text-sm font-black tracking-wide text-white uppercase">
          {feedback}
        </div>
      )}

      {!activeGroup ? (
        <div className="space-y-3.5">
          <button
            type="button"
            onClick={() => {
              if (!confirmDiscardIfDirty()) return
              setShowAddGroup((v) => !v)
            }}
            className="flex min-h-16 w-full items-center justify-center rounded-3xl border-2 border-white bg-zinc-900 px-6 py-4 text-lg font-black tracking-wide text-white uppercase transition-colors hover:bg-zinc-800 sm:text-xl"
          >
            + SPIERGROEP
          </button>

          {showAddGroup && (
            <form
              onSubmit={(e) => void handleCreateMuscleGroup(e)}
              className="space-y-4 rounded-3xl border-2 border-white bg-zinc-900 p-5"
            >
              <input
                type="text"
                required
                aria-label="Naam spiergroep"
                placeholder="SPIERGROEP"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                className="min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-4 text-lg font-black tracking-wide text-white uppercase placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />

              <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm font-black tracking-wide text-white uppercase">
                <input
                  type="checkbox"
                  checked={newGroupFrequent}
                  onChange={(e) => setNewGroupFrequent(e.target.checked)}
                  className="h-5 w-5 rounded border-zinc-600 bg-zinc-950"
                />
                <span>VAKER HERHALEN</span>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="submit"
                  disabled={saving || !newGroupName.trim()}
                  className="min-h-14 rounded-2xl border-2 border-white bg-zinc-800 px-4 py-3 text-base font-black tracking-wide text-white uppercase hover:bg-zinc-700 disabled:opacity-40"
                >
                  {saving ? 'OPSLAAN...' : 'OPSLAAN'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddGroup(false)}
                  className="min-h-14 rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-base font-black tracking-wide text-white uppercase hover:bg-zinc-800"
                >
                  ANNULEREN
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3.5">
            {muscleGroups.map((group) => {
              const count = workouts.filter(
                (w) => w.muscle_group_id === group.id
              ).length
              const isEditingThis = editingGroupId === group.id

              return (
                <div
                  key={group.id}
                  className="rounded-3xl border border-zinc-800 bg-zinc-900 p-4"
                >
                  {isEditingThis ? (
                    <form
                      onSubmit={(e) => void handleSaveMuscleGroup(e)}
                      className="space-y-4"
                    >
                      <input
                        type="text"
                        required
                        aria-label="Bewerk spiergroep"
                        value={groupDraftName}
                        onChange={(e) => setGroupDraftName(e.target.value)}
                        className="min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-4 text-lg font-black tracking-wide text-white uppercase focus:border-white focus:outline-none"
                      />

                      <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm font-black tracking-wide text-white uppercase">
                        <input
                          type="checkbox"
                          checked={groupDraftFrequent}
                          onChange={(e) => setGroupDraftFrequent(e.target.checked)}
                          className="h-5 w-5 rounded border-zinc-600 bg-zinc-950"
                        />
                        <span>VAKER HERHALEN</span>
                      </label>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="submit"
                          disabled={saving || !groupDraftName.trim()}
                          className="min-h-14 rounded-2xl border-2 border-white bg-zinc-800 px-4 py-3 text-base font-black tracking-wide text-white uppercase hover:bg-zinc-700 disabled:opacity-40"
                        >
                          OPSLAAN
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingGroupId(null)}
                          className="min-h-14 rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-base font-black tracking-wide text-white uppercase hover:bg-zinc-800"
                        >
                          SLUITEN
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => openGroup(group.id)}
                        className="flex min-h-14 flex-1 flex-col justify-center text-left"
                      >
                        <span className="text-xl font-black tracking-wide text-white uppercase sm:text-2xl">
                          {group.name}
                        </span>
                        <span className="mt-0.5 text-sm font-extrabold tracking-wider text-zinc-400 uppercase tabular-nums">
                          {count} {count === 1 ? 'WORKOUT' : 'WORKOUTS'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditGroup(group)}
                        className="flex min-h-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm font-black tracking-wide text-white uppercase transition-colors hover:border-white hover:bg-zinc-800"
                      >
                        BEWERK
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={backToGroups}
              className="flex min-h-14 items-center justify-center rounded-3xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-base font-black tracking-wide text-white uppercase transition-colors hover:bg-zinc-800"
            >
              TERUG
            </button>

            <button
              type="button"
              onClick={startNewWorkout}
              className="flex min-h-14 items-center justify-center rounded-3xl border-2 border-white bg-zinc-900 px-4 py-3 text-base font-black tracking-wide text-white uppercase transition-colors hover:bg-zinc-800"
            >
              + WORKOUT
            </button>
          </div>

          <div className="rounded-3xl border border-zinc-800 bg-zinc-900 px-6 py-4">
            <h2 className="text-2xl font-black tracking-wide text-white uppercase">
              {activeGroup.name}
            </h2>
          </div>

          {editingWorkoutId && (
            <form
              onSubmit={(e) => void handleSaveWorkout(e)}
              className="space-y-4 rounded-3xl border-2 border-white bg-zinc-900 p-5"
            >
              <input
                type="text"
                required
                aria-label="Naam workout"
                placeholder="NAAM WORKOUT"
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                className="min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-4 text-lg font-black tracking-wide text-white uppercase placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />

              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1 text-center">
                  <span className="block text-xs font-black tracking-wider text-zinc-400 uppercase">
                    MIN
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    required
                    value={wDuration}
                    onChange={(e) => setWDuration(e.target.value)}
                    className="min-h-12 w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-2 text-center text-base font-black text-white tabular-nums focus:border-white focus:outline-none"
                  />
                </label>

                <label className="space-y-1 text-center">
                  <span className="block text-xs font-black tracking-wider text-zinc-400 uppercase">
                    SETS
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={wSets}
                    onChange={(e) => setWSets(e.target.value)}
                    className="min-h-12 w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-2 text-center text-base font-black text-white tabular-nums focus:border-white focus:outline-none"
                  />
                </label>

                <label className="space-y-1 text-center">
                  <span className="block text-xs font-black tracking-wider text-zinc-400 uppercase">
                    KCAL
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    placeholder="-"
                    value={wKcal}
                    onChange={(e) => setWKcal(e.target.value)}
                    className="min-h-12 w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-2 text-center text-base font-black text-white placeholder:text-zinc-500 tabular-nums focus:border-white focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="submit"
                  disabled={saving || !wName.trim()}
                  className="min-h-14 rounded-2xl border-2 border-white bg-zinc-800 px-4 py-3 text-base font-black tracking-wide text-white uppercase hover:bg-zinc-700 disabled:opacity-40"
                >
                  {saving ? 'OPSLAAN...' : 'OPSLAAN'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!confirmDiscardIfDirty()) return
                    setEditingWorkoutId(null)
                  }}
                  className="min-h-14 rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-base font-black tracking-wide text-white uppercase hover:bg-zinc-800"
                >
                  ANNULEREN
                </button>
              </div>

              {editingWorkoutId !== 'new' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDeleteWorkout()}
                  className="flex min-h-14 w-full items-center justify-center rounded-2xl border-2 border-rose-500 bg-zinc-950 px-4 py-3 text-base font-black tracking-wide text-white uppercase transition-colors hover:bg-rose-950/50 disabled:opacity-40"
                >
                  WORKOUT VERWIJDEREN
                </button>
              )}
            </form>
          )}

          {groupWorkouts.length === 0 ? (
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900 px-6 py-5 text-lg font-black tracking-wide text-white uppercase">
              GEEN WORKOUTS
            </div>
          ) : (
            <div className="space-y-3">
              {groupWorkouts.map((workout) => {
                const isSelected = editingWorkoutId === workout.id
                return (
                  <button
                    key={workout.id}
                    type="button"
                    onClick={() => startEditWorkout(workout)}
                    className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-3xl px-6 py-4 text-left text-white transition-colors ${
                      isSelected
                        ? 'border-2 border-white bg-zinc-800'
                        : 'border border-zinc-800 bg-zinc-900 hover:border-zinc-600'
                    }`}
                  >
                    <div>
                      <p className="text-lg font-black tracking-wide text-white uppercase sm:text-xl">
                        {workout.name}
                      </p>
                      <p className="mt-0.5 text-xs font-extrabold tracking-wider text-zinc-400 uppercase tabular-nums">
                        {workout.estimated_duration_min} MIN • {workout.default_sets} SETS
                        {workout.estimated_kcal !== null
                          ? ` • ${workout.estimated_kcal} KCAL`
                          : ''}
                      </p>
                    </div>

                    <span className="text-xs font-black tracking-wider text-white uppercase">
                      BEWERK
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
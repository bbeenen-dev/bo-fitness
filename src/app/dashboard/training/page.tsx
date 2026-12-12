import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'
import {
  TrainingDayClient,
  type PlannedWorkoutItem,
} from '@/components/trainingdayclient'

const DUTCH_WEEKDAYS = [
  'ZONDAG',
  'MAANDAG',
  'DINSDAG',
  'WOENSDAG',
  'DONDERDAG',
  'VRIJDAG',
  'ZATERDAG',
]

type SessionWorkoutRow = {
  id: string
  sort_order: number | null
  is_completed: boolean | null
  workouts: {
    id: string
    name: string
    muscle_groups: {
      name: string
    } | null
  } | null
}

type TrainingSessionRow = {
  id: string
  scheduled_date: string
  status: string | null
  session_workouts: SessionWorkoutRow[] | null
}

function formatDayHeader(dateStr: string): { dayName: string; shortDate: string } {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) {
    return { dayName: 'TRAINING', shortDate: dateStr }
  }
  const dt = new Date(Date.UTC(y, m - 1, d))
  return {
    dayName: DUTCH_WEEKDAYS[dt.getUTCDay()] ?? 'TRAINING',
    shortDate: `${d}/${m}/${y}`,
  }
}

export default async function TrainingDayPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const supabase = await createServerSupabase()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const resolvedParams = await searchParams
  const rawDate = resolvedParams?.date ?? ''
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : new Date().toISOString().slice(0, 10)

  const { data: sessions } = await supabase
    .from('training_sessions')
    .select(
      `
      id,
      scheduled_date,
      status,
      session_workouts (
        id,
        sort_order,
        is_completed,
        workouts (
          id,
          name,
          muscle_groups ( name )
        )
      )
    `
    )
    .eq('scheduled_date', dateStr)
    .order('id', { ascending: true })

  const sessionList = (sessions ?? []) as unknown as TrainingSessionRow[]

  const workoutsForDay: PlannedWorkoutItem[] = sessionList.flatMap((session) =>
    [...(session.session_workouts ?? [])]
      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999))
      .map((sw) => ({
        sessionWorkoutId: sw.id,
        workoutName: sw.workouts?.name ?? 'WORKOUT',
        muscleGroupName: sw.workouts?.muscle_groups?.name ?? null,
        isCompleted: Boolean(sw.is_completed),
      }))
  )

  const { dayName, shortDate } = formatDayHeader(dateStr)

  return (
    <div className="min-h-screen bg-zinc-950 pb-24 text-white">
      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-5 sm:px-6">
        <header className="space-y-1">
          <h1 className="text-3xl font-black tracking-tight text-white uppercase sm:text-4xl">
            TRAINING
          </h1>
          <p className="text-sm font-extrabold tracking-wider text-zinc-400 uppercase">
            {dayName} • {shortDate}
          </p>
        </header>

        <TrainingDayClient
          dateStr={dateStr}
          initialWorkouts={workoutsForDay}
        />
      </div>
    </div>
  )
}
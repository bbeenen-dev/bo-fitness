import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'
import { HistorieClient, HistoryItem } from '@/components/historieclient'

export default async function HistoriePage() {
  const supabase = await createServerSupabase()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: sessions } = await supabase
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
    .range(0, 9)

  return (
    <div className="min-h-screen bg-zinc-950 pb-24 text-white">
      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-5 sm:px-6">
        <h1 className="text-3xl font-black tracking-wide text-white uppercase sm:text-4xl">
          TRAININGSHISTORIE
        </h1>

        <HistorieClient
          initialSessions={(sessions ?? []) as unknown as HistoryItem[]}
        />
      </div>
    </div>
  )
}
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createServerSupabase } from '@/lib/supabase/server'
import {
  BibliotheekClient,
  LibraryMuscleGroup,
  LibraryWorkout,
} from '@/components/bibliotheekclient'

export default async function BibliotheekPage() {
  const supabase = await createServerSupabase()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const [{ data: muscleGroups }, { data: workouts }] = await Promise.all([
    supabase
      .from('muscle_groups')
      .select('id, name, allows_frequent_repeat, sort_order')
      .order('sort_order', { ascending: true }),
    supabase
      .from('workouts')
      .select(
        'id, muscle_group_id, name, estimated_duration_min, estimated_kcal, default_sets'
      )
      .order('name', { ascending: true }),
  ])

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 pb-24 sm:px-6">
        <BibliotheekClient
        initialMuscleGroups={
          (muscleGroups ?? []) as unknown as LibraryMuscleGroup[]
        }
        initialWorkouts={(workouts ?? []) as unknown as LibraryWorkout[]}
      />
    </div>
  )
}
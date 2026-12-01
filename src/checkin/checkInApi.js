import { supabase } from '../booking/supabaseClient.js'

export async function checkInFromWall() {
  const { data, error } = await supabase.rpc('check_in_wall')
  if (error) throw error
  return data
}

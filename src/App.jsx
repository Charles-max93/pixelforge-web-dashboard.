import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'YOUR_ACTUAL_PROJECT_URL'
const supabaseKey = 'YOUR_ACTUAL_PUBLISHABLE_KEY'

export const hasSupabase =
  supabaseUrl.startsWith('https://') &&
  supabaseKey.startsWith('sb_publishable_')

export const supabase = createClient(supabaseUrl, supabaseKey)

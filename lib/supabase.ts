
import { createClient } from '@supabase/supabase-js';

// Retrieve environment variables from the platform with hardcoded fallbacks from user prompt
const supabaseUrl = (process.env as any).SUPABASE_URL || 'https://npjprejlnnhmzxvujych.supabase.co';
const supabaseAnonKey = (process.env as any).SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wanByZWpsbm5obXp4dnVqeWNoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyMDk0ODgsImV4cCI6MjA4Mzc4NTQ4OH0.ctUBjqIJosXT0vEoubf03VZnxuQIpB4ILBh6ASmaoFs';

/**
 * We check if both variables are present and valid before initializing.
 */
export const isConfigured = Boolean(
  supabaseUrl && 
  supabaseUrl !== 'undefined' && 
  supabaseUrl.startsWith('http') &&
  supabaseAnonKey && 
  supabaseAnonKey !== 'undefined'
);

export const supabase = isConfigured 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null as any;

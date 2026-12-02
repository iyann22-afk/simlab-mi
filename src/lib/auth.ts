import type { Profile } from '../types/database';
import { isSupabaseConfigured, requireSupabase } from './supabase';

export async function signInWithEmail(email: string, password: string) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  if (!isSupabaseConfigured) return;
  const client = requireSupabase();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

/**
 * Fetches authoritative profile + role from `public.profiles` (protected by RLS).
 * Never reads `user_metadata.role` for authorization.
 */
export async function fetchUserProfile(userId: string): Promise<Profile | null> {
  if (!isSupabaseConfigured) return null;
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

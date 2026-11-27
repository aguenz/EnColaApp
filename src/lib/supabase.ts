import {createClient, type SupabaseClient} from '@supabase/supabase-js';

function getSafeEnvString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidHttpUrl(candidate: string): boolean {
  if (!candidate) return false;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const supabaseUrl = getSafeEnvString(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = getSafeEnvString(import.meta.env.VITE_SUPABASE_ANON_KEY);

const hasRealCredentials = Boolean(
  isValidHttpUrl(supabaseUrl) &&
    supabaseAnonKey.length > 20 &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

function createSafeSupabaseClient(): SupabaseClient | null {
  if (!hasRealCredentials) {
    return null;
  }
  try {
    return createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch {
    return null;
  }
}

export const supabase: SupabaseClient | null = createSafeSupabaseClient();
export const isSupabaseConfigured: boolean = supabase !== null;
export const isLocalDemoMode: boolean = !isSupabaseConfigured;

/**
 * Initiates Google OAuth via Supabase when configured.
 * Safely degrades to local Demo Mode when production env vars are absent.
 */
export async function signInWithGoogleOAuth(): Promise<{
  ok: boolean;
  isDemoFallback?: boolean;
  reason?: string;
}> {
  if (!supabase) {
    return {
      ok: false,
      isDemoFallback: true,
      reason:
        'Modo Demo Local activo en este entorno. Usa Demo Pasajero (Camila) o Demo Conductor (Roberto) para probar EnCola al 100%.',
    };
  }

  try {
    const {error} = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      return {ok: false, reason: error.message};
    }
    return {ok: true};
  } catch {
    return {
      ok: false,
      isDemoFallback: true,
      reason:
        'No se pudo conectar con Google ahora. Puedes entrar al instante con los perfiles de Modo Demo Local.',
    };
  }
}

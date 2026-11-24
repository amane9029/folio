import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  'https://hqmltfayhslrlqckrcxy.supabase.co';

const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhxbWx0ZmF5aHNscmxxY2tyY3h5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0OTY4NTEsImV4cCI6MjExMTA3Mjg1MX0.U-K6ib6w5AR12XxVXHKjFOy5-45vL_7NH9bmK2XNkok';

const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.INSFORGE_SERVICE_KEY ||
  SUPABASE_ANON_KEY;

export const rawSupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: typeof window !== 'undefined',
    autoRefreshToken: typeof window !== 'undefined',
  },
});

export const rawSupabaseAdminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

export function wrapSupabase(client: SupabaseClient) {
  return {
    ...client,
    database: {
      from: (table: string) => client.from(table),
      rpc: (fn: string, params?: any) => client.rpc(fn, params),
    },
    from: (table: string) => client.from(table),
    storage: {
      ...client.storage,
      from: (bucket: string) => {
        const b = client.storage.from(bucket);
        return {
          ...b,
          upload: async (path: string, file: any, options?: any) => {
            return b.upload(path, file, { upsert: true, ...options });
          },
          getPublicUrl: (key: string) => {
            const res = b.getPublicUrl(key);
            return res.data?.publicUrl || `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${key}`;
          },
          download: (path: string) => b.download(path),
          remove: (paths: string | string[]) => b.remove(Array.isArray(paths) ? paths : [paths]),
        };
      },
    },
    auth: {
      ...client.auth,
      getCurrentUser: async () => {
        const { data, error } = await client.auth.getUser();
        return { data: { user: data?.user }, error };
      },
      refreshSession: async () => {
        const { data, error } = await client.auth.refreshSession();
        return {
          data: { accessToken: data?.session?.access_token },
          error,
        };
      },
      signInWithPassword: async (credentials: { email: string; password: string }) => {
        const { data, error } = await client.auth.signInWithPassword(credentials);
        return {
          data: {
            accessToken: data?.session?.access_token,
            user: data?.user,
          },
          error,
        };
      },
      signUp: async (credentials: { email: string; password: string }) => {
        const { data, error } = await client.auth.signUp(credentials);
        return {
          data: {
            user: data?.user,
            session: data?.session,
          },
          error,
        };
      },
      signInWithOAuth: (options: { provider: any; redirectTo?: string }) => {
        return client.auth.signInWithOAuth({
          provider: options.provider,
          options: {
            redirectTo: options.redirectTo,
          },
        });
      },
      signOut: () => client.auth.signOut(),
      resendVerificationEmail: async (options: { email: string }) => {
        return client.auth.resend({ type: 'signup', email: options.email });
      },
      verifyEmail: async (options: { email: string; otp: string }) => {
        const { data, error } = await client.auth.verifyOtp({
          email: options.email,
          token: options.otp,
          type: 'signup',
        });
        return {
          data: {
            accessToken: data?.session?.access_token,
            user: data?.user,
          },
          error,
        };
      },
      sendResetPasswordEmail: async (options: { email: string }) => {
        return client.auth.resetPasswordForEmail(options.email);
      },
      exchangeResetPasswordToken: async (options: { email: string; code: string }) => {
        const { data, error } = await client.auth.verifyOtp({
          email: options.email,
          token: options.code,
          type: 'recovery',
        });
        return {
          data: {
            token: data?.session?.access_token || options.code,
            session: data?.session,
          },
          error,
        };
      },
      resetPassword: async (options: { otp?: string; newPassword?: string; password?: string }) => {
        const newPassword = options.newPassword || options.password || '';
        return client.auth.updateUser({ password: newPassword });
      },
    },
    setAccessToken: (_token: string) => {
      // Handled in client creation headers
    },
  };
}

export type WrappedSupabase = ReturnType<typeof wrapSupabase>;

export const supabase = wrapSupabase(rawSupabaseClient);
export const supabaseAdmin = wrapSupabase(rawSupabaseAdminClient);

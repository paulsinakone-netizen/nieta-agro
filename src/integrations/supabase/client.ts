import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.PUBLIC_SUPABASE_URL ||
  "https://placeholder.supabase.co";

const supabaseKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.PUBLIC_SUPABASE_ANON_KEY ||
  "placeholder-key";

export interface SupabaseUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, any>;
  app_metadata?: Record<string, any>;
}

export interface SupabaseQueryBuilder<T = any[]> extends PromiseLike<{ data: T; error: any; count?: number | null }> {
  select(columns?: string, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }): SupabaseQueryBuilder<T>;
  insert(values: any, options?: any): SupabaseQueryBuilder<T>;
  update(values: any, options?: any): SupabaseQueryBuilder<T>;
  upsert(values: any, options?: any): SupabaseQueryBuilder<T>;
  delete(options?: any): SupabaseQueryBuilder<T>;
  eq(column: string, value: any): SupabaseQueryBuilder<T>;
  neq(column: string, value: any): SupabaseQueryBuilder<T>;
  gt(column: string, value: any): SupabaseQueryBuilder<T>;
  gte(column: string, value: any): SupabaseQueryBuilder<T>;
  lt(column: string, value: any): SupabaseQueryBuilder<T>;
  lte(column: string, value: any): SupabaseQueryBuilder<T>;
  like(column: string, pattern: string): SupabaseQueryBuilder<T>;
  ilike(column: string, pattern: string): SupabaseQueryBuilder<T>;
  is(column: string, value: any): SupabaseQueryBuilder<T>;
  in(column: string, values: any[]): SupabaseQueryBuilder<T>;
  not(column: string, operator: string, value: any): SupabaseQueryBuilder<T>;
  or(filters: string): SupabaseQueryBuilder<T>;
  filter(column: string, operator: string, value: any): SupabaseQueryBuilder<T>;
  match(query: Record<string, any>): SupabaseQueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }): SupabaseQueryBuilder<T>;
  limit(count: number): SupabaseQueryBuilder<T>;
  range(from: number, to: number): SupabaseQueryBuilder<T>;
  single(): Promise<{ data: any; error: any }>;
  maybeSingle(): Promise<{ data: any; error: any }>;
  then<TResult1 = { data: T; error: any; count?: number | null }, TResult2 = never>(
    onfulfilled?: ((value: { data: T; error: any; count?: number | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2>;
}

export interface SupabaseStorageBucket {
  upload(path: string, fileBody: any, options?: any): Promise<{ data: any; error: any }>;
  download(path: string): Promise<{ data: Blob | null; error: any }>;
  remove(paths: string[]): Promise<{ data: any; error: any }>;
  getPublicUrl(path: string): { data: { publicUrl: string } };
  createSignedUrl(path: string, expiresIn: number): Promise<{ data: { signedUrl: string } | null; error: any }>;
}

export interface SupabaseRealtimeChannel {
  on(event: string, filter: Record<string, any>, callback: (payload: any) => void): SupabaseRealtimeChannel;
  subscribe(callback?: (status: string, err?: any) => void): SupabaseRealtimeChannel;
  unsubscribe(): Promise<any>;
  send(payload: any): Promise<any>;
  presenceState(): Record<string, any>;
  track(payload: Record<string, any>): Promise<any>;
  [key: string]: any;
}

export interface SupabaseClient {
  from<T = any[]>(table: string): SupabaseQueryBuilder<T>;
  auth: {
    getUser(): Promise<{ data: { user: SupabaseUser | null }; error: any }>;
    getSession(): Promise<{ data: { session: any | null }; error: any }>;
    signInWithPassword(credentials: any): Promise<{ data: any; error: any }>;
    signInWithOtp(credentials: any): Promise<{ data: any; error: any }>;
    signInWithOAuth(credentials: any): Promise<{ data: any; error: any }>;
    resetPasswordForEmail(email: string, options?: any): Promise<{ data: any; error: any }>;
    signUp(credentials: any): Promise<{ data: any; error: any }>;
    signOut(options?: any): Promise<{ error: any }>;
    updateUser(attributes: any): Promise<{ data: { user: SupabaseUser | null }; error: any }>;
    onAuthStateChange(
      callback: (event: string, session: any) => void
    ): { data: { subscription: { unsubscribe: () => void } } };
  };
  rpc<T = any>(functionName: string, params?: any): Promise<{ data: T; error: any }>;
  storage: {
    from(bucket: string): SupabaseStorageBucket;
  };
  functions: {
    invoke<T = any>(functionName: string, options?: any): Promise<{ data: T; error: any }>;
  };
  channel(name: string, opts?: any): SupabaseRealtimeChannel;
  removeChannel(channel: SupabaseRealtimeChannel): Promise<any>;
}

export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseKey
) as unknown as SupabaseClient;
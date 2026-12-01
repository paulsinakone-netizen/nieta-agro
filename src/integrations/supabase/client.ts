import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? "";
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Typage allégé du client Supabase adapté aux usages des hooks admin. */
interface SupabaseQueryBuilder<T = any> {
  select<U = T>(columns?: string): SupabaseQueryBuilder<U>;
  eq(column: string, value: any): SupabaseQueryBuilder<T>;
  neq(column: string, value: any): SupabaseQueryBuilder<T>;
  ilike(column: string, value: string): SupabaseQueryBuilder<T>;
  or(filter: string): SupabaseQueryBuilder<T>;
  in(column: string, values: string[]): SupabaseQueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean }): SupabaseQueryBuilder<T>;
  range(from: number, to?: number): SupabaseQueryBuilder<T>;
  update(data: any): SupabaseQueryBuilder<T>;
  insert(data: any): SupabaseQueryBuilder<T>;
  delete(): SupabaseQueryBuilder<T>;
  then<TResult1 = { data: T | null; error: any }, TResult2 = never>(
    onfulfilled?: ((value: { data: T | null; error: any }) => TResult1 | PromiseLike<TResult1>) | undefined | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null
  ): Promise<TResult1 | TResult2>;
}

interface SupabaseClient {
  from<T = any>(table: string): SupabaseQueryBuilder<T>;
  auth: {
    getUser(): Promise<{ data: { user: { id: string } | null } | null; error: any }>;
  };
  rpc(functionName: string, params: any): Promise<{ data: any; error: any }>;
}

export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseKey,
) as unknown as SupabaseClient;

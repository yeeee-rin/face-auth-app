import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ── DB 타입 ──────────────────────────────────────────────────────────────────

export interface FaceRegistration {
  id: string;
  name: string;
  /** 468 랜드마크 × 3(x,y,z) = 1404개의 정규화된 float 값 */
  descriptor: number[];
  created_at: string;
}

// ── DB 헬퍼 ──────────────────────────────────────────────────────────────────

/** 얼굴 등록 저장 */
export async function saveFaceRegistration(
  name: string,
  descriptor: number[]
): Promise<{ data: FaceRegistration | null; error: string | null }> {
  const { data, error } = await supabase
    .from("face_registrations")
    .insert({ name: name.trim(), descriptor })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as FaceRegistration, error: null };
}

/** 모든 등록 데이터 조회 */
export async function fetchAllRegistrations(): Promise<{
  data: FaceRegistration[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from("face_registrations")
    .select("id, name, descriptor, created_at")
    .order("created_at", { ascending: false });

  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as FaceRegistration[], error: null };
}

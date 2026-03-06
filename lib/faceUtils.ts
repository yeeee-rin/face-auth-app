import type { Landmark } from "@/app/components/FaceCamera";
import type { FaceRegistration } from "./supabase";

// ── 특징점 정규화 ──────────────────────────────────────────────────────────

/**
 * 468개의 랜드마크를 위치·크기 불변의 디스크립터로 변환합니다.
 *
 * 1. 무게중심(centroid) 기준 이동 → 위치 불변
 * 2. RMS(root-mean-square) 거리로 정규화 → 크기 불변
 * 3. [x0, y0, z0, x1, y1, z1, ...] 형태의 flat array 반환 (길이 1404)
 */
export function extractDescriptor(landmarks: Landmark[]): number[] {
  const n = landmarks.length;
  if (n === 0) return [];

  // 1. 무게중심 계산
  let cx = 0, cy = 0, cz = 0;
  for (const { x, y, z = 0 } of landmarks) {
    cx += x; cy += y; cz += z;
  }
  cx /= n; cy /= n; cz /= n;

  // 2. 중심 이동
  const centered = landmarks.map(({ x, y, z = 0 }) => ({
    x: x - cx,
    y: y - cy,
    z: z - cz,
  }));

  // 3. RMS 스케일 계산
  let sumSq = 0;
  for (const { x, y, z } of centered) {
    sumSq += x * x + y * y + z * z;
  }
  const scale = Math.sqrt(sumSq / n) || 1;

  // 4. 정규화 후 flatten
  return centered.flatMap(({ x, y, z }) => [
    x / scale,
    y / scale,
    z / scale,
  ]);
}

// ── 유사도 계산 ────────────────────────────────────────────────────────────

/**
 * 두 디스크립터 벡터의 코사인 유사도를 계산합니다. (범위: -1 ~ 1)
 *
 * MediaPipe FaceMesh 정규화 디스크립터의 특성:
 *  - 동일 인물 (같은 환경): 0.97 ~ 0.999
 *  - 동일 인물 (다른 조명/각도): 0.93 ~ 0.97
 *  - 다른 인물: 0.85 ~ 0.93
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;

  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot  += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * 코사인 유사도를 0–100 사용자 표시 퍼센트로 변환합니다.
 *
 * 매핑: [DISPLAY_MIN_SIM, 1.0] → [0, 100]
 * 0.90(임계값)이 "90% 이상" 조건에 맞게 그대로 표시됩니다.
 *
 * 예) 0.97 → 97.0%,  0.90 → 90.0%,  0.85 → 85.0%
 */
export function simToDisplayPercent(sim: number): number {
  return parseFloat((Math.max(0, sim) * 100).toFixed(1));
}

// ── 인증 임계값 ────────────────────────────────────────────────────────────

/**
 * 인증 통과 기준: 코사인 유사도 0.90 이상
 * 표시 퍼센트 기준: 90% 이상
 */
export const AUTH_THRESHOLD = 0.90;

// ── 전체 DB와 비교 ─────────────────────────────────────────────────────────

export interface MatchResult {
  matched: boolean;
  name: string;
  similarity: number;    // raw cosine (0~1)
  displayPercent: number; // 0~100 표시용
}

/**
 * 캡처된 랜드마크를 DB의 모든 등록 데이터와 비교하여
 * 가장 높은 유사도를 가진 사람을 반환합니다.
 */
export function findBestMatch(
  queryLandmarks: Landmark[],
  registrations: FaceRegistration[]
): MatchResult {
  if (registrations.length === 0) {
    return { matched: false, name: "", similarity: 0, displayPercent: 0 };
  }

  const queryDesc = extractDescriptor(queryLandmarks);

  let bestSim = -1;
  let bestName = "";

  for (const reg of registrations) {
    const sim = cosineSimilarity(queryDesc, reg.descriptor);
    if (sim > bestSim) {
      bestSim = sim;
      bestName = reg.name;
    }
  }

  const displayPercent = simToDisplayPercent(bestSim);
  const matched = bestSim >= AUTH_THRESHOLD;

  return { matched, name: bestName, similarity: bestSim, displayPercent };
}

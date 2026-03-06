"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, CheckCircle, XCircle, ShieldCheck, AlertCircle } from "lucide-react";
import FaceCamera from "@/app/components/FaceCamera";
import type { Landmark } from "@/app/components/FaceCamera";
import { fetchAllRegistrations, type FaceRegistration } from "@/lib/supabase";
import { findBestMatch, type MatchResult } from "@/lib/faceUtils";

// ── 단계 ──────────────────────────────────────────────────────────────────
type Step = "ready" | "scanning" | "comparing" | "success" | "fail" | "no-data" | "db-error";

// ── 컴포넌트 ──────────────────────────────────────────────────────────────
export default function AuthPage() {
  const router = useRouter();

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [step, setStep]             = useState<Step>("ready");
  const [faceDetected, setFaceDetected] = useState(false);
  const [matchResult, setMatchResult]  = useState<MatchResult | null>(null);
  const [dbError, setDbError]          = useState("");
  const [authTime, setAuthTime]        = useState("");

  // 스캔 시작 시 등록 데이터를 미리 불러와 ref에 보관
  const registrationsRef = useRef<FaceRegistration[]>([]);
  const loadingRegistrationsRef = useRef(false);
  const [dbReady, setDbReady] = useState(false);

  // ── scanning 단계 시작 시 DB 데이터 프리페치 ────────────────────────────
  useEffect(() => {
    if (step !== "scanning") return;
    if (loadingRegistrationsRef.current) return;
    loadingRegistrationsRef.current = true;
    setDbReady(false);

    void (async () => {
      const { data, error } = await fetchAllRegistrations();
      if (error) {
        setDbError(error);
        setStep("db-error");
        return;
      }
      if (data.length === 0) {
        setStep("no-data");
        return;
      }
      registrationsRef.current = data;
      setDbReady(true);
      loadingRegistrationsRef.current = false;
    })();
  }, [step]);

  // ── FaceCamera → autoCapture 완료 시 호출 ────────────────────────────────
  const handleCapture = useCallback((landmarks: Landmark[], _imageUrl: string) => {
    if (registrationsRef.current.length === 0) return;

    setStep("comparing");

    // 클라이언트에서 코사인 유사도 비교 (즉시 수행)
    const result = findBestMatch(landmarks, registrationsRef.current);
    setMatchResult(result);
    setAuthTime(new Date().toLocaleTimeString("ko-KR"));

    // 짧은 딜레이로 "비교 중" 애니메이션 표시
    setTimeout(() => {
      setStep(result.matched ? "success" : "fail");
    }, 1200);
  }, []);

  const resetToScanning = useCallback(() => {
    loadingRegistrationsRef.current = false;
    registrationsRef.current = [];
    setDbReady(false);
    setMatchResult(null);
    setStep("scanning");
  }, []);

  // ── 퍼센트 게이지용 원형 arc 계산 ────────────────────────────────────────
  const confidenceArc = matchResult
    ? 2 * Math.PI * 52 * (1 - matchResult.displayPercent / 100)
    : 2 * Math.PI * 52;

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <div className="h-12" />

      {/* ── 헤더 ──────────────────────────────────────────────────────────── */}
      <header className="px-4 pb-2 flex items-center gap-3">
        <button
          onClick={() => step === "scanning" ? setStep("ready") : router.back()}
          className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
        >
          <ChevronLeft className="w-6 h-6 text-slate-700" />
        </button>
        <h2 className="text-[17px] font-bold text-slate-800">본인 인증</h2>
      </header>

      <main className="flex-1 px-6 flex flex-col pb-10">

        {/* ── STEP: Ready ──────────────────────────────────────────────────── */}
        {step === "ready" && (
          <div className="flex flex-col flex-1">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-slate-900 mb-2">얼굴 인증을 시작합니다</h1>
              <p className="text-slate-500 text-sm leading-relaxed">
                카메라가 얼굴을 감지하면 자동으로 Supabase에 등록된 데이터와 비교합니다.
              </p>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center">
              <div className="relative mb-8">
                <div className="w-44 h-44 rounded-full bg-blue-50 flex items-center justify-center">
                  <div className="w-32 h-32 rounded-full bg-blue-100 flex items-center justify-center">
                    <div className="w-20 h-20 rounded-full bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-300">
                      <ShieldCheck className="w-10 h-10 text-white" strokeWidth={1.5} />
                    </div>
                  </div>
                </div>
                <div className="absolute inset-0 rounded-full border-2 border-blue-200 animate-ping opacity-20" />
              </div>

              <div className="w-full bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-6">
                <div className="space-y-3">
                  {[
                    { icon: "🤖", label: "인증 방식",    value: "얼굴 인식 (AI)" },
                    { icon: "🎯", label: "비교 알고리즘", value: "코사인 유사도" },
                    { icon: "✅", label: "인증 기준",    value: "일치율 90% 이상" },
                    { icon: "🔒", label: "데이터 출처",  value: "Supabase DB" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{item.icon}</span>
                        <span className="text-[13px] text-slate-500 font-medium">{item.label}</span>
                      </div>
                      <span className="text-[13px] font-bold text-slate-700">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <button onClick={() => setStep("scanning")}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[15px] font-bold shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform">
                인증 시작
              </button>
              <button onClick={() => router.push("/")}
                className="w-full text-slate-500 py-3 text-[14px] font-medium">
                취소
              </button>
            </div>
          </div>
        )}

        {/* ── STEP: Scanning ───────────────────────────────────────────────── */}
        {step === "scanning" && (
          <div className="flex flex-col flex-1">
            <div className="mb-4">
              {!dbReady ? (
                <>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-3 h-3 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
                    <h1 className="text-xl font-bold text-slate-900">Supabase 데이터 로딩 중...</h1>
                  </div>
                  <p className="text-slate-500 text-sm">등록된 얼굴 데이터를 불러오고 있습니다</p>
                </>
              ) : (
                <>
                  <h1 className="text-xl font-bold text-slate-900 mb-1">
                    {faceDetected ? "인식 완료 — 잠시 유지해 주세요" : "얼굴을 화면에 맞춰주세요"}
                  </h1>
                  <p className="text-slate-500 text-sm">
                    {faceDetected ? "2초 후 자동으로 Supabase와 비교합니다" : "카메라 정면을 바라봐 주세요"}
                  </p>
                </>
              )}
            </div>

            {/* autoCapture: dbReady일 때만 활성화 */}
            {mounted ? (
              <FaceCamera
                autoCapture={dbReady}
                autoCaptureDelay={2000}
                onCapture={handleCapture}
                onFaceChange={setFaceDetected}
              />
            ) : (
              <div className="aspect-[3/4] bg-slate-900 rounded-3xl flex items-center justify-center">
                <div className="w-10 h-10 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
              </div>
            )}

            {dbReady && (
              <div className="mt-4 flex items-center gap-2 justify-center">
                <div className={`w-2 h-2 rounded-full transition-colors ${faceDetected ? "bg-blue-500 animate-pulse" : "bg-slate-300"}`} />
                <span className="text-[13px] font-medium text-slate-500">
                  {faceDetected ? "얼굴 감지됨 — 비교 준비 완료" : "얼굴 탐색 중..."}
                </span>
              </div>
            )}

            <button onClick={() => setStep("ready")}
              className="mt-4 w-full text-slate-400 py-3 text-[14px] font-medium">
              취소
            </button>
          </div>
        )}

        {/* ── STEP: Comparing (클라이언트 비교 중) ─────────────────────────── */}
        {step === "comparing" && (
          <div className="flex flex-col flex-1 items-center justify-center text-center">
            <div className="relative w-24 h-24 mb-6">
              <div className="absolute inset-0 rounded-full bg-blue-50 flex items-center justify-center">
                <ShieldCheck className="w-10 h-10 text-blue-500" strokeWidth={1.5} />
              </div>
              <svg className="absolute inset-0 w-full h-full -rotate-90 animate-spin [animation-duration:1.2s]" viewBox="0 0 96 96">
                <circle cx="48" cy="48" r="44" fill="none" stroke="#dbeafe" strokeWidth="4" />
                <path d="M48 4 A44 44 0 0 1 92 48" fill="none" stroke="#3b82f6" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">얼굴 데이터 비교 중...</h2>
            <p className="text-slate-400 text-sm">Supabase에 등록된 데이터와 비교하고 있습니다</p>
          </div>
        )}

        {/* ── STEP: Success ────────────────────────────────────────────────── */}
        {step === "success" && matchResult && (
          <div className="flex flex-col flex-1 items-center justify-center text-center">
            {/* 원형 신뢰도 게이지 */}
            <div className="relative w-32 h-32 mb-6">
              <div className="absolute inset-0 rounded-full bg-green-50 flex items-center justify-center">
                <div className="text-center">
                  <p className="text-2xl font-black text-green-600 tabular-nums leading-none">
                    {matchResult.displayPercent.toFixed(1)}
                  </p>
                  <p className="text-xs font-bold text-green-500">%</p>
                </div>
              </div>
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 128 128">
                <circle cx="64" cy="64" r="60" fill="none" stroke="#dcfce7" strokeWidth="6" />
                <circle
                  cx="64" cy="64" r="60"
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="6"
                  strokeDasharray={`${2 * Math.PI * 60}`}
                  strokeDashoffset={confidenceArc * (60 / 52)}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
            </div>

            {/* 환영 메시지 */}
            <h2 className="text-2xl font-bold text-slate-900 mb-1">인증 성공!</h2>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-slate-500 text-sm">환영합니다,</span>
              <span className="text-lg font-black text-blue-600">{matchResult.name}</span>
              <span className="text-slate-500 text-sm">님</span>
            </div>
            <p className="text-slate-400 text-xs mb-8">일치율이 기준치(90%) 이상입니다</p>

            {/* 결과 카드 */}
            <div className="w-full bg-green-50 rounded-2xl p-5 border border-green-100 mb-8 text-left">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm font-bold text-green-700">인증 결과</span>
                <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full ${
                  matchResult.displayPercent >= 95
                    ? "bg-green-200 text-green-800"
                    : "bg-yellow-100 text-yellow-800"
                }`}>
                  {matchResult.displayPercent >= 97 ? "완벽 일치" :
                   matchResult.displayPercent >= 93 ? "높은 일치" : "일치"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "인증된 사용자",  value: matchResult.name },
                  { label: "일치율",         value: `${matchResult.displayPercent.toFixed(1)}%` },
                  { label: "인증 알고리즘",   value: "코사인 유사도" },
                  { label: "인증 시각",       value: authTime },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="text-[11px] text-green-500/80 font-medium mb-0.5">{item.label}</p>
                    <p className="text-[13px] font-bold text-green-700 truncate">{item.value}</p>
                  </div>
                ))}
              </div>

              {/* 일치율 바 */}
              <div className="mt-4">
                <div className="flex justify-between mb-1">
                  <span className="text-[11px] text-green-600/60 font-medium">일치율</span>
                  <span className="text-[11px] text-green-600/60 font-medium">기준: 90%</span>
                </div>
                <div className="h-2 bg-green-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000 bg-green-500"
                    style={{ width: `${matchResult.displayPercent}%` }}
                  />
                </div>
                {/* 90% 기준선 */}
                <div className="relative mt-1">
                  <div className="absolute h-2 w-px bg-slate-400" style={{ left: "90%" }} />
                </div>
              </div>
            </div>

            <div className="w-full space-y-3">
              <button onClick={() => router.push("/")}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[15px] font-bold shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform">
                홈으로 돌아가기
              </button>
              <button onClick={resetToScanning}
                className="w-full bg-slate-100 text-slate-700 py-4 rounded-2xl text-[15px] font-bold active:scale-[0.98] transition-transform">
                다시 인증하기
              </button>
            </div>
          </div>
        )}

        {/* ── STEP: Fail ───────────────────────────────────────────────────── */}
        {step === "fail" && matchResult && (
          <div className="flex flex-col flex-1 items-center justify-center text-center">
            {/* 원형 게이지 (실패) */}
            <div className="relative w-32 h-32 mb-6">
              <div className="absolute inset-0 rounded-full bg-red-50 flex items-center justify-center">
                <div className="text-center">
                  <p className="text-2xl font-black text-red-500 tabular-nums leading-none">
                    {matchResult.displayPercent.toFixed(1)}
                  </p>
                  <p className="text-xs font-bold text-red-400">%</p>
                </div>
              </div>
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 128 128">
                <circle cx="64" cy="64" r="60" fill="none" stroke="#fee2e2" strokeWidth="6" />
                <circle
                  cx="64" cy="64" r="60"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="6"
                  strokeDasharray={`${2 * Math.PI * 60}`}
                  strokeDashoffset={confidenceArc * (60 / 52)}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
            </div>

            <h2 className="text-2xl font-bold text-slate-900 mb-2">인증 실패</h2>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              일치율 <span className="font-bold text-red-500">{matchResult.displayPercent.toFixed(1)}%</span>로<br />
              인증 기준(90%) 미달입니다
            </p>

            {/* 실패 결과 */}
            <div className="w-full bg-red-50 rounded-2xl p-4 border border-red-100 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <XCircle className="w-4 h-4 text-red-500" />
                <span className="text-sm font-bold text-red-700">인증 결과</span>
              </div>
              <div className="h-2 bg-red-100 rounded-full overflow-hidden mb-2">
                <div
                  className="h-full rounded-full bg-red-400 transition-all duration-1000"
                  style={{ width: `${matchResult.displayPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-red-400">
                <span>0%</span>
                <span className="font-bold">기준: 90%</span>
                <span>100%</span>
              </div>
            </div>

            <div className="w-full space-y-2 mb-8 text-left">
              {[
                "더 밝은 환경에서 시도해 주세요",
                "카메라와의 거리를 30–50cm로 유지하세요",
                "안경·마스크 착용 시 제거 후 시도하세요",
                "등록과 동일한 각도로 정면을 바라봐 주세요",
              ].map((tip) => (
                <div key={tip} className="flex items-start gap-2">
                  <span className="text-slate-300 mt-0.5 flex-shrink-0">•</span>
                  <p className="text-[13px] text-slate-500">{tip}</p>
                </div>
              ))}
            </div>

            <div className="w-full space-y-3">
              <button onClick={resetToScanning}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[15px] font-bold shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform">
                다시 시도하기
              </button>
              <button onClick={() => router.push("/")}
                className="w-full bg-slate-100 text-slate-700 py-4 rounded-2xl text-[15px] font-bold active:scale-[0.98] transition-transform">
                홈으로 돌아가기
              </button>
            </div>
          </div>
        )}

        {/* ── STEP: no-data (등록 데이터 없음) ────────────────────────────── */}
        {step === "no-data" && (
          <div className="flex flex-col flex-1 items-center justify-center text-center">
            <div className="w-24 h-24 rounded-full bg-amber-50 flex items-center justify-center mb-6">
              <AlertCircle className="w-12 h-12 text-amber-500" strokeWidth={1.5} />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">등록된 얼굴 없음</h2>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              Supabase에 저장된 얼굴 데이터가 없습니다.<br />
              먼저 얼굴을 등록해 주세요.
            </p>
            <div className="w-full space-y-3">
              <button onClick={() => router.push("/register")}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[15px] font-bold shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform">
                얼굴 등록하러 가기
              </button>
              <button onClick={() => router.push("/")}
                className="w-full bg-slate-100 text-slate-700 py-4 rounded-2xl text-[15px] font-bold active:scale-[0.98] transition-transform">
                홈으로
              </button>
            </div>
          </div>
        )}

        {/* ── STEP: db-error ───────────────────────────────────────────────── */}
        {step === "db-error" && (
          <div className="flex flex-col flex-1 items-center justify-center text-center">
            <div className="w-24 h-24 rounded-full bg-red-50 flex items-center justify-center mb-6">
              <AlertCircle className="w-12 h-12 text-red-500" strokeWidth={1.5} />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">DB 연결 오류</h2>
            <p className="text-slate-500 text-sm mb-4 leading-relaxed">{dbError}</p>
            <div className="w-full p-4 bg-amber-50 rounded-2xl border border-amber-100 text-left mb-8">
              <p className="text-[12px] font-bold text-amber-700 mb-2">확인 사항</p>
              {[
                ".env.local의 SUPABASE_URL / ANON_KEY",
                "supabase/schema.sql 실행 여부",
                "네트워크 연결 상태",
              ].map((t) => <p key={t} className="text-[13px] text-amber-700">• {t}</p>)}
            </div>
            <button onClick={() => router.push("/")}
              className="w-full bg-slate-100 text-slate-700 py-4 rounded-2xl text-[15px] font-bold active:scale-[0.98] transition-transform">
              홈으로
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

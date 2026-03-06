"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, CheckCircle, AlertCircle } from "lucide-react";
// dynamic() 래퍼는 forwardRef를 깨뜨리므로 직접 import + mounted 가드 사용
import FaceCamera, { type FaceCameraHandle } from "@/app/components/FaceCamera";
import { saveFaceRegistration } from "@/lib/supabase";
import { extractDescriptor } from "@/lib/faceUtils";

// ── 단계 ──────────────────────────────────────────────────────────────────
type Step = "guide" | "name" | "capture" | "saving" | "done" | "error";

const STEP_PROGRESS: Record<Step, number> = {
  guide: 10, name: 28, capture: 55, saving: 85, done: 100, error: 100,
};

// ── 컴포넌트 ──────────────────────────────────────────────────────────────
export default function RegisterPage() {
  const router = useRouter();
  const cameraRef = useRef<FaceCameraHandle>(null);

  // SSR 방지 — 카메라 API는 브라우저에서만 동작
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [step, setStep]               = useState<Step>("guide");
  const [name, setName]               = useState("");
  const [nameError, setNameError]     = useState("");
  const [faceDetected, setFaceDetected] = useState(false);
  const [capturedImage, setCapturedImage] = useState("");
  const [saveProgress, setSaveProgress] = useState(0);
  const [errorMsg, setErrorMsg]         = useState("");

  // saving 단계의 descriptor를 ref로 보관 (useEffect에서 사용)
  const pendingDescriptorRef = useRef<number[]>([]);

  // ── 이름 검증 ──────────────────────────────────────────────────────────
  const handleNameNext = () => {
    const trimmed = name.trim();
    if (!trimmed) { setNameError("이름을 입력해 주세요"); return; }
    if (trimmed.length < 2) { setNameError("2자 이상 입력해 주세요"); return; }
    setNameError("");
    setStep("capture");
  };

  // ── 촬영 버튼 ──────────────────────────────────────────────────────────
  const handleCapture = useCallback(() => {
    if (!faceDetected) return;
    const result = cameraRef.current?.captureWithLandmarks();
    if (!result) return;

    const { imageUrl, landmarks } = result;
    if (landmarks.length === 0) return;

    const descriptor = extractDescriptor(landmarks);
    pendingDescriptorRef.current = descriptor;
    setCapturedImage(imageUrl);
    setStep("saving");
  }, [faceDetected]);

  // ── Supabase 저장 (saving 단계 진입 시) ────────────────────────────────
  useEffect(() => {
    if (step !== "saving") return;

    void (async () => {
      setSaveProgress(0);

      // 진행 애니메이션
      await animate(setSaveProgress, [[30, 400], [60, 800], [85, 1100]]);

      const descriptor = pendingDescriptorRef.current;
      if (descriptor.length === 0) {
        setErrorMsg("얼굴 특징점 데이터가 없습니다. 다시 촬영해 주세요.");
        setStep("error");
        return;
      }

      const { error } = await saveFaceRegistration(name.trim(), descriptor);
      if (error) {
        setErrorMsg(error);
        setStep("error");
        return;
      }

      setSaveProgress(100);
      await delay(300);
      setStep("done");
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // ── 뒤로가기 ───────────────────────────────────────────────────────────
  const handleBack = () => {
    if (step === "name")    return setStep("guide");
    if (step === "capture") return setStep("name");
    router.back();
  };

  const stepLabel: Partial<Record<Step, string>> = {
    guide: "1 / 3", name: "2 / 3", capture: "3 / 3",
  };

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <div className="h-12" />

      {/* ── 헤더 ──────────────────────────────────────────────────────────── */}
      <header className="px-4 pb-2 flex items-center gap-3">
        {step !== "saving" && step !== "done" && (
          <button onClick={handleBack} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors">
            <ChevronLeft className="w-6 h-6 text-slate-700" />
          </button>
        )}
        {(step === "saving" || step === "done") && <div className="w-10" />}
        <h2 className="text-[17px] font-bold text-slate-800">얼굴 등록</h2>
        {stepLabel[step] && (
          <span className="ml-auto text-sm text-slate-400 font-medium">{stepLabel[step]}</span>
        )}
      </header>

      {/* ── 진행 바 ───────────────────────────────────────────────────────── */}
      <div className="px-6 mb-6">
        <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-blue-600 rounded-full transition-all duration-500"
            style={{ width: `${STEP_PROGRESS[step]}%` }} />
        </div>
      </div>

      <main className="flex-1 px-6 flex flex-col pb-10">

        {/* ── 1. 안내 ─────────────────────────────────────────────────────── */}
        {step === "guide" && (
          <div className="flex flex-col flex-1">
            <div className="mb-7">
              <h1 className="text-2xl font-bold text-slate-900 leading-snug mb-2">얼굴을 등록해 주세요</h1>
              <p className="text-slate-500 text-sm leading-relaxed">이름과 얼굴 정보를 등록하면 이후 인증에 사용됩니다.</p>
            </div>

            <div className="flex-1 flex items-center justify-center mb-8">
              <div className="relative">
                <div className="w-48 h-48 rounded-full bg-blue-50 flex items-center justify-center">
                  <div className="w-36 h-36 rounded-full bg-blue-100 flex items-center justify-center">
                    <svg className="w-20 h-20 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M9 10.5s.7 1.5 3 1.5 3-1.5 3-1.5" />
                      <circle cx="10.5" cy="8.5" r="0.5" fill="currentColor" stroke="none" />
                      <circle cx="13.5" cy="8.5" r="0.5" fill="currentColor" stroke="none" />
                      <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
                    </svg>
                  </div>
                </div>
                <div className="absolute inset-0 rounded-full border-2 border-dashed border-blue-200 animate-[spin_14s_linear_infinite]" />
              </div>
            </div>

            <div className="space-y-2.5 mb-8">
              {[
                { emoji: "✍️", text: "이름을 입력합니다" },
                { emoji: "📷", text: "카메라로 얼굴을 촬영합니다" },
                { emoji: "🔐", text: "468개 특징점이 암호화되어 Supabase에 저장됩니다" },
              ].map((tip) => (
                <div key={tip.text} className="flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-xl">{tip.emoji}</span>
                  <p className="text-[13px] text-slate-600 font-medium">{tip.text}</p>
                </div>
              ))}
            </div>

            <button onClick={() => setStep("name")}
              className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[15px] font-bold shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform">
              시작하기
            </button>
          </div>
        )}

        {/* ── 2. 이름 입력 ──────────────────────────────────────────────── */}
        {step === "name" && (
          <div className="flex flex-col flex-1">
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-slate-900 mb-2">이름을 입력해 주세요</h1>
              <p className="text-slate-500 text-sm">인증 성공 시 화면에 표시될 이름입니다</p>
            </div>

            <div className="flex-1">
              <label className="block text-[12px] font-bold text-slate-500 mb-2 tracking-widest uppercase">이름</label>
              <div className={`flex items-center gap-3 px-4 py-4 rounded-2xl border-2 transition-all ${
                nameError
                  ? "border-red-400 bg-red-50"
                  : name
                    ? "border-blue-500 bg-blue-50/40"
                    : "border-slate-200 bg-slate-50"
              }`}>
                <svg className="w-5 h-5 text-slate-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => { setName(e.target.value); setNameError(""); }}
                  onKeyDown={(e) => e.key === "Enter" && handleNameNext()}
                  placeholder="홍길동"
                  autoFocus
                  maxLength={20}
                  className="flex-1 bg-transparent text-[16px] font-semibold text-slate-900 placeholder:text-slate-300 outline-none"
                />
                {name && <span className="text-xs text-slate-400 tabular-nums">{name.length}/20</span>}
              </div>

              {nameError && (
                <p className="mt-2 text-xs text-red-500 font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {nameError}
                </p>
              )}

              <div className="mt-6 p-4 rounded-xl bg-blue-50 border border-blue-100">
                <p className="text-[13px] text-blue-600 leading-relaxed">
                  실명이 아니어도 됩니다. 등록 후 인증 성공 시 해당 이름으로 환영 메시지가 표시됩니다.
                </p>
              </div>
            </div>

            <button onClick={handleNameNext}
              className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[15px] font-bold shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform">
              다음 — 카메라 촬영
            </button>
          </div>
        )}

        {/* ── 3. 얼굴 촬영 ─────────────────────────────────────────────── */}
        {step === "capture" && (
          <div className="flex flex-col flex-1">
            <div className="mb-4">
              <h1 className="text-xl font-bold text-slate-900 mb-1">
                <span className="text-blue-600">{name}</span>님, 정면을 바라봐 주세요
              </h1>
              <p className="text-slate-500 text-sm">파란 박스와 특징점이 보이면 촬영 버튼을 누르세요</p>
            </div>

            <div className="mb-5">
              {mounted ? (
                <FaceCamera ref={cameraRef} onFaceChange={setFaceDetected} />
              ) : (
                <div className="aspect-[3/4] bg-slate-900 rounded-3xl flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
                </div>
              )}
            </div>

            <div className="flex flex-col items-center gap-2.5 mt-auto">
              <button
                onClick={handleCapture}
                disabled={!faceDetected}
                className={`w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-xl transition-all active:scale-[0.95] ${
                  faceDetected
                    ? "border-blue-600 bg-white shadow-blue-200"
                    : "border-slate-300 bg-white opacity-40 cursor-not-allowed"
                }`}
              >
                <div className={`w-14 h-14 rounded-full transition-all duration-200 ${
                  faceDetected ? "bg-blue-600" : "bg-slate-300"
                }`} />
              </button>
              <p className="text-xs font-medium text-slate-400">
                {faceDetected ? "촬영 버튼을 누르세요" : "얼굴을 감지하는 중..."}
              </p>
            </div>
          </div>
        )}

        {/* ── 4. 저장 중 ───────────────────────────────────────────────── */}
        {step === "saving" && (
          <div className="flex flex-col flex-1 items-center justify-center text-center">
            {capturedImage && (
              <div className="w-28 h-28 rounded-full overflow-hidden mb-6 ring-4 ring-blue-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={capturedImage} alt="captured" className="w-full h-full object-cover" />
              </div>
            )}
            <h2 className="text-xl font-bold text-slate-900 mb-1">
              <span className="text-blue-600">{name}</span>님 등록 중...
            </h2>
            <p className="text-slate-400 text-sm mb-8">Supabase에 저장하고 있습니다</p>

            <div className="w-full max-w-xs mb-10">
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full transition-all duration-500"
                  style={{ width: `${saveProgress}%` }} />
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-xs text-slate-400">처리 중</span>
                <span className="text-xs text-blue-600 font-bold tabular-nums">{saveProgress}%</span>
              </div>
            </div>

            <div className="w-full max-w-xs space-y-3">
              {[
                { label: "얼굴 특징점 추출 (468개)", done: saveProgress >= 30 },
                { label: "디스크립터 정규화",         done: saveProgress >= 60 },
                { label: "데이터 암호화",             done: saveProgress >= 85 },
                { label: "Supabase 저장 완료",        done: saveProgress >= 100 },
              ].map((s) => (
                <div key={s.label} className={`flex items-center gap-3 text-[13px] transition-all ${
                  s.done ? "text-blue-700 font-semibold" : "text-slate-400"
                }`}>
                  <div className={`w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center transition-colors ${
                    s.done ? "bg-blue-600" : "bg-slate-200"
                  }`}>
                    {s.done && (
                      <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="2 6 5 9 10 3" />
                      </svg>
                    )}
                  </div>
                  {s.label}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── 5. 완료 ──────────────────────────────────────────────────── */}
        {step === "done" && (
          <div className="flex flex-col flex-1 items-center justify-center text-center">
            <div className="relative mb-6">
              {capturedImage && (
                <div className="w-28 h-28 rounded-full overflow-hidden ring-4 ring-green-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={capturedImage} alt="registered" className="w-full h-full object-cover" />
                </div>
              )}
              <div className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-green-500 flex items-center justify-center ring-2 ring-white">
                <CheckCircle className="w-5 h-5 text-white" strokeWidth={2.5} />
              </div>
            </div>

            <h2 className="text-2xl font-bold text-slate-900 mb-1">등록 완료!</h2>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              <span className="font-bold text-slate-700">{name}</span>님의 얼굴 정보가<br />
              Supabase에 안전하게 저장되었습니다.
            </p>

            <div className="w-full bg-blue-50 rounded-2xl p-4 mb-8 border border-blue-100 text-left">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "등록 이름",   value: name },
                  { label: "특징점 수",   value: "468개" },
                  { label: "디스크립터",  value: "1,404 floats" },
                  { label: "저장 위치",   value: "Supabase DB" },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="text-[11px] text-blue-400 font-medium mb-0.5">{item.label}</p>
                    <p className="text-[13px] font-bold text-blue-700 truncate">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="w-full space-y-3">
              <button onClick={() => router.push("/auth")}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[15px] font-bold shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform">
                인증 시작하기
              </button>
              <button onClick={() => router.push("/")}
                className="w-full bg-slate-100 text-slate-700 py-4 rounded-2xl text-[15px] font-bold active:scale-[0.98] transition-transform">
                홈으로
              </button>
            </div>
          </div>
        )}

        {/* ── 에러 ─────────────────────────────────────────────────────── */}
        {step === "error" && (
          <div className="flex flex-col flex-1 items-center justify-center text-center">
            <div className="w-24 h-24 rounded-full bg-red-50 flex items-center justify-center mb-6">
              <AlertCircle className="w-12 h-12 text-red-500" strokeWidth={1.5} />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">저장 실패</h2>
            <p className="text-slate-500 text-sm mb-6 leading-relaxed">{errorMsg}</p>

            <div className="w-full p-4 bg-amber-50 rounded-2xl border border-amber-100 text-left mb-8">
              <p className="text-[12px] font-bold text-amber-700 mb-2">확인 사항</p>
              <div className="space-y-1">
                {[
                  ".env.local의 Supabase URL / ANON KEY 설정",
                  "supabase/schema.sql 실행 여부",
                  "Supabase 프로젝트 RLS 정책 확인",
                ].map((t) => <p key={t} className="text-[13px] text-amber-700">• {t}</p>)}
              </div>
            </div>

            <div className="w-full space-y-3">
              <button onClick={() => setStep("capture")}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[15px] font-bold shadow-lg shadow-blue-200">
                다시 시도하기
              </button>
              <button onClick={() => router.push("/")}
                className="w-full bg-slate-100 text-slate-700 py-4 rounded-2xl text-[15px] font-bold">
                홈으로
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ── 유틸 ──────────────────────────────────────────────────────────────────
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function animate(
  setter: (v: number) => void,
  steps: [value: number, ms: number][]
) {
  for (const [value, ms] of steps) {
    await delay(ms);
    setter(value);
  }
}

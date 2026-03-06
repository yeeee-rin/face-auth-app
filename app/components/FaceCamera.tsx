"use client";

import {
  useEffect,
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from "react";

// ─── MediaPipe FaceMesh 랜드마크 인덱스 그룹 ─────────────────────────────────
const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
  378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
  162, 21, 54, 103, 67, 109,
];
const LEFT_EYE  = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const RIGHT_EYE = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
const LEFT_BROW  = [55, 65, 52, 53, 46];
const RIGHT_BROW = [285, 295, 282, 283, 276];
const LIPS_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const NOSE_BRIDGE = [168, 6, 197, 195, 5];
const NOSE_BOTTOM = [4, 1, 19, 94, 2];

// ─── 타입 ─────────────────────────────────────────────────────────────────────
export interface Landmark {
  x: number;
  y: number;
  z?: number;
  name?: string;
}

export interface FaceCameraHandle {
  capture: () => string | null;
  captureWithLandmarks: () => { imageUrl: string; landmarks: Landmark[] } | null;
}

export interface FaceCameraProps {
  onFaceChange?: (detected: boolean) => void;
  autoCapture?: boolean;
  autoCaptureDelay?: number;
  onCapture?: (landmarks: Landmark[], imageDataUrl: string) => void;
}

// ─── 연결선 그리기 ─────────────────────────────────────────────────────────────
function drawPath(
  ctx: CanvasRenderingContext2D,
  kps: Landmark[],
  indices: number[],
  stroke: string,
  lineWidth: number,
  close = true
) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.beginPath();
  let started = false;
  for (const i of indices) {
    const p = kps[i];
    if (!p) continue;
    if (!started) { ctx.moveTo(p.x, p.y); started = true; }
    else ctx.lineTo(p.x, p.y);
  }
  if (close && started) ctx.closePath();
  ctx.stroke();
}

// ─── FaceCamera 컴포넌트 ──────────────────────────────────────────────────────
const FaceCamera = forwardRef<FaceCameraHandle, FaceCameraProps>(
  ({ onFaceChange, autoCapture = false, autoCaptureDelay = 2000, onCapture }, ref) => {
    const videoRef      = useRef<HTMLVideoElement>(null);
    const canvasRef     = useRef<HTMLCanvasElement>(null);
    const landmarkerRef = useRef<any>(null);
    const rafRef        = useRef<number>(0);
    const streamRef     = useRef<MediaStream | null>(null);
    const mountedRef    = useRef(true);

    const [status, setStatus]           = useState<"loading" | "ready" | "no-camera" | "error">("loading");
    const [loadingMsg, setLoadingMsg]   = useState("카메라 초기화 중...");
    const [errorDetail, setErrorDetail] = useState("");
    const [faceDetected, setFaceDetected] = useState(false);
    const [countdown, setCountdown]     = useState<number | null>(null);

    const faceDetectedRef        = useRef(false);
    const capturedRef            = useRef(false);
    const latestLandmarksRef     = useRef<Landmark[]>([]);
    const autoCaptureTimerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);
    const countdownIntervalRef   = useRef<ReturnType<typeof setInterval> | null>(null);

    useImperativeHandle(ref, () => ({
      capture: () => canvasRef.current?.toDataURL("image/jpeg", 0.92) ?? null,
      captureWithLandmarks: () => {
        if (latestLandmarksRef.current.length === 0) return null;
        const imageUrl = canvasRef.current?.toDataURL("image/jpeg", 0.92) ?? "";
        return { imageUrl, landmarks: [...latestLandmarksRef.current] };
      },
    }));

    const clearAutoCapture = useCallback(() => {
      if (autoCaptureTimerRef.current)  { clearTimeout(autoCaptureTimerRef.current);  autoCaptureTimerRef.current = null; }
      if (countdownIntervalRef.current) { clearInterval(countdownIntervalRef.current); countdownIntervalRef.current = null; }
      if (mountedRef.current) setCountdown(null);
    }, []);

    useEffect(() => {
      mountedRef.current = true;

      const init = async () => {
        // ── 1. 카메라 ────────────────────────────────────────────────────────
        try {
          setLoadingMsg("카메라 권한 요청 중...");
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          });
          if (!mountedRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }

          streamRef.current = stream;
          const video = videoRef.current!;
          video.srcObject = stream;
          await new Promise<void>((res) => { video.onloadedmetadata = () => res(); });
          await video.play();
        } catch (err: any) {
          if (!mountedRef.current) return;
          const isPermission = err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
          setStatus(isPermission ? "no-camera" : "error");
          if (!isPermission) setErrorDetail(`카메라 오류: ${err?.message ?? err}`);
          return;
        }

        // ── 2. MediaPipe Tasks Vision FaceLandmarker 로딩 ────────────────────
        try {
          setLoadingMsg("얼굴 감지 모델 로딩 중...\n(최초 실행 시 약 10–30초 소요)");

          const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");

          const filesetResolver = await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
          );

          const MODEL_URL =
            "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

          let landmarker: any;
          try {
            landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
              baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
              runningMode: "VIDEO",
              numFaces: 1,
              outputFaceBlendshapes: false,
              outputFacialTransformationMatrixes: false,
            });
            console.log("[FaceCamera] FaceLandmarker 초기화 완료 (GPU)");
          } catch {
            console.warn("[FaceCamera] GPU delegate 실패 → CPU fallback");
            landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
              baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
              runningMode: "VIDEO",
              numFaces: 1,
              outputFaceBlendshapes: false,
              outputFacialTransformationMatrixes: false,
            });
            console.log("[FaceCamera] FaceLandmarker 초기화 완료 (CPU)");
          }

          if (!mountedRef.current) { landmarker.close(); return; }
          landmarkerRef.current = landmarker;
          setStatus("ready");
        } catch (err: any) {
          if (!mountedRef.current) return;
          console.error("[FaceCamera] 모델 로딩 실패:", err);
          setErrorDetail(`모델 로딩 실패: ${err?.message ?? err}`);
          setStatus("error");
          return;
        }

        // ── 3. 감지 루프 ─────────────────────────────────────────────────────
        let lastVideoTime = -1;

        const detect = () => {
          if (!mountedRef.current) return;

          const video      = videoRef.current;
          const canvas     = canvasRef.current;
          const ctx        = canvas?.getContext("2d");
          const landmarker = landmarkerRef.current;

          if (!video || !canvas || !ctx || !landmarker || video.readyState < 2) {
            rafRef.current = requestAnimationFrame(detect);
            return;
          }

          const W = video.videoWidth;
          const H = video.videoHeight;
          if (W === 0 || H === 0) { rafRef.current = requestAnimationFrame(detect); return; }

          canvas.width  = W;
          canvas.height = H;

          // 비디오를 좌우 반전으로 캔버스에 그림 (셀피 미러 효과)
          ctx.save();
          ctx.translate(W, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, 0, 0);
          ctx.restore();

          // 새 프레임에서만 감지 실행
          let detected = false;
          let kps: Landmark[] = [];

          if (video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            try {
              const result = landmarker.detectForVideo(video, performance.now());
              if (result.faceLandmarks && result.faceLandmarks.length > 0) {
                detected = true;
                const rawLms = result.faceLandmarks[0]; // 정규화 좌표 (0~1)

                // 정규화 → 픽셀 좌표 + 좌우 반전 (x: 1-lm.x)
                kps = rawLms.map((lm: any) => ({
                  x: W * (1 - lm.x),
                  y: H * lm.y,
                  z: lm.z,
                }));
              }
            } catch (err) {
              console.warn("[FaceCamera] detectForVideo 오류:", err);
            }
          }

          // 감지 상태 변경 알림
          if (detected !== faceDetectedRef.current) {
            faceDetectedRef.current = detected;
            if (mountedRef.current) {
              setFaceDetected(detected);
              onFaceChange?.(detected);
            }
          }

          if (!detected) {
            latestLandmarksRef.current = [];

            // 가이드 타원
            ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
            ctx.lineWidth   = 2;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.ellipse(W / 2, H * 0.42, W * 0.28, H * 0.32, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            if (autoCaptureTimerRef.current) clearAutoCapture();

          } else {
            latestLandmarksRef.current = kps;

            // 바운딩 박스 계산 (랜드마크 min/max)
            let minX = W, minY = H, maxX = 0, maxY = 0;
            for (const kp of kps) {
              if (kp.x < minX) minX = kp.x;
              if (kp.y < minY) minY = kp.y;
              if (kp.x > maxX) maxX = kp.x;
              if (kp.y > maxY) maxY = kp.y;
            }
            const pad  = 24;
            const boxX = Math.max(0, minX - pad);
            const boxY = Math.max(0, minY - pad);
            const boxW = Math.min(W, maxX + pad) - boxX;
            const boxH = Math.min(H, maxY + pad) - boxY;

            // ── Rounded bounding box ─────────────────────────────────────────
            const r = 12;
            ctx.shadowColor = "rgba(59, 130, 246, 0.5)";
            ctx.shadowBlur  = 12;
            ctx.strokeStyle = "rgba(59, 130, 246, 0.9)";
            ctx.lineWidth   = 2;
            ctx.lineJoin    = "round";
            ctx.beginPath();
            ctx.moveTo(boxX + r, boxY);
            ctx.lineTo(boxX + boxW - r, boxY);
            ctx.arcTo(boxX + boxW, boxY,          boxX + boxW, boxY + r,       r);
            ctx.lineTo(boxX + boxW, boxY + boxH - r);
            ctx.arcTo(boxX + boxW, boxY + boxH,   boxX + boxW - r, boxY + boxH, r);
            ctx.lineTo(boxX + r,   boxY + boxH);
            ctx.arcTo(boxX,        boxY + boxH,   boxX, boxY + boxH - r,       r);
            ctx.lineTo(boxX,       boxY + r);
            ctx.arcTo(boxX,        boxY,           boxX + r, boxY,              r);
            ctx.closePath();
            ctx.stroke();
            ctx.shadowBlur = 0;

            // ── 코너 마커 ────────────────────────────────────────────────────
            const ml = 20;
            ctx.strokeStyle = "#3b82f6";
            ctx.lineWidth   = 3;
            ctx.lineCap     = "round";
            ctx.shadowColor = "rgba(59, 130, 246, 0.7)";
            ctx.shadowBlur  = 8;
            const corners: [number, number, number, number, number, number][] = [
              [boxX,             boxY + ml,        boxX,        boxY,        boxX + ml,             boxY],
              [boxX + boxW - ml, boxY,             boxX + boxW, boxY,        boxX + boxW,           boxY + ml],
              [boxX,             boxY + boxH - ml, boxX,        boxY + boxH, boxX + ml,             boxY + boxH],
              [boxX + boxW - ml, boxY + boxH,      boxX + boxW, boxY + boxH, boxX + boxW, boxY + boxH - ml],
            ];
            for (const [x1, y1, x2, y2, x3, y3] of corners) {
              ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
            }
            ctx.shadowBlur = 0;
            ctx.lineCap    = "butt";

            // ── 얼굴 윤곽선 ──────────────────────────────────────────────────
            drawPath(ctx, kps, FACE_OVAL,   "rgba(147, 197, 253, 0.35)", 1.5);
            drawPath(ctx, kps, LEFT_EYE,    "rgba(96, 165, 250, 0.75)",  1.2);
            drawPath(ctx, kps, RIGHT_EYE,   "rgba(96, 165, 250, 0.75)",  1.2);
            drawPath(ctx, kps, LEFT_BROW,   "rgba(147, 197, 253, 0.6)",  1.2, false);
            drawPath(ctx, kps, RIGHT_BROW,  "rgba(147, 197, 253, 0.6)",  1.2, false);
            drawPath(ctx, kps, LIPS_OUTER,  "rgba(147, 197, 253, 0.65)", 1.2);
            drawPath(ctx, kps, NOSE_BRIDGE, "rgba(147, 197, 253, 0.45)", 1,   false);
            drawPath(ctx, kps, NOSE_BOTTOM, "rgba(147, 197, 253, 0.45)", 1,   false);

            // ── 랜드마크 점 ──────────────────────────────────────────────────
            const cx   = boxX + boxW / 2;
            const cy   = boxY + boxH / 2;
            const maxD = Math.hypot(boxW / 2, boxH / 2);
            for (const kp of kps) {
              const alpha = 0.3 + 0.45 * (1 - Math.hypot(kp.x - cx, kp.y - cy) / maxD);
              ctx.fillStyle = `rgba(59, 130, 246, ${Math.min(0.75, alpha).toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(kp.x, kp.y, 1.4, 0, Math.PI * 2);
              ctx.fill();
            }

            // ── Auto-capture ─────────────────────────────────────────────────
            if (autoCapture && !capturedRef.current && mountedRef.current) {
              if (!autoCaptureTimerRef.current) {
                let remaining = Math.ceil(autoCaptureDelay / 1000);
                setCountdown(remaining);

                countdownIntervalRef.current = setInterval(() => {
                  remaining--;
                  if (remaining <= 0) {
                    clearInterval(countdownIntervalRef.current!);
                    countdownIntervalRef.current = null;
                  } else if (mountedRef.current) {
                    setCountdown(remaining);
                  }
                }, 1000);

                autoCaptureTimerRef.current = setTimeout(() => {
                  if (!mountedRef.current || capturedRef.current) return;
                  capturedRef.current = true;
                  const imgUrl = canvasRef.current?.toDataURL("image/jpeg", 0.92) ?? "";
                  onCapture?.(kps, imgUrl);
                  if (mountedRef.current) setCountdown(null);
                }, autoCaptureDelay);
              }
            }
          }

          rafRef.current = requestAnimationFrame(detect);
        };

        detect();
      };

      init();

      return () => {
        mountedRef.current = false;
        cancelAnimationFrame(rafRef.current);
        streamRef.current?.getTracks().forEach((t) => t.stop());
        landmarkerRef.current?.close();
        clearAutoCapture();
      };
    }, [autoCapture, autoCaptureDelay, onCapture, onFaceChange, clearAutoCapture]);

    // ── Render ────────────────────────────────────────────────────────────────
    return (
      <div className="relative w-full select-none">
        <video ref={videoRef} className="hidden" playsInline muted />

        {/* 로딩 */}
        {status === "loading" && (
          <div className="aspect-[3/4] bg-slate-900 rounded-3xl flex flex-col items-center justify-center gap-4 px-6">
            <div className="relative w-14 h-14 flex-shrink-0">
              <div className="absolute inset-0 rounded-full border-2 border-blue-500/20" />
              <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-blue-500 animate-spin" />
              <div className="absolute inset-2 rounded-full border border-blue-400/30 border-t-blue-400 animate-spin [animation-direction:reverse] [animation-duration:0.8s]" />
            </div>
            <p className="text-slate-400 text-sm text-center leading-relaxed whitespace-pre-line">
              {loadingMsg}
            </p>
          </div>
        )}

        {/* 카메라 권한 없음 */}
        {status === "no-camera" && (
          <div className="aspect-[3/4] bg-slate-900 rounded-3xl flex flex-col items-center justify-center gap-3 px-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-slate-800 flex items-center justify-center">
              <svg className="w-8 h-8 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <line x1="2" y1="2" x2="22" y2="22" />
                <path d="M10.66 6H14l2 4h4a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2v-8a2 2 0 012-2h2.34" />
                <circle cx="12" cy="14" r="3" />
              </svg>
            </div>
            <p className="text-white font-bold">카메라 접근 불가</p>
            <p className="text-slate-400 text-sm leading-relaxed">
              브라우저 주소창의 자물쇠 아이콘 →<br />카메라 권한을 &apos;허용&apos;으로 변경 후 새로고침
            </p>
          </div>
        )}

        {/* 오류 */}
        {status === "error" && (
          <div className="aspect-[3/4] bg-slate-900 rounded-3xl flex flex-col items-center justify-center gap-3 px-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-900/30 flex items-center justify-center">
              <svg className="w-8 h-8 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <p className="text-white font-bold">초기화 실패</p>
            {errorDetail && (
              <p className="text-red-400 text-[11px] leading-relaxed break-all">{errorDetail}</p>
            )}
            <p className="text-slate-400 text-xs">페이지를 새로고침 해주세요</p>
          </div>
        )}

        {/* 라이브 캔버스 */}
        <div className={status === "ready" ? "block" : "hidden"}>
          <canvas ref={canvasRef} className="w-full rounded-3xl" />

          {/* 상태 배지 */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold backdrop-blur-md transition-all duration-300 ${
              faceDetected ? "bg-blue-600/85 text-white" : "bg-black/55 text-slate-300"
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${faceDetected ? "bg-white animate-pulse" : "bg-slate-500"}`} />
              {faceDetected ? "얼굴 감지됨" : "얼굴을 화면에 맞춰주세요"}
            </div>
            <div className="flex items-center gap-1.5 bg-black/55 backdrop-blur-md px-2.5 py-1.5 rounded-full">
              <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
              <span className="text-white text-[11px] font-bold tracking-wider">LIVE</span>
            </div>
          </div>

          {/* 랜드마크 카운트 */}
          {faceDetected && (
            <div className="absolute bottom-3 left-3 pointer-events-none">
              <div className="bg-black/55 backdrop-blur-md px-2.5 py-1 rounded-full">
                <span className="text-blue-300 text-[10px] font-bold">478 landmarks</span>
              </div>
            </div>
          )}

          {/* Auto-capture 카운트다운 */}
          {countdown !== null && countdown > 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="flex flex-col items-center gap-2">
                <div className="w-20 h-20 rounded-full bg-blue-600/75 backdrop-blur-sm flex items-center justify-center border-2 border-blue-400/60">
                  <span className="text-white text-4xl font-black tabular-nums">{countdown}</span>
                </div>
                <span className="text-white text-xs font-medium bg-black/40 backdrop-blur-sm px-3 py-1 rounded-full">
                  잠시 후 자동 촬영
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);

FaceCamera.displayName = "FaceCamera";
export default FaceCamera;

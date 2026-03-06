"use client";

import Link from "next/link";
import { Shield, ChevronRight, Bell, Settings } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-white">
      {/* Status Bar Spacer */}
      <div className="h-12 bg-white" />

      {/* Header */}
      <header className="px-6 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center">
            <Shield className="w-4 h-4 text-white" strokeWidth={2.5} />
          </div>
          <span className="text-[17px] font-bold text-slate-800 tracking-tight">FaceID</span>
        </div>
        <div className="flex items-center gap-3">
          <button className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors">
            <Bell className="w-5 h-5 text-slate-500" />
          </button>
          <button className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors">
            <Settings className="w-5 h-5 text-slate-500" />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-6 pt-8 pb-10">
        {/* Greeting */}
        <div className="mb-8">
          <p className="text-sm text-slate-400 font-medium tracking-wide uppercase mb-1">Welcome</p>
          <h1 className="text-[28px] font-bold text-slate-900 leading-tight">
            안전한 얼굴 인증으로<br />
            <span className="text-blue-600">간편하게</span> 시작하세요
          </h1>
        </div>

        {/* Status Card */}
        <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-700 p-5 mb-8 shadow-lg shadow-blue-200">
          <div className="flex items-start justify-between mb-6">
            <div>
              <p className="text-blue-100 text-xs font-medium mb-1">인증 상태</p>
              <p className="text-white text-lg font-bold">미등록</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-white/20">
              <div className="h-full w-0 rounded-full bg-white" />
            </div>
            <span className="text-blue-100 text-xs font-medium">0 / 1 완료</span>
          </div>
          <p className="text-blue-100/80 text-xs mt-3">
            얼굴을 먼저 등록한 후 인증을 시작하세요
          </p>
        </div>

        {/* Main Actions */}
        <div className="space-y-3 mb-8">
          {/* 얼굴등록 */}
          <Link href="/register" className="block">
            <div className="flex items-center gap-4 p-5 rounded-2xl bg-blue-50 border border-blue-100 active:scale-[0.98] transition-transform">
              <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-200">
                {/* Face icon */}
                <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="5" />
                  <path d="M9 10.5c0 0 .5 1.5 3 1.5s3-1.5 3-1.5" />
                  <circle cx="10" cy="8.5" r="0.5" fill="currentColor" />
                  <circle cx="14" cy="8.5" r="0.5" fill="currentColor" />
                  <path d="M3 20c0-4 4-7 9-7s9 3 9 7" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="text-[15px] font-bold text-slate-800 mb-0.5">얼굴 등록</p>
                <p className="text-[13px] text-slate-500">최초 1회 얼굴 정보를 등록합니다</p>
              </div>
              <ChevronRight className="w-5 h-5 text-blue-400" />
            </div>
          </Link>

          {/* 인증시작 */}
          <Link href="/auth" className="block">
            <div className="flex items-center gap-4 p-5 rounded-2xl bg-slate-50 border border-slate-100 active:scale-[0.98] transition-transform">
              <div className="w-12 h-12 rounded-xl bg-slate-700 flex items-center justify-center flex-shrink-0 shadow-md shadow-slate-200">
                {/* Lock/auth icon */}
                <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  <circle cx="12" cy="16" r="1" fill="currentColor" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="text-[15px] font-bold text-slate-800 mb-0.5">인증 시작</p>
                <p className="text-[13px] text-slate-500">얼굴 인식으로 본인 인증을 진행합니다</p>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400" />
            </div>
          </Link>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
            <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center mb-3">
              <svg className="w-4 h-4 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <p className="text-[13px] font-bold text-slate-700 mb-0.5">보안 인증</p>
            <p className="text-[11px] text-slate-400">AES-256 암호화</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
            <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center mb-3">
              <svg className="w-4 h-4 text-purple-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </div>
            <p className="text-[13px] font-bold text-slate-700 mb-0.5">빠른 인증</p>
            <p className="text-[11px] text-slate-400">0.3초 이내 완료</p>
          </div>
        </div>
      </section>

      {/* Bottom Navigation */}
      <nav className="mt-auto border-t border-slate-100 bg-white px-2 pb-8 pt-2 safe-bottom">
        <div className="grid grid-cols-3 gap-1">
          {[
            { label: "홈", icon: "home", active: true },
            { label: "내역", icon: "list" },
            { label: "설정", icon: "user" },
          ].map((item) => (
            <button
              key={item.label}
              className={`flex flex-col items-center py-2 px-3 rounded-xl transition-colors ${
                item.active ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <div className="w-6 h-6 mb-1">
                {item.icon === "home" && (
                  <svg viewBox="0 0 24 24" fill={item.active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                )}
                {item.icon === "list" && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="8" y1="6" x2="21" y2="6" />
                    <line x1="8" y1="12" x2="21" y2="12" />
                    <line x1="8" y1="18" x2="21" y2="18" />
                    <line x1="3" y1="6" x2="3.01" y2="6" />
                    <line x1="3" y1="12" x2="3.01" y2="12" />
                    <line x1="3" y1="18" x2="3.01" y2="18" />
                  </svg>
                )}
                {item.icon === "user" && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                )}
              </div>
              <span className="text-[10px] font-semibold">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

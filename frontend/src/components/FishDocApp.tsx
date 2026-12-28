"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  ClipboardList,
  Globe,
  Menu,
  Moon,
  Plus,
  Printer,
  Send,
  Settings,
  Square,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import {
  createCase,
  deleteAllData,
  deleteCaseById,
  fetchKnowledge,
  fetchReport,
  getCaseDetail,
  listCases,
  streamChat,
  uploadCasePhoto,
} from "@/lib/api";
import {
  CaseReport,
  CaseState,
  ChatMessage,
  KnowledgeEntry,
  Language,
} from "@/lib/types";

const EXAMPLE_PROMPTS: Record<Language, string[]> = {
  bn: [
    "ভোরবেলা আমার পুকুরের রুই মাছ পানির উপরে উঠে হাঁপাচ্ছে",
    "রুই মাছের শরীরে লাল দাগ আর ছোট ঘা দেখা যাচ্ছে",
    "গত ২ দিনে ১০টি মাছ মারা গেছে, পানির রং কালচে",
    "কাতলা মাছের পাখনা ও ফুলকা পচে যাচ্ছে মনে হচ্ছে",
  ],
  en: [
    "My Rohu fish are gasping at the pond surface early morning",
    "I see red spots and small ulcers on my Rohu fish",
    "10 fish died over the last 2 days, water looks dark",
    "Catla fins and gills appear frayed with white margins",
  ],
};

function UrgencyBadge({ level, lang }: { level: string; lang: Language }) {
  if (level === "low") return null;
  const map: Record<string, { bn: string; en: string; cls: string }> = {
    critical: {
      bn: "জরুরি",
      en: "Urgent",
      cls: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
    },
    high: {
      bn: "উচ্চ ঝুঁকি",
      en: "High risk",
      cls: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    },
    medium: {
      bn: "মাঝারি ঝুঁকি",
      en: "Moderate",
      cls: "bg-yellow-50 text-yellow-800 border-yellow-200 dark:bg-yellow-950/40 dark:text-yellow-300 dark:border-yellow-800",
    },
  };
  const info = map[level];
  if (!info) return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${info.cls}`}>
      <AlertTriangle className="h-3.5 w-3.5" />
      {lang === "bn" ? info.bn : info.en}
    </span>
  );
}

export default function FishDocApp() {
  const [lang, setLang] = useState<Language>("bn");
  const [dark, setDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  const [cases, setCases] = useState<CaseState[]>([]);
  const [activeCase, setActiveCase] = useState<CaseState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<{ id: string; url: string; filename: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);

  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [knowledge, setKnowledge] = useState<KnowledgeEntry[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [report, setReport] = useState<CaseReport | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("fishdoc_theme");
    if (savedTheme === "dark") {
      setDark(true);
      document.documentElement.classList.add("dark");
    }
    const savedLang = localStorage.getItem("fishdoc_lang") as Language | null;
    if (savedLang === "en" || savedLang === "bn") setLang(savedLang);

    if (window.innerWidth < 1024) setRightPanelOpen(false);

    listCases().then(setCases).catch(() => {});
    fetchKnowledge().then(setKnowledge).catch(() => {});
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("fishdoc_theme", next ? "dark" : "light");
  };

  const toggleLang = () => {
    const next: Language = lang === "bn" ? "en" : "bn";
    setLang(next);
    localStorage.setItem("fishdoc_lang", next);
    document.documentElement.lang = next;
  };

  const handleNewCase = () => {
    setActiveCase(null);
    setMessages([]);
    setInput("");
    setPendingPhoto(null);
    setErrorMsg(null);
    setSidebarOpen(false);
  };

  const handleOpenCase = async (caseId: string) => {
    try {
      const detail = await getCaseDetail(caseId);
      setActiveCase(detail.case);
      setMessages(detail.messages);
      setPendingPhoto(null);
      setErrorMsg(null);
      setSidebarOpen(false);
    } catch {
      setErrorMsg(lang === "bn" ? "কেসটি লোড করা যায়নি।" : "Could not load this case.");
    }
  };

  const handleDeleteCase = async (caseId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteCaseById(caseId);
    setCases((prev) => prev.filter((c) => c.id !== caseId));
    if (activeCase?.id === caseId) handleNewCase();
  };

  const ensureCase = async (): Promise<CaseState> => {
    if (activeCase) return activeCase;
    const created = await createCase(lang);
    setActiveCase(created);
    setCases((prev) => [created, ...prev]);
    return created;
  };

  const handleSend = async (textOverride?: string) => {
    const rawText = (textOverride ?? input).trim();
    const text =
      rawText ||
      (pendingPhoto
        ? lang === "bn"
          ? "এই ছবিটি দেখুন এবং কী দেখা যাচ্ছে বলুন।"
          : "Please inspect this attached photo."
        : "");
    if (!text || streaming) return;

    setErrorMsg(null);
    setInput("");
    const currentPhotoId = pendingPhoto?.id ?? null;
    setPendingPhoto(null);

    try {
      const c = await ensureCase();
      const tempUserMsg: ChatMessage = {
        id: "tmp-" + Date.now(),
        case_id: c.id,
        role: "user",
        content: text,
        quick_replies: [],
        citations: [],
        tool_calls: [],
        photo_id: currentPhotoId,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, tempUserMsg]);
      setStreaming(true);
      setStreamingText("");

      const controller = new AbortController();
      abortRef.current = controller;

      await streamChat(c.id, text, lang, currentPhotoId, controller.signal, {
        onMeta: (data) => {
          setActiveCase(data.case);
        },
        onDelta: (chunk) => {
          setStreamingText((prev) => prev + chunk);
        },
        onDone: (data) => {
          setStreaming(false);
          setStreamingText("");
          setActiveCase(data.case);
          setMessages((prev) => [...prev, data.message]);
          setCases((prev) => {
            const others = prev.filter((x) => x.id !== data.case.id);
            return [data.case, ...others];
          });
        },
      });
    } catch (err: unknown) {
      setStreaming(false);
      setStreamingText("");
      if (err instanceof Error && err.name !== "AbortError") {
        setErrorMsg(
          lang === "bn"
            ? "সংযোগে সমস্যা হয়েছে। আপনার কেস সংরক্ষিত আছে—আবার চেষ্টা করুন।"
            : "Connection issue. Your case is saved—please try again."
        );
      }
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setStreaming(false);
    if (streamingText) {
      setMessages((prev) => [
        ...prev,
        {
          id: "stopped-" + Date.now(),
          case_id: activeCase?.id || "",
          role: "assistant",
          content: streamingText,
          quick_replies: [],
          citations: [],
          tool_calls: [],
          created_at: new Date().toISOString(),
        },
      ]);
      setStreamingText("");
    }
  };

  const attachImageFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setErrorMsg(lang === "bn" ? "শুধুমাত্র ছবি (JPEG, PNG, WebP) যোগ করা যাবে।" : "Only image files (JPEG, PNG, WebP) are supported.");
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    try {
      const c = await ensureCase();
      const finding = await uploadCasePhoto(c.id, file);
      const updated = await getCaseDetail(c.id);
      setActiveCase(updated.case);
      setPendingPhoto({ id: finding.id, url: finding.url, filename: finding.filename });
      setRightPanelOpen(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    await attachImageFile(file);
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((item) => item.type.startsWith("image/"));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        await attachImageFile(file);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = Array.from(e.dataTransfer.files || []).find((f) => f.type.startsWith("image/"));
    if (file) {
      await attachImageFile(file);
    }
  };

  const handleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg(
        lang === "bn"
          ? "এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়। অনুগ্রহ করে লিখে জানান।"
          : "Voice input is not supported in this browser. Please type your message."
      );
      return;
    }
    if (recording) {
      setRecording(false);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition = new (SpeechRecognition as any)();
    recognition.lang = lang === "bn" ? "bn-BD" : "en-US";
    recognition.interimResults = false;
    setRecording(true);
    recognition.onresult = (event: { results: { transcript: string }[][] }) => {
      const transcript = event.results[0][0].transcript;
      setInput((prev) => (prev ? prev + " " + transcript : transcript));
      setRecording(false);
    };
    recognition.onerror = () => setRecording(false);
    recognition.onend = () => setRecording(false);
    recognition.start();
  };

  const handleOpenReport = async () => {
    if (!activeCase) return;
    try {
      const r = await fetchReport(activeCase.id);
      setReport(r);
      setReportOpen(true);
    } catch {
      setErrorMsg(lang === "bn" ? "রিপোর্ট তৈরি করা যায়নি।" : "Could not generate report.");
    }
  };

  const handleDeleteAll = async () => {
    await deleteAllData();
    setCases([]);
    handleNewCase();
    setSettingsOpen(false);
  };

  const t = {
    newCase: lang === "bn" ? "নতুন কেস" : "New Case",
    history: lang === "bn" ? "কেস ইতিহাস" : "Case History",
    library: lang === "bn" ? "রোগ লাইব্রেরি" : "Disease Library",
    settings: lang === "bn" ? "সেটিংস" : "Settings",
    greeting: lang === "bn" ? "আসসালামু আলাইকুম — FishDoc AI" : "Welcome to FishDoc AI",
    subtitle:
      lang === "bn"
        ? "ছবি ছাড়াই শুধু লিখে আপনার পুকুরের মাছের সমস্যা জানান। আমরা ধাপে ধাপে কারণ খুঁজে বের করব।"
        : "Describe your fish pond problem in words—no photo required. We will investigate step by step.",
    placeholder:
      lang === "bn"
        ? "মাছের লক্ষণ, প্রজাতি বা পানির অবস্থা লিখুন..."
        : "Describe symptoms, fish species, or water condition...",
    casePanel: lang === "bn" ? "বর্তমান কেস" : "Current Case",
    makeReport: lang === "bn" ? "প্রিন্টযোগ্য রিপোর্ট" : "Printable Report",
    noCases: lang === "bn" ? "এখনো কোনো কেস নেই" : "No saved cases yet",
    species: lang === "bn" ? "মাছের প্রজাতি" : "Affected Species",
    symptoms: lang === "bn" ? "লক্ষণসমূহ" : "Reported Symptoms",
    water: lang === "bn" ? "পানির তথ্য" : "Water Readings",
    possible: lang === "bn" ? "সম্ভাব্য কারণসমূহ" : "Possible Conditions",
    unknowns: lang === "bn" ? "এখনো অজানা" : "Still Unknown",
    photos: lang === "bn" ? "আপলোডকৃত ছবি" : "Photos",
    disclaimer:
      lang === "bn"
        ? "FishDoc AI চূড়ান্ত রোগ নির্ণয় বা ওষুধের ডোজ দেয় না। জরুরি অবস্থায় উপজেলা মৎস্য কর্মকর্তার পরামর্শ নিন।"
        : "FishDoc AI does not confirm diagnoses or prescribe dosages. Consult a fisheries officer for treatment.",
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-stone-200 bg-white transition-transform dark:border-stone-800 dark:bg-stone-900 lg:static lg:translate-x-0 no-print ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3 dark:border-stone-800">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/fishdoc-logo.png"
              alt="FishDoc AI"
              className="h-9 w-9 rounded-lg border border-stone-200 object-cover dark:border-stone-700"
            />
            <div>
              <h1 className="text-base font-bold leading-tight text-teal-800 dark:text-teal-300">
                FishDoc AI
              </h1>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === "bn" ? "মাছের স্বাস্থ্য সহায়ক" : "Fish Health Assistant"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-3">
          <button
            onClick={handleNewCase}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
            {t.newCase}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3">
          <div className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
            {t.history}
          </div>
          {cases.length === 0 ? (
            <p className="px-2 py-4 text-xs text-stone-400">{t.noCases}</p>
          ) : (
            <div className="space-y-1">
              {cases.map((c) => (
                <div
                  key={c.id}
                  onClick={() => handleOpenCase(c.id)}
                  className={`group flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2.5 text-sm transition-colors ${
                    activeCase?.id === c.id
                      ? "bg-teal-50 font-medium text-teal-900 dark:bg-teal-950/60 dark:text-teal-200"
                      : "hover:bg-stone-100 dark:hover:bg-stone-800"
                  }`}
                >
                  <span className="truncate pr-2">{c.title}</span>
                  <button
                    onClick={(e) => handleDeleteCase(c.id, e)}
                    className="rounded p-1 text-stone-400 opacity-70 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    title={lang === "bn" ? "মুছে ফেলুন" : "Delete"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1 border-t border-stone-200 p-3 dark:border-stone-800">
          <button
            onClick={() => setKnowledgeOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <BookOpen className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            {t.library}
          </button>
          <button
            onClick={toggleLang}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <span className="flex items-center gap-2.5">
              <Globe className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              {lang === "bn" ? "ভাষা" : "Language"}
            </span>
            <span className="rounded bg-stone-200 px-2 py-0.5 text-xs font-semibold dark:bg-stone-700">
              {lang === "bn" ? "বাংলা" : "EN"}
            </span>
          </button>
          <button
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <span className="flex items-center gap-2.5">
              {dark ? (
                <Sun className="h-4 w-4 text-teal-400" />
              ) : (
                <Moon className="h-4 w-4 text-teal-700" />
              )}
              {dark ? (lang === "bn" ? "হালকা থিম" : "Light Mode") : (lang === "bn" ? "ডার্ক থিম" : "Dark Mode")}
            </span>
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <Settings className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            {t.settings}
          </button>
        </div>
      </aside>

      {/* Center Chat Column */}
      <main
        className="relative flex min-w-0 flex-1 flex-col no-print"
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setIsDragging(false);
        }}
        onDrop={handleDrop}
      >
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-teal-900/20 backdrop-blur-[2px]">
            <div className="rounded-2xl border-2 border-dashed border-teal-600 bg-white/95 px-8 py-6 text-center shadow-lg dark:bg-stone-900/95">
              <Camera className="mx-auto mb-2 h-8 w-8 text-teal-600" />
              <p className="text-sm font-semibold text-teal-900 dark:text-teal-200">
                {lang === "bn" ? "ছবিটি এখানে ছেড়ে দিন" : "Drop your fish photo here"}
              </p>
            </div>
          </div>
        )}
        {/* Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200 bg-white/90 px-3 backdrop-blur dark:border-stone-800 dark:bg-stone-900/90">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 hover:bg-stone-100 dark:hover:bg-stone-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold">
              {activeCase ? activeCase.title : "FishDoc AI"}
            </span>
            {activeCase && (
              <div className="hidden sm:block">
                <UrgencyBadge level={activeCase.urgency.level} lang={lang} />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRightPanelOpen(!rightPanelOpen)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
            >
              <ClipboardList className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <span className="hidden sm:inline">{t.casePanel}</span>
            </button>
          </div>
        </header>

        {/* Messages / Empty State */}
        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
          <div className="mx-auto max-w-2xl">
            {messages.length === 0 && !streaming ? (
              <div className="flex flex-col items-center py-6 text-center sm:py-10">
                <img
                  src="/images/empty-state-pond.png"
                  alt="Calm pond illustration"
                  className="mb-5 h-36 w-52 rounded-2xl border border-stone-200 object-cover shadow-sm dark:border-stone-800 sm:h-40 sm:w-60"
                />
                <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-50">
                  {t.greeting}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                  {t.subtitle}
                </p>

                <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {EXAMPLE_PROMPTS[lang].map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => handleSend(prompt)}
                      className="rounded-xl border border-stone-200 bg-white p-3.5 text-left text-sm leading-snug text-stone-800 hover:border-teal-500 hover:bg-teal-50/50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-teal-600"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <p className="mt-5 text-xs text-stone-500 dark:text-stone-400">
                  {t.disclaimer}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((m) => {
                  const attachedPhoto = m.photo_id
                    ? activeCase?.photos.find((p) => p.id === m.photo_id)
                    : undefined;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[92%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap sm:max-w-[85%] shadow-sm ${
                          m.role === "user"
                            ? "bg-teal-700 text-white"
                            : "border border-stone-200/80 bg-white text-stone-900 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100"
                        }`}
                      >
                        {attachedPhoto && (
                          <img
                            src={attachedPhoto.url}
                            alt={attachedPhoto.filename}
                            className="mb-2.5 max-h-60 w-auto rounded-xl border border-white/20 object-cover"
                          />
                        )}
                        {m.content}
                      </div>

                    {m.role === "assistant" && m.citations && m.citations.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {m.citations.map((cit, i) => (
                          <a
                            key={i}
                            href={cit.url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full border border-teal-200 bg-teal-50/70 px-2.5 py-0.5 text-[11px] text-teal-800 hover:underline dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                          >
                            {cit.title}
                          </a>
                        ))}
                      </div>
                    )}

                    {m.role === "assistant" && m.quick_replies && m.quick_replies.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {m.quick_replies.map((qr) => (
                          <button
                            key={qr}
                            onClick={() => {
                              if (qr.includes("রিপোর্ট") || qr.toLowerCase().includes("report")) {
                                handleOpenReport();
                              } else {
                                handleSend(qr);
                              }
                            }}
                            className="rounded-full border border-teal-600/40 bg-white px-3.5 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-50 dark:border-teal-500/40 dark:bg-stone-900 dark:text-teal-300 dark:hover:bg-teal-950/50"
                          >
                            {qr}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  );
                })}

                {streaming && (
                  <div className="flex flex-col items-start">
                    <div className="max-w-[88%] rounded-2xl border border-stone-200 bg-white px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap dark:border-stone-800 dark:bg-stone-900">
                      {streamingText || (lang === "bn" ? "যাচাই করা হচ্ছে..." : "Investigating...")}
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Input Area */}
        <div className="shrink-0 border-t border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-900">
          <div className="mx-auto max-w-2xl">
            {errorMsg && (
              <div className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {errorMsg}
              </div>
            )}
            <div className="rounded-2xl border border-stone-300 bg-stone-50 p-2 shadow-sm transition-colors focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/15 dark:border-stone-700 dark:bg-stone-950">
              {pendingPhoto && (
                <div className="mb-2 flex items-center gap-2 px-1 pt-1">
                  <div className="relative inline-block">
                    <img
                      src={pendingPhoto.url}
                      alt={pendingPhoto.filename}
                      className="h-16 w-16 rounded-xl border border-stone-200 object-cover shadow-sm dark:border-stone-700"
                    />
                    <button
                      onClick={() => setPendingPhoto(null)}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-stone-900 text-white shadow hover:bg-red-600 dark:bg-stone-100 dark:text-stone-900"
                      title={lang === "bn" ? "ছবি সরান" : "Remove image"}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  <span className="truncate text-xs text-stone-500 dark:text-stone-400">
                    {pendingPhoto.filename}
                  </span>
                </div>
              )}
              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={handlePhotoSelect}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading || streaming}
                  className="shrink-0 rounded-xl p-2.5 text-stone-600 hover:bg-stone-200 dark:text-stone-300 dark:hover:bg-stone-800"
                  title={lang === "bn" ? "ছবি যোগ করুন (ঐচ্ছিক)" : "Add photo (optional)"}
                >
                  <Camera className="h-5 w-5" />
                </button>
                <textarea
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onPaste={handlePaste}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={t.placeholder}
                  className="max-h-32 min-h-[42px] flex-1 resize-none bg-transparent py-2.5 text-sm outline-none placeholder:text-stone-400"
                />
                {streaming ? (
                  <button
                    onClick={handleStop}
                    className="shrink-0 rounded-xl bg-red-600 p-2.5 text-white hover:bg-red-700"
                    aria-label="Stop"
                  >
                    <Square className="h-4 w-4 fill-current" />
                  </button>
                ) : (
                  <button
                    onClick={() => handleSend()}
                    disabled={!input.trim() && !pendingPhoto}
                    className="shrink-0 rounded-xl bg-teal-700 p-2.5 text-white hover:bg-teal-800 disabled:opacity-40"
                    aria-label="Send"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            {uploading && (
              <div className="mt-1.5 px-1 text-[11px] text-stone-400">
                {lang === "bn" ? "ছবি আপলোড হচ্ছে..." : "Uploading photo..."}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Right Collapsible Case Panel */}
      {rightPanelOpen && (
        <aside className="fixed inset-y-0 right-0 z-30 flex w-80 max-w-[90vw] flex-col border-l border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900 lg:static no-print">
          <div className="flex h-14 items-center justify-between border-b border-stone-200 px-4 dark:border-stone-800">
            <h3 className="text-sm font-bold">{t.casePanel}</h3>
            <button
              onClick={() => setRightPanelOpen(false)}
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
            {!activeCase ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {lang === "bn"
                  ? "কথোপকথন শুরু হলে এখানে স্বয়ংক্রিয়ভাবে কেসের তথ্য জমা হবে।"
                  : "Case facts, water readings, photos, and possibilities will appear here as you chat."}
              </p>
            ) : (
              <>
                <div>
                  <UrgencyBadge level={activeCase.urgency.level} lang={lang} />
                  {activeCase.urgency.reasons.length > 0 && (
                    <p className="mt-1.5 text-xs text-stone-600 dark:text-stone-400">
                      {activeCase.urgency.reasons.join(" • ")}
                    </p>
                  )}
                </div>

                <button
                  onClick={handleOpenReport}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-600 bg-teal-50 px-3 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/50 dark:text-teal-200"
                >
                  <Printer className="h-4 w-4" />
                  {t.makeReport}
                </button>

                <div>
                  <h4 className="mb-1 text-xs font-semibold uppercase text-stone-500">{t.species}</h4>
                  <p className="text-xs">
                    {activeCase.species.length ? activeCase.species.join(", ") : "—"}
                  </p>
                </div>

                <div>
                  <h4 className="mb-1 text-xs font-semibold uppercase text-stone-500">{t.symptoms}</h4>
                  {activeCase.symptoms.length ? (
                    <ul className="list-disc space-y-1 pl-4 text-xs">
                      {activeCase.symptoms.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs">—</p>
                  )}
                </div>

                <div>
                  <h4 className="mb-1 text-xs font-semibold uppercase text-stone-500">{t.water}</h4>
                  <div className="space-y-0.5 text-xs">
                    <div>DO: {activeCase.water_readings.dissolved_oxygen_mg_l ?? "—"} mg/L</div>
                    <div>pH: {activeCase.water_readings.ph ?? "—"}</div>
                    <div>NH3: {activeCase.water_readings.ammonia_mg_l ?? "—"} mg/L</div>
                    <div>Temp: {activeCase.water_readings.temperature_c ?? "—"} °C</div>
                    <div>
                      Rain: {activeCase.water_readings.recent_rain == null ? "—" : activeCase.water_readings.recent_rain ? "Yes" : "No"}
                    </div>
                  </div>
                </div>

                {activeCase.photos.length > 0 && (
                  <div>
                    <h4 className="mb-1.5 text-xs font-semibold uppercase text-stone-500">
                      {t.photos} ({activeCase.photos.length})
                    </h4>
                    <div className="space-y-2">
                      {activeCase.photos.map((p) => (
                        <div key={p.id} className="rounded-lg border border-stone-200 p-2 dark:border-stone-700">
                          <img src={p.url} alt={p.filename} className="mb-1.5 h-24 w-full rounded object-cover" />
                          <div className="text-[11px] font-medium">
                            {p.quality_ok ? "✓ Quality OK" : `⚠ ${p.quality_issues.join(", ")}`}
                          </div>
                          <div className="text-[10px] text-stone-400">Model: {p.model_used}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="mb-1.5 text-xs font-semibold uppercase text-stone-500">{t.possible}</h4>
                  <div className="space-y-2">
                    {activeCase.possible_conditions.map((c, idx) => (
                      <div key={idx} className="rounded-lg border border-stone-200 bg-stone-50 p-2.5 text-xs dark:border-stone-800 dark:bg-stone-950">
                        <div className="font-semibold text-teal-800 dark:text-teal-300">
                          {lang === "bn" ? c.name_bn : c.name}
                        </div>
                        {c.evidence_for.length > 0 && (
                          <p className="mt-1 text-[11px] text-stone-600 dark:text-stone-400">
                            + {c.evidence_for.join("; ")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {activeCase.unknowns.length > 0 && (
                  <div>
                    <h4 className="mb-1 text-xs font-semibold uppercase text-stone-500">{t.unknowns}</h4>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-stone-600 dark:text-stone-400">
                      {activeCase.unknowns.map((u, i) => (
                        <li key={i}>{u}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      )}

      {/* Disease Library Modal */}
      {knowledgeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl dark:bg-stone-900">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4 dark:border-stone-800">
              <h3 className="text-base font-bold">{t.library}</h3>
              <button onClick={() => setKnowledgeOpen(false)} className="rounded p-1 hover:bg-stone-100 dark:hover:bg-stone-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {knowledge.map((entry) => (
                <div key={entry.id} className="rounded-xl border border-stone-200 p-4 dark:border-stone-800">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h4 className="font-semibold text-teal-800 dark:text-teal-300">
                      {lang === "bn" ? entry.title_bn : entry.title}
                    </h4>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      not yet expert reviewed
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    {lang === "bn" ? entry.summary_bn : entry.summary}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500">
                    <a href={entry.source_url} target="_blank" rel="noreferrer" className="text-teal-700 underline dark:text-teal-400">
                      {entry.source_name}
                    </a>
                    <span>{entry.source_date}</span>
                    <span>{entry.license}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Printable Report Modal */}
      {reportOpen && report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print-only-full">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl dark:bg-stone-900 print-only-full">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4 dark:border-stone-800 no-print">
              <h3 className="text-base font-bold">{t.makeReport}</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Printer className="h-4 w-4" />
                  Print / PDF
                </button>
                <button onClick={() => setReportOpen(false)} className="rounded p-1 hover:bg-stone-100 dark:hover:bg-stone-800">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-sm">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <h2 className="text-lg font-bold text-teal-800 dark:text-teal-300">FishDoc AI — Case Report</h2>
                  <p className="text-xs text-stone-500">{report.generated_at}</p>
                </div>
                <UrgencyBadge level={report.urgency.level} lang={lang} />
              </div>
              <p>{report.summary}</p>
              <div>
                <h4 className="font-semibold">{t.species}:</h4>
                <p className="text-stone-700 dark:text-stone-300">{report.species.join(", ") || "—"}</p>
              </div>
              <div>
                <h4 className="font-semibold">{t.symptoms}:</h4>
                <ul className="list-disc pl-5 text-stone-700 dark:text-stone-300">
                  {report.symptoms.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold">{lang === "bn" ? "পরবর্তী করণীয়" : "Next Steps"}:</h4>
                <ul className="list-disc pl-5 text-stone-700 dark:text-stone-300">
                  {report.next_steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                {report.disclaimer}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-stone-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold">{t.settings}</h3>
              <button onClick={() => setSettingsOpen(false)} className="rounded p-1 hover:bg-stone-100 dark:hover:bg-stone-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 dark:border-red-900 dark:bg-red-950/30">
                <div className="mb-2 text-xs font-semibold text-red-800 dark:text-red-300">
                  {lang === "bn" ? "গোপনীয়তা ও ডেটা মুছুন" : "Privacy & Delete Data"}
                </div>
                <p className="mb-3 text-xs text-stone-600 dark:text-stone-400">
                  {lang === "bn"
                    ? "আপনার সংরক্ষিত সব কেস ও কথোপকথন স্থায়ীভাবে মুছে ফেলতে পারেন।"
                    : "Permanently remove all your saved cases and conversation history."}
                </p>
                <button
                  onClick={handleDeleteAll}
                  className="w-full rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  {lang === "bn" ? "আমার সব কেস মুছে ফেলুন" : "Delete all my saved cases"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

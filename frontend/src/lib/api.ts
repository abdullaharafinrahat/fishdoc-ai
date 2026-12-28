import { CaseReport, CaseState, ChatMessage, HealthInfo, KnowledgeEntry, Language, PhotoFinding } from "./types";

const USER_ID_KEY = "fishdoc_guest_id";

export function getUserId(): string {
  if (typeof window === "undefined") return "guest";
  let id = localStorage.getItem(USER_ID_KEY);
  if (!id) {
    id = "guest-" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(USER_ID_KEY, id);
  }
  return id;
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    "X-User-Id": getUserId(),
    ...extra,
  };
}

export async function fetchHealth(): Promise<HealthInfo> {
  const res = await fetch("/api/health");
  if (!res.ok) throw new Error("Health check failed");
  return res.json();
}

export async function listCases(): Promise<CaseState[]> {
  const res = await fetch("/api/cases", { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to load cases");
  return res.json();
}

export async function createCase(language: Language): Promise<CaseState> {
  const res = await fetch("/api/cases", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ language }),
  });
  if (!res.ok) throw new Error("Failed to create case");
  return res.json();
}

export async function getCaseDetail(caseId: string): Promise<{ case: CaseState; messages: ChatMessage[] }> {
  const res = await fetch(`/api/cases/${caseId}`, { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to load case");
  return res.json();
}

export async function deleteCaseById(caseId: string): Promise<void> {
  const res = await fetch(`/api/cases/${caseId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete case");
}

export async function deleteAllData(): Promise<void> {
  const res = await fetch("/api/user/data", {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete data");
}

export async function fetchKnowledge(query?: string): Promise<KnowledgeEntry[]> {
  const url = query ? `/api/knowledge?q=${encodeURIComponent(query)}` : "/api/knowledge";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load knowledge base");
  return res.json();
}

export async function fetchReport(caseId: string): Promise<CaseReport> {
  const res = await fetch(`/api/cases/${caseId}/report`, { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to generate report");
  return res.json();
}

/** Compress photo on client canvas for slow connections & cheap Android phones */
export async function compressImage(file: File, maxDim = 1024, quality = 0.78): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export async function uploadCasePhoto(caseId: string, file: File): Promise<PhotoFinding> {
  const compressed = await compressImage(file);
  const form = new FormData();
  form.append("file", compressed);
  const res = await fetch(`/api/cases/${caseId}/photos`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Upload failed" }));
    throw new Error(err.detail || "Upload failed");
  }
  return res.json();
}

export async function streamChat(
  caseId: string,
  message: string,
  language: Language,
  photoId: string | null,
  signal: AbortSignal,
  handlers: {
    onMeta?: (data: { tool_calls: string[]; case: CaseState }) => void;
    onDelta?: (text: string) => void;
    onDone?: (data: { message: ChatMessage; case: CaseState }) => void;
  }
): Promise<void> {
  const res = await fetch(`/api/cases/${caseId}/chat`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ message, language, photo_id: photoId }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error("Chat request failed");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";
    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const evt = JSON.parse(jsonStr);
      if (evt.type === "meta" && handlers.onMeta) handlers.onMeta(evt);
      if (evt.type === "delta" && handlers.onDelta) handlers.onDelta(evt.text);
      if (evt.type === "done" && handlers.onDone) handlers.onDone(evt);
    }
  }
}

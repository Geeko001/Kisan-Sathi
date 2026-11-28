// Typed API client. All feature modules call through here — UI never talks
// to external services directly (see docs/ARCHITECTURE.md § Architecture boundaries).

import type {
  ApiErrorBody,
  AssistantMessageResponse,
  AssistantStatus,
  CalendarTask,
  CropTemplate,
  DiaryEntry,
  Expense,
  GeocodeResponse,
  GeocodeReverse,
  HealthResponse,
  MandiResponse,
  Reminder,
  SchemesResponse,
  TranscribeResponse,
  WeatherResponse,
} from '../types/api';

/** Error carrying the backend's envelope code + message. */
export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  /** JSON-serialized if present. */
  body?: unknown;
}

/** Same-origin request against `/api/*`, normalizing the error envelope. */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...rest,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'server se nahi jud paaye', 0);
  }

  if (!response.ok) {
    let code = 'UNKNOWN';
    let message = `request failed (${response.status})`;
    try {
      const parsed = (await response.json()) as ApiErrorBody;
      if (parsed?.error) {
        code = parsed.error.code;
        message = parsed.error.message;
      }
    } catch {
      // Non-JSON error body — keep defaults.
    }
    throw new ApiError(code, message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && `${v}` !== '') u.set(k, `${v}`);
  }
  const s = u.toString();
  return s ? `?${s}` : '';
}

/** Every backend endpoint the frontend uses, grouped by feature. */
export const api = {
  health: () => request<HealthResponse>('/health'),

  // Weather (live Open-Meteo, proxied by our backend)
  weatherForecast: (lat: number, lon: number, days = 7) =>
    request<WeatherResponse>(`/weather/forecast${qs({ lat, lon, days })}`),
  weatherGeocode: (q: string, language = 'hi', count = 5) =>
    request<GeocodeResponse>(`/weather/geocode${qs({ q, language, count })}`),
  // Reverse geocoding: coordinates -> real place + admin state/district (keyless OSM)
  geocodeReverse: (lat: number, lon: number, language = 'hi') =>
    request<GeocodeReverse>(`/weather/reverse${qs({ lat, lon, language })}`),

  // Mandi (honest NOT_CONFIGURED until provider key is set server-side)
  mandi: (params: { state?: string; district?: string; commodity?: string; market?: string; limit?: number }) =>
    request<MandiResponse>(`/mandi${qs(params)}`),

  // Schemes (curated official catalogue)
  schemes: (q?: string, level?: string) => request<SchemesResponse>(`/schemes${qs({ q, level })}`),

  // Crop calendar
  cropTemplates: () => request<{ templates: CropTemplate[] }>('/crop-templates'),
  applyCropTemplate: (crop_id: string, planting_date: string, crop_name?: string) =>
    request<{ created_tasks: number }>('/calendar/apply-template', {
      method: 'POST',
      body: { crop_id, planting_date, crop_name },
    }),
  calendarTasks: (params?: { completed?: boolean; from?: string; to?: string }) =>
    request<{ tasks: CalendarTask[] }>(`/calendar/tasks${qs(params ?? {})}`),
  createTask: (task: { title: string; due_date: string; crop_id?: string; notes?: string }) =>
    request<CalendarTask>('/calendar/tasks', { method: 'POST', body: task }),
  completeTask: (id: number, completed: boolean) =>
    request<CalendarTask>(`/calendar/tasks/${id}/complete`, { method: 'PUT', body: { completed } }),
  deleteTask: (id: number) => request<void>(`/calendar/tasks/${id}`, { method: 'DELETE' }),

  // Farm diary
  diary: (params?: { category?: string; crop?: string; from?: string; to?: string; limit?: number }) =>
    request<{ entries: DiaryEntry[] }>(`/diary${qs(params ?? {})}`),
  createDiaryEntry: (entry: Partial<DiaryEntry> & { category: string; description: string; date: string }) =>
    request<DiaryEntry>('/diary', { method: 'POST', body: entry }),
  updateDiaryEntry: (id: number, entry: Partial<DiaryEntry> & { category: string; description: string; date: string }) =>
    request<DiaryEntry>(`/diary/${id}`, { method: 'PUT', body: entry }),
  deleteDiaryEntry: (id: number) => request<void>(`/diary/${id}`, { method: 'DELETE' }),

  // Expenses
  expenses: (params?: { from?: string; to?: string; category?: string; limit?: number }) =>
    request<{ entries: Expense[]; total_amount: number; currency: string }>(`/expenses${qs(params ?? {})}`),
  createExpense: (e: { amount: number; category: string; description: string; date: string; crop?: string; currency?: string }) =>
    request<Expense>('/expenses', { method: 'POST', body: e }),
  deleteExpense: (id: number) => request<void>(`/expenses/${id}`, { method: 'DELETE' }),

  // Reminders (in-app only)
  reminders: (completed?: boolean) => request<{ reminders: Reminder[] }>(`/reminders${qs({ completed })}`),
  createReminder: (r: { title: string; due_at: string; crop?: string; notes?: string }) =>
    request<Reminder>('/reminders', { method: 'POST', body: r }),
  completeReminder: (id: number, completed: boolean) =>
    request<Reminder>(`/reminders/${id}/complete`, { method: 'PUT', body: { completed } }),
  deleteReminder: (id: number) => request<void>(`/reminders/${id}`, { method: 'DELETE' }),

  // Assistant (P1; text-only to provider; OpenAI-compatible provider)
  assistantStatus: () => request<AssistantStatus>('/assistant/status'),
  assistantMessage: (text: string, session_id?: string, language = 'hi-IN') =>
    request<AssistantMessageResponse>('/assistant/message', { method: 'POST', body: { text, session_id, language } }),

  // Voice-to-text (Groq Whisper, server-side key; multipart audio; honest NOT_CONFIGURED/PROVIDER_ERROR)
  transcribe: async (audio: Blob, opts?: { filename?: string; language?: string; prompt?: string }): Promise<TranscribeResponse> => {
    const fd = new FormData();
    fd.append('file', audio, opts?.filename ?? 'audio.webm');
    if (opts?.language) fd.append('language', opts.language);
    if (opts?.prompt) fd.append('prompt', opts.prompt);
    let response: Response;
    try {
      // NOTE: do NOT set Content-Type; browser sets multipart boundary.
      response = await fetch('/api/transcribe', { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
    } catch {
      throw new ApiError('NETWORK_ERROR', 'server se nahi jud paaye', 0);
    }
    if (!response.ok) {
      let code = 'UNKNOWN';
      let message = `request failed (${response.status})`;
      try {
        const parsed = (await response.json()) as ApiErrorBody;
        if (parsed?.error) {
          code = parsed.error.code;
          message = parsed.error.message;
        }
      } catch {
        /* keep defaults */
      }
      throw new ApiError(code, message, response.status);
    }
    return (await response.json()) as TranscribeResponse;
  },
};

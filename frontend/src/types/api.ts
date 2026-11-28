// Shared API types mirroring the backend contract (docs/API.md).

/** Error envelope returned for every failed request. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

/** `GET /api/health` */
export interface HealthResponse {
  status: string;
}

/** Provenance attached to every external-data response. */
export interface Source {
  provider: string;
  attribution: string;
  retrieved_at: string;
}

// ---------------- Weather ----------------
export interface WeatherCondition {
  weather_code: number;
  label_en: string;
  label_hi: string;
}

export interface CurrentWeather extends WeatherCondition {
  time: string;
  temperature_c: number | null;
  humidity_pct: number | null;
  wind_kmh: number | null;
}

export interface DailyWeather extends WeatherCondition {
  date: string;
  temp_max_c: number | null;
  temp_min_c: number | null;
  precipitation_probability_max_pct: number | null;
}

export interface WeatherResponse {
  source: Source;
  location: {
    latitude: number;
    longitude: number;
    timezone: string | null;
    elevation_m: number | null;
  };
  current: CurrentWeather | null;
  daily: DailyWeather[];
  advisory_hi: string[];
  advisory_disclaimer_hi: string;
}

export interface GeocodeResult {
  name: string;
  latitude: number;
  longitude: number;
  elevation_m: number | null;
  admin1: string | null;
  country: string | null;
  country_code: string | null;
  timezone: string | null;
  population: number | null;
}

export interface GeocodeResponse {
  source: Source;
  results: GeocodeResult[];
}

/** `GET /api/weather/reverse` — coordinates → real place + admin area. */
export interface GeocodeReverse {
  source: Source;
  label: string | null;
  state: string | null;
  district: string | null;
  city: string | null;
  country: string | null;
}

// ---------------- Schemes ----------------
export interface Scheme {
  id: string;
  name: string;
  name_hi: string;
  category: string;
  level: string;
  applicable_region: string;
  summary: string;
  summary_hi: string;
  eligibility_summary: string;
  benefits: string[];
  application_process: string[];
  official_url: string;
  source_url: string;
  verified_at: string;
  notes: string;
}

export interface SchemesResponse {
  source: Source;
  no_eligibility_guarantee: boolean;
  count: number;
  schemes: Scheme[];
}

// ---------------- Mandi ----------------
export interface MandiRecord {
  state: string | null;
  district: string | null;
  market: string | null;
  commodity: string | null;
  variety: string | null;
  grade: string | null;
  arrival_date: string | null;
  min_price_inr: number | string | null;
  max_price_inr: number | string | null;
  modal_price_inr: number | string | null;
  price_unit: string;
}

export interface MandiResponse {
  source: Source;
  note_hi: string;
  count: number;
  records: MandiRecord[];
}

// ---------------- Farm management ----------------
export interface DiaryEntry {
  id: number;
  category: string;
  crop: string | null;
  description: string;
  date: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: number;
  amount: number;
  currency: string;
  category: string;
  description: string;
  date: string;
  crop: string | null;
  created_at: string;
}

export interface Reminder {
  id: number;
  title: string;
  due_at: string;
  crop: string | null;
  notes: string | null;
  completed: number;
  created_at: string;
  updated_at: string;
}

export interface CalendarTask {
  id: number;
  crop_id: string | null;
  title: string;
  due_date: string;
  notes: string | null;
  completed: number;
  source_template: string | null;
  created_at: string;
  updated_at: string;
}

export interface CropStage {
  stage: string;
  name_hi: string;
  day_offset: number;
  title: string;
}

export interface CropTemplate {
  crop_id: string;
  name: string;
  name_hi: string;
  region_note: string;
  stages: CropStage[];
}

// ---------------- Assistant ----------------
export interface AssistantMessageResponse {
  session_id: string;
  reply: string;
  provider: { model: string; base_url_set: boolean };
  language: string;
  note_hi: string;
}

export interface AssistantStatus {
  ai_configured: boolean;
  model_set: boolean;
  base_url_set: boolean;
  note: string;
}

/** `POST /api/transcribe` - Groq Whisper transcription. */
export interface TranscribeResponse {
  text: string;
  model: string;
  provider: string;
  source: Source;
}

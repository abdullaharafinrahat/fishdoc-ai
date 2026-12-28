export type Language = "bn" | "en";

export type UrgencyLevel = "low" | "medium" | "high" | "critical";

export interface WaterReadings {
  dissolved_oxygen_mg_l?: number | null;
  ammonia_mg_l?: number | null;
  ph?: number | null;
  temperature_c?: number | null;
  recent_rain?: boolean | null;
  water_color?: string | null;
  notes?: string | null;
}

export interface PhotoFinding {
  id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  quality_ok: boolean;
  quality_issues: string[];
  metrics: Record<string, number>;
  visible_signs: string[];
  cannot_see: string[];
  possible_explanations: string[];
  model_used: string;
  classifier_status: string;
  uploaded_at: string;
  url: string;
}

export interface PossibleCondition {
  name: string;
  name_bn: string;
  category: string;
  evidence_for: string[];
  evidence_against: string[];
  missing_info: string[];
  citations: string[];
  note: string;
}

export interface UrgencyResult {
  level: UrgencyLevel;
  reasons: string[];
  immediate_actions_bn: string[];
  immediate_actions_en: string[];
  refer_immediately: boolean;
}

export interface CaseState {
  id: string;
  owner_id: string;
  title: string;
  language: Language;
  species: string[];
  symptoms: string[];
  affected_count?: string | null;
  death_count?: string | null;
  death_trend: string;
  duration?: string | null;
  stocking_info?: string | null;
  feed_info?: string | null;
  new_fish_added?: boolean | null;
  water_readings: WaterReadings;
  photos: PhotoFinding[];
  possible_conditions: PossibleCondition[];
  unknowns: string[];
  urgency: UrgencyResult;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  case_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  quick_replies: string[];
  citations: { title: string; url: string; source?: string }[];
  tool_calls: string[];
  photo_id?: string | null;
  created_at: string;
}

export interface KnowledgeEntry {
  id: string;
  title: string;
  title_bn: string;
  category: string;
  species: string[];
  summary: string;
  summary_bn: string;
  key_signs: string[];
  water_factors: string[];
  source_name: string;
  source_url: string;
  source_date: string;
  license: string;
  review_status: string;
  tags: string[];
}

export interface CaseReport {
  case_id: string;
  generated_at: string;
  title: string;
  language: Language;
  urgency: UrgencyResult;
  summary: string;
  species: string[];
  symptoms: string[];
  affected_count?: string | null;
  death_count?: string | null;
  water_readings: WaterReadings;
  photos: PhotoFinding[];
  possible_conditions: PossibleCondition[];
  unknowns: string[];
  next_steps: string[];
  disclaimer: string;
  citations: { title: string; url: string }[];
}

export interface HealthInfo {
  status: string;
  service: string;
  provider_mode: string;
  model_id: string;
  thinking_level: string;
  custom_rohu_classifier: string;
}

import type { CompanyStatus, DemoStatus, PaidStatus, TaskPriority, TaskStatus } from "./constants"

export interface Profile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
}

export interface AllowedUser {
  id: string
  email: string
  role: "admin" | "member"
  is_active: boolean
  display_name: string | null
  created_at: string
}

export interface LeadScoreData {
  score: number
  category: string
  explanation: string
  positives: string[]
  risks: string[]
  improvements: string[]
}

export interface Company {
  id: string
  number: number
  name: string
  niche: string | null
  city: string | null
  website: string | null
  yandex_url: string | null
  gis_url: string | null
  contact: string | null
  telegram: string | null
  email: string | null
  vk: string | null
  whatsapp: string | null
  viber: string | null
  max: string | null
  instagram: string | null
  other_socials: string | null
  decision_maker: string | null
  observations: string | null
  proposed_product: string | null
  demo_status: DemoStatus
  demo_link: string | null
  first_message_date: string | null
  response: string | null
  follow_up_date: string | null
  next_step: string | null
  next_step_date: string | null
  status: CompanyStatus
  proposed_price: number | null
  paid_status: PaidStatus
  paid_amount: number
  comment: string | null
  description: string | null
  position: number
  status_changed_at: string
  ai_score: number | null
  ai_score_category: string | null
  ai_score_data: LeadScoreData | null
  ai_scored_at: string | null
  is_demo: boolean
  created_at: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

export type CompanyInput = Partial<Omit<Company, "id" | "number" | "created_at" | "updated_at">> & { name: string }

export interface Task {
  id: string
  title: string
  description: string | null
  company_id: string | null
  due_date: string | null
  due_time: string | null
  priority: TaskPriority
  status: TaskStatus
  category: string
  assigned_to: string | null
  completed_at: string | null
  completed_by: string | null
  created_at: string
  updated_at: string
  created_by: string | null
  company?: { id: string; name: string } | null
}

export interface Prompt {
  id: string
  title: string
  category: string
  description: string | null
  content: string
  is_favorite: boolean
  created_at: string
  updated_at: string
  created_by: string | null
}

export interface MessageTemplate {
  id: string
  title: string
  category: string
  content: string
  is_favorite: boolean
  created_at: string
  updated_at: string
  created_by: string | null
}

export interface Product {
  id: string
  name: string
  description: string | null
  category: string
  problem_solved: string | null
  niches: string[]
  price_from: number | null
  price_to: number | null
  complexity: "low" | "medium" | "high"
  demo_link: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Payment {
  id: string
  company_id: string
  amount: number
  paid_at: string
  method: string | null
  comment: string | null
  created_at: string
  created_by: string | null
}

export interface HistoryEvent {
  id: string
  company_id: string | null
  company_name: string | null
  user_id: string | null
  user_name: string | null
  action_type: string
  description: string
  metadata: Record<string, unknown>
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  type: string
  title: string
  body: string | null
  link: string | null
  is_read: boolean
  created_at: string
}

export type AnalysisKind = "business_analysis" | "lead_score" | "prompt_run" | "message" | "proposal" | "objection"

export interface Analysis<T = unknown> {
  id: string
  company_id: string | null
  kind: AnalysisKind
  version: number
  title: string | null
  input: Record<string, unknown>
  result: T
  raw_text: string | null
  sources: { title?: string; url: string; status?: string }[]
  model: string | null
  created_at: string
  created_by: string | null
}

export interface AnalysisSolution {
  name: string
  problem: string
  why_important: string
  how_it_works: string
  business_value: string
  complexity: "low" | "medium" | "high"
  estimated_cost: string
  priority: "high" | "medium" | "low"
  sales_arguments: string[]
  catalog_product_id: string | null
  is_new_product: boolean
}

export interface AnalysisProblem {
  title: string
  description: string
  evidence: string
  evidence_type: "fact" | "assumption" | "needs_verification"
  impact: string
}

export interface BusinessAnalysisResult {
  summary: string
  services: string[]
  target_audience: string
  facts: string[]
  assumptions: string[]
  to_verify: string[]
  problems: AnalysisProblem[]
  customer_journey_gaps: string[]
  automation_opportunities: string[]
  time_and_lead_losses: string[]
  solutions: AnalysisSolution[]
  implementation_scenarios: string[]
  overall_complexity: string
  estimated_total_cost: string
  expected_benefits: string[]
  sales_arguments: string[]
  conversation_starters: string[]
  data_limitations: string
}

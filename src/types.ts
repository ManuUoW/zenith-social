// ============================================================
// Database Row Types
// ============================================================

export interface Client {
  id: string;
  name: string;
  contact_name: string;
  whatsapp_number: string;
  plan: 'starter' | 'growth' | 'premium';
  platforms: string[];
  posts_per_month: number;
  monthly_fee: number;
  status: 'active' | 'paused' | 'prospect';
  late_profile_id: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface BrandVoice {
  id: string;
  client_id: string;
  tone: string;
  industry: string;
  audience: string;
  language: 'en' | 'es' | 'both';
  hashtag_sets: string[][];
  example_posts: string[];
  keywords: string[];
  custom_instructions: string;
  created_at: string;
}

export type PostStatus =
  | 'intake'
  | 'editing'
  | 'captioning'
  | 'preview'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'failed';

export interface Post {
  id: string;
  client_id: string;
  status: PostStatus;
  original_photo_url: string | null;
  edited_photo_url: string | null;
  captions: Record<string, string>;
  hashtags: Record<string, string[]>;
  platforms: string[];
  scheduled_for: string | null;
  published_at: string | null;
  late_post_ids: Record<string, string>;
  approval_message_id: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export interface Analytics {
  id: string;
  post_id: string;
  platform: string;
  likes: number;
  comments: number;
  shares: number;
  reach: number;
  impressions: number;
  collected_at: string;
}

export interface WeeklyReport {
  id: string;
  client_id: string;
  week_start: string;
  week_end: string;
  report_data: ReportData;
  pdf_url: string | null;
  sent_at: string | null;
  created_at: string;
}

// ============================================================
// Report Structure
// ============================================================

export interface ReportData {
  client_name: string;
  week_start: string;
  week_end: string;
  total_posts: number;
  platforms_summary: Record<string, PlatformSummary>;
  top_post: TopPost | null;
  ai_insights: string;
  total_engagement: EngagementSummary;
}

export interface PlatformSummary {
  posts: number;
  total_likes: number;
  total_comments: number;
  total_shares: number;
  total_reach: number;
  total_impressions: number;
}

export interface TopPost {
  post_id: string;
  platform: string;
  engagement: number;
  caption_preview: string;
}

export interface EngagementSummary {
  likes: number;
  comments: number;
  shares: number;
  reach: number;
  impressions: number;
}

// ============================================================
// Caption Generation
// ============================================================

export interface CaptionResult {
  caption: string;
  hashtags?: string[];
}

export interface CaptionSet {
  instagram?: CaptionResult;
  facebook?: CaptionResult;
  twitter?: CaptionResult;
}

// ============================================================
// WhatsApp Types
// ============================================================

export interface WhatsAppWebhookBody {
  object: string;
  entry: WhatsAppEntry[];
}

export interface WhatsAppEntry {
  id: string;
  changes: WhatsAppChange[];
}

export interface WhatsAppChange {
  value: WhatsAppChangeValue;
  field: string;
}

export interface WhatsAppChangeValue {
  messaging_product: string;
  metadata: {
    display_phone_number: string;
    phone_number_id: string;
  };
  contacts?: Array<{
    profile: { name: string };
    wa_id: string;
  }>;
  messages?: WhatsAppMessage[];
  statuses?: WhatsAppStatus[];
}

export interface WhatsAppMessage {
  from: string;
  id: string;
  timestamp: string;
  type: 'text' | 'image' | 'interactive' | 'button';
  text?: { body: string };
  image?: {
    id: string;
    mime_type: string;
    sha256: string;
    caption?: string;
  };
  interactive?: {
    type: string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string };
  };
  button?: {
    text: string;
    payload: string;
  };
  context?: {
    from: string;
    id: string;
  };
}

export interface WhatsAppStatus {
  id: string;
  status: string;
  timestamp: string;
  recipient_id: string;
}

// ============================================================
// Late.dev Types
// ============================================================

export interface LateAccount {
  id: string;
  platform: string;
  name: string;
  profile_id: string;
}

export interface LatePostResult {
  id: string;
  status: string;
  platforms: Array<{
    platform: string;
    account_id: string;
    post_id?: string;
    error?: string;
  }>;
}

import { getSupabase } from '../db.js';
import logger from '../utils/logger.js';
import type { Client, BrandVoice, Post, Analytics, WeeklyReport, PostStatus } from '../types.js';

// ============================================================
// CLIENTS
// ============================================================

export async function getClientByPhone(whatsappNumber: string): Promise<Client | null> {
  const { data, error } = await getSupabase()
    .from('clients')
    .select('*')
    .eq('whatsapp_number', whatsappNumber)
    .eq('status', 'active')
    .single();

  if (error && error.code !== 'PGRST116') {
    logger.error({ err: error }, 'Failed to look up client by phone');
    throw error;
  }

  return data as Client | null;
}

export async function getClientById(clientId: string): Promise<Client | null> {
  const { data, error } = await getSupabase()
    .from('clients')
    .select('*')
    .eq('id', clientId)
    .single();

  if (error && error.code !== 'PGRST116') {
    logger.error({ err: error }, 'Failed to get client by ID');
    throw error;
  }

  return data as Client | null;
}

export async function getActiveClients(): Promise<Client[]> {
  const { data, error } = await getSupabase()
    .from('clients')
    .select('*')
    .eq('status', 'active')
    .order('name');

  if (error) {
    logger.error({ err: error }, 'Failed to get active clients');
    throw error;
  }

  return (data || []) as Client[];
}

export async function getAllClients(): Promise<Client[]> {
  const { data, error } = await getSupabase()
    .from('clients')
    .select('*')
    .order('name');

  if (error) {
    logger.error({ err: error }, 'Failed to get all clients');
    throw error;
  }

  return (data || []) as Client[];
}

export async function getClientByName(name: string): Promise<Client | null> {
  const { data, error } = await getSupabase()
    .from('clients')
    .select('*')
    .ilike('name', `%${name}%`)
    .limit(1)
    .single();

  if (error && error.code !== 'PGRST116') {
    logger.error({ err: error }, 'Failed to get client by name');
    throw error;
  }

  return data as Client | null;
}

export async function createClient(params: {
  name: string;
  contact_name: string;
  whatsapp_number: string;
  plan: string;
  platforms: string[];
  posts_per_month: number;
  monthly_fee: number;
  notes: string;
}): Promise<Client> {
  const { data, error } = await getSupabase()
    .from('clients')
    .insert(params)
    .select()
    .single();

  if (error) {
    logger.error({ err: error }, 'Failed to create client');
    throw error;
  }

  return data as Client;
}

export async function updateClient(
  clientId: string,
  updates: Partial<Client>
): Promise<Client> {
  const { data, error } = await getSupabase()
    .from('clients')
    .update(updates)
    .eq('id', clientId)
    .select()
    .single();

  if (error) {
    logger.error({ err: error, clientId }, 'Failed to update client');
    throw error;
  }

  return data as Client;
}

// ============================================================
// BRAND VOICES
// ============================================================

export async function getBrandVoice(clientId: string): Promise<BrandVoice | null> {
  const { data, error } = await getSupabase()
    .from('brand_voices')
    .select('*')
    .eq('client_id', clientId)
    .single();

  if (error && error.code !== 'PGRST116') {
    logger.error({ err: error, clientId }, 'Failed to get brand voice');
    throw error;
  }

  return data as BrandVoice | null;
}

export async function createBrandVoice(params: {
  client_id: string;
  tone: string;
  industry: string;
  audience: string;
  language: string;
  hashtag_sets: string[][];
  keywords: string[];
  custom_instructions: string;
}): Promise<BrandVoice> {
  const { data, error } = await getSupabase()
    .from('brand_voices')
    .insert(params)
    .select()
    .single();

  if (error) {
    logger.error({ err: error }, 'Failed to create brand voice');
    throw error;
  }

  return data as BrandVoice;
}

// ============================================================
// POSTS
// ============================================================

export async function createPost(params: {
  client_id: string;
  original_photo_url: string;
  platforms: string[];
}): Promise<Post> {
  const { data, error } = await getSupabase()
    .from('posts')
    .insert({
      client_id: params.client_id,
      original_photo_url: params.original_photo_url,
      platforms: params.platforms,
      status: 'intake',
    })
    .select()
    .single();

  if (error) {
    logger.error({ err: error }, 'Failed to create post');
    throw error;
  }

  logger.info({ postId: data.id, clientId: params.client_id }, 'Post created');
  return data as Post;
}

export async function getPost(postId: string): Promise<Post | null> {
  const { data, error } = await getSupabase()
    .from('posts')
    .select('*')
    .eq('id', postId)
    .single();

  if (error && error.code !== 'PGRST116') {
    logger.error({ err: error, postId }, 'Failed to get post');
    throw error;
  }

  return data as Post | null;
}

export async function updatePost(
  postId: string,
  updates: Partial<Post>
): Promise<Post> {
  const { data, error } = await getSupabase()
    .from('posts')
    .update(updates)
    .eq('id', postId)
    .select()
    .single();

  if (error) {
    logger.error({ err: error, postId }, 'Failed to update post');
    throw error;
  }

  return data as Post;
}

export async function updatePostStatus(
  postId: string,
  status: PostStatus,
  extra?: Partial<Post>
): Promise<Post> {
  return updatePost(postId, { status, ...extra });
}

export async function getPostsByStatus(status: PostStatus): Promise<Post[]> {
  const { data, error } = await getSupabase()
    .from('posts')
    .select('*')
    .eq('status', status)
    .order('created_at', { ascending: false });

  if (error) {
    logger.error({ err: error, status }, 'Failed to get posts by status');
    throw error;
  }

  return (data || []) as Post[];
}

export async function getAllPosts(filters?: {
  client_id?: string;
  status?: string;
}): Promise<Post[]> {
  let query = getSupabase()
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false });

  if (filters?.client_id) {
    query = query.eq('client_id', filters.client_id);
  }
  if (filters?.status) {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query;

  if (error) {
    logger.error({ err: error }, 'Failed to get posts');
    throw error;
  }

  return (data || []) as Post[];
}

export async function getRecentPublishedPosts(days: number = 7): Promise<Post[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const { data, error } = await getSupabase()
    .from('posts')
    .select('*')
    .eq('status', 'published')
    .gte('published_at', since.toISOString())
    .order('published_at', { ascending: false });

  if (error) {
    logger.error({ err: error }, 'Failed to get recent published posts');
    throw error;
  }

  return (data || []) as Post[];
}

export async function getClientPostsInRange(
  clientId: string,
  start: Date,
  end: Date
): Promise<Post[]> {
  const { data, error } = await getSupabase()
    .from('posts')
    .select('*')
    .eq('client_id', clientId)
    .gte('created_at', start.toISOString())
    .lte('created_at', end.toISOString())
    .order('created_at', { ascending: false });

  if (error) {
    logger.error({ err: error, clientId }, 'Failed to get client posts in range');
    throw error;
  }

  return (data || []) as Post[];
}

export async function getStalledPosts(stalledMinutes: number = 60): Promise<Post[]> {
  const cutoff = new Date();
  cutoff.setMinutes(cutoff.getMinutes() - stalledMinutes);

  const { data, error } = await getSupabase()
    .from('posts')
    .select('*')
    .in('status', ['intake', 'editing', 'captioning'])
    .lt('updated_at', cutoff.toISOString());

  if (error) {
    logger.error({ err: error }, 'Failed to get stalled posts');
    throw error;
  }

  return (data || []) as Post[];
}

export async function getPostsPublishedToday(): Promise<Post[]> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const { data, error } = await getSupabase()
    .from('posts')
    .select('*')
    .eq('status', 'published')
    .gte('published_at', today.toISOString());

  if (error) {
    logger.error({ err: error }, 'Failed to get posts published today');
    throw error;
  }

  return (data || []) as Post[];
}

// ============================================================
// ANALYTICS
// ============================================================

export async function insertAnalytics(params: {
  post_id: string;
  platform: string;
  likes?: number;
  comments?: number;
  shares?: number;
  reach?: number;
  impressions?: number;
}): Promise<Analytics> {
  const { data, error } = await getSupabase()
    .from('analytics')
    .insert({
      post_id: params.post_id,
      platform: params.platform,
      likes: params.likes || 0,
      comments: params.comments || 0,
      shares: params.shares || 0,
      reach: params.reach || 0,
      impressions: params.impressions || 0,
    })
    .select()
    .single();

  if (error) {
    logger.error({ err: error }, 'Failed to insert analytics');
    throw error;
  }

  return data as Analytics;
}

export async function getPostAnalytics(postId: string): Promise<Analytics[]> {
  const { data, error } = await getSupabase()
    .from('analytics')
    .select('*')
    .eq('post_id', postId)
    .order('collected_at', { ascending: false });

  if (error) {
    logger.error({ err: error, postId }, 'Failed to get post analytics');
    throw error;
  }

  return (data || []) as Analytics[];
}

export async function getClientAnalyticsInRange(
  clientId: string,
  start: Date,
  end: Date
): Promise<Analytics[]> {
  const { data, error } = await getSupabase()
    .from('analytics')
    .select('*, posts!inner(client_id)')
    .eq('posts.client_id', clientId)
    .gte('collected_at', start.toISOString())
    .lte('collected_at', end.toISOString());

  if (error) {
    logger.error({ err: error, clientId }, 'Failed to get client analytics in range');
    throw error;
  }

  return (data || []) as Analytics[];
}

export async function getAllAnalyticsInRange(
  start: Date,
  end: Date
): Promise<Analytics[]> {
  const { data, error } = await getSupabase()
    .from('analytics')
    .select('*')
    .gte('collected_at', start.toISOString())
    .lte('collected_at', end.toISOString());

  if (error) {
    logger.error({ err: error }, 'Failed to get analytics in range');
    throw error;
  }

  return (data || []) as Analytics[];
}

// ============================================================
// WEEKLY REPORTS
// ============================================================

export async function createWeeklyReport(params: {
  client_id: string;
  week_start: string;
  week_end: string;
  report_data: Record<string, unknown>;
}): Promise<WeeklyReport> {
  const { data, error } = await getSupabase()
    .from('weekly_reports')
    .insert(params)
    .select()
    .single();

  if (error) {
    logger.error({ err: error }, 'Failed to create weekly report');
    throw error;
  }

  return data as WeeklyReport;
}

export async function updateWeeklyReport(
  reportId: string,
  updates: Partial<WeeklyReport>
): Promise<WeeklyReport> {
  const { data, error } = await getSupabase()
    .from('weekly_reports')
    .update(updates)
    .eq('id', reportId)
    .select()
    .single();

  if (error) {
    logger.error({ err: error, reportId }, 'Failed to update weekly report');
    throw error;
  }

  return data as WeeklyReport;
}

export async function getLatestReport(clientId: string): Promise<WeeklyReport | null> {
  const { data, error } = await getSupabase()
    .from('weekly_reports')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (error && error.code !== 'PGRST116') {
    logger.error({ err: error, clientId }, 'Failed to get latest report');
    throw error;
  }

  return data as WeeklyReport | null;
}

// ============================================================
// STORAGE
// ============================================================

export async function uploadToStorage(
  bucket: string,
  path: string,
  buffer: Buffer,
  contentType: string = 'image/jpeg'
): Promise<string> {
  const { error } = await getSupabase()
    .storage
    .from(bucket)
    .upload(path, buffer, {
      contentType,
      upsert: true,
    });

  if (error) {
    logger.error({ err: error, bucket, path }, 'Failed to upload to storage');
    throw error;
  }

  const { data: urlData } = getSupabase()
    .storage
    .from(bucket)
    .getPublicUrl(path);

  logger.info({ bucket, path, url: urlData.publicUrl }, 'File uploaded to storage');
  return urlData.publicUrl;
}

export async function downloadFromStorage(
  bucket: string,
  path: string
): Promise<Buffer> {
  const { data, error } = await getSupabase()
    .storage
    .from(bucket)
    .download(path);

  if (error) {
    logger.error({ err: error, bucket, path }, 'Failed to download from storage');
    throw error;
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

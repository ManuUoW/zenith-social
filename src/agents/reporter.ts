import logger from '../utils/logger.js';
import {
  getActiveClients,
  getClientPostsInRange,
  getClientAnalyticsInRange,
  createWeeklyReport,
} from '../services/supabase.js';
import { generateInsights } from '../services/gemini.js';
import { sendText } from '../services/whatsapp.js';
import { getWeekStart, getWeekEnd, formatDate, truncate } from '../utils/helpers.js';
import type { ReportData, PlatformSummary, EngagementSummary, TopPost } from '../types.js';

/**
 * Agent 7: Reporter
 */
export async function runReporter(): Promise<void> {
  const log = logger.child({ agent: 'reporter' });

  try {
    log.info('Starting weekly report generation');

    const clients = await getActiveClients();
    log.info({ clientCount: clients.length }, 'Active clients loaded');

    const weekEnd = getWeekEnd(new Date(Date.now() - 86400000));
    const weekStart = getWeekStart(weekEnd);

    for (const client of clients) {
      try {
        await generateClientReport(client.id, client.name, client.whatsapp_number, weekStart, weekEnd);
      } catch (err) {
        log.error({ err, clientId: client.id, clientName: client.name }, 'Failed to generate report for client');
      }
    }

    log.info('Weekly report generation complete');
  } catch (error) {
    log.error({ err: error }, 'Reporter agent failed');
  }
}

export async function generateClientReport(
  clientId: string,
  clientName: string,
  clientWhatsapp: string,
  weekStart: Date,
  weekEnd: Date
): Promise<void> {
  const log = logger.child({ agent: 'reporter', clientId, clientName });

  const posts = await getClientPostsInRange(clientId, weekStart, weekEnd);
  const publishedPosts = posts.filter((p) => p.status === 'published');

  log.info({ totalPosts: posts.length, publishedPosts: publishedPosts.length }, 'Posts collected');

  const analytics = await getClientAnalyticsInRange(clientId, weekStart, weekEnd);

  const platformSummaries: Record<string, PlatformSummary> = {};
  const totalEngagement: EngagementSummary = {
    likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0,
  };

  for (const entry of analytics) {
    if (!platformSummaries[entry.platform]) {
      platformSummaries[entry.platform] = {
        posts: 0, total_likes: 0, total_comments: 0,
        total_shares: 0, total_reach: 0, total_impressions: 0,
      };
    }

    const ps = platformSummaries[entry.platform]!;
    ps.total_likes += entry.likes;
    ps.total_comments += entry.comments;
    ps.total_shares += entry.shares;
    ps.total_reach += entry.reach;
    ps.total_impressions += entry.impressions;

    totalEngagement.likes += entry.likes;
    totalEngagement.comments += entry.comments;
    totalEngagement.shares += entry.shares;
    totalEngagement.reach += entry.reach;
    totalEngagement.impressions += entry.impressions;
  }

  for (const post of publishedPosts) {
    for (const platform of post.platforms) {
      if (platformSummaries[platform]) {
        platformSummaries[platform]!.posts++;
      }
    }
  }

  let topPost: TopPost | null = null;
  let maxEngagement = 0;

  for (const entry of analytics) {
    const engagement = entry.likes + entry.comments + entry.shares;
    if (engagement > maxEngagement) {
      maxEngagement = engagement;
      const post = publishedPosts.find((p) => p.id === entry.post_id);
      topPost = {
        post_id: entry.post_id,
        platform: entry.platform,
        engagement,
        caption_preview: post ? truncate(post.captions[entry.platform] || '', 100) : '',
      };
    }
  }

  let aiInsights = 'No insights available for this week.';

  if (publishedPosts.length > 0) {
    try {
      const insightPrompt = `You are a social media analytics expert. Based on this week's data for "${clientName}", provide 2-3 brief, actionable insights.

Data:
- Posts published: ${publishedPosts.length}
- Total likes: ${totalEngagement.likes}
- Total comments: ${totalEngagement.comments}
- Total shares: ${totalEngagement.shares}
- Total reach: ${totalEngagement.reach}
- Platforms: ${Object.keys(platformSummaries).join(', ')}
${topPost ? `- Best performing post had ${topPost.engagement} engagements on ${topPost.platform}` : ''}

Keep your response concise (under 200 words). Focus on actionable recommendations.`;

      aiInsights = await generateInsights(insightPrompt);
    } catch (err) {
      log.warn({ err }, 'Failed to generate AI insights, using placeholder');
    }
  }

  const reportData: ReportData = {
    client_name: clientName,
    week_start: formatDate(weekStart),
    week_end: formatDate(weekEnd),
    total_posts: publishedPosts.length,
    platforms_summary: platformSummaries,
    top_post: topPost,
    ai_insights: aiInsights,
    total_engagement: totalEngagement,
  };

  await createWeeklyReport({
    client_id: clientId,
    week_start: formatDate(weekStart),
    week_end: formatDate(weekEnd),
    report_data: reportData as unknown as Record<string, unknown>,
  });

  const totalEng = totalEngagement.likes + totalEngagement.comments + totalEngagement.shares;
  const topPostLine = topPost
    ? `🏆 Best post: ${topPost.engagement} engagements on ${topPost.platform}`
    : '';

  const whatsappReport = [
    `📊 *Weekly Report — ${clientName}*`,
    `📅 ${formatDate(weekStart)} to ${formatDate(weekEnd)}`,
    '',
    `📈 ${publishedPosts.length} posts published`,
    `❤️ ${totalEngagement.likes} likes | 💬 ${totalEngagement.comments} comments | 🔄 ${totalEngagement.shares} shares`,
    `👀 ${totalEngagement.reach} reach | ${totalEngagement.impressions} impressions`,
    topPostLine,
    '',
    `💡 *Insight:* ${truncate(aiInsights, 500)}`,
  ].filter(Boolean).join('\n');

  try {
    await sendText(clientWhatsapp, whatsappReport);
    log.info('Weekly report sent to client via WhatsApp');
  } catch (err) {
    log.warn({ err }, 'Failed to send report via WhatsApp, report still saved in DB');
  }

  log.info({ reportPosts: publishedPosts.length, totalEngagement: totalEng }, 'Client report generated');
}

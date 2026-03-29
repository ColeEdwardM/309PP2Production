import { Thread, Match, Team } from '@prisma/client';
import axios from 'axios';
import * as t from 'io-ts';
import decode from '@/lib/decode';
import { match } from 'assert';


const ResponseData = t.array(t.type({
  summary_text: t.string
}));


async function summarize(text: string): Promise<string> {
  // Truncate content if too large to avoid API overload
  const maxLength = 1000;
  const truncated = text.length > maxLength ? text.slice(0, maxLength) + '...' : text;

  try {
    const res = await axios.post(
      'https://router.huggingface.co/hf-inference/models/facebook/bart-large-cnn',
      { inputs: truncated },
      {
        headers: { 'Authorization': `Bearer ${process.env.HUGGING_FACE_API_KEY}` },
        timeout: 1000 * 10, // 10 second timeout
      }
    );
    const decoded = decode(res.data, ResponseData);
    return decoded[0].summary_text;
  } catch (error) {
    // If summarization fails (timeout, API error, etc.), return empty string gracefully
    console.error('Summarization failed:', error);
    return '';
  }
}

export async function summarizeActivity(
  followedActivity: {
    threadTitle: string;
    postCount: number,
    replyCount: number,
    preview: string | undefined,
  }[],
  teamThreads: {
    _count: {
      posts: number;
    }
    title: string,
  }[],
  teamMatches: {
    winner: number | null,
    homeGoals: number | null,
    awayGoals: number | null,
    startTime: Date,
    homeTeam: {
      name: string,
      id: number,
    },
    awayTeam: {
      name: string,
      id: number,
    }
  }[],
): Promise<string> {
  // preview of top followed posts
  const followedContent = followedActivity.sort(
    (a, b) => (b.postCount + b.replyCount) - (a.postCount + a.replyCount)
  ).slice(0, 3).map(
    group => group.preview || group.threadTitle
  );

  // titles of top threads
  const teamContent = teamThreads.sort(
    (a, b) => b._count.posts - a._count.posts
  ).slice(0, 3).map(
    thread => thread.title
  );

  // most recent matches
  const now = new Date().getTime();
  const matchContent = teamMatches.sort(
    (a, b) => Math.abs(a.startTime.getTime() - now) - Math.abs(b.startTime.getTime() - now)
  ).slice(0, 3).map(
    match => {
      let content = `The home team is ${match.homeTeam.name} and away team is ${match.awayTeam.name}` +
        `, playing at ${match.startTime.toDateString()}`;
      if (match.winner === match.homeTeam.id)
        content += `, the winner is ${match.homeTeam.name}`
      if (match.winner === match.awayTeam.id)
        content += `, the winner is ${match.awayTeam.name}`
      if (match.homeGoals !== null)
        content += `, ${match.homeTeam.name} scored ${match.homeGoals} goals`
      if (match.awayGoals !== null)
        content += `, ${match.awayTeam.name} scored ${match.awayGoals} goals`

      return content;
    }
  );

  const content = followedContent.concat(teamContent, matchContent).join('\n').trim();
  if (content === '')
    return '';
  const summary = await summarize(content);
  return summary;
}

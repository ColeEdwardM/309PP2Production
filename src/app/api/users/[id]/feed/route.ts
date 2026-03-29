import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getUserId } from "@/lib/auth";
import { summarizeActivity } from "@/services/digest";


const prisma = new PrismaClient();
const memoryCache = new Map<number, { lastUpdate: Date, content: string }>();


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const profileId = parseInt(id);
  if (isNaN(profileId) || profileId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Max groups shown per section
  const REPLY_GROUP_LIMIT    = 5;
  const FOLLOWED_GROUP_LIMIT = 8;

  try {
    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        favoriteTeamId: true,
        favoriteTeam: { select: { id: true, name: true, crest: true, nickname: true } },
        following: { select: { followingId: true } },
        posts: { select: { id: true } },
      },
    });

    if (!currentUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const followingIds = currentUser.following.map((f) => f.followingId);
    const myPostIds    = currentUser.posts.map((p) => p.id);

    // ── 1. Posts from followed users ─────────────────────────────────────────
    // Fetch a bounded sample; group by thread so bursts on one thread stay as one card.
    const followedPosts = followingIds.length > 0
      ? await prisma.post.findMany({
          where: { authorId: { in: followingIds }, isHidden: false },
          select: {
            id: true,
            createdAt: true,
            parentId: true,
            author:  { select: { id: true, username: true, avatarUrl: true } },
            thread:  { select: { id: true, title: true } },
            versions: { orderBy: { createdAt: "desc" }, take: 1, select: { content: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100, // bounded sample — enough to cover diverse threads
        })
      : [];

    type FollowedGroup = {
      type: "followed_activity";
      threadId: number;
      threadTitle: string;
      latestAt: Date;
      postCount: number;
      replyCount: number;
      actors: { id: number; username: string | null; avatarUrl: string | null }[];
      preview: string | undefined;
    };

    const followedByThread = new Map<number, FollowedGroup>();

    for (const post of followedPosts) {
      const threadId = post.thread.id;
      const existing = followedByThread.get(threadId);
      const actorAlreadyAdded = existing?.actors.some((a) => a.id === post.author.id);

      if (!existing) {
        followedByThread.set(threadId, {
          type:        "followed_activity",
          threadId,
          threadTitle: post.thread.title,
          latestAt:    post.createdAt,
          postCount:   post.parentId === null ? 1 : 0,
          replyCount:  post.parentId !== null ? 1 : 0,
          actors:      [post.author],
          preview:     post.versions[0]?.content,
        });
      } else {
        if (post.createdAt > existing.latestAt) existing.latestAt = post.createdAt;
        existing.postCount  += post.parentId === null ? 1 : 0;
        existing.replyCount += post.parentId !== null ? 1 : 0;
        if (!actorAlreadyAdded) existing.actors.push(post.author);
      }
    }

    // Sort by most recent activity, then cap at the limit
    const allFollowedGroups = Array.from(followedByThread.values())
      .sort((a, b) => b.latestAt.getTime() - a.latestAt.getTime());

    const followedActivity = {
      items:   allFollowedGroups.slice(0, FOLLOWED_GROUP_LIMIT),
      hasMore: allFollowedGroups.length > FOLLOWED_GROUP_LIMIT,
      total:   allFollowedGroups.length,
    };

    // ── 2. Replies to my posts ────────────────────────────────────────────────
    // Group by parent post so a comment thread with 50 replies stays one card.
    const replyPosts = myPostIds.length > 0
      ? await prisma.post.findMany({
          where: {
            parentId: { in: myPostIds },
            isHidden: false,
            authorId: { not: userId },
          },
          select: {
            id: true,
            createdAt: true,
            parentId: true,
            author: { select: { id: true, username: true, avatarUrl: true } },
            thread: { select: { id: true, title: true } },
            versions: { orderBy: { createdAt: "desc" }, take: 1, select: { content: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 50, // bounded sample
        })
      : [];

    type ReplyGroup = {
      type: "replies_to_me";
      myPostId: number;
      threadId: number;
      threadTitle: string;
      latestAt: Date;
      replyCount: number;
      actors: { id: number; username: string | null; avatarUrl: string | null }[];
      latestPreview: string | undefined;
    };

    const repliesByPost = new Map<number, ReplyGroup>();

    for (const reply of replyPosts) {
      const postId   = reply.parentId!;
      const existing = repliesByPost.get(postId);
      const actorAlreadyAdded = existing?.actors.some((a) => a.id === reply.author.id);

      if (!existing) {
        repliesByPost.set(postId, {
          type:          "replies_to_me",
          myPostId:      postId,
          threadId:      reply.thread.id,
          threadTitle:   reply.thread.title,
          latestAt:      reply.createdAt,
          replyCount:    1,
          actors:        [reply.author],
          latestPreview: reply.versions[0]?.content,
        });
      } else {
        if (reply.createdAt > existing.latestAt) existing.latestAt = reply.createdAt;
        existing.replyCount += 1;
        existing.latestPreview = reply.versions[0]?.content;
        if (!actorAlreadyAdded) existing.actors.push(reply.author);
      }
    }

    const allReplyGroups = Array.from(repliesByPost.values())
      .sort((a, b) => b.latestAt.getTime() - a.latestAt.getTime());

    const repliesToMe = {
      items:   allReplyGroups.slice(0, REPLY_GROUP_LIMIT),
      hasMore: allReplyGroups.length > REPLY_GROUP_LIMIT,
      total:   allReplyGroups.length,
    };

    // ── 3. Team threads ───────────────────────────────────────────────────────
    const teamThreads = currentUser.favoriteTeamId
      ? await prisma.thread.findMany({
          where: { teamId: currentUser.favoriteTeamId, isHidden: false },
          select: {
            id: true,
            title: true,
            createdAt: true,
            author: { select: { id: true, username: true } },
            _count: { select: { posts: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : [];

    // ── 4. Team matches ───────────────────────────────────────────────────────
    const teamMatches = currentUser.favoriteTeamId
      ? await prisma.match.findMany({
          where: {
            OR: [
              { homeTeamId: currentUser.favoriteTeamId },
              { awayTeamId: currentUser.favoriteTeamId },
            ],
            homeGoals: { not: null },
            awayGoals: { not: null },
          },
          select: {
            id: true,
            startTime: true,
            homeGoals: true,
            awayGoals: true,
            winner: true,
            homeTeam: { select: { id: true, name: true, crest: true } },
            awayTeam: { select: { id: true, name: true, crest: true } },
          },
          orderBy: { startTime: "desc" },
        })
      : [];

    // generate daily digest text
    // redis TODO: use redis cache instead
    const entry = memoryCache.get(userId);
    const isStale = !entry || new Date().getTime() - entry.lastUpdate.getTime() >= 1000 * 60 * 60;
    const digestContent = isStale ? (
      await summarizeActivity(followedActivity.items, teamThreads, teamMatches)
    ) : entry.content;
    if (isStale)
      memoryCache.set(userId, { lastUpdate: new Date(), content: digestContent });

    return NextResponse.json({
      repliesToMe,
      followedActivity,
      teamActivity: {
        team: currentUser.favoriteTeam,
        threads: teamThreads,
        matches: teamMatches,
      },
      digestPost: {
        content: digestContent,
        generatedAt: isStale ? new Date() : entry.lastUpdate
      },
    }, { status: 200 });

  } catch (error) {
    console.error("Error fetching feed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

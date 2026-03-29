import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getUserId } from "@/lib/auth";

const prisma = new PrismaClient();

// GET /api/users/<id>/follow/followings — own following list only
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const profileUserId = parseInt(id);
  if (isNaN(profileUserId) || profileUserId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const following = await prisma.follow.findMany({
      where: { followerId: profileUserId, following: { role: "USER" } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        following: {
          select: { id: true, username: true, avatarUrl: true },
        },
      },
    });

    return NextResponse.json(
      following.map((f) => ({
        followId:   f.id,
        followedAt: f.createdAt,
        user: f.following,
      })),
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching following:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
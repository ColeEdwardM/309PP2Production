import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getUserId } from "@/lib/auth";

const prisma = new PrismaClient();

// GET /api/users/[id]/follow/status
// Public — returns { isFollowing: false } when not authenticated
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const targetId = parseInt(id);
  if (isNaN(targetId)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const viewerId = getUserId(request);
  if (!viewerId || viewerId === targetId) {
    return NextResponse.json({ isFollowing: false }, { status: 200 });
  }

  try {
    const follow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: { followerId: viewerId, followingId: targetId },
      },
    });
    return NextResponse.json({ isFollowing: !!follow }, { status: 200 });
  } catch (error) {
    console.error("Error checking follow status:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

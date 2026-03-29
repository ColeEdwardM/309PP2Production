import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// GET /api/users/search?q=query&exact=true
// Public — no auth required
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const exact = searchParams.get("exact") === "true";

  if (!q) {
    return NextResponse.json([], { status: 200 });
  }

  try {
    const users = await prisma.user.findMany({
      where: exact
        ? { username: { equals: q, mode: "insensitive" } }
        : { username: { contains: q, mode: "insensitive" } },
      select: { id: true, username: true, avatarUrl: true },
      take: exact ? 1 : 8,
      orderBy: { username: "asc" },
    });

    return NextResponse.json(users, { status: 200 });
  } catch (error) {
    console.error("Error searching users:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

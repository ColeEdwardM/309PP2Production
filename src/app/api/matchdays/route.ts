import { NextResponse, NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(req: NextRequest) {
  const seasonParam = req.nextUrl.searchParams.get("season");
  const now = new Date();

  const defaultSeason =
    now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;

  const season = seasonParam ? parseInt(seasonParam) : defaultSeason;

  if (isNaN(season)) {
    return NextResponse.json({ error: "Invalid season" }, { status: 400 });
  }

  try {
    const matchdays = await prisma.match.findMany({
      where: { season },
      select: { matchday: true },
      distinct: ["matchday"],
      orderBy: { matchday: "asc" },
    });

    const result = matchdays
      .map((m) => m.matchday)
      .filter((m): m is number => m !== null);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Error fetching matchdays", error);
    return NextResponse.json(
      { error: "Unable to fetch matchdays" },
      { status: 500 }
    );
  }
}
import { NextResponse, NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(req: NextRequest) {
  const seasonParam = req.nextUrl.searchParams.get("season");
  const season = seasonParam ? parseInt(seasonParam) : undefined;

  try {
    const stages = await prisma.match.findMany({
      where: season ? { season } : {},
      select: { stage: true },
      distinct: ["stage"],
    });

    const result = stages
      .map((s) => s.stage)
      .filter((s): s is string => s !== null);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Error fetching stages", error);
    return NextResponse.json(
      { error: "Unable to fetch stages" },
      { status: 500 }
    );
  }
}
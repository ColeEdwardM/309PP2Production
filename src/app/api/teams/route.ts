import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function seedTeamsFromApi() {
  const res = await fetch(
    "https://api.football-data.org/v4/competitions/PL/standings",
    { headers: { "X-Auth-Token": process.env.FOOTBALL_DATA_API_KEY! } }
  );
  if (!res.ok) return;
  const data = await res.json();
  const table = data?.standings?.find((s: { type: string }) => s.type === "TOTAL")?.table;
  if (!Array.isArray(table)) return;

  for (const entry of table) {
    const { name, shortName, tla, crest } = entry.team;
    await prisma.team.upsert({
      where: { code: tla },
      update: { name, nickname: shortName, crest },
      create: { name, nickname: shortName, code: tla, crest },
    });
  }
}

export async function GET() {
  try {
    let teams = await prisma.team.findMany({ orderBy: { name: "asc" } });

    if (teams.length === 0) {
      await seedTeamsFromApi();
      teams = await prisma.team.findMany({ orderBy: { name: "asc" } });
    }

    return NextResponse.json(teams, { status: 200 });
  } catch (error) {
    console.error("Error fetching teams:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

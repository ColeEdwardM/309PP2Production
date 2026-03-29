import { NextResponse, NextRequest } from "next/server";
import { PrismaClient, Match, Team } from "@prisma/client";
import { currentSeason, seasonInRange, updateMatches } from '@/services/matches';
import * as t from 'io-ts';
import decode from '@/lib/decode';


const prisma = new PrismaClient();


interface MatchExtended extends Match {
  homeTeam: Team;
  awayTeam: Team;
  threads: any[];
}

function cleanMatch(match: MatchExtended) {
  return {
    ...match,
    threads: match.threads ?? [],
    startTime: match.startTime ? new Date(match.startTime).toISOString() : null,
    endTime: match.endTime ? new Date(match.endTime).toISOString() : null,
  };
}

/**
 * By default, get the 10 most recent upcoming and played matches.
 */
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const stage = searchParams.get("stage");
  const seasonString = searchParams.get('season');
  const matchdayString = searchParams.get('matchday');
  const now = new Date();


  if (stage !== null) {
    try {
      const matches = await prisma.match.findMany({
        where: { stage },
        include: { homeTeam: true, awayTeam: true, threads: true },
      });

      return NextResponse.json(matches.map(cleanMatch), { status: 200 });
    } catch (error) {
      console.error("Error fetching stage matches", error);
      return NextResponse.json(
        { error: "Unable to fetch matches" },
        { status: 500 }
      );
    }
  }

  // return matches for a specific matchday
  if (matchdayString !== null) {
    // validate season and matchday
    const season = seasonString === null ? currentSeason() : parseInt(seasonString);
    if (isNaN(season) || !seasonInRange(season))
      return NextResponse.json({ error: "Invalid season" }, { status: 400 });

    const matchday = parseInt(matchdayString);
    const maxMatchday = season <= 1994 ? 42 : 38;
    if (isNaN(matchday) || matchday < 1 || matchday > maxMatchday)
      return NextResponse.json({ error: "Invalid matchday" }, { status: 400 });

    try {
      await updateMatches(season);
      const matches = await prisma.match.findMany({
        where: { season, matchday },
        include: { homeTeam: true, awayTeam: true, threads: true },
      });
      const response = matches.map(cleanMatch);
      // const test = await prisma.match.findFirst({
      //   select: {
      //     _count: { select: { threads: true } }
      //   }
      // });
      // console.log(`DEBUGGING: thread count: ${test?._count.threads}`);
      return NextResponse.json(response, { status: 200 });
    } catch (error) {
      console.error("Error fetching matches", error);
      return NextResponse.json(
        { error: "Unable to fetch match" },
        { status: 500 }
      );
    }
  }

  // get recent and upcoming matches by default
  try {
    await updateMatches(currentSeason());
    const time = new Date(now.getTime() - 120 * 60 * 1000);
    // 10 most recent matches
    const recent = await prisma.match.findMany({
      where: { startTime: { lte: time } },
      orderBy: { startTime: 'desc' },
      take: 10,
      include: { homeTeam: true, awayTeam: true, threads: true },
    });
    // 10 soonest matches
    const upcoming = await prisma.match.findMany({
      where: { startTime: { gte: time } },
      orderBy: { startTime: 'asc' },
      take: 10,
      include: { homeTeam: true, awayTeam: true, threads: true },
    });

    const response = {
      recent: recent.map(cleanMatch),
      upcoming: upcoming.map(cleanMatch),
    };
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("Error fetching matches", error);
    return NextResponse.json(
      { error: "Unable to fetch match" },
      { status: 500 }
    );
  }

}

import { PrismaClient, Match, Team } from '@prisma/client';
import Redis from 'ioredis';
import axios from 'axios';
import * as t from 'io-ts';
import decode from '@/lib/decode';
import getOrCreateTeam from '@/lib/getOrCreateTeam';
import { createMatchThread } from '@/lib/matchThread.ts';


const prisma = new PrismaClient();
// if (!process.env.REDIS_URL)
//   throw new Error("REDIS_URL is not defined in the environment");
// const redis = new Redis(process.env.REDIS_URL);


const APITeam = t.type({
  name: t.string,
  shortName: t.string,
  tla: t.string,
  crest: t.string,
})

const APIMatches = t.type({
  filters: t.type({
    season: t.union([t.string, t.number]),
  }),
  matches: t.array(t.type({
    utcDate: t.string,
    matchday: t.number,
    homeTeam: APITeam,
    awayTeam: APITeam,
    score: t.type({
      winner: t.union([
        t.literal('HOME_TEAM'),
        t.literal('AWAY_TEAM'),
        t.literal('DRAW'),
        t.null]
      ),
      fullTime: t.type({
        home: t.union([t.number, t.null]),
        away: t.union([t.number, t.null]),
      }),
      halfTime: t.type({
        home: t.union([t.number, t.null]),
        away: t.union([t.number, t.null]),
      }),
    }),
  })),
})


const REFRESH_AFTER = 1000 * 60 * 60; // refresh matches for the current season every hour
let LAST_REQUEST_TIME: Date = new Date(0);


export function currentSeason(): number {
  const now = new Date();
  return now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}

export function seasonInRange(season: number): boolean {
  return 1992 <= season && season <= currentSeason();
}

async function findTeamId(
  {
    name,
    shortName: nickname,
    tla: code,
    crest
  }: t.TypeOf<typeof APITeam>,
): Promise<number> {
  const prismaTeam = await getOrCreateTeam(name, nickname, code, crest);
  return prismaTeam.id;
}

async function createMatchesAndThreads(season: number): Promise<void> {
  const res = await axios.get(
    'https://api.football-data.org/v4/competitions/PL/matches',
    {
      params: { season },
      headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY },
    },
  );
  const decoded = decode(res.data, APIMatches);

  for (const [index, match] of decoded.matches.entries()) {
    const { matchday, homeTeam, awayTeam, score } = match;
    const homeTeamId = await findTeamId(homeTeam);
    const awayTeamId = await findTeamId(awayTeam);
    const winner = score.winner === 'HOME_TEAM' ? (
      homeTeamId
    ) : score.winner === 'AWAY_TEAM' ? (
      awayTeamId
    ) : null;
    const homeGoals = score.fullTime.home !== null ? score.fullTime.home : null;
    const awayGoals = score.fullTime.away !== null ? score.fullTime.away : null;
    const startTime = new Date(match.utcDate);
    const venue = '';
    const stage = null;

    try {
      const existingMatch = await prisma.match.findFirst({
        where: { season, matchday, homeTeamId, awayTeamId },
      });

      if (!existingMatch) {
        // create new match
        const createdMatch = await prisma.match.create({
          data: {
            season,
            matchday,
            homeTeamId,
            awayTeamId,
            winner,
            homeGoals,
            awayGoals,
            startTime,
            venue,
            stage,
          }
        });
        await createMatchThread(createdMatch.id);
      } else {
        // update existing match
        await prisma.match.update({
          where: { id: existingMatch.id },
          data: { stage, venue, startTime, homeGoals, awayGoals, winner },
        });
      }
    } catch (err) {
      console.error(`Prisma error creating match ${index}`, err);
    }
  };
}

export async function updateMatches(season: number): Promise<void> {
  if (!seasonInRange(season))
    return;
  try {
    // redis TODO: check redis cache if season exists
    const existingMatch = await prisma.match.findFirst({
      where: { season },
      select: { id: true },
    });
    const needNewData = (
      existingMatch === null || (
        season === currentSeason() // only refresh current season
        && new Date().getTime() - LAST_REQUEST_TIME.getTime() < REFRESH_AFTER
      )
    );
    if (!needNewData)
      return;

    await createMatchesAndThreads(season);
  } catch (err) {
    console.error(`Error updating season ${season} matches`, err);
  }
}

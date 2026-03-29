import { Team } from '@prisma/client';
import axios from 'axios';
import * as t from 'io-ts';
import decode from '@/lib/decode';
import getOrCreateTeam from '@/lib/getOrCreateTeam';


const APIStandings = t.type({
  filters: t.type({
    season: t.string,
  }),
  standings: t.array(t.type({
    type: t.union([t.literal('HOME'), t.literal('TOTAL'), t.literal('AWAY')]),
    table: t.array(t.type({
      position: t.number,
      team: t.type({
        name: t.string,
        shortName: t.string,
        tla: t.string,
        crest: t.string,
      }),
      playedGames: t.number,
      won: t.number,
      draw: t.number,
      lost: t.number,
      points: t.number,
      goalsFor: t.number,
      goalsAgainst: t.number,
    })),
  })),
});

export interface Standing {
  position: number,
  team: Team,
  playedGames: number,
  won: number,
  draw: number,
  lost: number,
  goalsFor: number,
  goalsAgainst: number,
}


const REFRESH_AFTER = 1000 * 60 * 60; // refresh standings every hour
let LAST_REQUEST_DATA: Standing[] = [];
let LAST_REQUEST_TIME: Date = new Date(0);


export async function getStandings(): Promise<Standing[]> {
  // no updates needed
  if (new Date().getTime() - LAST_REQUEST_TIME.getTime() < REFRESH_AFTER)
    return LAST_REQUEST_DATA;

  // make API call for standings table and decode
  const res = await axios.get(
    'https://api.football-data.org/v4/competitions/PL/standings',
    {
      headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY }
    }
  );
  const decoded = decode(res.data, APIStandings);

  // data may also include 'HOME' and 'AWAY' standings tables
  // only want the 'TOTAL' standings
  const totalStandingsTable = decoded.standings.find(x => x.type === 'TOTAL');
  if (totalStandingsTable === undefined)
    throw new Error('ERROR: total standings table is missing');

  // make sure to use teams from the Prisma database
  const newData: Standing[] = [];
  for (const entry of totalStandingsTable.table) {
    const { name, shortName: nickname, tla: code, crest } = entry.team;
    const team = await getOrCreateTeam(name, nickname, code, crest);
    newData.push({ ...entry, team })
  }

  LAST_REQUEST_TIME = new Date();
  return LAST_REQUEST_DATA = newData;
}

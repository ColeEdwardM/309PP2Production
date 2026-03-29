import { PrismaClient, Team } from "@prisma/client";


const prisma = new PrismaClient();


export default async function getOrCreateTeam(
  name: string,
  nickname: string | null,
  code: string,
  crest: string,
): Promise<Team> {
  // check if team already exists
  const existingTeam = await prisma.team.findFirst({
    where: { OR: [{ name }, { nickname }, { code }] }
  });
  if (existingTeam)
    return existingTeam;

  // team does not exist, so create it
  const newTeam = await prisma.team.create({
    data: {
      name,
      nickname,
      code,
      crest,
    }
  });
  return newTeam;
}
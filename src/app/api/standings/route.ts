import { NextResponse } from "next/server";
import { getStandings } from '@/services/standings';


export async function GET(req: Request) {
  try {
    const res = await getStandings();
    return NextResponse.json(res);
  } catch (error) {
    console.error("Error fetching standings:", error);

    return NextResponse.json(
      { error: "Unable to fetch standings" },
      { status: 500 }
    );
  }
}

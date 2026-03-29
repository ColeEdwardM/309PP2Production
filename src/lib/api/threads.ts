export interface Thread {
  id: number;
  title: string;
  createdAt: string;

  opensAt: string | null;
  closesAt: string | null;

  homeSentiment: number | null;
  homePosts: number | null;
  awaySentiment: number | null;
  awayPosts: number | null;
  totalSentiment?: number | null;

  isHidden: boolean;

  author: {
    id: number;
    username: string;
  };

  team: {
    id: number;
    name: string;
  } | null;

  match: {
    id: number;
    homeTeam: string;
    awayTeam: string;
    startTime: string;
  } | null;

  tags: {
    id: number;
    name: string;
  }[];
}

export async function fetchThreads(params: {
  page: number;
  title?: string;
  authorId?: number;
  tag?: string;
  teamId?: number;
}): Promise<{
  threads: Thread[];
  totalPages: number;
  page: number;
}> {
  const query = new URLSearchParams();

  query.set("page", String(params.page));

  if (params.title) query.set("title", params.title);
  if (params.authorId !== undefined && params.authorId !== null) {
    query.set("authorId", String(params.authorId));
  }
  if (params.tag) query.set("tag", params.tag);
  if (params.teamId !== undefined && params.teamId !== null) {
    query.set("teamId", String(params.teamId));
  }

  const res = await fetch(`/api/threads?${query.toString()}`);

  if (!res.ok) {
    throw new Error("Failed to fetch threads");
  }

  const data = await res.json();

  return data;
}

export async function fetchThreadById(id: string) {
  const res = await fetch(`/api/threads/${id}`);

  if (!res.ok) {
    throw new Error("Failed to fetch thread");
  }

  return res.json();
}

export async function editThread(threadId: number, title: string) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/threads/${threadId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : "",
    },
    body: JSON.stringify({ title }),
  });

  let message = "Failed to edit thread";

  if (!res.ok) {
    try {
      const data = await res.json();
      message = data?.error || message;
    } catch {
      const text = await res.text();
      message = text || message;
    }

    throw new Error(message);
  }

  return res.json();
}

export async function createThread(data: {
  title: string;
  content: string;
  tags?: string[];
  teamId?: number | null;
  matchId?: number | null;
}) {
  const token = localStorage.getItem("token");

  const res = await fetch("/api/threads", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : "",
    },
    body: JSON.stringify(data),
  });

  let message = "Failed to create thread";

  if (!res.ok) {
    try {
      const json = await res.json();
      message = json?.error || message;
    } catch {
      const text = await res.text();
      message = text || message;
    }

    throw new Error(message);
  }

  return res.json();
}

export async function deleteThread(threadId: number) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/threads/${threadId}/hard`, {
    method: "DELETE",
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.error || "Failed to delete thread");
  }

  return res.json();
}
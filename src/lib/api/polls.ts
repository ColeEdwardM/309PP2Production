export type PollResults = {
  id: number;
  question: string;
  deadline: string;
  isClosed: boolean;
  options: {
    id: number;
    text: string;
    voteCount: number;
  }[];
  userSelectedOptionId: number | null;
};

export async function fetchPollResults(pollId: number): Promise<PollResults> {
  const res = await fetch(`/api/polls/${pollId}/results`);

  if (!res.ok) {
    throw new Error("Failed to fetch poll results");
  }

  return res.json();
}

export async function deletePoll(pollId: number) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/polls/${pollId}/hard`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to delete poll");
  }

  return data;
}

export async function editPoll(
  pollId: number,
  data: { question?: string; deadline?: string }
) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/polls/${pollId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const resData = await res.json();

  if (!res.ok) {
    throw new Error(resData.error || "Failed to edit poll");
  }

  return resData;
}

export async function createPoll(
  postId: number,
  data: {
    question: string;
    options: string[];
    deadline: string;
  }
) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/threads/${postId}/polls`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const resData = await res.json();

  if (!res.ok) {
    throw new Error(resData.error || "Failed to create poll");
  }

  return resData;
}
import { getToken } from "./authToken";

export async function createPost(
  threadId: number,
  content: string,
  parentId?: number | null
) {
  const token = getToken();

  const res = await fetch(`/api/threads/${threadId}/posts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : "",
    },
    body: JSON.stringify({
      content,
      parentId: parentId ?? null,
    }),
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    return {
      ok: false,
      error: payload?.error || "Failed to create post",
      status: res.status,
    };
  }

  return {
    ok: true,
    data: payload,
  };
}

export async function fetchReplies(postId: number) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/posts/${postId}/replies`, {
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
    },
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || "Failed to fetch replies");
  }

  return res.json();
}

export async function deletePost(postId: number) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/posts/${postId}/hard`, {
    method: "DELETE",
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
    },
  });

  let message = "Failed to delete post";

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

export async function editPost(postId: number, content: string) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/posts/${postId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : "",
    },
    body: JSON.stringify({ content }),
  });

  let message = "Failed to edit post";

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

export async function fetchPostVersions(postId: number) {
  const res = await fetch(`/api/posts/${postId}/versions`);

  let message = "Failed to fetch versions";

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
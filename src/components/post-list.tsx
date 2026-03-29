import PostItem from "./post-item";

export default function PostList({ posts, threadId }: { posts?: any[]; threadId?: number }) {
  if (!posts || posts.length === 0) {
    return (
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl px-6 py-10 text-center">
        <p className="text-3xl mb-3">💬</p>
        <p className="text-sm text-[var(--muted-foreground)]">No posts yet. Be the first to comment!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {posts.map((post: any) => (
        <PostItem key={post.id} post={post} />
      ))}
    </div>
  );
}

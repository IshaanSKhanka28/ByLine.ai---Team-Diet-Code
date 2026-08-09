import PostCard from "./PostCard";
import { mockPosts } from "../data/mockPosts";

export default function Feed({ posts = mockPosts }) {
  // Defensive sort — mock data is already newest-first, but the real API
  // is the source of truth later, so don't assume order, enforce it.
  const sorted = [...posts].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  return (
    <div className="flex flex-col gap-3">
      {sorted.map((post, index) => (
        <PostCard key={post.id} post={post} index={index} total={sorted.length} />
      ))}
    </div>
  );
}

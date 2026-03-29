import ThreadDetail from "@/components/thread-detail";

export default async function ThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div>
      <ThreadDetail id={id} />
      
    </div>
  );
}
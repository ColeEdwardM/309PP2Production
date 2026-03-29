import CreateThreadForm from "@/components/create-thread-form";

export default function CreateThreadPage() {
  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Create Thread</h1>
      <CreateThreadForm />
    </div>
  );
}
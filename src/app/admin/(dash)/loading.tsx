import { Spinner } from "@/components/ui";

export default function Loading() {
  return <div role="status" className="flex items-center justify-center gap-3 py-32 text-quiet"><Spinner className="size-6" />Loading</div>;
}

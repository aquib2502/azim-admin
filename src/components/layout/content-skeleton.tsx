import { Skeleton } from "@/components/ui/skeleton";

/** The content area while the session or a screen's first data loads. */
export function ContentSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-5">
      <Skeleton className="h-7 w-40" />
      <div className="overflow-hidden rounded-lg border">
        <div className="h-9 border-b bg-muted/60" />
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex h-11 items-center gap-4 border-b px-4 last:border-0">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="ml-auto h-3.5 w-12" />
          </div>
        ))}
      </div>
    </div>
  );
}

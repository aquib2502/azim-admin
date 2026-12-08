import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { PanelShell } from "@/components/layout/panel-shell";

/** Every screen except /login. The screens themselves are client components fed by RTK Query. */
export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PanelFallback />}>
      <PanelFrame>{children}</PanelFrame>
    </Suspense>
  );
}

async function PanelFrame({ children }: { children: ReactNode }) {
  const sidebarState = (await cookies()).get("sidebar_state")?.value;
  return <PanelShell defaultOpen={sidebarState !== "false"}>{children}</PanelShell>;
}

function PanelFallback() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-60 shrink-0 border-r bg-sidebar md:block" />
      <div className="flex-1">
        <div className="h-14 border-b md:h-12" />
        <div className="mx-auto w-full max-w-[1400px] px-4 py-5 md:px-6 md:py-6">
          <ContentSkeleton />
        </div>
      </div>
    </div>
  );
}

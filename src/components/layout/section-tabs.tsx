"use client";

import { usePathname } from "next/navigation";
import { cn } from "cn";
import { GuardedLink } from "./leave-guard";
import { NAV } from "./nav";

/** The tabs of the section this list screen belongs to. Editing screens have their own back link. */
export function SectionTabs() {
  const pathname = usePathname();
  const section = NAV.find((item) => item.tabs?.some((tab) => tab.href === pathname));
  if (!section?.tabs) return null;
  return (
    <nav aria-label={section.title} className="mb-5 flex gap-1 overflow-x-auto border-b">
      {section.tabs.map((tab) => {
        const current = tab.href === pathname;
        return (
          <GuardedLink
            key={tab.href}
            href={tab.href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "-mb-px flex h-11 shrink-0 items-center border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
              current && "border-primary text-foreground",
            )}
          >
            {tab.title}
          </GuardedLink>
        );
      })}
    </nav>
  );
}

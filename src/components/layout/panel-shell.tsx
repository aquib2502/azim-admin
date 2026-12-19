"use client";

import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { AuthGate } from "./auth-gate";
import { LeaveGuardProvider } from "./leave-guard";
import { ReauthDialog } from "./reauth-dialog";
import { SectionTabs } from "./section-tabs";
import { Wordmark } from "./wordmark";

/**
 * Sidebar, top bar and content column for every panel screen. The sidebar's open state lives in
 * the `sidebar_state` cookie (never localStorage); the server reads it for `defaultOpen`.
 * LeaveGuardProvider lets a screen with unsaved changes ask before the admin leaves it.
 */
export function PanelShell({ defaultOpen, children }: { defaultOpen: boolean; children: ReactNode }) {
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <LeaveGuardProvider>
        <AppSidebar />
        {/* min-w-0: a wide table scrolls inside its frame instead of widening the page. */}
        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 md:h-12 md:px-4">
            <SidebarTrigger className="size-10 md:size-8" />
            <Wordmark className="md:hidden" />
          </header>
          <div className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 md:px-6 md:py-6">
            <AuthGate>
              <SectionTabs />
              {children}
            </AuthGate>
          </div>
          <ReauthDialog />
        </SidebarInset>
      </LeaveGuardProvider>
    </SidebarProvider>
  );
}

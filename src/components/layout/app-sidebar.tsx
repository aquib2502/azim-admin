"use client";

import { LogOutIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useLogout } from "@/features/auth/use-logout";
import { useAppSelector } from "@/store";
import { GuardedLink, useLeaveGuard } from "./leave-guard";
import { NAV, inSection } from "./nav";
import { Wordmark } from "./wordmark";

export function AppSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const email = useAppSelector((state) => state.auth.user?.email);
  const { logout, isLoggingOut } = useLogout();
  const { requestLeave } = useLeaveGuard();

  return (
    <Sidebar>
      <SidebarHeader className="h-14 justify-center md:h-12 border-b border-sidebar-border px-4">
        <Wordmark />
      </SidebarHeader>
      <SidebarContent className="gap-0 py-2">
        <SidebarGroup className="py-1">
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {NAV.map((item) => {
                const active = inSection(item, pathname);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      className="h-auto min-h-12 items-start gap-3 py-2 text-sidebar-foreground/80 data-active:text-sidebar-foreground [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:text-muted-foreground data-active:[&_svg]:text-sidebar-foreground"
                    >
                      <GuardedLink href={item.href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}>
                        <item.icon aria-hidden />
                        <span className="flex min-w-0 flex-col">
                          <span className="text-sm font-medium">{item.title}</span>
                          <span className="truncate text-xs font-normal text-muted-foreground">{item.hint}</span>
                        </span>
                      </GuardedLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <p className="truncate px-2 pt-1 pb-2 text-xs text-muted-foreground" title={email}>
              {email ?? " "}
            </p>
            <SidebarMenuButton
              onClick={() => requestLeave(() => void logout())}
              disabled={isLoggingOut}
              className="h-10 text-sidebar-foreground/80 md:h-8 [&_svg]:text-muted-foreground"
            >
              <LogOutIcon aria-hidden />
              <span>Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

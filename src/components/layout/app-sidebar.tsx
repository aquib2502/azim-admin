"use client";

import { LogOutIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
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
import { NAV, isActive } from "./nav";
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
        {NAV.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="h-7 text-muted-foreground">{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href, pathname);
                  return (
                    <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      className="h-10 text-sidebar-foreground/80 md:h-8 data-active:text-sidebar-foreground [&_svg]:text-muted-foreground data-active:[&_svg]:text-sidebar-foreground"
                    >
                      <GuardedLink href={item.href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}>
                        <item.icon aria-hidden />
                        <span>{item.title}</span>
                      </GuardedLink>
                    </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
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

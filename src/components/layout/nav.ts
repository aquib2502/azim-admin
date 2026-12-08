import {
  BookOpenTextIcon,
  BoxesIcon,
  ChartLineIcon,
  FileTextIcon,
  FolderTreeIcon,
  HouseIcon,
  ImagesIcon,
  LayoutDashboardIcon,
  PackageIcon,
  PaletteIcon,
  SettingsIcon,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { title: string; href: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavItem[] };

/** The panel's screens, in sidebar order. Add a screen here when its route exists. */
export const NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", href: "/", icon: LayoutDashboardIcon },
      { title: "Analytics", href: "/analytics", icon: ChartLineIcon },
    ],
  },
  {
    label: "Stock",
    items: [
      { title: "Inventory", href: "/inventory", icon: BoxesIcon },
      { title: "Ledger", href: "/ledger", icon: BookOpenTextIcon },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { title: "Products", href: "/products", icon: PackageIcon },
      { title: "Categories", href: "/categories", icon: FolderTreeIcon },
      { title: "Colours", href: "/colours", icon: PaletteIcon },
      { title: "Media", href: "/media", icon: ImagesIcon },
    ],
  },
  {
    label: "Website",
    items: [
      { title: "Home page", href: "/home", icon: HouseIcon },
      { title: "Pages", href: "/pages", icon: FileTextIcon },
      { title: "Settings", href: "/settings", icon: SettingsIcon },
    ],
  },
];

/** "/" matches only itself; other items match their own path and anything below it. */
export function isActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

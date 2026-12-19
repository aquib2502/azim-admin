import {
  BoxesIcon,
  ChartColumnIcon,
  HouseIcon,
  PackageIcon,
  SettingsIcon,
  StoreIcon,
  type LucideIcon,
} from "lucide-react";

export type NavTab = { title: string; href: string };
export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** A few plain words under the title, saying what the screen is for. */
  hint: string;
  /** Screens that belong together, shown as tabs across the top of each. */
  tabs?: NavTab[];
};

/** The panel's screens, in sidebar order. Add a screen here when its route exists. */
export const NAV: NavItem[] = [
  { title: "Today", href: "/", icon: HouseIcon, hint: "What you have right now" },
  {
    title: "Products",
    href: "/products",
    icon: PackageIcon,
    hint: "Things you sell",
    tabs: [
      { title: "All products", href: "/products" },
      { title: "Categories", href: "/categories" },
      { title: "Colours", href: "/colours" },
      { title: "Photos", href: "/media" },
    ],
  },
  {
    title: "Stock",
    href: "/inventory",
    icon: BoxesIcon,
    hint: "Add or take out items",
    tabs: [
      { title: "Current stock", href: "/inventory" },
      { title: "History", href: "/ledger" },
    ],
  },
  { title: "Reports", href: "/analytics", icon: ChartColumnIcon, hint: "What came in and went out" },
  {
    title: "My website",
    href: "/home",
    icon: StoreIcon,
    hint: "What customers see",
    tabs: [
      { title: "Home page", href: "/home" },
      { title: "Information pages", href: "/pages" },
    ],
  },
  { title: "Settings", href: "/settings", icon: SettingsIcon, hint: "Shop details and password" },
];

/** "/" matches only itself; other items match their own path and anything below it. */
export function isActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Whether the screen at `pathname` belongs to this sidebar item. */
export const inSection = (item: NavItem, pathname: string) =>
  [item.href, ...(item.tabs?.map((tab) => tab.href) ?? [])].some((href) => isActive(href, pathname));

import {
  ArrowLeftRight, BarChart3, CalendarDays, CalendarRange, LayoutDashboard, MinusCircle, PlusCircle,
  Repeat, Settings, Tags, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/income/new", label: "Add Income", icon: PlusCircle },
  { href: "/expense/new", label: "Add Expense", icon: MinusCircle },
  { href: "/reports/monthly", label: "Monthly Reports", icon: CalendarDays },
  { href: "/reports/weekly", label: "Weekly Reports", icon: CalendarRange },
  { href: "/statistics", label: "Statistics", icon: BarChart3 },
  { href: "/recurring", label: "Recurring", icon: Repeat },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

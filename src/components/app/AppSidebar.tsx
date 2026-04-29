import { Link, useRouterState } from "@tanstack/react-router";
import {
  Camera,
  ListChecks,
  Calendar,
  Trophy,
  Sparkles,
  LayoutDashboard,
  ClipboardList,
  Map as MapIcon,
  Users2,
  Truck,
  BarChart3,
  Settings,
  ShieldCheck,
  Wrench,
} from "lucide-react";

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
  useSidebar,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/site/Logo";
import { useAuth, type AppRole } from "@/lib/auth-context";
import { Badge } from "@/components/ui/badge";

type NavItem = { title: string; url: string; icon: React.ComponentType<{ className?: string }> };
type NavGroup = { label: string; items: NavItem[] };

const CITIZEN_NAV: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
      { title: "Report waste", url: "/report", icon: Camera },
      { title: "My reports", url: "/my-reports", icon: ListChecks },
    ],
  },
  {
    label: "Community",
    items: [
      { title: "Pickup schedule", url: "/schedule", icon: Calendar },
      { title: "Leaderboard", url: "/leaderboard", icon: Trophy },
      { title: "Eco tips", url: "/eco-tips", icon: Sparkles },
    ],
  },
];

const ADMIN_NAV: NavGroup[] = [
  {
    label: "Operations",
    items: [
      { title: "Dashboard", url: "/admin/dashboard", icon: LayoutDashboard },
      { title: "Reports", url: "/admin/reports", icon: ClipboardList },
      { title: "Live map", url: "/admin/live-map", icon: MapIcon },
    ],
  },
  {
    label: "Manage",
    items: [
      { title: "Crews", url: "/admin/crew", icon: Users2 },
      { title: "User roles", url: "/admin/users", icon: ShieldCheck },
      { title: "Fleet", url: "/admin/fleet", icon: Truck },
    ],
  },
  {
    label: "Insights",
    items: [
      { title: "Analytics", url: "/admin/analytics", icon: BarChart3 },
      { title: "Settings", url: "/admin/settings", icon: Settings },
    ],
  },
];

const WORKER_NAV: NavGroup[] = [
  {
    label: "Field",
    items: [
      { title: "My jobs", url: "/worker/dashboard", icon: Wrench },
    ],
  },
];

export function AppSidebar({ role }: { role: AppRole }) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { profile } = useAuth();
  const currentPath = useRouterState({
    select: (router) => router.location.pathname,
  });

  const groups = role === "admin" ? ADMIN_NAV : role === "worker" ? WORKER_NAV : CITIZEN_NAV;

  const isActive = (url: string) =>
    currentPath === url || currentPath.startsWith(url + "/");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-1 py-1.5 group-data-[collapsible=icon]:justify-center">
          {collapsed ? (
            <div className="w-8 h-8 rounded-lg bg-[image:var(--gradient-hero)] flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-sm">C</span>
            </div>
          ) : (
            <Logo />
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.url)}
                      tooltip={item.title}
                    >
                      <Link to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        {profile && !collapsed ? (
          <div className="px-2 py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{profile.name || "User"}</div>
                <div className="text-[11px] text-muted-foreground truncate">{profile.email}</div>
              </div>
              <Badge variant="secondary" className="capitalize text-[10px]">{role}</Badge>
            </div>
          </div>
        ) : null}
      </SidebarFooter>
    </Sidebar>
  );
}
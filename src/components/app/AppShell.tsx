import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { LogOut, User as UserIcon } from "lucide-react";

import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth, type AppRole } from "@/lib/auth-context";
import { AppSidebar } from "./AppSidebar";

interface AppShellProps {
  role: AppRole;
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

function initials(name?: string | null, email?: string | null) {
  const source = (name && name.trim()) || (email ? email.split("@")[0] : "U");
  return source
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function AppShell({ role, title, description, actions, children }: AppShellProps) {
  const { profile, signOut } = useAuth();
  const homeDest =
    role === "admin" ? "/admin/dashboard" : role === "worker" ? "/worker/dashboard" : "/dashboard";

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar role={role} />

        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 h-14 flex items-center gap-3 border-b border-border bg-background/80 backdrop-blur px-3 sm:px-5">
            <SidebarTrigger />
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <Badge variant="outline" className="capitalize">{role}</Badge>
              {title ? (
                <span className="text-sm font-medium text-foreground/80 truncate">{title}</span>
              ) : null}
            </div>
            <div className="ml-auto flex items-center gap-2">
              {actions}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 px-2">
                    <Avatar className="h-7 w-7">
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                        {initials(profile?.name, profile?.email)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden sm:inline text-sm font-medium max-w-[140px] truncate">
                      {profile?.name || profile?.email || "Account"}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="flex flex-col">
                    <span className="truncate">{profile?.name || "User"}</span>
                    <span className="text-xs font-normal text-muted-foreground truncate">
                      {profile?.email}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to={homeDest} className="cursor-pointer">
                      <UserIcon className="mr-2 h-4 w-4" /> My workspace
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => void signOut()} className="text-destructive focus:text-destructive cursor-pointer">
                    <LogOut className="mr-2 h-4 w-4" /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="flex-1 min-w-0">
            <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
              {(title || description) && (
                <div className="mb-6 sm:mb-8">
                  {title ? (
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                      {title}
                    </h1>
                  ) : null}
                  {description ? (
                    <p className="text-muted-foreground mt-1.5 text-sm sm:text-base">{description}</p>
                  ) : null}
                </div>
              )}
              {children}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
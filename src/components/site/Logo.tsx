import { Leaf } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link to="/" className={`flex items-center gap-2 group ${className}`}>
      <div className="w-9 h-9 rounded-lg bg-[image:var(--gradient-hero)] flex items-center justify-center shadow-[var(--shadow-soft)] group-hover:scale-105 transition-transform">
        <Leaf className="w-5 h-5 text-primary-foreground" />
      </div>
      <div className="flex flex-col leading-none">
        <span className="font-display font-bold text-lg tracking-tight">CleanCity</span>
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground -mt-0.5">AI</span>
      </div>
    </Link>
  );
}
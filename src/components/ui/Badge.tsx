import { cn } from "@/lib/utils";

type BadgeVariant =
  | "hot" | "warm" | "cold"
  | "new" | "contacted" | "qualified"
  | "proposal" | "negotiation" | "won" | "lost"
  | "low" | "medium" | "high" | "urgent"
  | "default" | "success" | "warning" | "error";

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  hot:         "bg-red-50 text-red-600 border border-red-100",
  warm:        "bg-amber-50 text-amber-600 border border-amber-100",
  cold:        "bg-slate-50 text-slate-500 border border-slate-200",
  new:         "bg-blue-50 text-blue-600 border border-blue-100",
  contacted:   "bg-yellow-50 text-yellow-600 border border-yellow-100",
  qualified:   "bg-purple-50 text-purple-600 border border-purple-100",
  proposal:    "bg-orange-50 text-orange-600 border border-orange-100",
  negotiation: "bg-pink-50 text-pink-600 border border-pink-100",
  won:         "bg-green-50 text-green-600 border border-green-100",
  lost:        "bg-red-50 text-red-500 border border-red-100",
  low:         "bg-slate-50 text-slate-500 border border-slate-200",
  medium:      "bg-blue-50 text-blue-600 border border-blue-100",
  high:        "bg-orange-50 text-orange-600 border border-orange-100",
  urgent:      "bg-red-50 text-red-600 border border-red-100",
  default:     "bg-slate-100 text-slate-600 border border-slate-200",
  success:     "bg-green-50 text-green-600 border border-green-100",
  warning:     "bg-yellow-50 text-yellow-600 border border-yellow-100",
  error:       "bg-red-50 text-red-600 border border-red-100",
};

const dotColors: Record<BadgeVariant, string> = {
  hot:         "bg-red-500",
  warm:        "bg-amber-500",
  cold:        "bg-slate-400",
  new:         "bg-blue-500",
  contacted:   "bg-yellow-500",
  qualified:   "bg-purple-500",
  proposal:    "bg-orange-500",
  negotiation: "bg-pink-500",
  won:         "bg-green-500",
  lost:        "bg-red-500",
  low:         "bg-slate-400",
  medium:      "bg-blue-500",
  high:        "bg-orange-500",
  urgent:      "bg-red-500",
  default:     "bg-slate-400",
  success:     "bg-green-500",
  warning:     "bg-yellow-500",
  error:       "bg-red-500",
};

export function Badge({ variant = "default", children, dot, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium",
        variantStyles[variant],
        className
      )}
    >
      {dot && (
        <span className={cn("w-1.5 h-1.5 rounded-full", dotColors[variant])} />
      )}
      {children}
    </span>
  );
}
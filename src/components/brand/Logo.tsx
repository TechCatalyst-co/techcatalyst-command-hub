import logoSrc from "@/assets/logo.png";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showWordmark?: boolean;
}

export function Logo({ className, showWordmark = true }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="relative size-9 rounded-xl bg-gradient-to-br from-glow/30 to-current/40 p-1.5 ring-1 ring-glow/30 shadow-[0_0_20px_-4px_oklch(0.82_0.15_210/0.5)]">
        <img src={logoSrc} alt="TechCatalyst" className="size-full object-contain" />
      </div>
      {showWordmark && (
        <div className="flex flex-col leading-tight">
          <span className="text-[10px] font-mono text-glow uppercase tracking-[0.18em]">
            TechCatalyst
          </span>
          <span className="text-sm font-semibold text-foreground tracking-tight">
            Command Hub
          </span>
        </div>
      )}
    </div>
  );
}

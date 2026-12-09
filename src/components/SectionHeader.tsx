import * as React from "react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  badge?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
}

export function SectionHeader({
  badge,
  title,
  description,
  action,
  align = "left",
  className,
}: SectionHeaderProps) {
  const isCenter = align === "center";

  return (
    <div
      className={cn(
        "flex flex-col gap-4 mb-10 md:mb-12",
        isCenter
          ? "items-center text-center max-w-3xl mx-auto"
          : "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={cn("space-y-3", isCenter ? "max-w-2xl" : "max-w-3xl")}>
        {badge && <div className="flex items-center gap-2">{badge}</div>}
        <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-primary leading-tight">
          {title}
        </h2>
        {description && (
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed font-normal">
            {description}
          </p>
        )}
      </div>

      {action && <div className={cn("shrink-0", isCenter ? "mt-2" : "mt-4 md:mt-0")}>{action}</div>}
    </div>
  );
}

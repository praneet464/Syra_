import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 h-6 px-2.5 text-xs font-semibold rounded-full border whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        primary: "bg-primary/10 text-primary border-primary/25",
        accent: "bg-accent/15 text-accent border-accent/30 font-bold",
        secondary: "bg-secondary text-secondary-foreground border-border",
        neutral: "bg-muted/80 text-foreground border-border",
        muted: "bg-muted/60 text-muted-foreground border-border/80",
        warning: "bg-warning/15 text-warning border-warning/30",
        critical: "bg-destructive/15 text-destructive border-destructive/30",
        success: "bg-success/15 text-success border-success/30",
        outline: "border-border text-foreground bg-transparent",
      },
    },
    defaultVariants: {
      variant: "primary",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };

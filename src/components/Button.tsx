import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98] select-none disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground shadow-xs hover:bg-primary-hover hover:-translate-y-0.5 hover:shadow-md active:translate-y-0",
        accent:
          "bg-accent text-accent-foreground shadow-xs hover:bg-accent-hover hover:-translate-y-0.5 hover:shadow-md active:translate-y-0",
        cta: "bg-accent text-accent-foreground shadow-xs hover:bg-accent-hover hover:-translate-y-0.5 hover:shadow-md active:translate-y-0",
        secondary:
          "bg-card text-foreground border border-border shadow-2xs hover:bg-muted hover:border-primary/30 hover:-translate-y-0.5 hover:shadow-xs active:translate-y-0",
        ghost: "text-muted-foreground hover:text-foreground hover:bg-muted/70 active:bg-muted",
        disabled:
          "opacity-50 pointer-events-none cursor-not-allowed bg-muted text-muted-foreground border border-border shadow-none",
        outline:
          "border border-border bg-transparent text-foreground hover:bg-muted hover:border-border/80 hover:-translate-y-0.5 active:translate-y-0",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 hover:-translate-y-0.5 active:translate-y-0",
      },
      size: {
        default: "min-h-[2.625rem] px-4 py-2",
        sm: "min-h-[2.125rem] px-3 py-1.5 text-xs rounded-lg",
        lg: "min-h-[2.875rem] px-6 py-2.5 text-base rounded-xl",
        icon: "h-10 w-10 p-0 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const resolvedVariant = disabled ? "disabled" : variant;
    return (
      <Comp
        className={cn(buttonVariants({ variant: resolvedVariant, size, className }))}
        ref={ref}
        disabled={disabled}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";

export { Button, buttonVariants };

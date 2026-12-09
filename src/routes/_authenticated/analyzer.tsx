import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/analyzer")({
  beforeLoad: () => {
    throw redirect({ to: "/task-analyzer" });
  },
  component: () => null,
});

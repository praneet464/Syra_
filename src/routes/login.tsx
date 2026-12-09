import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/login")({
  beforeLoad: ({ location }) => {
    const rawSearch = location.search as Record<string, unknown>;
    const redirectTarget =
      typeof rawSearch["redirect"] === "string" ? rawSearch["redirect"] : undefined;
    throw redirect({
      to: "/auth",
      search: {
        mode: "signin",
        redirect: redirectTarget,
      },
    });
  },
  component: () => null,
});

import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import { getIsSignedIn, getCurrentUser } from "@/lib/auth-helpers";
import { RewardsLayout } from "@/components/RewardsLayout";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    if (getIsSignedIn()) {
      const user = getCurrentUser();
      if (user?.role === "admin") {
        throw redirect({ to: "/admin/dashboard" });
      } else {
        throw redirect({ to: "/staff/dashboard" });
      }
    }
  },
  head: () => ({
    meta: [
      { title: "SYRA SOLUTIONS — Enterprise Merit & Recognition Portal" },
      {
        name: "description",
        content:
          "Recognize merit, reward top performers, submit GitHub deliverables, and claim rewards with SYRA SOLUTIONS.",
      },
    ],
  }),
  component: PublicHomePage,
});

function PublicHomePage() {
  return (
    <RewardsLayout>
      <div className="w-full flex-1 flex flex-col">
        {/* Clean Full-Viewport Hero Section */}
        <section
          id="hero"
          className="relative w-full flex-1 flex items-center min-h-[calc(100vh-64px)] overflow-hidden bg-gradient-to-br from-[#e7efff] via-[#f7f4ee] to-[#ffeedd]"
        >
          {/* Soft decorative pastel ambient shapes */}
          <div className="pointer-events-none absolute -top-24 -left-20 h-80 w-80 rounded-full bg-sky-200/40 blur-3xl" />
          <div className="pointer-events-none absolute top-1/3 right-0 h-80 w-80 rounded-full bg-amber-200/40 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-teal-200/35 blur-3xl" />

          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
            <div className="grid grid-cols-1 max-w-3xl gap-8 items-center">
              <div className="w-full space-y-6 text-left">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-white/95 to-amber-50/90 border border-[#c9a03f]/40 text-[#162a42] text-xs font-bold uppercase tracking-wider shadow-2xs">
                  <Sparkles className="h-3.5 w-3.5 text-[#c9a03f]" />
                  <span>Enterprise Merit &amp; Recognition Platform</span>
                </div>

                <div className="flex items-center gap-4 sm:gap-5">
                  <img
                    src="/syra-logo.jpg"
                    alt="SYRA SOLUTIONS Logo"
                    className="h-16 w-16 sm:h-20 sm:w-20 rounded-full object-cover border-2 border-[#c9a03f]/65 bg-white shadow-md shrink-0"
                  />
                  <div>
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-black text-[#162a42] tracking-wide leading-[1.08]">
                      SYRA
                      <span className="block text-xl sm:text-2xl lg:text-3xl tracking-[0.18em] font-serif font-bold text-[#162a42] mt-0.5">
                        SOLUTIONS
                      </span>
                    </h1>
                    <div className="mt-1.5 h-1 w-24 rounded-full bg-gradient-to-r from-[#162a42] via-[#c9a03f] to-[#c9a03f]/40" />
                  </div>
                </div>

                <p className="text-sm sm:text-base text-slate-600 font-medium max-w-2xl leading-relaxed">
                  SYRA SOLUTIONS is a merit and recognition platform that connects task delivery, peer ratings, and verified points to real rewards. Deliver sprint milestones, celebrate team achievements, and turn recognized value into premium perks.
                </p>

                {/* Action Button */}
                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <Link
                    to="/auth"
                    search={{ mode: "signin" }}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white font-bold text-sm shadow-sm shadow-indigo-500/20 transition-all flex items-center gap-2 group cursor-pointer"
                  >
                    <span>Get Started: Sign In</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </RewardsLayout>
  );
}

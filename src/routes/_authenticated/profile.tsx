import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, Clock, CheckCircle2, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useMyStats } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — StaffHub" },
      { name: "description", content: "View and edit your StaffHub employee profile." },
      { property: "og:title", content: "My Profile — StaffHub" },
      { property: "og:description", content: "View and edit your StaffHub employee profile." },
    ],
  }),
  component: ProfilePage,
});

type Form = {
  full_name: string;
  phone: string;
  department: string;
  designation: string;
  joining_date: string;
  skills: string;
};

function ProfilePage() {
  const me = useMe();
  const stats = useMyStats();
  const qc = useQueryClient();
  const p = me.data?.profile;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Form>({
    full_name: "",
    phone: "",
    department: "",
    designation: "",
    joining_date: "",
    skills: "",
  });

  useEffect(() => {
    if (p)
      setForm({
        full_name: p.full_name ?? "",
        phone: p.phone ?? "",
        department: p.department ?? "",
        designation: p.designation ?? "",
        joining_date: p.joining_date ?? "",
        skills: (p.skills ?? []).join(", "),
      });
  }, [p]);

  async function save() {
    if (!me.data) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        department: form.department.trim() || null,
        designation: form.designation.trim() || null,
        joining_date: form.joining_date || null,
        skills: form.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        updated_at: new Date().toISOString(),
      })
      .eq("id", me.data.uid);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Profile updated");
    setEditing(false);
    qc.invalidateQueries({ queryKey: ["me"] });
  }

  async function uploadPhoto(file: File) {
    if (!me.data) return;
    const path = `${me.data.uid}/avatar-${Date.now()}.${file.name.split(".").pop()}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (error) {
      toast.error(error.message);
      return;
    }
    await supabase.from("profiles").update({ avatar_url: path }).eq("id", me.data.uid);
    toast.success("Photo updated");
    qc.invalidateQueries({ queryKey: ["me"] });
  }

  const initials = (p?.full_name ?? "?")
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const s = stats.data;

  const fields: { key: keyof Form; label: string; type?: string }[] = [
    { key: "full_name", label: "Full name" },
    { key: "phone", label: "Phone" },
    { key: "department", label: "Department" },
    { key: "designation", label: "Designation" },
    { key: "joining_date", label: "Joining date", type: "date" },
    { key: "skills", label: "Skills (comma separated)" },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-3xl font-bold">My Profile</h1>

      <section className="card-surface flex flex-col items-center gap-6 p-6 sm:flex-row">
        <label className="group relative cursor-pointer">
          {me.data?.avatar ? (
            <img
              src={me.data.avatar}
              alt={p?.full_name ?? ""}
              className="h-28 w-28 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-accent font-heading text-3xl font-bold text-primary">
              {initials}
            </div>
          )}
          <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Camera className="h-4 w-4" />
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])}
          />
        </label>
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-2xl font-bold">{p?.full_name}</h2>
          <p className="text-muted-foreground">
            {p?.designation} · {p?.department}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Employee ID:{" "}
            <span className="font-semibold text-foreground">{p?.employee_id ?? "—"}</span>
          </p>
          {me.data?.isAdmin && (
            <span className="mt-2 inline-block rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-accent-foreground">
              Admin
            </span>
          )}
        </div>
        {!editing && <Button onClick={() => setEditing(true)}>Edit profile</Button>}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: Clock, label: "Total hours", value: s ? `${s.totalHours.toFixed(1)} h` : "…" },
          {
            icon: CheckCircle2,
            label: "Tasks completed",
            value: s ? String(s.completedCount) : "…",
          },
          { icon: Star, label: "Points", value: s ? String(s.totalPoints) : "…" },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="card-surface flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="font-heading text-2xl font-bold">{value}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="card-surface p-6">
        <h3 className="mb-4 text-lg font-semibold">Details</h3>
        {editing ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.key} className="space-y-2">
                <Label htmlFor={f.key}>{f.label}</Label>
                <Input
                  id={f.key}
                  type={f.type ?? "text"}
                  value={form[f.key]}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                />
              </div>
            ))}
            <div className="flex gap-2 sm:col-span-2">
              <Button onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </Button>
              <Button variant="outline" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {[
              ["Email", p?.email],
              ["Phone", p?.phone],
              ["Department", p?.department],
              ["Designation", p?.designation],
              [
                "Joining date",
                p?.joining_date
                  ? new Date(p.joining_date).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : null,
              ],
            ].map(([k, v]) => (
              <div key={k as string}>
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v || "—"}</dd>
              </div>
            ))}
            <div className="sm:col-span-2">
              <dt className="mb-2 text-sm text-muted-foreground">Skills</dt>
              <dd className="flex flex-wrap gap-2">
                {(p?.skills ?? []).length
                  ? p!.skills.map((sk) => (
                      <span
                        key={sk}
                        className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground"
                      >
                        {sk}
                      </span>
                    ))
                  : "—"}
              </dd>
            </div>
          </dl>
        )}
      </section>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Link2,
  Plus,
  Search,
  ExternalLink,
  MoreVertical,
  Edit2,
  Trash2,
  Globe,
  BookOpen,
  Cloud,
  MessageSquare,
  Activity,
  HeartPulse,
  Kanban,
  Code,
  Shield,
  Layers,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useStaffHub } from "@/lib/use-staffhub";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import type { LinkItem } from "@/lib/staffhub-service";

export const Route = createFileRoute("/_authenticated/links")({
  head: () => ({
    meta: [
      { title: "Links — StaffHub" },
      { name: "description", content: "Useful company links, tools, and technical resources." },
      { property: "og:title", content: "Links — StaffHub" },
      {
        property: "og:description",
        content: "Useful company links, tools, and technical resources.",
      },
    ],
  }),
  component: LinksPage,
});

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Github: Code,
  Figma: Sparkles,
  Kanban: Kanban,
  BookOpen: BookOpen,
  Cloud: Cloud,
  MessageSquare: MessageSquare,
  Activity: Activity,
  HeartPulse: HeartPulse,
  Globe: Globe,
  Shield: Shield,
};

const CATEGORIES = [
  "Engineering",
  "Tools",
  "Documentation",
  "Design",
  "HR & Benefits",
  "Operations",
] as const;

function LinksPage() {
  const { links, canManageTasks, createLink, updateLink, deleteLink } = useStaffHub();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Dialog State: Create / Edit
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<LinkItem | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<LinkItem["category"]>("Engineering");
  const [iconName, setIconName] = useState("Globe");
  const [description, setDescription] = useState("");

  const handleOpenCreate = () => {
    setEditingLink(null);
    setName("");
    setUrl("https://");
    setCategory("Engineering");
    setIconName("Globe");
    setDescription("");
    setDialogOpen(true);
  };

  const handleOpenEdit = (link: LinkItem) => {
    setEditingLink(link);
    setName(link.name);
    setUrl(link.url);
    setCategory(link.category);
    setIconName(link.iconName);
    setDescription(link.description);
    setDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) {
      toast.error("Please fill in both name and valid URL");
      return;
    }

    let formattedUrl = url.trim();
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = `https://${formattedUrl}`;
    }

    if (editingLink) {
      updateLink(editingLink.id, {
        name: name.trim(),
        url: formattedUrl,
        category,
        iconName,
        description: description.trim(),
      });
      toast.success("Link updated successfully");
    } else {
      createLink({
        name: name.trim(),
        url: formattedUrl,
        category,
        iconName,
        description: description.trim(),
      });
      toast.success("Quick link added");
    }
    setDialogOpen(false);
  };

  const handleDelete = (link: LinkItem) => {
    if (confirm(`Remove link "${link.name}"?`)) {
      deleteLink(link.id);
      toast.success("Link removed");
    }
  };

  const filteredLinks = useMemo(() => {
    return links.filter((l) => {
      if (selectedCategory !== "all" && l.category !== selectedCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          l.name.toLowerCase().includes(q) ||
          l.url.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [links, selectedCategory, search]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold font-heading">Company Quick Links</h1>
            <Badge variant="primary" className="h-6">
              {links.length} Resources
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Access internal portals, source code repositories, design files, and documentation in a
            new tab.
          </p>
        </div>

        {canManageTasks ? (
          <Button
            variant="primary"
            onClick={handleOpenCreate}
            className="shadow-xs font-semibold gap-1.5"
            id="create-new-link-btn"
          >
            <Plus className="h-4 w-4" />
            <span>Add Link</span>
          </Button>
        ) : (
          <Badge variant="neutral" className="h-8 px-3 text-xs font-semibold gap-1.5">
            <span>Directory View</span>
          </Badge>
        )}
      </header>

      {/* Category Pills & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === "all"
                ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                : "bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted"
            }`}
          >
            All Categories ({links.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = links.filter((l) => l.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-primary text-primary-foreground border-primary shadow-2xs font-bold"
                    : "bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted"
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search links..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs h-9 bg-card"
          />
        </div>
      </div>

      {/* Links Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {filteredLinks.length === 0 ? (
          <div className="col-span-full">
            <Card className="p-12 text-center text-sm text-muted-foreground">
              No links found matching your search.
            </Card>
          </div>
        ) : (
          filteredLinks.map((item) => {
            const IconComponent = ICON_MAP[item.iconName] || Globe;

            return (
              <Card
                key={item.id}
                className="p-5 flex flex-col justify-between bg-card border-border shadow-subtle hover:shadow-card hover:-translate-y-1 transition-all group"
              >
                <div>
                  {/* Top Bar: Icon + Category Badge + Menu */}
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:scale-105 transition-transform">
                      <IconComponent className="h-5 w-5" />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Badge variant="neutral" className="text-[10px] font-semibold">
                        {item.category}
                      </Badge>

                      {canManageTasks && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="h-7 w-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer">
                              <MoreVertical className="h-3.5 w-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => handleOpenEdit(item)}
                              className="text-xs cursor-pointer"
                            >
                              <Edit2 className="h-3.5 w-3.5 mr-2" />
                              Edit Link
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleDelete(item)}
                              className="text-xs text-destructive cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-2" />
                              Delete Link
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>

                  {/* Name & Description */}
                  <h3 className="font-heading font-bold text-base text-foreground group-hover:text-primary transition-colors line-clamp-1">
                    {item.name}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                {/* Footer: Domain & Open In New Tab Button */}
                <div className="mt-5 pt-3.5 border-t border-border flex items-center justify-between">
                  <span className="text-[11px] font-mono text-muted-foreground truncate max-w-[140px]">
                    {item.url.replace(/^https?:\/\//i, "")}
                  </span>

                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                    aria-label={`Open ${item.name} in a new tab`}
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* CREATE / EDIT LINK DIALOG */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <form onSubmit={handleSubmit}>
            <DialogHeader className="text-left space-y-1">
              <DialogTitle className="text-xl font-bold font-heading">
                {editingLink ? "Edit Quick Link" : "Add Company Quick Link"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Enter the resource details. Links will open securely in a new browser tab.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="link-name" className="text-xs font-semibold">
                  Resource Name
                </Label>
                <Input
                  id="link-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. AWS Cloud Console"
                  className="text-xs font-semibold"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="link-url" className="text-xs font-semibold">
                  Destination URL
                </Label>
                <Input
                  id="link-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://console.aws.amazon.com"
                  className="text-xs font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Category</Label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as LinkItem["category"])}
                    className="w-full h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Icon</Label>
                  <select
                    value={iconName}
                    onChange={(e) => setIconName(e.target.value)}
                    className="w-full h-9 px-3 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                  >
                    <option value="Globe">Globe (Default)</option>
                    <option value="Github">Code / GitHub</option>
                    <option value="Figma">Sparkles / Figma</option>
                    <option value="Kanban">Kanban / Linear</option>
                    <option value="BookOpen">Book / Docs</option>
                    <option value="Cloud">Cloud / AWS</option>
                    <option value="MessageSquare">Slack / Chat</option>
                    <option value="Activity">Telemetry / Metrics</option>
                    <option value="HeartPulse">Heart / Benefits</option>
                    <option value="Shield">Shield / Security</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="link-desc" className="text-xs font-semibold">
                  Description
                </Label>
                <textarea
                  id="link-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short note about what this tool or resource is for..."
                  className="w-full rounded-xl border border-border bg-card p-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                {editingLink ? "Save Changes" : "Add Link"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

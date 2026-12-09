// StaffHub Data Models & Service Layer (persisted to localStorage)

export type UserRole = "admin" | "manager" | "employee";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  points: number;
  department: string;
  designation: string;
  avatar?: string;
  phone?: string;
  joiningDate?: string;
}

export type StaffUser = User;

export type TaskPriority = "Low" | "Medium" | "High" | "Urgent";
export type TaskStatus = "To Do" | "In Progress" | "Done";

export interface Task {
  id: string;
  code: string;
  title: string;
  description: string;
  assigneeId: string;
  assigneeName: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  points: number;
  department: string;
  createdBy: string;
  createdAt: string;
  completedAt?: string | undefined;
}

export type GoalStatus = "On track" | "At risk" | "Completed";

export interface Goal {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  unit: string;
  deadline: string;
  status: GoalStatus;
  linkedTaskIds: string[];
  ownerId: string;
  ownerName: string;
  createdAt: string;
}

export interface LinkItem {
  id: string;
  name: string;
  url: string;
  category: "Engineering" | "Tools" | "Documentation" | "Design" | "HR & Benefits" | "Operations";
  iconName: string;
  description: string;
  createdAt: string;
}

export type ActivityType =
  | "task_assigned"
  | "task_status_changed"
  | "task_completed"
  | "task_created"
  | "task_deleted"
  | "goal_created"
  | "goal_updated"
  | "reward_created"
  | "reward_redeemed"
  | "link_created"
  | "link_deleted";

export interface ActivityLog {
  id: string;
  type: ActivityType;
  userId: string;
  userName: string;
  action: string;
  details?: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface Reward {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  estimatedValue?: string | undefined;
  category: "Gift Card" | "Swag" | "Experience" | "Perk" | "Learning" | "Dining" | "Vouchers" | "Gadgets" | "Wellness" | string;
  iconName: string;
  stock: number;
  partnerName?: string | undefined;
  partnerUrl?: string | undefined;
  redeemCode?: string | undefined;
}

export interface Redemption {
  id: string;
  rewardId: string;
  rewardTitle: string;
  pointsSpent: number;
  userId: string;
  userName: string;
  userEmail?: string | undefined;
  redeemCodeUsed?: string | undefined;
  partnerName?: string | undefined;
  partnerUrl?: string | undefined;
  claimMonth?: string | undefined;
  status: "Fulfilled" | "In Processing";
  redeemedAt: string;
}

export interface StaffHubState {
  users: User[];
  currentUserId: string;
  tasks: Task[];
  goals: Goal[];
  links: LinkItem[];
  rewards: Reward[];
  redemptions: Redemption[];
  activities: ActivityLog[];
  monthlyRedeemCode: string;
}

const STORAGE_KEY = "staffhub_local_store_v2";
const SESSION_USER_KEY = "staffhub_current_user_id";

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function getDefaultMonthlyRedeemCode(): string {
  const now = new Date();
  const monthCode = now.toLocaleString("en-US", { month: "short" }).toUpperCase();
  return `SH-${monthCode}${now.getFullYear()}-TOP`;
}

const defaultAdminEmail = (
  (typeof process !== "undefined" && process.env && process.env["ADMIN_EMAIL"]) ||
  (typeof import.meta !== "undefined" && import.meta.env && import.meta.env["VITE_ADMIN_EMAIL"]) ||
  "admin@staffhub.enterprise"
)
  .trim()
  .toLowerCase();

// Exactly ONE admin account initialized from environment variables
const initialUsers: User[] = [
  {
    id: "usr-admin",
    name: "Admin User",
    email: defaultAdminEmail,
    role: "admin",
    points: 0,
    department: "Administration & Leadership",
    designation: "System Administrator",
    phone: "",
    joiningDate: "2026-01-01",
  },
];

const initialTasks: Task[] = [];
const initialGoals: Goal[] = [];
const initialLinks: LinkItem[] = [];

const initialRewards: Reward[] = [
  {
    id: "rwd-01",
    title: "Dinner for Two at 5-Star Hotel",
    description: "Fine-dining dinner voucher at a partner luxury hotel.",
    pointsCost: 6000,
    estimatedValue: "₹6,000",
    category: "Dining",
    iconName: "Utensils",
    stock: 10,
    partnerName: "Zomato Dining",
    partnerUrl: "https://www.zomato.com/",
  },
  {
    id: "rwd-02",
    title: "Team Dinner at Partner Hotel (up to 6)",
    description: "Group dining experience for you and your team.",
    pointsCost: 15000,
    estimatedValue: "₹15,000",
    category: "Dining",
    iconName: "Utensils",
    stock: 5,
    partnerName: "EazyDiner",
    partnerUrl: "https://www.eazydiner.com/",
  },
  {
    id: "rwd-03",
    title: "Swiggy One Membership (3 Months)",
    description: "Free delivery and member discounts on Swiggy.",
    pointsCost: 1000,
    estimatedValue: "₹1,000",
    category: "Vouchers",
    iconName: "Gift",
    stock: 25,
    partnerName: "Swiggy",
    partnerUrl: "https://www.swiggy.com/swiggy-one",
  },
  {
    id: "rwd-04",
    title: "Swiggy Gift Voucher",
    description: "Instant voucher for food and Instamart delivery.",
    pointsCost: 1000,
    estimatedValue: "₹1,000",
    category: "Vouchers",
    iconName: "Gift",
    stock: 30,
    partnerName: "Swiggy",
    partnerUrl: "https://www.swiggy.com/",
  },
  {
    id: "rwd-05",
    title: "Amazon Gift Voucher",
    description: "Digital voucher code sent to corporate email.",
    pointsCost: 2000,
    estimatedValue: "₹2,000",
    category: "Vouchers",
    iconName: "Gift",
    stock: 20,
    partnerName: "Amazon",
    partnerUrl: "https://www.amazon.in/gc/redeem",
  },
  {
    id: "rwd-06",
    title: "PlayStation 5",
    description: "Sony PlayStation 5 console for exceptional top annual performance.",
    pointsCost: 50000,
    estimatedValue: "₹50,000",
    category: "Gadgets",
    iconName: "Headphones",
    stock: 2,
    partnerName: "PlayStation",
    partnerUrl: "https://www.playstation.com/en-in/ps5/",
  },
  {
    id: "rwd-07",
    title: "Microwave Oven",
    description: "High-performance smart convection microwave oven.",
    pointsCost: 12000,
    estimatedValue: "₹12,000",
    category: "Gadgets",
    iconName: "Gift",
    stock: 5,
    partnerName: "Amazon",
    partnerUrl: "https://www.amazon.in/",
  },
  {
    id: "rwd-08",
    title: "Smartwatch",
    description: "Advanced fitness tracking and premium digital smartwatch.",
    pointsCost: 15000,
    estimatedValue: "₹15,000",
    category: "Gadgets",
    iconName: "Award",
    stock: 10,
    partnerName: "Flipkart",
    partnerUrl: "https://www.flipkart.com/",
  },
  {
    id: "rwd-09",
    title: "Noise-Canceling Headphones",
    description: "Premium wireless noise-canceling headphones for deep focus.",
    pointsCost: 25000,
    estimatedValue: "₹25,000",
    category: "Gadgets",
    iconName: "Headphones",
    stock: 8,
    partnerName: "Amazon",
    partnerUrl: "https://www.amazon.in/",
  },
  {
    id: "rwd-10",
    title: "Weekend Staycation for Two",
    description: "Luxury one-night resort/hotel staycation package for two.",
    pointsCost: 10000,
    estimatedValue: "₹10,000",
    category: "Experience",
    iconName: "CalendarHeart",
    stock: 3,
    partnerName: "MakeMyTrip",
    partnerUrl: "https://www.makemytrip.com/hotels/",
  },
  {
    id: "rwd-11",
    title: "Extra Paid Leave Day",
    description: "One additional day of paid personal leave to recharge.",
    pointsCost: 0,
    estimatedValue: "₹0",
    category: "Perk",
    iconName: "CalendarHeart",
    stock: 15,
    partnerName: "Work Portal",
    partnerUrl: "/work",
  },
  {
    id: "rwd-12",
    title: "Udemy/Coursera Learning Voucher",
    description: "Course learning credit for professional upskilling.",
    pointsCost: 3000,
    estimatedValue: "₹3,000",
    category: "Learning",
    iconName: "Award",
    stock: 20,
    partnerName: "Udemy",
    partnerUrl: "https://www.udemy.com/",
  },
  {
    id: "rwd-13",
    title: "Apple AirPods Pro (2nd Gen)",
    description: "Active noise cancellation wireless earbuds with MagSafe charging case.",
    pointsCost: 24900,
    estimatedValue: "₹24,900",
    category: "Gadgets",
    iconName: "Headphones",
    stock: 4,
    partnerName: "Apple Store",
    partnerUrl: "https://www.apple.com/in/airpods-pro/",
  },
  {
    id: "rwd-14",
    title: "Mechanical Wireless Keyboard",
    description: "Hot-swappable low-profile tactile mechanical keyboard for daily coding.",
    pointsCost: 8500,
    estimatedValue: "₹8,500",
    category: "Gadgets",
    iconName: "Laptop",
    stock: 10,
    partnerName: "Amazon",
    partnerUrl: "https://www.amazon.in/",
  },
  {
    id: "rwd-15",
    title: "Ergonomic Desk Setup Kit",
    description: "Aluminum laptop riser paired with a stitched wool desk mat.",
    pointsCost: 3500,
    estimatedValue: "₹3,500",
    category: "Gadgets",
    iconName: "Laptop",
    stock: 15,
    partnerName: "Amazon",
    partnerUrl: "https://www.amazon.in/",
  },
  {
    id: "rwd-16",
    title: "Specialty Coffee & Brunch Box",
    description: "Artisan roast coffee sampler and gourmet brunch hamper delivered home.",
    pointsCost: 1500,
    estimatedValue: "₹1,500",
    category: "Dining",
    iconName: "Coffee",
    stock: 25,
    partnerName: "Swiggy Instamart",
    partnerUrl: "https://www.swiggy.com/instamart",
  },
  {
    id: "rwd-17",
    title: "Zomato Gold & Dining Pass (6 Months)",
    description: "Extended dining privileges, VIP table priority, and delivery benefits.",
    pointsCost: 2500,
    estimatedValue: "₹2,500",
    category: "Dining",
    iconName: "Utensils",
    stock: 20,
    partnerName: "Zomato",
    partnerUrl: "https://www.zomato.com/gold",
  },
  {
    id: "rwd-18",
    title: "Flipkart Digital Gift Card",
    description: "Instant digital shopping voucher redeemable across electronics and lifestyle.",
    pointsCost: 3000,
    estimatedValue: "₹3,000",
    category: "Vouchers",
    iconName: "Gift",
    stock: 20,
    partnerName: "Flipkart",
    partnerUrl: "https://www.flipkart.com/account/rewards",
  },
  {
    id: "rwd-19",
    title: "BookMyShow Movie & Event Pass",
    description: "Tickets voucher for premier movies, concerts, and weekend live shows.",
    pointsCost: 1500,
    estimatedValue: "₹1,500",
    category: "Vouchers",
    iconName: "Ticket",
    stock: 25,
    partnerName: "BookMyShow",
    partnerUrl: "https://in.bookmyshow.com/",
  },
  {
    id: "rwd-20",
    title: "Annual Gym & Fitness Membership",
    description: "Full-year access to partner fitness studios, yoga, and wellness classes.",
    pointsCost: 12000,
    estimatedValue: "₹12,000",
    category: "Wellness",
    iconName: "HeartPulse",
    stock: 8,
    partnerName: "Cult.fit",
    partnerUrl: "https://www.cult.fit/",
  },
  {
    id: "rwd-21",
    title: "Luxury Spa & Massage Session",
    description: "60-minute rejuvenating therapy session at a curated wellness spa.",
    pointsCost: 5000,
    estimatedValue: "₹5,000",
    category: "Wellness",
    iconName: "Sparkles",
    stock: 10,
    partnerName: "Urban Company",
    partnerUrl: "https://www.urbancompany.com/",
  },
  {
    id: "rwd-22",
    title: "StaffHub Hoodie & Insulated Tumbler",
    description: "Custom heavyweight organic cotton hoodie with stainless steel travel mug.",
    pointsCost: 2500,
    estimatedValue: "₹2,500",
    category: "Swag",
    iconName: "Shirt",
    stock: 30,
    partnerName: "StaffHub Swag",
    partnerUrl: "/rewards",
  },
  {
    id: "rwd-23",
    title: "Tech Conference & Travel Pass",
    description: "Sponsored conference entry pass plus local commute reimbursement.",
    pointsCost: 20000,
    estimatedValue: "₹20,000",
    category: "Experience",
    iconName: "Plane",
    stock: 4,
    partnerName: "Eventbrite",
    partnerUrl: "https://www.eventbrite.com/",
  },
  {
    id: "rwd-24",
    title: "O'Reilly / Pluralsight Annual Pass",
    description: "12-month unlimited access to engineering books, labs, and certification tracks.",
    pointsCost: 8000,
    estimatedValue: "₹8,000",
    category: "Learning",
    iconName: "BookOpen",
    stock: 15,
    partnerName: "Pluralsight",
    partnerUrl: "https://www.pluralsight.com/",
  },
];

const initialRedemptions: Redemption[] = [];
const initialActivities: ActivityLog[] = [];

// Service Layer with LocalStorage Persistence & Stable Snapshot Caching
class StaffHubService {
  private listeners: Set<() => void> = new Set();
  private state: StaffHubState;

  constructor() {
    this.state = this.loadInitialState();
    // Pre-calculate goal progress on startup
    this.state.goals = this.recalcGoals(this.state.tasks, this.state.goals);
  }

  private loadInitialState(): StaffHubState {
    if (typeof window === "undefined") {
      return {
        users: initialUsers,
        currentUserId: "usr-admin",
        tasks: initialTasks,
        goals: initialGoals,
        links: initialLinks,
        rewards: initialRewards,
        redemptions: initialRedemptions,
        activities: initialActivities,
        monthlyRedeemCode: getDefaultMonthlyRedeemCode(),
      };
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const hasLegacyRewards =
          !parsed.rewards ||
          parsed.rewards.length < 12 ||
          parsed.rewards.some(
            (r: Reward) =>
              r.title?.includes("Amazon Digital Gift Card") ||
              r.title?.includes("Sony Noise-Canceling") ||
              !parsed.rewards.some((x: Reward) => x.title === "PlayStation 5"),
          );
        const DEMO_EMAILS = [
          "gokul.p@staffhub.enterprise",
          "priya.s@staffhub.enterprise",
          "alex.morgan@staffhub.internal",
          "ananya@staffhub.com",
        ];
        const rawUsers: User[] =
          parsed.users && Array.isArray(parsed.users) ? parsed.users : [...initialUsers];
        const loadedUsers: User[] = rawUsers.filter(
          (u: User) => !DEMO_EMAILS.includes(u.email ? u.email.trim().toLowerCase() : ""),
        );
        const normalizedAdminEmail = (defaultAdminEmail || "admin@staffhub.enterprise")
          .trim()
          .toLowerCase();
        const hasAdmin = loadedUsers.some(
          (u: User) => u.email && u.email.trim().toLowerCase() === normalizedAdminEmail,
        );
        if (!hasAdmin) {
          loadedUsers.unshift({
            id: "usr-admin",
            name: "Admin User",
            email: normalizedAdminEmail,
            role: "admin",
            points: 0,
            department: "Administration & Leadership",
            designation: "System Administrator",
            phone: "",
            joiningDate: "2026-01-01",
          });
        }

        const existingRewards: Reward[] = hasLegacyRewards
          ? [...initialRewards]
          : Array.isArray(parsed.rewards)
            ? [...parsed.rewards]
            : [...initialRewards];
        const existingTitles = new Set(
          existingRewards.map((r) => (r.title || "").trim().toLowerCase()),
        );
        const existingIds = new Set(existingRewards.map((r) => r.id));
        const seedById = new Map(initialRewards.map((r) => [r.id, r]));
        const enrichedExisting = existingRewards.map((r) => {
          const seed = seedById.get(r.id);
          if (!seed) return r;
          return {
            ...r,
            partnerName: r.partnerName || seed.partnerName,
            partnerUrl: r.partnerUrl || seed.partnerUrl,
          };
        });
        const mergedRewards = [
          ...enrichedExisting,
          ...initialRewards.filter(
            (r) =>
              !existingIds.has(r.id) &&
              !existingTitles.has((r.title || "").trim().toLowerCase()),
          ),
        ];

        return {
          users: loadedUsers,
          currentUserId: localStorage.getItem(SESSION_USER_KEY) || parsed.currentUserId || "usr-admin",
          tasks: parsed.tasks || initialTasks,
          goals: parsed.goals || initialGoals,
          links: parsed.links || initialLinks,
          rewards: mergedRewards,
          redemptions: parsed.redemptions || initialRedemptions,
          activities: parsed.activities || initialActivities,
          monthlyRedeemCode:
            typeof parsed.monthlyRedeemCode === "string" && parsed.monthlyRedeemCode.trim()
              ? parsed.monthlyRedeemCode.trim().toUpperCase()
              : getDefaultMonthlyRedeemCode(),
        };
      }
    } catch (e) {
      console.warn("Failed to parse stored StaffHub state, using initial seed data", e);
    }

    const state: StaffHubState = {
      users: initialUsers,
      currentUserId: "usr-admin",
      tasks: initialTasks,
      goals: initialGoals,
      links: initialLinks,
      rewards: initialRewards,
      redemptions: initialRedemptions,
      activities: initialActivities,
      monthlyRedeemCode: getDefaultMonthlyRedeemCode(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(SESSION_USER_KEY, state.currentUserId);
    } catch {
      // LocalStorage may be disabled or full
    }
    return state;
  }

  private recalcGoals(tasks: Task[], goals: Goal[]): Goal[] {
    const tasksMap = new Map(tasks.map((t) => [t.id, t]));
    return goals.map((g) => {
      if (g.linkedTaskIds && g.linkedTaskIds.length > 0) {
        const linked = g.linkedTaskIds.map((id) => tasksMap.get(id)).filter(Boolean) as Task[];
        if (linked.length > 0) {
          const completedCount = linked.filter((t) => t.status === "Done").length;
          const pct = Math.round((completedCount / linked.length) * 100);
          let newStatus: GoalStatus = g.status;
          if (pct >= 100) {
            newStatus = "Completed";
          } else {
            const isNearDeadline = new Date(g.deadline).getTime() - Date.now() < 5 * 86400000;
            newStatus = isNearDeadline && pct < 50 ? "At risk" : "On track";
          }
          return { ...g, current: pct, status: newStatus };
        }
      }
      return g;
    });
  }

  private saveState(nextState: StaffHubState) {
    this.state = nextState;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
        localStorage.setItem(SESSION_USER_KEY, this.state.currentUserId);
      } catch (e) {
        console.error("Failed to save StaffHub state", e);
      }
    }
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((cb) => cb());
  }

  // --- GETTERS (Return cached references) ---
  public getState(): StaffHubState {
    return this.state;
  }

  public getUsers(): User[] {
    return this.state.users;
  }

  public getCurrentUser(): User {
    return (
      this.state.users.find((u) => u.id === this.state.currentUserId) ||
      this.state.users[0] || {
        id: "usr-admin",
        name: "Admin User",
        email: defaultAdminEmail,
        role: "admin",
        points: 2500,
        department: "Administration & Leadership",
        designation: "System Administrator",
      }
    );
  }

  public setCurrentUser(userId: string) {
    const u = this.state.users.find((x) => x.id === userId);
    if (u) {
      this.saveState({
        ...this.state,
        currentUserId: u.id,
      });
    }
  }

  public addEmployee(data: {
    name: string;
    email: string;
    department?: string;
    designation?: string;
    role?: UserRole;
  }): { success: boolean; user?: User; error?: string } {
    const trimmedEmail = data.email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return { success: false, error: "Please enter a valid email address." };
    }
    const exists = this.state.users.some(
      (u) => u.email && u.email.trim().toLowerCase() === trimmedEmail,
    );
    if (exists) {
      return { success: false, error: "An employee with this email address already exists." };
    }
    const newUser: User = {
      id: `usr-${Date.now()}`,
      name: data.name.trim(),
      email: trimmedEmail,
      role: data.role || "employee",
      points: 0,
      department: data.department || "Platform Engineering",
      designation: data.designation || "Staff Member",
      phone: "",
      joiningDate: new Date().toISOString().split("T")[0] || "2026-01-01",
    };
    const nextUsers = [...this.state.users, newUser];
    this.saveState({ ...this.state, users: nextUsers });
    return { success: true, user: newUser };
  }

  public updateEmployee(
    userId: string,
    updates: Partial<User>,
  ): { success: boolean; user?: User; error?: string } {
    const userIndex = this.state.users.findIndex((u) => u.id === userId);
    if (userIndex === -1) {
      return { success: false, error: "Employee not found." };
    }
    if (updates.email) {
      const trimmedEmail = updates.email.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        return { success: false, error: "Please enter a valid email address." };
      }
      const duplicate = this.state.users.some(
        (u, idx) => idx !== userIndex && u.email && u.email.trim().toLowerCase() === trimmedEmail,
      );
      if (duplicate) {
        return { success: false, error: "An employee with this email address already exists." };
      }
      updates.email = trimmedEmail;
    }
    const updated = { ...this.state.users[userIndex]!, ...updates };
    const nextUsers = [...this.state.users];
    nextUsers[userIndex] = updated;
    this.saveState({ ...this.state, users: nextUsers });
    return { success: true, user: updated };
  }

  public getTasks(): Task[] {
    return this.state.tasks;
  }

  public getGoals(): Goal[] {
    return this.state.goals;
  }

  public getLinks(): LinkItem[] {
    return this.state.links;
  }

  public getRewards(): Reward[] {
    return this.state.rewards;
  }

  public getRedemptions(): Redemption[] {
    return this.state.redemptions;
  }

  public getActivities(): ActivityLog[] {
    return this.state.activities;
  }

  // --- ACTIONS ---

  // 1. Task Operations
  public createTask(data: Omit<Task, "id" | "createdAt">): Task {
    const currentUser = this.getCurrentUser();
    const newTask: Task = {
      ...data,
      id: `tsk-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    const newTasks = [newTask, ...this.state.tasks];
    const newGoals = this.recalcGoals(newTasks, this.state.goals);

    const newActivity: ActivityLog = {
      id: `act-${Date.now()}`,
      type: "task_created",
      userId: currentUser.id,
      userName: currentUser.name,
      action: `created task ${newTask.code}: ${newTask.title}`,
      details: `Assigned to ${newTask.assigneeName} • ${newTask.points} points`,
      timestamp: new Date().toISOString(),
    };

    this.saveState({
      ...this.state,
      tasks: newTasks,
      goals: newGoals,
      activities: [newActivity, ...this.state.activities],
    });

    return newTask;
  }

  public updateTask(taskId: string, updates: Partial<Task>): Task | null {
    const idx = this.state.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return null;

    const old = this.state.tasks[idx]!;
    const updated = { ...old, ...updates };
    const newTasks = [...this.state.tasks];

    const newUsers = [...this.state.users];
    const newActivities = [...this.state.activities];
    const currentUser = this.getCurrentUser();
    const currentUserId = currentUser?.id || "usr-1";
    const currentUserName = currentUser?.name || "Staff Member";

    // Check if status changed
    if (updates.status && updates.status !== old.status) {
      if (updates.status === "Done" && old.status !== "Done") {
        updated.completedAt = new Date().toISOString();
        const assigneeIdx = newUsers.findIndex((u) => u.id === updated.assigneeId);
        if (assigneeIdx !== -1) {
          const user = newUsers[assigneeIdx]!;
          newUsers[assigneeIdx] = { ...user, points: user.points + updated.points };
        }

        newActivities.unshift({
          id: `act-${Date.now()}`,
          type: "task_completed",
          userId: currentUserId,
          userName: currentUserName,
          action: `completed task ${updated.code}: ${updated.title}`,
          details: `Awarded +${updated.points} points to ${updated.assigneeName}`,
          timestamp: new Date().toISOString(),
        });
      } else {
        if (old.status === "Done" && updates.status !== "Done") {
          // Reopening a previously completed task: revert points
          const assigneeIdx = newUsers.findIndex((u) => u.id === updated.assigneeId);
          if (assigneeIdx !== -1) {
            const user = newUsers[assigneeIdx]!;
            newUsers[assigneeIdx] = { ...user, points: Math.max(0, user.points - updated.points) };
          }
          delete updated.completedAt;
        }

        newActivities.unshift({
          id: `act-${Date.now()}`,
          type: "task_status_changed",
          userId: currentUserId,
          userName: currentUserName,
          action: `moved task ${updated.code} to "${updated.status}"`,
          details: updated.title,
          timestamp: new Date().toISOString(),
        });
      }
    }

    newTasks[idx] = updated;
    const newGoals = this.recalcGoals(newTasks, this.state.goals);

    this.saveState({
      ...this.state,
      tasks: newTasks,
      users: newUsers,
      goals: newGoals,
      activities: newActivities,
    });

    return updated;
  }

  public deleteTask(taskId: string): boolean {
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) return false;

    const newTasks = this.state.tasks.filter((t) => t.id !== taskId);
    const newGoals = this.recalcGoals(newTasks, this.state.goals);
    const currentUser = this.getCurrentUser();

    const newActivity: ActivityLog = {
      id: `act-${Date.now()}`,
      type: "task_deleted",
      userId: currentUser.id,
      userName: currentUser.name,
      action: `deleted task ${task.code}: ${task.title}`,
      timestamp: new Date().toISOString(),
    };

    this.saveState({
      ...this.state,
      tasks: newTasks,
      goals: newGoals,
      activities: [newActivity, ...this.state.activities],
    });

    return true;
  }

  // 2. Goal Operations
  public createGoal(data: Omit<Goal, "id" | "createdAt" | "current">): Goal {
    const currentUser = this.getCurrentUser();
    const newGoal: Goal = {
      ...data,
      id: `gol-${Date.now()}`,
      current: 0,
      createdAt: new Date().toISOString(),
    };

    const newGoals = this.recalcGoals(this.state.tasks, [newGoal, ...this.state.goals]);

    const newActivity: ActivityLog = {
      id: `act-${Date.now()}`,
      type: "goal_created",
      userId: currentUser.id,
      userName: currentUser.name,
      action: `created goal: ${newGoal.title}`,
      details: `Target: ${newGoal.target}${newGoal.unit} • Deadline: ${newGoal.deadline}`,
      timestamp: new Date().toISOString(),
    };

    this.saveState({
      ...this.state,
      goals: newGoals,
      activities: [newActivity, ...this.state.activities],
    });

    return newGoal;
  }

  public updateGoal(goalId: string, updates: Partial<Goal>): Goal | null {
    const idx = this.state.goals.findIndex((g) => g.id === goalId);
    if (idx === -1) return null;

    const updated = { ...this.state.goals[idx]!, ...updates };
    const tempGoals = [...this.state.goals];
    tempGoals[idx] = updated;
    const newGoals = this.recalcGoals(this.state.tasks, tempGoals);

    const currentUser = this.getCurrentUser();
    const newActivity: ActivityLog = {
      id: `act-${Date.now()}`,
      type: "goal_updated",
      userId: currentUser.id,
      userName: currentUser.name,
      action: `updated goal: ${updated.title}`,
      details: `Status: ${updated.status} • Progress: ${updated.current}%`,
      timestamp: new Date().toISOString(),
    };

    this.saveState({
      ...this.state,
      goals: newGoals,
      activities: [newActivity, ...this.state.activities],
    });

    return updated;
  }

  public deleteGoal(goalId: string): boolean {
    const newGoals = this.state.goals.filter((g) => g.id !== goalId);
    this.saveState({
      ...this.state,
      goals: newGoals,
    });
    return true;
  }

  // 3. Link Operations
  public createLink(data: Omit<LinkItem, "id" | "createdAt">): LinkItem {
    const currentUser = this.getCurrentUser();
    const newLink: LinkItem = {
      ...data,
      id: `lnk-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    const newActivity: ActivityLog = {
      id: `act-${Date.now()}`,
      type: "link_created",
      userId: currentUser.id,
      userName: currentUser.name,
      action: `added quick link: ${newLink.name}`,
      details: newLink.category,
      timestamp: new Date().toISOString(),
    };

    this.saveState({
      ...this.state,
      links: [newLink, ...this.state.links],
      activities: [newActivity, ...this.state.activities],
    });

    return newLink;
  }

  public updateLink(linkId: string, updates: Partial<LinkItem>): LinkItem | null {
    const idx = this.state.links.findIndex((l) => l.id === linkId);
    if (idx === -1) return null;
    const updated = { ...this.state.links[idx]!, ...updates };
    const newLinks = [...this.state.links];
    newLinks[idx] = updated;

    this.saveState({
      ...this.state,
      links: newLinks,
    });

    return updated;
  }

  public deleteLink(linkId: string): boolean {
    const item = this.state.links.find((l) => l.id === linkId);
    if (!item) return false;
    const newLinks = this.state.links.filter((l) => l.id !== linkId);

    const currentUser = this.getCurrentUser();
    const newActivity: ActivityLog = {
      id: `act-${Date.now()}`,
      type: "link_deleted",
      userId: currentUser.id,
      userName: currentUser.name,
      action: `removed link: ${item.name}`,
      timestamp: new Date().toISOString(),
    };

    this.saveState({
      ...this.state,
      links: newLinks,
      activities: [newActivity, ...this.state.activities],
    });

    return true;
  }

  // 4. Reward & Redemption Operations
  private getCombinedBalances(): Record<string, number> {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem("staffhub_user_balances_v2");
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  public setMonthlyRedeemCode(code: string): string {
    const normalized = code.trim().toUpperCase() || getDefaultMonthlyRedeemCode();
    this.saveState({
      ...this.state,
      monthlyRedeemCode: normalized,
    });
    return normalized;
  }

  public redeemReward(
    rewardId: string,
    enteredCode?: string,
  ): {
    success: boolean;
    message: string;
    redemption?: Redemption;
  } {
    const reward = this.state.rewards.find((r) => r.id === rewardId);
    if (!reward) return { success: false, message: "Reward not found" };

    const currentUser = this.getCurrentUser();
    const currentMonth = getCurrentMonthKey();

    // Reject claim if user already has an existing claim for the current month
    const hasExistingClaim = this.state.redemptions.some((r) => {
      const claimMonth = r.claimMonth || (r.redeemedAt ? r.redeemedAt.slice(0, 7) : currentMonth);
      if (claimMonth !== currentMonth) return false;
      return (
        r.userId === currentUser.id ||
        (currentUser.email && r.userEmail?.toLowerCase() === currentUser.email.toLowerCase()) ||
        (r.userName && r.userName.toLowerCase() === currentUser.name?.toLowerCase())
      );
    });
    if (hasExistingClaim && currentUser.role !== "admin") {
      return {
        success: false,
        message: "You have already claimed your perk for this month.",
      };
    }

    // Reject claim unless user is the Performer of the Month (rank #1 with points > 0)
    const balances = this.getCombinedBalances();
    const rankedStaff = [...this.state.users]
      .filter((u) => u.role !== "admin")
      .map((u) => {
        const emailKey = (u.email || "").trim().toLowerCase();
        const effectivePoints = Math.max(balances[emailKey] || 0, u.points || 0);
        return { user: u, points: effectivePoints };
      })
      .filter((entry) => entry.points > 0)
      .sort((a, b) => b.points - a.points);

    const topPerformerOfMonth = rankedStaff[0]?.user;
    const isTopPerformer = Boolean(
      topPerformerOfMonth &&
        (topPerformerOfMonth.id === currentUser.id ||
          (currentUser.email &&
            topPerformerOfMonth.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
          topPerformerOfMonth.name?.toLowerCase() === currentUser.name?.toLowerCase()),
    );

    if (!isTopPerformer && currentUser.role !== "admin") {
      return {
        success: false,
        message: "Only the Performer of the Month is eligible to claim this reward.",
      };
    }

    // Verify Redeem Code when claiming
    const cleanedCode = (enteredCode || "").trim().toUpperCase();
    const expectedPerkCode = (reward.redeemCode || "").trim().toUpperCase();
    const expectedMonthlyCode = (this.state.monthlyRedeemCode || getDefaultMonthlyRedeemCode())
      .trim()
      .toUpperCase();

    if (!cleanedCode) {
      return {
        success: false,
        message: "Please enter a valid redeem code to claim this perk.",
      };
    }

    const codeMatches = expectedPerkCode
      ? cleanedCode === expectedPerkCode || cleanedCode === expectedMonthlyCode
      : cleanedCode === expectedMonthlyCode;

    if (!codeMatches) {
      return {
        success: false,
        message: "Invalid redeem code. Check your Winner Redeem Code from your email or admin.",
      };
    }

    if (reward.stock <= 0) {
      return { success: false, message: "This item is currently out of stock." };
    }

    const newRewards = this.state.rewards.map((r) =>
      r.id === rewardId ? { ...r, stock: Math.max(0, r.stock - 1) } : r,
    );

    const redemption: Redemption = {
      id: `rdm-${Date.now()}`,
      rewardId: reward.id,
      rewardTitle: reward.title,
      pointsSpent: 0,
      userId: currentUser.id,
      userName: currentUser.name,
      userEmail: currentUser.email,
      redeemCodeUsed: cleanedCode,
      partnerName: reward.partnerName,
      partnerUrl: reward.partnerUrl,
      claimMonth: currentMonth,
      status: "In Processing",
      redeemedAt: new Date().toISOString(),
    };

    const newActivity: ActivityLog = {
      id: `act-${Date.now()}`,
      type: "reward_redeemed",
      userId: currentUser.id,
      userName: currentUser.name,
      action: `claimed Performer of the Month reward: ${reward.title}`,
      details: `Code: ${cleanedCode}${reward.partnerName ? ` • Partner: ${reward.partnerName}` : ""}`,
      timestamp: new Date().toISOString(),
    };

    this.saveState({
      ...this.state,
      users: this.state.users,
      rewards: newRewards,
      redemptions: [redemption, ...this.state.redemptions],
      activities: [newActivity, ...this.state.activities],
    });

    return { success: true, message: `Successfully redeemed "${reward.title}"!`, redemption };
  }

  public createReward(data: Omit<Reward, "id">): Reward {
    const currentUser = this.getCurrentUser();
    const newReward: Reward = {
      ...data,
      id: `rwd-${Date.now()}`,
    };

    const newActivity: ActivityLog = {
      id: `act-${Date.now()}`,
      type: "reward_created",
      userId: currentUser.id,
      userName: currentUser.name,
      action: `added new company reward: ${newReward.title}`,
      details: `${newReward.pointsCost} points • Stock: ${newReward.stock}`,
      timestamp: new Date().toISOString(),
    };

    this.saveState({
      ...this.state,
      rewards: [newReward, ...this.state.rewards],
      activities: [newActivity, ...this.state.activities],
    });

    return newReward;
  }

  public updateReward(rewardId: string, updates: Partial<Omit<Reward, "id">>): Reward | null {
    const idx = this.state.rewards.findIndex((r) => r.id === rewardId);
    if (idx === -1) return null;
    const current = this.state.rewards[idx]!;
    const updated: Reward = {
      ...current,
      ...updates,
    };
    const nextRewards = [...this.state.rewards];
    nextRewards[idx] = updated;
    this.saveState({
      ...this.state,
      rewards: nextRewards,
    });
    return updated;
  }

  public deleteReward(rewardId: string): boolean {
    const exists = this.state.rewards.some((r) => r.id === rewardId);
    if (!exists) return false;
    this.saveState({
      ...this.state,
      rewards: this.state.rewards.filter((r) => r.id !== rewardId),
    });
    return true;
  }

  public updateRedemptionStatus(
    redemptionId: string,
    status: "Fulfilled" | "In Processing",
  ): Redemption | null {
    const idx = this.state.redemptions.findIndex((r) => r.id === redemptionId);
    if (idx === -1) return null;
    const updated: Redemption = { ...this.state.redemptions[idx]!, status };
    const nextRedemptions = [...this.state.redemptions];
    nextRedemptions[idx] = updated;
    this.saveState({
      ...this.state,
      redemptions: nextRedemptions,
    });
    return updated;
  }

  // Reset to initial seed
  public resetToSeed() {
    const state: StaffHubState = {
      users: initialUsers,
      currentUserId: "usr-admin",
      tasks: initialTasks,
      goals: initialGoals,
      links: initialLinks,
      rewards: initialRewards,
      redemptions: initialRedemptions,
      activities: initialActivities,
      monthlyRedeemCode: getDefaultMonthlyRedeemCode(),
    };
    this.saveState(state);
  }
}

export const staffHubService = new StaffHubService();

import type { CategoryInput } from "./types";

type Seed = [name: string, icon: string, color: string];

const INCOME: Seed[] = [
  ["Students – Course Fees", "graduation-cap", "#059669"],
  ["Students – Registration Fees", "clipboard-list", "#10b981"],
  ["Students – Workshop Fees", "presentation", "#14b8a6"],
  ["Students – Internship Fees", "badge-check", "#0d9488"],
  ["Client Projects", "briefcase", "#2563eb"],
  ["Website Design Projects", "globe", "#0ea5e9"],
  ["Mobile App Development", "smartphone", "#6366f1"],
  ["Branding & Graphic Design", "palette", "#a855f7"],
  ["Digital Marketing Services", "megaphone", "#ec4899"],
  ["Consulting", "message-square", "#f59e0b"],
  ["Freelance Projects", "laptop", "#84cc16"],
  ["Other Income", "plus-circle", "#64748b"],
];

const EXPENSE_GROUPS: Record<string, Seed[]> = {
  "Office & Infrastructure": [
    ["Office Rent", "building", "#ef4444"],
    ["Maintenance", "wrench", "#f97316"],
    ["Electricity Bill", "zap", "#eab308"],
    ["Water Bill", "droplet", "#06b6d4"],
    ["Internet Bill", "wifi", "#3b82f6"],
    ["Telephone Bill", "phone", "#6366f1"],
    ["Office Supplies", "paperclip", "#8b5cf6"],
    ["Office Furniture", "armchair", "#a16207"],
    ["Cleaning & Housekeeping", "sparkles", "#14b8a6"],
  ],
  "Employee & HR": [
    ["Employee Salaries", "users", "#dc2626"],
    ["Freelancer Payments", "user-check", "#f43f5e"],
    ["Employee Incentives", "gift", "#e11d48"],
    ["Employee Travel Allowance", "car", "#fb7185"],
    ["Staff Food & Refreshments", "coffee", "#c2410c"],
    ["Recruitment Expenses", "user-plus", "#be185d"],
    ["Training & Development", "book-open", "#9333ea"],
  ],
  "Software & Technology": [
    ["Domain Renewal", "globe", "#0284c7"],
    ["Web Hosting", "server", "#0369a1"],
    ["Software Subscriptions", "app-window", "#4f46e5"],
    ["Figma Subscription", "pen-tool", "#7c3aed"],
    ["Adobe Creative Cloud", "image", "#db2777"],
    ["AI Tools Subscription", "bot", "#0891b2"],
    ["Cloud Services", "cloud", "#0ea5e9"],
    ["Server & Maintenance", "hard-drive", "#475569"],
  ],
  "Marketing & Advertising": [
    ["Google Ads", "search", "#f59e0b"],
    ["Meta Ads (Facebook / Instagram)", "thumbs-up", "#2563eb"],
    ["Social Media Marketing", "share-2", "#ec4899"],
    ["Video Production", "video", "#ef4444"],
    ["Graphic Design", "palette", "#a855f7"],
    ["Printing & Branding", "printer", "#78716c"],
    ["Promotional Activities", "megaphone", "#f97316"],
  ],
  "Business Operations": [
    ["Travel Expenses", "plane", "#0d9488"],
    ["Client Meetings", "handshake", "#65a30d"],
    ["Food & Refreshments", "utensils", "#ea580c"],
    ["Courier & Delivery", "package", "#a16207"],
    ["Bank Charges", "landmark", "#64748b"],
    ["Professional Services", "scale", "#334155"],
    ["Miscellaneous Expenses", "more-horizontal", "#94a3b8"],
  ],
};

export const EXPENSE_GROUP_NAMES = Object.keys(EXPENSE_GROUPS);

export function defaultCategories(): CategoryInput[] {
  const income: CategoryInput[] = INCOME.map(([name, icon, color]) => ({
    category_name: name,
    category_type: "income",
    category_group: null,
    icon,
    color,
    is_default: true,
    is_active: true,
  }));
  const expense: CategoryInput[] = Object.entries(EXPENSE_GROUPS).flatMap(([group, seeds]) =>
    seeds.map(([name, icon, color]) => ({
      category_name: name,
      category_type: "expense" as const,
      category_group: group,
      icon,
      color,
      is_default: true,
      is_active: true,
    })),
  );
  return [...income, ...expense];
}

export const COLOR_SWATCHES = [
  "#059669", "#10b981", "#14b8a6", "#0ea5e9", "#2563eb", "#4f46e5", "#7c3aed", "#a855f7",
  "#db2777", "#e11d48", "#ef4444", "#f97316", "#f59e0b", "#eab308", "#84cc16", "#65a30d",
  "#a16207", "#78716c", "#64748b", "#334155",
];

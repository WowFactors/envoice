import { addMonths, getDaysInMonth, startOfMonth, subMonths } from "date-fns";
import type { Category, PaymentMode, RecurringInput, TransactionInput } from "./types";
import { toISODate } from "./format";

/** Deterministic PRNG so demo data is stable between reloads. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STUDENTS = [
  "Ananya Rao", "Rahul Menon", "Priya Nair", "Arjun Pillai", "Sneha Iyer", "Karthik R", "Divya S",
  "Vishnu Prasad", "Meera Krishnan", "Aditya Kumar", "Fathima Zain", "Nikhil Varma", "Lakshmi P",
  "Rohan Das", "Gayathri M", "Sanjay T",
];
const CLIENTS = [
  "Greenleaf Organics", "Malabar Spices Co.", "Coastal Realty", "Nimbus Fintech", "Spark Dental Clinic",
  "Urban Threads", "Kochi Kitchens", "BluePeak Travels",
];
const COURSES = ["UI/UX Design", "Graphic Design", "Web Design", "Motion Design"];

export interface DemoPlan {
  rules: (RecurringInput & { key: string })[];
  build(ruleIds: Record<string, string>): TransactionInput[];
}

/**
 * Six months of realistic data for a small design academy + studio,
 * ending today. Fixed costs are linked to recurring schedules.
 */
export function demoPlan(categories: Category[], today: Date): DemoPlan {
  const cat = (name: string, type: "income" | "expense") =>
    categories.find((c) => c.category_type === type && c.category_name === name)?.id ?? null;
  const firstMonth = startOfMonth(subMonths(today, 5));
  const todayIso = toISODate(today);
  const startIso = toISODate(firstMonth);

  const rules: DemoPlan["rules"] = [
    { key: "rent", title: "Office Rent", amount: 28000, category_id: cat("Office Rent", "expense"), payment_mode: "Bank Transfer", frequency: "monthly", start_date: startIso, end_date: null, is_active: true, notes: "Monthly lease", is_demo: true },
    { key: "internet", title: "Internet Bill – Fiber 300 Mbps", amount: 1499, category_id: cat("Internet Bill", "expense"), payment_mode: "UPI", frequency: "monthly", start_date: toISODate(addDaysSafe(firstMonth, 4)), end_date: null, is_active: true, notes: null, is_demo: true },
    { key: "figma", title: "Figma Professional (3 seats)", amount: 3600, category_id: cat("Figma Subscription", "expense"), payment_mode: "Credit Card", frequency: "monthly", start_date: toISODate(addDaysSafe(firstMonth, 9)), end_date: null, is_active: true, notes: null, is_demo: true },
    { key: "adobe", title: "Adobe Creative Cloud – All Apps", amount: 4230, category_id: cat("Adobe Creative Cloud", "expense"), payment_mode: "Credit Card", frequency: "monthly", start_date: toISODate(addDaysSafe(firstMonth, 11)), end_date: null, is_active: true, notes: null, is_demo: true },
    { key: "ai", title: "ChatGPT / Claude Team", amount: 3400, category_id: cat("AI Tools Subscription", "expense"), payment_mode: "Credit Card", frequency: "monthly", start_date: toISODate(addDaysSafe(firstMonth, 14)), end_date: null, is_active: true, notes: null, is_demo: true },
    { key: "salary", title: "Employee Salaries", amount: 92000, category_id: cat("Employee Salaries", "expense"), payment_mode: "Bank Transfer", frequency: "monthly", start_date: toISODate(addDaysSafe(firstMonth, 0)), end_date: null, is_active: true, notes: "3 staff", is_demo: true },
  ];

  return {
    rules,
    build(ruleIds) {
      const r = rng(20261222);
      const between = (a: number, b: number) => Math.round((a + r() * (b - a)) / 50) * 50;
      const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
      const out: TransactionInput[] = [];
      const add = (
        type: "income" | "expense",
        title: string,
        amount: number,
        catName: string,
        date: Date,
        mode: PaymentMode,
        extra: Partial<TransactionInput> = {},
      ) => {
        const iso = toISODate(date);
        if (iso > todayIso) return;
        out.push({
          transaction_type: type,
          title,
          amount,
          category_id: cat(catName, type),
          transaction_date: iso,
          payment_mode: mode,
          notes: null,
          is_demo: true,
          recurring_id: null,
          recurring_date: null,
          ...extra,
        });
      };

      for (let m = 0; m < 6; m++) {
        const month = addMonths(firstMonth, m);
        const dim = getDaysInMonth(month);
        const day = (d: number) => new Date(month.getFullYear(), month.getMonth(), Math.min(d, dim));
        const rd = (a = 1, b = dim) => day(a + Math.floor(r() * (b - a + 1)));
        // A slower month (2nd) and a strong festive month (4th) make the charts interesting.
        const season = m === 1 ? 0.65 : m === 3 ? 1.3 : 1;

        /* ---------- Income ---------- */
        const admissions = Math.round((5 + r() * 4) * season);
        for (let i = 0; i < admissions; i++) {
          const s = pick(STUDENTS);
          const course = pick(COURSES);
          add("income", `${course} – ${s}`, between(14000, 28000), "Students – Course Fees", rd(1, 20), pick(["UPI", "Bank Transfer", "UPI", "Cash"]));
          if (r() < 0.6) add("income", `Registration – ${s}`, 1500, "Students – Registration Fees", rd(1, 20), "UPI");
        }
        const workshopDay = rd(8, 26);
        const seats = Math.round((8 + r() * 10) * season);
        add("income", `Weekend Figma Workshop (${seats} seats)`, seats * 1200, "Students – Workshop Fees", workshopDay, "UPI");
        if (r() < 0.5) add("income", "Internship programme fee", between(5000, 9000) * 2, "Students – Internship Fees", rd(), "Bank Transfer");

        const projects = 1 + Math.floor(r() * 2 * season);
        for (let i = 0; i < projects; i++)
          add("income", `${pick(CLIENTS)} – milestone payment`, between(30000, 75000), "Client Projects", rd(5, 28), "Bank Transfer");
        if (r() < 0.75) add("income", `Website redesign – ${pick(CLIENTS)}`, between(25000, 60000), "Website Design Projects", rd(), "Bank Transfer");
        if (r() < 0.5) add("income", `Brand identity – ${pick(CLIENTS)}`, between(18000, 40000), "Branding & Graphic Design", rd(), "Bank Transfer");
        if (r() < 0.35) add("income", "UX audit consulting", between(10000, 20000), "Consulting", rd(), "UPI");
        if (r() < 0.4) add("income", "Freelance illustration set", between(6000, 15000), "Freelance Projects", rd(), "UPI");
        if (m === 3) add("income", "Mobile app MVP – Nimbus Fintech", 85000, "Mobile App Development", day(18), "Bank Transfer");
        if (r() < 0.3) add("income", "Portfolio review sessions", between(2000, 5000), "Other Income", rd(), "Cash");

        /* ---------- Fixed costs (linked to recurring schedules) ---------- */
        for (const rule of rules) {
          const due = new Date(month.getFullYear(), month.getMonth(), Math.min(Number(rule.start_date.slice(8, 10)), dim));
          if (toISODate(due) > todayIso) continue;
          // Paid on the due date or a day or two later.
          const paidOn = new Date(due);
          paidOn.setDate(Math.min(dim, due.getDate() + Math.floor(r() * 3)));
          if (toISODate(paidOn) > todayIso) continue;
          const catName = categories.find((c) => c.id === rule.category_id)?.category_name ?? "Miscellaneous Expenses";
          add("expense", rule.title, rule.amount, catName, paidOn, rule.payment_mode, {
            recurring_id: ruleIds[rule.key] ?? null,
            recurring_date: ruleIds[rule.key] ? toISODate(due) : null,
          });
        }

        /* ---------- Variable costs ---------- */
        add("expense", "KSEB electricity bill", between(3200, 5400), "Electricity Bill", day(7), "UPI");
        add("expense", "Water bill", between(300, 600), "Water Bill", day(10), "UPI");
        add("expense", "Google Ads – course leads", Math.round(between(8000, 16000) * season), "Google Ads", rd(3, 25), "Credit Card");
        add("expense", "Instagram / Facebook campaign", between(6000, 12000), "Meta Ads (Facebook / Instagram)", rd(3, 25), "Credit Card");
        add("expense", "Freelance motion designer", between(8000, 18000), "Freelancer Payments", rd(10, 28), "UPI");
        add("expense", "Housekeeping service", 3500, "Cleaning & Housekeeping", day(3), "Cash");
        for (let i = 0; i < 3 + Math.floor(r() * 3); i++)
          add("expense", pick(["Team lunch", "Tea & snacks", "Coffee supplies"]), between(400, 2200), "Staff Food & Refreshments", rd(), pick(["UPI", "Cash"]));
        if (r() < 0.7) add("expense", "Stationery & printer ink", between(800, 2500), "Office Supplies", rd(), "UPI");
        if (r() < 0.5) add("expense", "Client meeting – Kochi", between(1200, 3500), "Client Meetings", rd(), "Debit Card");
        if (r() < 0.5) add("expense", "Cab & train to client site", between(1500, 5000), "Travel Expenses", rd(), "UPI");
        if (r() < 0.4) add("expense", "Courier – certificates", between(300, 900), "Courier & Delivery", rd(), "Cash");
        add("expense", "Bank charges & GST on fees", between(150, 600), "Bank Charges", day(28), "Bank Transfer");
        if (m === 0) add("expense", "Domain renewals (.com, .in)", 2600, "Domain Renewal", day(12), "Credit Card");
        if (m === 0 || m === 3) add("expense", "Cloud hosting – quarterly", 7500, "Web Hosting", day(15), "Credit Card");
        if (m === 2) add("expense", "Ergonomic chairs (2)", 18000, "Office Furniture", day(16), "Debit Card");
        if (m === 3) add("expense", "Festive bonus", 30000, "Employee Incentives", day(20), "Bank Transfer");
        if (m === 3) add("expense", "Brochure & standee printing", 6500, "Printing & Branding", day(9), "UPI");
        if (m === 4) add("expense", "AC servicing", 2800, "Maintenance", day(13), "Cash");
        if (m === 5) add("expense", "CA – GST filing", 5000, "Professional Services", day(10), "Bank Transfer");
      }
      return out;
    },
  };
}

function addDaysSafe(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

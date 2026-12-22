import {
  AppWindow, Armchair, BadgeCheck, Bot, BookOpen, Briefcase, Building, Car, ClipboardList, Cloud,
  Coffee, Droplet, Gift, Globe, GraduationCap, Handshake, HardDrive, Image, Landmark, Laptop,
  Megaphone, MessageSquare, MoreHorizontal, Package, Palette, Paperclip, PenTool, Phone, Plane,
  PlusCircle, Presentation, Printer, Scale, Search, Server, Share2, Smartphone, Sparkles, Tag,
  ThumbsUp, UserCheck, UserPlus, Users, Utensils, Video, Wifi, Wrench, Zap, Home, Heart, Star,
  ShoppingCart, Wallet, Receipt, PiggyBank, TrendingUp, Music, Camera, Truck, Fuel, Shield,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const ICONS: Record<string, LucideIcon> = {
  "app-window": AppWindow, armchair: Armchair, "badge-check": BadgeCheck, bot: Bot,
  "book-open": BookOpen, briefcase: Briefcase, building: Building, car: Car,
  "clipboard-list": ClipboardList, cloud: Cloud, coffee: Coffee, droplet: Droplet, gift: Gift,
  globe: Globe, "graduation-cap": GraduationCap, handshake: Handshake, "hard-drive": HardDrive,
  image: Image, landmark: Landmark, laptop: Laptop, megaphone: Megaphone,
  "message-square": MessageSquare, "more-horizontal": MoreHorizontal, package: Package,
  palette: Palette, paperclip: Paperclip, "pen-tool": PenTool, phone: Phone, plane: Plane,
  "plus-circle": PlusCircle, presentation: Presentation, printer: Printer, scale: Scale,
  search: Search, server: Server, "share-2": Share2, smartphone: Smartphone, sparkles: Sparkles,
  tag: Tag, "thumbs-up": ThumbsUp, "user-check": UserCheck, "user-plus": UserPlus, users: Users,
  utensils: Utensils, video: Video, wifi: Wifi, wrench: Wrench, zap: Zap, home: Home, heart: Heart,
  star: Star, "shopping-cart": ShoppingCart, wallet: Wallet, receipt: Receipt,
  "piggy-bank": PiggyBank, "trending-up": TrendingUp, music: Music, camera: Camera, truck: Truck,
  fuel: Fuel, shield: Shield,
};

export const ICON_NAMES = Object.keys(ICONS);

export function CategoryIcon({
  icon,
  color,
  size = "md",
  className,
}: {
  icon?: string | null;
  color?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const Icon = (icon && ICONS[icon]) || Tag;
  const box = size === "sm" ? "size-7" : size === "lg" ? "size-10" : "size-8";
  const ic = size === "sm" ? "size-3.5" : size === "lg" ? "size-5" : "size-4";
  const c = color || "#64748b";
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-lg", box, className)}
      style={{ backgroundColor: `${c}1a`, color: c }}
    >
      <Icon className={ic} />
    </span>
  );
}

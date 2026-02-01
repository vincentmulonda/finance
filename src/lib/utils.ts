import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRole(role: string | undefined) {
  if (!role) return "Member";
  switch (role) {
    case "sudoAccountant":
      return "Management";
    case "admin":
      return "Admin";
    case "member":
    default:
      return "Member";
  }
}

// Helper to create a query args object or return "skip" for Convex
export function queryArgs<T extends object | undefined>(args: T): T | "skip" {
  return args ? args : "skip";
}


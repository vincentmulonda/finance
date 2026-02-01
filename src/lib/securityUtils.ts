import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function escapeHtml(text: string): string {
  if (!text) return "";
  const htmlEscapes: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
    "/": "&#x2F;",
    "`": "&#x60;",
    "=": "&#x3D;",
  };
  
  return text.replace(/[&<>"'`=/]/g, (char) => htmlEscapes[char]);
}

export function sanitizeMessageContent(content: string): string {
  if (!content) return "";
  
  let sanitized = escapeHtml(content);
  
  sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  sanitized = sanitized.replace(/\b(javascript|data):/gi, "blocked:");
  sanitized = sanitized.replace(/\bon\w+\s*=/gi, "data-blocked-event=");
  sanitized = sanitized.replace(/<(iframe|object|embed|form)[^>]*>/gi, "");
  sanitized = sanitized.replace(/<\/(iframe|object|embed|form)>/gi, "");
  
  return sanitized.trim();
}

export function sanitizeFilename(filename: string): string {
  if (!filename) return "unnamed";
  const sanitized = filename.replace(/[\\/]/g, "_");
  const clean = sanitized.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
  return clean.slice(0, 255) || "unnamed";
}

export function sanitizePhoneNumber(phone: string): string | null {
  if (!phone) return null;
  const sanitized = phone.replace(/[^+\d\s\-()]/g, "");
  if (sanitized.length < 9 || sanitized.length > 13) {
    return null;
  }
  return sanitized;
}

export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function truncateText(text: string, maxLength: number): string {
  if (!text || text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + "...";
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

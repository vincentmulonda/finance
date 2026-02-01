/**
 * Malawian Phone Number Utilities
 * Validates and normalizes phone numbers for TNM and Airtel networks
 * Expected input format: 10 digits starting with 0 (e.g., 0990513770)
 * Output format: +265XXXXXXXXX (9 digits after country code)
 */

// Valid Malawian network prefixes (after removing leading 0)
const TNM_PREFIXES = ["88", "89", "77"];
const AIRTEL_PREFIXES = ["98", "99"];

export interface PhoneValidationResult {
  isValid: boolean;
  formatted: string;
  error?: string;
}

/**
 * Validates and normalizes a Malawian phone number
 * @param phone - The phone number to validate (10 digits starting with 0, e.g., 0990513770)
 * @returns Validation result with formatted phone number (+265XXXXXXXXX) or error message
 */
export function validateMalawianPhone(phone: string): PhoneValidationResult {
  // Remove all whitespace
  const cleaned = phone.trim().replace(/\s+/g, "");

  if (!cleaned) {
    return {
      isValid: false,
      formatted: "",
      error: "Phone number is required",
    };
  }

  // Check if user included country code (handle both cases)
  let numberToValidate = cleaned;
  
  if (cleaned.startsWith("+265")) {
    numberToValidate = cleaned.substring(4); // Remove +265
  } else if (cleaned.startsWith("265")) {
    numberToValidate = cleaned.substring(3); // Remove 265
  }

  // Validate length - expect 10 digits (local format with leading 0) or 9 digits (without leading 0)
  if (numberToValidate.length !== 10 && numberToValidate.length !== 9) {
    return {
      isValid: false,
      formatted: "",
      error: "Phone number must be 10 digits (e.g., 0990513770)",
    };
  }

  // Validate that it's all digits
  if (!/^\d+$/.test(numberToValidate)) {
    return {
      isValid: false,
      formatted: "",
      error: "Phone number must contain only digits",
    };
  }
  let prefix: string;
  let digitsForFormat: string;
  
  if (numberToValidate.length === 10) {
    // Local format: 0990513770 -> prefix is "99" (after leading 0)
    if (!numberToValidate.startsWith("0")) {
      return {
        isValid: false,
        formatted: "",
        error: "Phone number must start with 0 (e.g., 0990513770)",
      };
    }
    prefix = numberToValidate.substring(1, 3); // Get digits after leading 0
    digitsForFormat = numberToValidate.substring(1); // Remove leading 0 for storage
  } else {
    // 9-digit format (already without country code)
    prefix = numberToValidate.substring(0, 2);
    digitsForFormat = numberToValidate;
  }

  // Check if it's a valid Malawian network prefix
  const isTnm = TNM_PREFIXES.includes(prefix);
  const isAirtel = AIRTEL_PREFIXES.includes(prefix);

  if (!isTnm && !isAirtel) {
    const validPrefixes = [...new Set([...TNM_PREFIXES, ...AIRTEL_PREFIXES])];
    return {
      isValid: false,
      formatted: "",
      error: `Invalid network prefix. Valid prefixes: ${validPrefixes.join(", ")}`,
    };
  }

  // Format and return with +265 prefix
  const formatted = `+265${digitsForFormat}`;
  return {
    isValid: true,
    formatted,
  };
}

/**
 * Normalizes a phone number to the standard +265 format
 * @param phone - The phone number to normalize
 * @returns Normalized phone number with +265 prefix, or empty string if invalid
 */
export function normalizeMalawianPhone(phone: string): string {
  const result = validateMalawianPhone(phone);
  return result.isValid ? result.formatted : "";
}

/**
 * Formats a phone number for display
 * @param phone - The phone number to format
 * @returns Formatted phone number (e.g., +265 990 513 770)
 */
export function formatPhoneDisplay(phone: string): string {
  const normalized = normalizeMalawianPhone(phone);
  if (!normalized) return phone;

  // Format as +265 XXX XXX XXX
  return normalized.replace(/(\+265)(\d{3})(\d{3})(\d{3})/, "$1 $2 $3 $4");
}

/**
 * Checks if a string is a valid phone number format for input
 * @param phone - The phone number to check
 * @returns true if the input looks like a valid phone number
 */
export function isValidPhoneInput(phone: string): boolean {
  const cleaned = phone.trim().replace(/\s+/g, "");

  // Allow formats:
  // +265XXXXXXXXX (11 chars after +, 9 digits)
  // 265XXXXXXXXX (10 chars, 9 digits)
  // 0XXXXXXXXX (10 digits starting with 0 - local format)
  // XXXXXXXXX (9 digits - local format without leading 0)
  const validPatterns = [
    /^\+265\d{9}$/,
    /^265\d{9}$/,
    /^0\d{9}$/,
    /^\d{9}$/,
  ];

  return validPatterns.some((pattern) => pattern.test(cleaned));
}

/**
 * Gets the network name from a phone number
 * @param phone - The phone number to check
 * @returns "TNM", "Airtel", or "Unknown"
 */
export function getNetworkName(phone: string): string {
  const cleaned = phone.trim().replace(/\s+/g, "");

  let numberToCheck = cleaned;
  if (cleaned.startsWith("+265")) {
    numberToCheck = cleaned.substring(4);
  } else if (cleaned.startsWith("265")) {
    numberToCheck = cleaned.substring(3);
  }

  // Handle 10-digit format with leading 0
  if (numberToCheck.length === 10 && numberToCheck.startsWith("0")) {
    numberToCheck = numberToCheck.substring(1);
  }

  if (numberToCheck.length !== 9) {
    return "Unknown";
  }

  const prefix = numberToCheck.substring(0, 2);

  if (TNM_PREFIXES.includes(prefix)) {
    return "TNM";
  }
  if (AIRTEL_PREFIXES.includes(prefix)) {
    return "Airtel";
  }

  return "Unknown";
}

/**
 * Formats a phone number for masked display
 * @param phone - The phone number to format (+265XXXXXXXXX or 0XXXXXXXXX)
 * @returns Masked phone number (e.g., 099*****)
 */
export function formatPhoneMask(phone: string): string {
  if (!phone || !phone.trim()) return "";

  const normalized = normalizeMalawianPhone(phone);
  if (!normalized) return "";

  // Get the 9 digits after +265
  const digits = normalized.replace("+265", "");
  if (digits.length !== 9) return phone;

  // Return masked format: first 3 digits + *****
  return `0${digits.substring(0, 3)}*****`;
}



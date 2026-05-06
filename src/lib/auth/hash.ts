import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

// ═══════════════════════════════════
// PASSWORD HASH KARO
// ═══════════════════════════════════
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  const hashedPassword = await bcrypt.hash(password, salt);
  return hashedPassword;
}

// ═══════════════════════════════════
// PASSWORD VERIFY KARO
// ═══════════════════════════════════
export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  const isMatch = await bcrypt.compare(password, hashedPassword);
  return isMatch;
}

// ═══════════════════════════════════
// PASSWORD STRENGTH CHECK
// ═══════════════════════════════════
export function checkPasswordStrength(password: string): {
  isValid: boolean;
  message: string;
} {
  if (password.length < 8) {
    return {
      isValid: false,
      message: "Password kam se kam 8 characters ka hona chahiye",
    };
  }

  if (!/[A-Z]/.test(password)) {
    return {
      isValid: false,
      message: "Password mein kam se kam ek capital letter hona chahiye",
    };
  }

  if (!/[0-9]/.test(password)) {
    return {
      isValid: false,
      message: "Password mein kam se kam ek number hona chahiye",
    };
  }

  return {
    isValid: true,
    message: "Password strong hai",
  };
}
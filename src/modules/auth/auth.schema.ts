import { z } from "zod";
import { passwordSchema } from "@/lib/password";

const email = z.string().trim().toLowerCase().email("Geçerli bir e-posta girin").max(254);

export const registerSchema = z.object({
  email,
  fullName: z.string().trim().min(3).max(100),
  password: passwordSchema,
});
export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
export const requestResetSchema = z.object({ email });
export const resetPasswordSchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema });
export const tokenSchema = z.object({ token: z.string().min(20).max(200) });

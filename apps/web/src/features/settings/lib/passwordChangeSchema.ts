import { z } from "zod";
import { passwordRule } from "../../auth/schemas";
import { settingsWording } from "../wording";

/**
 * Settings → Security's change-password form, mirroring `ChangePasswordRequest`'s server rules.
 *
 * The strength rule is the one from `features/auth/schemas`, not a copy of it — signup, invite accept,
 * reset and this screen all promise the same thing about a password.
 */
export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, { error: () => settingsWording.text("common.enterYourCurrentPassword") }),
    newPassword: passwordRule,
    confirmPassword: z.string().min(1, { error: () => settingsWording.text("passwordChangeSchema.reEnterYourNewPassword") }),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    error: () => settingsWording.text("passwordChangeSchema.thosePasswordsDontMatch"),
    path: ["confirmPassword"],
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    error: () => settingsWording.text("passwordChangeSchema.chooseAPasswordDifferentFrom"),
    path: ["newPassword"],
  });

export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>;

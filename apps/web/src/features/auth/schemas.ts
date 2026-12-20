import { z } from "zod";
import { termsRequiredMessage } from "../../lib/errorCodes";
import { WORKSPACE_MODES } from "./api/types";
import { signInWording } from "./wording";

/**
 * Client-side validation mirroring the server's Bean Validation — deliberate duplication: instant feedback here, the
 * server because a client can be bypassed. Messages are kept identical.
 */

/**
 * The mockup's own words: "Use at least 8 characters, with one number."
 *
 * Exported so Settings → Security reuses it rather than restating it — a second copy is a second
 * chance for the client's rule and `PasswordPolicy`'s to drift apart.
 */
export const passwordRule = z
  .string()
  .min(8, { error: () => signInWording.text("schemas.useAtLeast8Characters") })
  // BCrypt's ceiling is 72 *bytes*, so an accented or emoji password runs out sooner than its
  // character count suggests. Measuring characters here let the server's encoder throw instead.
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    error: () => signInWording.text("schemas.useAtMost72Characters"),
  })
  .regex(/\d/, { error: () => signInWording.text("schemas.includeAtLeastOneNumber") });

/** The terms tick (#928): required on every signup door, in the mockups' own words. */
const termsAccepted = z.boolean().refine((ticked) => ticked, { error: () => termsRequiredMessage() });

// Trimmed before validating, and the server does the same on the way in: a pasted address routinely
// carries a trailing space, and telling someone their own address is malformed over it is absurd.
const email = z
  .string()
  .trim()
  .min(1, { error: () => signInWording.text("schemas.enterYourWorkEmail") })
  .email({ error: () => signInWording.text("verifyEmailPage.thatDoesntLookLikeA") });

const signInEmail = z.string().trim().min(1, { error: () => signInWording.text("schemas.enterYourEmail") }).email({ error: () => signInWording.text("verifyEmailPage.thatDoesntLookLikeA") });

/** Sign-in's first step, and the SSO screen's one field. */
export const loginEmailSchema = z.object({ email: signInEmail });

/** Sign-in's second step, where the address stays editable beside the password. */
export const loginSchema = z.object({
  email: signInEmail,
  password: z.string().min(1, { error: () => signInWording.text("schemas.enterYourPassword") }),
});

export const signupSchema = z
  .object({
    fullName: z.string().min(1, { error: () => signInWording.text("schemas.enterYourFullName") }).max(160, { error: () => signInWording.text("schemas.thatNameIsTooLong") }),
    email,
    password: passwordRule,
    confirmPassword: z.string().min(1, { error: () => signInWording.text("schemas.reEnterYourPassword") }),
    termsAccepted,
  })
  .refine((values) => values.password === values.confirmPassword, {
    error: () => signInWording.text("schemas.thosePasswordsDontMatch"),
    path: ["confirmPassword"],
  });

/**
 * Accepting an invitation: the invitee sets a name and a password (entered twice). No email — it is the
 * invitation's, shown read-only, never theirs to choose.
 */
export const acceptInviteSchema = z
  .object({
    fullName: z.string().min(1, { error: () => signInWording.text("schemas.enterYourFullName") }).max(160, { error: () => signInWording.text("schemas.thatNameIsTooLong") }),
    password: passwordRule,
    confirmPassword: z.string().min(1, { error: () => signInWording.text("schemas.reEnterYourPassword") }),
    termsAccepted,
  })
  .refine((values) => values.password === values.confirmPassword, {
    error: () => signInWording.text("schemas.thosePasswordsDontMatch"),
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, { error: () => signInWording.text("schemas.enterYourEmail") }).email({ error: () => signInWording.text("verifyEmailPage.thatDoesntLookLikeA") }),
});

/** Choosing the replacement password — same rules and words as signup, because it is the same field. */
export const resetPasswordSchema = z
  .object({
    password: passwordRule,
    confirmPassword: z.string().min(1, { error: () => signInWording.text("schemas.reEnterYourPassword") }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    error: () => signInWording.text("schemas.thosePasswordsDontMatch"),
    path: ["confirmPassword"],
  });

export const workspaceSchema = z.object({
  // Deliberately no default: an agency and an in-house team see different screens, so nobody is
  // put in one by not noticing the question.
  mode: z.enum(WORKSPACE_MODES, { error: () => signInWording.text("schemas.chooseWhoYouHireFor") }),
  name: z.string().trim().min(1, { error: () => signInWording.text("schemas.enterYourOrganizationsName") }).max(160, { error: () => signInWording.text("schemas.thatNameIsTooLong") }),
  /** Asked only while founding, and only where the deployment names an agreement: the form checks it then. */
  dpaAccepted: z.boolean(),
});

export const inviteSchema = z.object({
  invites: z
    .array(
      z.object({
        // Blank rows are allowed and skipped on submit — the mockup starts with two empty rows, and
        // refusing to continue because the user did not fill them in would be absurd.
        email: z.string().refine((value) => value === "" || z.string().email().safeParse(value).success, {
          error: () => signInWording.text("verifyEmailPage.thatDoesntLookLikeA"),
        }),
        role: z.enum(["ADMIN", "MEMBER"]),
      }),
    )
    // A typed repeat once went as two emails, the second killing the first's link.
    .superRefine((invites, context) => {
      const listed = new Set<string>();
      invites.forEach((invite, index) => {
        const key = invite.email.trim().toLowerCase();
        if (key === "") return;
        if (listed.has(key)) {
          context.addIssue({ code: "custom", path: [index, "email"], message: signInWording.text("schemas.alreadyListedAbove") });
        }
        listed.add(key);
      });
    }),
});

/**
 * Two-factor codes, read as the server reads them: an app's six digits with any grouping space dropped, and a recovery
 * code's sixteen characters with its hyphens, spaces and case forgiven. What is sent is what was typed, trimmed.
 */
export function isAuthenticatorCode(value: string): boolean {
  return /^\d{6}$/.test(value.replace(/\s/g, ""));
}

export function isRecoveryCode(value: string): boolean {
  return /^[A-Z2-7]{16}$/.test(value.replace(/[\s-]/g, "").toUpperCase());
}

export const authenticatorCodeSchema = z.object({
  code: z.string().refine(isAuthenticatorCode, { error: () => signInWording.text("schemas.enterThe6DigitCode") }),
});

export const recoveryCodeSchema = z.object({
  code: z.string().refine(isRecoveryCode, { error: () => signInWording.text("schemas.enterARecoveryCodeLike") }),
});

/** Settings' changes take either: whichever the person has to hand. */
export const secondFactorCodeRule = z
  .string()
  .refine((value) => isAuthenticatorCode(value) || isRecoveryCode(value), { error: () => signInWording.text("schemas.enterA6DigitCode") });

export type SecondFactorCodeValues = z.infer<typeof authenticatorCodeSchema>;

export type LoginEmailValues = z.infer<typeof loginEmailSchema>;
export type LoginValues = z.infer<typeof loginSchema>;
export type SignupValues = z.infer<typeof signupSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type AcceptInviteValues = z.infer<typeof acceptInviteSchema>;
export type WorkspaceValues = z.infer<typeof workspaceSchema>;

/** The invite step's role options, taken from Signup.dc.html. */
export const INVITE_ROLES = ["MEMBER", "ADMIN"] as const;

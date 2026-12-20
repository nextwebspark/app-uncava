import { z } from "zod";
import { toBrowsableUrl } from "./url";
import { sharedWording } from "./shared/wording";

/**
 * Zod pieces for the two field shapes a text input gets wrong on its own, shared by every form that
 * collects optional research: a company capture, a candidate profile, and whatever collects the next
 * one. Both are about the same thing — an untouched input posts `""`, which is not a value.
 */

/**
 * A number typed into a text input arrives as a string, and an untouched one as `""`. Coercing
 * blindly would send `NaN`, and `z.coerce.number()` reads `""` as 0 — a company with no published
 * headcount would be filed as having none, which is a different claim. So: empty means omitted.
 */

/** A field's name, or a function reading it: a schema built at import reads its words when an error is shown. */
export type FieldLabel = string | (() => string);

const labelOf = (label: FieldLabel) => (typeof label === "function" ? label() : label);

export const optionalNumber = (label: FieldLabel, max: number) =>
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? undefined : Number(value)))
    .refine((value) => value === undefined || Number.isFinite(value), {
      error: () => sharedWording.text("formFields.labelMustBeANumber", { label: labelOf(label) }),
    })
    .refine((value) => value === undefined || !Number.isFinite(value) || value >= 0, {
      error: () => sharedWording.text("formFields.labelMustBeOrGreater", { label: labelOf(label) }),
    })
    .refine((value) => value === undefined || value <= max, {
      error: () => sharedWording.text("formFields.thatLabelLooksLikeA", { label: labelOf(label).toLowerCase() }),
    });

/**
 * {@link optionalNumber} for a field the server stores as a whole number. It read "2,500.75" as 2500 without a word,
 * and an itemised package whose lines no longer summed to its total lost the lines.
 */
export const optionalWholeNumber = (label: FieldLabel, max: number) =>
  optionalNumber(label, max).refine((value) => value === undefined || Number.isInteger(value), {
    error: () => sharedWording.text("formFields.labelMustBeAWhole", { label: labelOf(label) }),
  });

/**
 * The server drops an address it cannot parse rather than refusing the whole write, which is right
 * for the plugin — a bad URL should not cost the record — and wrong for a form, where it means a typo
 * posts, toasts success, and vanishes. So a form holds itself to the stricter rule: what the server
 * would keep, it accepts; what the server would drop, it refuses while the field is still on screen.
 */
export const optionalWebAddress = (label: FieldLabel) =>
  z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === "" || toBrowsableUrl(value) !== null, {
      error: () => sharedWording.text("formFields.thatLabelDoesNotLook", { label: labelOf(label) }),
    });

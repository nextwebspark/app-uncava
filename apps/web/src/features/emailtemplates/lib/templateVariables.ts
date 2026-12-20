import {
  signatureNotInWords,
  templateTokenOptions,
  tokenNameOf,
  tokenUsesIn,
} from "../../outreach/lib/sequenceTokens";
import { emailTemplatesWording } from "../wording";

/** The variables a template may hold here: the sequence bar's, less the opener. */
export function templateVocabulary(bookingLinkOffered: boolean): string[] {
  return templateTokenOptions(bookingLinkOffered).map(tokenNameOf);
}

/**
 * What is wrong with the variables in `text`, in the server's words, or null: a variable no email can fill would reach
 * the executive as typed, so a template never keeps one.
 */
export function variableProblemOf(text: string, vocabulary: readonly string[]): string | null {
  for (const use of tokenUsesIn(text)) {
    if (use.name === "signature") return signatureNotInWords();
    if (use.name === "opener") return emailTemplatesWording.text("templateVariables.openerRefused", { token: "{{opener}}" });
    if (!vocabulary.includes(use.name)) {
      return emailTemplatesWording.text("templateVariables.unknownVariable", { token: `{{${use.name}}}` });
    }
    if (use.name === "bookingLink" && use.fallback !== null) {
      return emailTemplatesWording.text("templateVariables.aBookingLinkCannotHave");
    }
  }
  return null;
}

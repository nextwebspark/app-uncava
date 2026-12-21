import type { ListboxOption } from "../../components/ui/ListboxSelect";
import { ENGLISH } from "./languages";
import type { ShownLanguage } from "./useShownLanguages";
import { sharedWording } from "../shared/wording";

/** The shown languages as a picker lists them, each in its own name, a Beta one tagged. */
export function languageSelectOptions(shown: readonly ShownLanguage[]): ListboxOption<string>[] {
  return shown.map((language) => ({
    value: language.code,
    label: language.name,
    badge: language.status === "BETA" ? sharedWording.text("languageOptions.beta") : undefined,
  }));
}

/** Whether there is a language to choose: one besides English is shown here. Until then no picker is drawn. */
export function offersLanguageChoice(shown: readonly ShownLanguage[]): boolean {
  return shown.some((language) => language.code !== ENGLISH.code);
}

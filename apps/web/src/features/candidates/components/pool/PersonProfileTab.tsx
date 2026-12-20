import { CollapsibleSection } from "../../../../components/ui/CollapsibleSection";
import { DetailGrid, DetailTile } from "../../../../components/ui/DetailList";
import { formatInstantDate } from "../../../../lib/format";
import type { PersonRecord } from "../../api/types";
import { useCountries } from "../../../../lib/countries";
import {
  CANDIDATE_SOURCE_STYLES,
  candidateGenderLabel,
  localNationalUnsetLabel,
  localNationalLabel,
} from "../../lib/candidateVocabulary";
import { compensationFoldSummary } from "../../lib/profileFolds";
import type { ProfileSection, useProfileSections } from "../../lib/useProfileSections";
import { BackgroundStaffNote } from "../CandidateFieldGroups";
import { CareerTimeline } from "../CareerTimeline";
import { CompensationSummary } from "../CompensationSummary";
import { ClampedText } from "../ProfileParts";
import { ResearchedProfileSections } from "../ResearchedProfileSections";
import { candidatesWording } from "../../wording";

/**
 * The Profile tab: the profile every position shares, read here and edited from a position's own drawer — the summary
 * open, the rest folded, as the executive drawer's, remembered per viewer in the same place.
 */
export function PersonProfileTab({
  person,
  sections,
}: {
  person: PersonRecord;
  sections: ReturnType<typeof useProfileSections>;
}) {
  const fold = (id: ProfileSection) => ({ id, open: sections.isOpen(id), onToggle: () => sections.toggle(id) });
  const { countries } = useCountries();
  const nationality = person.nationality
    ? (countries.find((country) => country.code === person.nationality)?.name ?? person.nationality)
    : null;
  const background = [person.seniority, nationality, candidateGenderLabel(person.gender),
    person.yearsExperience != null ? candidatesWording.text("personProfileTab.years", { years: person.yearsExperience }) : null].filter(Boolean);
  const current = person.career[0];

  return (
    <div className="flex flex-col gap-1">
      <CollapsibleSection
        {...fold("summary")}
        title={candidatesWording.text("candidateProfile.summary")}
        summary={person.summary ? truncate(person.summary, 90) : candidatesWording.text("personProfileTab.notWrittenYet")}
      >
        <div className="pb-3">
          <ClampedText
            text={person.summary ?? candidatesWording.text("personProfileTab.noSummaryWrittenYet")}
            className="text-[13px]/[1.6] text-u-text2"
          />
        </div>
      </CollapsibleSection>
      <CollapsibleSection
        {...fold("experience")}
        title={candidatesWording.text("candidateProfile.experience")}
        count={person.career.length > 0 ? person.career.length : undefined}
        summary={
          current
            ? current.title && current.company
              ? candidatesWording.text("personProfileTab.titleAtCompany", { title: current.title, company: current.company })
              : current.title || current.company || null
            : null
        }
      >
        <div className="pb-3">
          <CareerTimeline career={person.career} />
        </div>
      </CollapsibleSection>
      <ResearchedProfileSections details={person.research} fold={fold} />
      <CollapsibleSection
        {...fold("background")}
        title={candidatesWording.text("candidateProfile.background")}
        summary={background.length > 0 ? background.join(" · ") : candidatesWording.text("personProfileTab.nothingOnFile")}
      >
        <div className="pb-3">
          <DetailGrid>
            <DetailTile label={candidatesWording.text("researchedProfileSections.seniority")} value={person.seniority} />
            <DetailTile
              label={candidatesWording.text("common.localNational")}
              value={localNationalLabel(person.localNational)}
              emptyLabel={localNationalUnsetLabel()}
            />
            <DetailTile label={candidatesWording.text("candidateProfile.nationality")} value={nationality} emptyLabel={candidatesWording.text("common.notRecorded")} />
            <DetailTile label={candidatesWording.text("candidateProfile.gender")} value={candidateGenderLabel(person.gender)} emptyLabel={candidatesWording.text("common.notRecorded")} />
            <DetailTile
              label={candidatesWording.text("poolFilters.experience")}
              value={person.yearsExperience != null ? candidatesWording.text("personProfileTab.years", { years: person.yearsExperience }) : null}
            />
          </DetailGrid>
          <BackgroundStaffNote className="mt-3" />
        </div>
      </CollapsibleSection>
      <CollapsibleSection
        {...fold("compensation")}
        title={candidatesWording.text("candidateProfile.compensation")}
        summary={compensationFoldSummary(person.compensation) ?? candidatesWording.text("personProfileTab.nothingOnFile")}
      >
        <div className="pb-3">
          <CompensationSummary compensation={person.compensation} />
        </div>
      </CollapsibleSection>

      <p className="mt-3 font-mono text-[11px] text-u-text3">
        {candidatesWording.text("personProfileTab.addedToTheCandidatesInstantDate", {
          instantDate: formatInstantDate(person.addedAt) ?? "",
          addedByName: person.addedByName ?? "", named: person.addedByName ? "yes" : "no",
          label: CANDIDATE_SOURCE_STYLES[person.source]?.label ?? person.source,
        })}
      </p>
    </div>
  );
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

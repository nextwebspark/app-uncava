package app.lightmove.api.candidate.service;

import app.lightmove.api.candidate.constant.CandidateSource;
import app.lightmove.api.candidate.constant.ContactSource;
import app.lightmove.api.candidate.constant.PersonActivityKind;
import app.lightmove.api.candidate.model.CandidateCareerEntry;
import app.lightmove.api.candidate.model.CandidateDetails;
import app.lightmove.api.candidate.model.CandidateProfile;
import app.lightmove.api.candidate.model.CompanyContact;
import app.lightmove.api.candidate.model.ContactEntry;
import app.lightmove.api.candidate.model.NewCompanyContact;
import app.lightmove.api.candidate.model.Person;
import app.lightmove.api.candidate.repository.PersonRepository;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.NamedInterface;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * People at a company, as workspace persons with no position. Filing takes the one the workspace already knows them as,
 * or founds a new one, and asks what every other door asks (the suppression list, a restriction, the contact cap).
 */
@Service
@RequiredArgsConstructor
@NamedInterface(name = "api", propagate = false)
public class CompanyContactService {

    private final PersonRepository people;
    private final PersonMatcher matcher;
    private final SuppressionGate suppression;
    private final CandidateRequestReader requests;
    private final PersonActivityRecorder activity;

    @Transactional(propagation = Propagation.MANDATORY)
    public UUID file(UUID userId, UUID workspaceId, NewCompanyContact contact, boolean addAsNewPerson) {
        CandidateDetails details = detailsOf(contact);
        suppression.refuseSuppressed(workspaceId, null, details.emails().stream().map(ContactEntry::value).toList());
        Optional<Person> known = matcher.find(workspaceId, details);
        if (known.isPresent()) {
            Person person = known.get();
            refuseUnfileable(workspaceId, person);
            ContactChannelSizes before = requests.channelSizesOf(person);
            person.fillFrom(details, ContactSource.MANUAL);
            requests.refuseOverfullChannels(person, before);
            return person.getId();
        }
        if (!addAsNewPerson) {
            List<UUID> namesakes = matcher.possibleDuplicates(workspaceId, details).stream().map(Person::getId).toList();
            if (!namesakes.isEmpty()) {
                throw ApiException.withProperty(ErrorCode.CANDIDATE_POSSIBLE_DUPLICATE, "personIds", namesakes);
            }
        }
        Person founded = people.save(Person.founded(workspaceId, userId, CandidateSource.COMPANY_CONTACT, details));
        activity.record(founded, null, userId, PersonActivityKind.ADDED_TO_POOL,
                PersonActivityDetails.of("door", CandidateSource.COMPANY_CONTACT));
        return founded.getId();
    }

    /** Someone the workspace already holds, picked by name. */
    @Transactional(propagation = Propagation.MANDATORY)
    public UUID requireFileable(UUID workspaceId, UUID personId) {
        refuseUnfileable(workspaceId, people.requireInWorkspace(personId, workspaceId));
        return personId;
    }

    @Transactional(readOnly = true)
    public List<CompanyContact> contactsOf(UUID workspaceId, Collection<UUID> personIds) {
        return personIds.isEmpty() ? List.of() : people.findCompanyContacts(workspaceId, personIds);
    }

    private void refuseUnfileable(UUID workspaceId, Person person) {
        suppression.refuseSuppressedPerson(workspaceId, person);
        if (person.isProcessingRestricted()) {
            throw ApiException.of(ErrorCode.PERSON_PROCESSING_RESTRICTED);
        }
    }

    private static CandidateDetails detailsOf(NewCompanyContact contact) {
        CandidateProfile currentPost = new CandidateProfile(
                List.of(new CandidateCareerEntry(contact.companyName(), contact.title(), null, null)),
                List.of(), List.of(), List.of(), null, null);
        return new CandidateDetails(contact.fullName(), contact.title(), null, contact.companyName(),
                List.of(ContactEntry.of(contact.email())), List.of(ContactEntry.of(contact.phone())), null, null, null,
                null, null, null, null, null, currentPost, null);
    }
}

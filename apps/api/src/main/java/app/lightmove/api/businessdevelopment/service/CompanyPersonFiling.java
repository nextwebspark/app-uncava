package app.lightmove.api.businessdevelopment.service;

import app.lightmove.api.businessdevelopment.model.CompanyPerson;
import app.lightmove.api.businessdevelopment.repository.CompanyPersonRepository;
import app.lightmove.api.candidate.model.CompanyContact;
import app.lightmove.api.candidate.model.NewCompanyContact;
import app.lightmove.api.candidate.service.CompanyContactService;
import app.lightmove.api.core.error.constant.ErrorCode;
import app.lightmove.api.core.error.model.ApiException;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Files someone typed in at a company, asking first whether they are the person of that name already listed there. */
@Component
@RequiredArgsConstructor
class CompanyPersonFiling {

    private final CompanyPersonRepository companyPeople;
    private final CompanyContactService contacts;

    UUID file(UUID userId, UUID workspaceId, UUID companyId, NewCompanyContact contact, boolean isSomebodyElse) {
        if (!isSomebodyElse) {
            refuseNamesakeAt(workspaceId, companyId, contact.fullName());
        }
        return contacts.file(userId, workspaceId, contact, isSomebodyElse);
    }

    /** The workspace's own duplicate question reads positions, and nobody here need be on one. */
    private void refuseNamesakeAt(UUID workspaceId, UUID companyId, String fullName) {
        List<UUID> here = companyPeople.findByWorkspaceIdAndCompanyId(workspaceId, companyId).stream()
                .map(CompanyPerson::getPersonId).toList();
        List<UUID> namesakes = contacts.contactsOf(workspaceId, here).stream()
                .filter(person -> person.fullName().equalsIgnoreCase(fullName.trim()))
                .map(CompanyContact::personId).toList();
        if (!namesakes.isEmpty()) {
            throw ApiException.withProperty(ErrorCode.CANDIDATE_POSSIBLE_DUPLICATE, "personIds", namesakes);
        }
    }
}

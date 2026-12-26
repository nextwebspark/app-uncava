import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Button, Field, FormError, Input, Modal, useToast } from "../../../components/ui";
import { isValidEmail } from "../../../lib/email";
import { messageFor } from "../../../lib/errorCodes";
import { useWorkspaceVocabulary } from "../../workspace/lib/vocabulary";
import * as clientsApi from "../api/clientsApi";
import type { Client } from "../api/types";
import { liveClients } from "../lib/filtering";
import { BusinessUnitCombobox } from "./BusinessUnitCombobox";
import { unitsWording } from "../wording";

/** Mirrors `@Size(max = 160)` on CreateClientRequest.customName. */
const MAX_UNIT_NAME_LENGTH = 160;

/**
 * An in-house workspace's New-business-unit modal (Clients.dc.html): a name, since the company database has no row for
 * a department, and an optional primary contact, who is invited as a representative immediately. An agency adds a
 * company on its Companies page instead.
 */
export function NewClientModal({
  open,
  onClose,
  clients,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  clients: Client[];
  onCreated: (client: { id: string; name: string }) => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const vocabulary = useWorkspaceVocabulary();
  const holdersByName = useMemo(
    () => new Map(clients.map((client) => [client.name.toLowerCase(), client])),
    [clients],
  );

  const [unitName, setUnitName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPosition, setContactPosition] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const trimmedUnitName = unitName.trim();
  const holder = holdersByName.get(trimmedUnitName.toLowerCase());
  const unitNameError = holder
    ? holder.archivedAt
      ? unitsWording.text("newClientModal.isAnArchivedRestoreIt", {
        name: trimmedUnitName,
        unitLower: vocabulary.unitLower,
      })
      : unitsWording.text("newClientModal.isAlreadyAUnit", { name: trimmedUnitName, unitLower: vocabulary.unitLower })
    : trimmedUnitName.length > MAX_UNIT_NAME_LENGTH
      ? unitsWording.text("newClientModal.thatNameIsTooLong", { limit: MAX_UNIT_NAME_LENGTH })
      : undefined;
  const isReady = trimmedUnitName !== "" && !unitNameError;

  const create = useMutation({
    mutationFn: () => {
      const primaryContact = contactEmail.trim()
        ? {
            fullName: contactName.trim(),
            position: contactPosition.trim() || undefined,
            email: contactEmail.trim(),
          }
        : null;

      return clientsApi.createClient({ customName: trimmedUnitName, primaryContact });
    },
    onSuccess: (client) => {
      void queryClient.invalidateQueries({ queryKey: clientsApi.CLIENTS_KEY });
      toast(
        contactEmail.trim()
          ? unitsWording.text("newClientModal.addedInviteSentToToast", {
            name: client.name,
            contactEmail: contactEmail.trim(),
          })
          : unitsWording.text("newClientModal.addedAsAToast", { name: client.name, unitLower: vocabulary.unitLower }),
      );
      onCreated(client);
      onClose();
    },
    onError: (mutationError) => setError(messageFor(mutationError)),
  });

  const submit = () => {
    setError(null);
    // The three contact fields move together: any one filled requires all three (and a valid email).
    const anyContact = contactName.trim() || contactPosition.trim() || contactEmail.trim();
    if (anyContact && (!contactName.trim() || !contactPosition.trim() || !contactEmail.trim())) {
      setError(unitsWording.text("newClientModal.allThreeFieldsAreRequired"));
      return;
    }
    if (contactEmail.trim() && !isValidEmail(contactEmail)) {
      setError(unitsWording.text("newClientModal.enterAValidWorkEmail"));
      return;
    }
    create.mutate();
  };

  const createLabel = contactEmail.trim() ? "Create & send invite" : `Create ${vocabulary.unitLower}`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`New ${vocabulary.unitLower}`}
      footer={
        // The actions arrive with the name: until there is one there is nothing to create.
        isReady && (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={create.isPending} onClick={submit}>
              {createLabel}
            </Button>
          </>
        )
      }
    >
      <p className="-mt-2 mb-4 font-mono text-[11.5px] text-u-text3">
        {unitsWording.text("newClientModal.nameTheUnitItIsAdded", { unitLower: vocabulary.unitLower })}
      </p>
      <FormError message={error} />

      <Field label={vocabulary.unit} error={trimmedUnitName ? unitNameError : undefined}>
        <BusinessUnitCombobox
          value={unitName}
          clients={liveClients(clients)}
          invalid={!!trimmedUnitName && !!unitNameError}
          onChange={(name) => {
            setUnitName(name);
            setError(null);
          }}
        />
      </Field>

      {isReady && (
        <>
          <div className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-u-text3">
            Primary {vocabulary.contactLower}
            <span className="ml-1 font-normal normal-case tracking-normal text-u-text3">
              · optional — gets an invite. Add more from the {vocabulary.unitLower} panel later.
            </span>
          </div>
          <div className="flex gap-2.5">
            <div className="flex-1">
              <Field label="Full name">
                <Input
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                  placeholder="e.g. Khalid Al-Otaibi"
                />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Position">
                <Input
                  value={contactPosition}
                  onChange={(event) => setContactPosition(event.target.value)}
                  placeholder="e.g. Group CHRO"
                />
              </Field>
            </div>
          </div>
          <Field label="Work email">
            <Input
              type="email"
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
              placeholder="name@company.com"
            />
          </Field>
        </>
      )}
    </Modal>
  );
}

import type { WorkspaceVocabulary } from "../../workspace/lib/vocabulary";
import type { Client } from "../api/types";
import { unitsWording } from "../wording";

/**
 * The Clients screen's list logic — chips and search — extracted pure so it is testable without a DOM,
 * mirroring the projects feature's own filtering module.
 */

export const CLIENT_CHIP_KEYS = ["all", "active", "noreps", "archived"] as const;

export type ChipKey = (typeof CLIENT_CHIP_KEYS)[number];

export function chipsFor(vocabulary: WorkspaceVocabulary): { key: ChipKey; label: string }[] {
  return [
    { key: "all", label: unitsWording.text("filtering.allUnitsLower", { unitsLower: vocabulary.unitsLower }) },
    { key: "active", label: unitsWording.text("filtering.activePositions") },
    { key: "noreps", label: unitsWording.text("filtering.noContactLower", { contactLower: vocabulary.contactLower }) },
    { key: "archived", label: unitsWording.text("filtering.archived") },
  ];
}

export function isArchivedClient(client: Pick<Client, "archivedAt">): boolean {
  return Boolean(client.archivedAt);
}

/** Every record but the archived ones: what the registry's count and every picker offer. */
export function liveClients(clients: Client[]): Client[] {
  return clients.filter((client) => !isArchivedClient(client));
}

export function filterClients(
  clients: Client[],
  options: { chip: ChipKey; query: string },
): Client[] {
  const query = options.query.trim().toLowerCase();

  return clients.filter((client) => {
    if ((options.chip === "archived") !== isArchivedClient(client)) return false;
    if (options.chip === "active" && client.activeMandates === 0) return false;
    if (options.chip === "noreps" && client.contacts.length > 0) return false;
    if (query && !client.name.toLowerCase().includes(query)) return false;
    return true;
  });
}

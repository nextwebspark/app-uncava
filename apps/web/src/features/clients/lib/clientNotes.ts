import { unitsWording } from "../wording";

/** What a business unit's or client's notes may hold as stored (`UpdateClientRequest.notes`). */
export const CLIENT_NOTES_MAX = 4000;

export const clientNotesTooLong = () => unitsWording.text("clientNotes.tooLong");

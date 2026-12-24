import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { FormError } from "../../../../components/ui";
import { ConfirmDialog } from "../../../../components/ui/ConfirmDialog";
import { codeOf, messageFor } from "../../../../lib/errorCodes";
import * as migrationApi from "../api/migrationApi";
import type { Migration } from "../api/types";
import { migrationPageWording } from "../wording";

/** Deletes a migration with its export, its staged records and its sandbox. The server asks for a fresh code. */
export function DeleteMigrationDialog({
  migration,
  onClose,
  onDeleted,
}: {
  migration: Migration;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: () => migrationApi.deleteMigration(migration.id),
    onSuccess: onDeleted,
    // The code dialog was closed without a code: nothing happened, and saying so again adds nothing.
    onError: (failure) => setError(codeOf(failure) === "PLATFORM_STEP_UP_REQUIRED" ? null : messageFor(failure)),
  });

  return (
    <ConfirmDialog
      open
      title={`Delete ${migration.ref}?`}
      confirmLabel="Delete migration"
      pending={remove.isPending}
      onConfirm={() => {
        setError(null);
        remove.mutate();
      }}
      onClose={onClose}
    >
      <FormError message={error} />
      <p>{migrationPageWording.text("deleteWhatGoes")}</p>
      <p>{migrationPageWording.text("deleteWhatStays", { firm: migration.firmName })}</p>
    </ConfirmDialog>
  );
}

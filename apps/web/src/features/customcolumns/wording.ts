import { defineWording } from "../../lib/wording/wording";

export const customColumnsWording = defineWording(
  "customColumns",
  { page: "Custom columns" },
  {
    "useDeleteCustomColumn.isBackToast": { kind: "toast", area: "Delete custom column", text: "{label} is back." },
    "useDeleteCustomColumn.columnRemovedTheValuesStayToast": {
      kind: "toast",
      area: "Delete custom column",
      text: "Column removed. The values stay on the rows.",
    },
    "customFieldsFieldset.thisMandatesColumns": {
      kind: "control",
      area: "Custom fields fieldset",
      text: "This mandate's columns",
    },
    "customFieldsFieldset.yes": { kind: "control", area: "Custom fields fieldset", text: "Yes" },
    "customFieldsFieldset.no": { kind: "control", area: "Custom fields fieldset", text: "No" },
  },
);

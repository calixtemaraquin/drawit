import { lazy, type ComponentType } from "react";
import { CommandDialog } from "./CommandDialogs";
import { t } from "./i18n";

function Missing({ close }: { close: () => void }) {
  return (
    <CommandDialog
      id="missing-dialog"
      title={t("Could not open this")}
      close={close}
    >
      <p>
        {t("Part of Drawit did not load. Reload the page, then try again.")}
      </p>
    </CommandDialog>
  );
}

// Windows are downloaded when they first open, to keep the start light. A
// failed download must not take the open drawing down with it.
export function onDemand<P extends { close: () => void }>(
  load: () => Promise<ComponentType<P>>,
) {
  return lazy(async () => ({
    default: await load().catch((): ComponentType<P> => Missing),
  }));
}

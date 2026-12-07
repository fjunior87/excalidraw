import { useSyncExternalStore } from "react";

import { t } from "../i18n";

import DropdownMenu from "./dropdownMenu/DropdownMenu";
import { pencilIcon, TrashIcon } from "./icons";
import { isToolButtonDisabled } from "./Tools";

import type { AppClassProperties } from "../types";

export const AnnotationMenuItems = ({ app }: { app: AppClassProperties }) => {
  const hasAnnotations = useSyncExternalStore(
    app.onAnnotationsChange,
    app.hasAnnotations,
  );
  if (!app.isInteractionEnabled() || app.state.viewModeEnabled) {
    return null;
  }

  return (
    <>
      <DropdownMenu.Item
        onSelect={() => app.setActiveTool({ type: "annotation" })}
        icon={pencilIcon}
        selected={app.state.activeTool.type === "annotation"}
        disabled={
          !app.canUseAnnotation() || isToolButtonDisabled(app, "annotation")
        }
      >
        {t("toolBar.annotation")}
      </DropdownMenu.Item>
      <DropdownMenu.Item
        icon={TrashIcon}
        onSelect={app.clearAnnotations}
        disabled={!hasAnnotations}
      >
        {t("toolBar.clearAnnotations")}
      </DropdownMenu.Item>
    </>
  );
};

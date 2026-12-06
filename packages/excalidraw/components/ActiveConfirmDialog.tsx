import { actionClearCanvas, actionDeleteSelected } from "../actions";
import { atom, useAtom } from "../editor-jotai";
import { t } from "../i18n";

import { useExcalidrawActionManager } from "./App";
import ConfirmDialog from "./ConfirmDialog";

export const activeConfirmDialogAtom = atom<
  | "clearCanvas"
  | {
      name: "deleteSelection";
      editorId: string;
      elementIds: ReadonlySet<string>;
    }
  | null
>(null);

export const ActiveConfirmDialog = () => {
  const [activeConfirmDialog, setActiveConfirmDialog] = useAtom(
    activeConfirmDialogAtom,
  );
  const actionManager = useExcalidrawActionManager();

  if (!activeConfirmDialog) {
    return null;
  }

  if (activeConfirmDialog === "clearCanvas") {
    return (
      <ConfirmDialog
        onConfirm={() => {
          actionManager.executeAction(actionClearCanvas);
          setActiveConfirmDialog(null);
        }}
        onCancel={() => setActiveConfirmDialog(null)}
        title={t("clearCanvasDialog.title")}
      >
        <p className="clear-canvas__content"> {t("alerts.clearReset")}</p>
      </ConfirmDialog>
    );
  }

  if (
    activeConfirmDialog.name === "deleteSelection" &&
    activeConfirmDialog.editorId === actionManager.app.id
  ) {
    return (
      <ConfirmDialog
        onConfirm={() => {
          setActiveConfirmDialog(null);
          actionManager.executeAction(
            actionDeleteSelected,
            "ui",
            activeConfirmDialog,
          );
        }}
        onCancel={() => setActiveConfirmDialog(null)}
        title={t("deleteSelectionDialog.title")}
        confirmText={t("labels.delete")}
        focusCancel
        stopKeyDownPropagation
      >
        <p>{t("deleteSelectionDialog.message")}</p>
      </ConfirmDialog>
    );
  }

  return null;
};

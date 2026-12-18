import { ChevronDown, CircleHelp, Save } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  Alert,
  App,
  Button,
  Checkbox,
  Dropdown,
  Input,
  Modal,
  Select,
  Tooltip,
} from "antd";
import { useTranslation } from "react-i18next";
import {
  addExportPreset,
  availablePresetName,
  deleteExportPreset,
  encodeExportPresets,
  EXPORT_PRESETS_KEY,
  ExportPresetError,
  getExportPresetRepository,
  MAX_PRESET_NAME,
  renameExportPreset,
  updateExportPreset,
  importSelectedExportPresets,
  readExportPresetFile,
  type ExportPresetDocument,
  type ExportRecipe,
} from "../lib/export-presets";
import "./export-presets.css";

interface ExportPresetsProps {
  kind: ExportRecipe["kind"];
  disabled: boolean;
  getCurrent: () => ExportRecipe;
  onApply: (recipe: ExportRecipe) => boolean;
}
export function ExportPresets({
  kind,
  disabled,
  getCurrent,
  onApply,
}: ExportPresetsProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const repository = getExportPresetRepository();
  const [doc, setDoc] = useState<ExportPresetDocument>({
    version: 1,
    presets: [],
  });
  const [storageError, setStorageError] = useState("");
  const [actionError, setActionError] = useState("");
  const [selected, setSelected] = useState<string>();
  const [editor, setEditor] = useState<"save" | "rename" | "copy" | "update">();
  const [name, setName] = useState("");
  const [incoming, setIncoming] = useState<ExportPresetDocument>();
  const [importIds, setImportIds] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [mutating, setMutating] = useState(false);
  const mutation = useRef(false);
  const lifetime = useRef(0),
    fileGeneration = useRef(0);
  const currentKind = useRef({ kind });
  if (currentKind.current.kind !== kind) currentKind.current = { kind };
  const currentDoc = useRef(doc);
  currentDoc.current = doc;
  const modalDocument = useRef(doc);
  const fileInput = useRef<HTMLInputElement>(null);
  const headingId = useId(),
    nameId = useId();
  const presets = doc.presets.filter((p) => p.kind === kind);
  const current = presets.find((p) => p.id === selected);
  const errorCode = (error: unknown) =>
    error instanceof ExportPresetError ? error.code : "epOperationFailed";
  const refresh = () => {
    try {
      setDoc(repository.read());
      setStorageError("");
    } catch (error) {
      setStorageError(errorCode(error));
    }
  };
  useEffect(() => {
    lifetime.current++;
    const reload = () => {
      try {
        setDoc(repository.read());
        setStorageError("");
      } catch (error) {
        setStorageError(
          error instanceof ExportPresetError ? error.code : "epReadFailed",
        );
      }
    };
    reload();
    const unsubscribe = repository.subscribe(reload);
    const storage = (event: StorageEvent) => {
      if (event.key === EXPORT_PRESETS_KEY || event.key === null) reload();
    };
    window.addEventListener("storage", storage);
    return () => {
      lifetime.current++;
      fileGeneration.current++;
      unsubscribe();
      window.removeEventListener("storage", storage);
    };
  }, [repository]);
  useEffect(() => {
    fileGeneration.current++;
    setSelected(undefined);
    setEditor(undefined);
    setIncoming(undefined);
    setDeleting(false);
    setReading(false);
    setActionError("");
  }, [kind]);

  function run(action: () => void) {
    try {
      action();
      setActionError("");
      return true;
    } catch (error) {
      setActionError(errorCode(error));
      return false;
    }
  }
  function openEditor(action: "save" | "rename" | "copy" | "update") {
    let initialName = "";
    if (action !== "save") {
      if (!current) return;
      initialName =
        action !== "copy"
          ? current.name
          : availablePresetName(doc, kind, current.name);
    }
    setName(initialName);
    setActionError("");
    modalDocument.current = doc;
    setEditor(action);
  }
  async function commit(
    change: (latest: ExportPresetDocument) => ExportPresetDocument,
  ) {
    if (mutation.current) return false;
    mutation.current = true;
    setMutating(true);
    const epoch = lifetime.current;
    const originalKind = currentKind.current;
    try {
      await repository.transact((latest) => {
        if (epoch !== lifetime.current || originalKind !== currentKind.current)
          throw new ExportPresetError("epOperationFailed");
        return change(latest);
      }, modalDocument.current);
      if (epoch !== lifetime.current || originalKind !== currentKind.current)
        return false;
      setActionError("");
      return true;
    } catch (error) {
      if (epoch === lifetime.current && originalKind === currentKind.current) {
        setActionError(errorCode(error));
        refresh();
      }
      return false;
    } finally {
      mutation.current = false;
      if (epoch === lifetime.current) setMutating(false);
    }
  }
  async function saveEditor() {
    if (
      !editor ||
      storageError ||
      ((editor === "save" || editor === "update") && disabled)
    )
      return;
    let id = selected;
    if (
      await commit((latest) => {
        if (editor === "save") {
          const recipe = getCurrent();
          if (recipe.kind !== kind) throw new ExportPresetError("epKind");
          const next = addExportPreset(latest, recipe, name);
          id = next.presets[next.presets.length - 1]?.id;
          return next;
        }
        const source = latest.presets.find(
          (p) => p.id === selected && p.kind === kind,
        );
        if (!source) throw new ExportPresetError("epMissing");
        if (editor === "update") {
          const recipe = getCurrent();
          if (recipe.kind !== kind) throw new ExportPresetError("epKind");
          return updateExportPreset(latest, source.id, recipe);
        }
        if (editor === "rename")
          return renameExportPreset(latest, source.id, name);
        const next = addExportPreset(
          latest,
          { kind: source.kind, parameters: source.parameters } as ExportRecipe,
          name,
        );
        id = next.presets[next.presets.length - 1]?.id;
        return next;
      })
    ) {
      setSelected(id);
      setEditor(undefined);
      message.success(t("epSaved"));
    }
  }
  function download(all: boolean) {
    run(() => {
      const latest = repository.check(doc);
      const selection = all
        ? latest.presets
        : latest.presets.filter((p) => p.id === selected && p.kind === kind);
      if (!selection.length) throw new ExportPresetError("epMissing");
      const url = URL.createObjectURL(
        new Blob([encodeExportPresets({ version: 1, presets: selection })], {
          type: "application/json",
        }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = all
        ? "nyacatch-export-presets.json"
        : "nyacatch-export-preset.json";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  async function readImport(file: File) {
    const epoch = lifetime.current,
      generation = ++fileGeneration.current,
      originalKind = currentKind.current;
    const active = () =>
      epoch === lifetime.current &&
      generation === fileGeneration.current &&
      originalKind === currentKind.current;
    setIncoming(undefined);
    setReading(true);
    try {
      const parsed = await readExportPresetFile(file, active);
      if (!parsed || !active()) return;
      modalDocument.current = currentDoc.current;
      setIncoming(parsed);
      setImportIds([]);
      setActionError("");
    } catch (error) {
      if (active()) setActionError(errorCode(error));
    } finally {
      if (active()) setReading(false);
    }
  }
  async function importSelected() {
    if (!incoming || !importIds.length || storageError) return;
    if (
      await commit((latest) =>
        importSelectedExportPresets(latest, incoming, importIds),
      )
    ) {
      setIncoming(undefined);
      message.success(t("epImported", { count: importIds.length }));
    }
  }
  const failure = storageError || actionError;
  return (
    <section
      className="export-presets"
      aria-labelledby={headingId}
      data-testid="export-presets"
    >
      <div className="export-presets-heading">
        <div className="export-presets-title">
          <strong id={headingId}>{t("epTitle")}</strong>
          <Tooltip title={t("epHint")} trigger={["hover", "focus", "click"]}>
            <Button
              type="text"
              size="small"
              aria-label={t("epHint")}
              icon={<CircleHelp size={14} />}
            />
          </Tooltip>
        </div>
        <Dropdown
          menu={{
            items: [
              {
                key: "update",
                label: t("epUpdate"),
                disabled: disabled || !current || !!storageError,
              },
              {
                key: "copy",
                label: t("epCopy"),
                disabled: !current || !!storageError,
              },
              {
                key: "rename",
                label: t("epRename"),
                disabled: !current || !!storageError,
              },
              {
                key: "delete",
                label: t("epDelete"),
                danger: true,
                disabled: !current || !!storageError,
              },
              { type: "divider" },
              {
                key: "import",
                label: t("epImport"),
                disabled: reading || !!storageError,
              },
              {
                key: "export",
                label: t("epExportSelected"),
                disabled: !current || !!storageError,
              },
              {
                key: "exportAll",
                label: t("epExportAll"),
                disabled: !doc.presets.length || !!storageError,
              },
            ],
            onClick: ({ key }) => {
              if (mutation.current) return;
              if (key === "copy" || key === "rename" || key === "update")
                openEditor(key);
              else if (key === "delete") {
                modalDocument.current = doc;
                setDeleting(true);
              } else if (key === "import") fileInput.current?.click();
              else download(key === "exportAll");
            },
          }}
          trigger={["click"]}
        >
          <Button
            size="small"
            type="text"
            loading={reading}
            disabled={mutating}
            data-testid="export-presets-manage"
          >
            {t("epManage")}
            <ChevronDown size={13} aria-hidden="true" />
          </Button>
        </Dropdown>
      </div>
      <div className="export-presets-actions">
        <Select
          className="export-presets-select"
          disabled={mutating}
          data-testid="export-presets-select"
          aria-label={t("epChoose")}
          placeholder={t("epChoose")}
          value={current?.id}
          onChange={setSelected}
          options={presets.map((p) => ({ value: p.id, label: p.name }))}
          notFoundContent={t("epEmpty")}
        />
        <Button
          autoInsertSpace={false}
          data-testid="export-presets-apply"
          disabled={disabled || mutating || !current || !!storageError}
          onClick={() => {
            run(() => {
              const latest = repository
                .check(doc)
                .presets.find((p) => p.id === selected && p.kind === kind);
              if (!latest) throw new ExportPresetError("epMissing");
              if (
                !onApply({
                  kind: latest.kind,
                  parameters: latest.parameters,
                } as ExportRecipe)
              )
                throw new ExportPresetError("epDraftWriteFailed");
              message.success(t("epApplied"));
            });
          }}
        >
          {t("epApply")}
        </Button>
        <Tooltip title={t("epSaveCurrent")} trigger={["hover", "focus"]}>
          <Button
            data-testid="export-presets-save"
            aria-label={t("epSaveCurrent")}
            icon={<Save size={16} />}
            disabled={disabled || mutating || !!storageError}
            onClick={() => openEditor("save")}
          />
        </Tooltip>
      </div>
      {disabled && (
        <small className="export-presets-hint" role="status">
          {t("epLocked")}
        </small>
      )}
      {!!failure && (
        <Alert
          type="error"
          showIcon
          title={t(failure)}
          action={
            storageError ? (
              <Button size="small" onClick={refresh}>
                {t("epRetry")}
              </Button>
            ) : undefined
          }
        />
      )}
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        data-testid="export-presets-file"
        aria-label={t("epImport")}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void readImport(file);
        }}
      />
      <Modal
        title={t(
          editor === "update"
            ? "epUpdate"
            : editor === "rename"
              ? "epRename"
              : editor === "copy"
                ? "epCopy"
                : "epSaveCurrent",
        )}
        open={!!editor}
        confirmLoading={mutating}
        closable={!mutating}
        maskClosable={!mutating}
        keyboard={!mutating}
        cancelButtonProps={{ disabled: mutating }}
        onCancel={() => setEditor(undefined)}
        onOk={saveEditor}
        okText={t(editor === "update" ? "epUpdate" : "epSave")}
        cancelText={t("epCancel")}
        okButtonProps={
          {
            "data-testid":
              editor === "update"
                ? "export-presets-update-confirm"
                : "export-presets-save-confirm",
            disabled:
              !name.trim() ||
              mutating ||
              !!storageError ||
              ((editor === "save" || editor === "update") && disabled),
          } as React.ComponentProps<typeof Button>
        }
        destroyOnHidden
      >
        {editor === "update" ? (
          <p>{t("epUpdateConfirm", { name: current?.name })}</p>
        ) : (
          <>
            <label htmlFor={nameId}>{t("epName")}</label>
            <Input
              id={nameId}
              data-testid="export-presets-name"
              disabled={mutating}
              autoFocus
              maxLength={MAX_PRESET_NAME}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onPressEnter={() => void saveEditor()}
            />
          </>
        )}
        {!!failure && (
          <Alert
            className="export-presets-modal-error"
            type="error"
            showIcon
            title={t(failure)}
          />
        )}
      </Modal>
      <Modal
        title={t("epImport")}
        open={!!incoming}
        confirmLoading={mutating}
        closable={!mutating}
        maskClosable={!mutating}
        keyboard={!mutating}
        cancelButtonProps={{ disabled: mutating }}
        onCancel={() => {
          fileGeneration.current++;
          setIncoming(undefined);
        }}
        onOk={importSelected}
        okText={t("epImportCount", { count: importIds.length })}
        cancelText={t("epCancel")}
        okButtonProps={
          {
            "data-testid": "export-presets-import-confirm",
            disabled: !importIds.length || mutating || !!storageError,
          } as React.ComponentProps<typeof Button>
        }
        destroyOnHidden
      >
        <p>{t("epImportHint")}</p>
        <Checkbox.Group
          className="export-presets-import"
          data-testid="export-presets-import-choices"
          disabled={mutating}
          value={importIds}
          onChange={(values) => setImportIds(values as string[])}
          options={incoming?.presets.map((p) => ({
            value: p.id,
            label: `${p.name} · ${t(`epKind_${p.kind}`)}`,
          }))}
        />
        {!!failure && (
          <Alert
            className="export-presets-modal-error"
            type="error"
            showIcon
            title={t(failure)}
          />
        )}
      </Modal>
      <Modal
        title={t("epDelete")}
        open={deleting}
        confirmLoading={mutating}
        closable={!mutating}
        maskClosable={!mutating}
        keyboard={!mutating}
        cancelButtonProps={{ disabled: mutating }}
        onCancel={() => setDeleting(false)}
        onOk={async () => {
          if (!selected) return;
          if (await commit((latest) => deleteExportPreset(latest, selected))) {
            setDeleting(false);
            setSelected(undefined);
          }
        }}
        okText={t("epDelete")}
        cancelText={t("epCancel")}
        okButtonProps={
          {
            "data-testid": "export-presets-delete-confirm",
            danger: true,
            disabled: !current || mutating || !!storageError,
          } as React.ComponentProps<typeof Button>
        }
      >
        <p>{t("epDeleteConfirm", { name: current?.name })}</p>
        {!!failure && <Alert type="error" showIcon title={t(failure)} />}
      </Modal>
    </section>
  );
}

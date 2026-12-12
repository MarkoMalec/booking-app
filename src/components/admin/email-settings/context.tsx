"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { countChanges } from "~/lib/admin/unsaved-changes";
import {
  emailAutomationSchema,
  type EmailAutomation,
} from "~/lib/email/automation";
import {
  emailTemplateSettingsSchema,
  type EmailDesign,
  type EmailTemplateSettings,
  type EmailTemplateType,
} from "~/lib/email/design";

export type EmailPreview = { subject: string; html: string };
export type PreviewDevice = "DESKTOP" | "MOBILE";

type EmailSettingsStore = {
  value: EmailTemplateSettings;
  automation: EmailAutomation;
  /** Which template the "Predlošci" page and the preview are looking at. */
  activeType: EmailTemplateType;
  setActiveType: (type: EmailTemplateType) => void;
  setDesign: (patch: Partial<EmailDesign>) => void;
  setValue: (next: EmailTemplateSettings) => void;
  setTemplateOptions: (
    patch: Partial<EmailTemplateSettings["templates"][EmailTemplateType]>,
  ) => void;
  setAutomation: (next: EmailAutomation) => void;
  /** Unsaved changes across the three pages, and which pages hold them. */
  changes: { count: number; sections: string[] };
  saving: boolean;
  error: string | null;
  save: () => Promise<void>;
  reset: () => void;
  /**
   * The rendered message, kept here rather than inside the preview panel.
   *
   * The panel is mounted by a parallel route, so it is unmounted and remounted
   * whenever the route beside it changes. Holding the rendered HTML in the
   * layout means that remount is free: the panel paints the message it was
   * already showing instead of an empty iframe and a fresh round trip.
   */
  preview: EmailPreview | null;
  previewLoading: boolean;
  device: PreviewDevice;
  setDevice: (device: PreviewDevice) => void;
};

const EmailSettingsContext = createContext<EmailSettingsStore | null>(null);

/**
 * One draft, shared by every page of the e-mail section.
 *
 * The three pages are real routes, but they edit one record: colours chosen on
 * "Izgled" have to show up in the preview beside "Predlošci", and one Save has
 * to write all of it. Holding the draft in the section layout is what makes
 * that possible — Next keeps a layout mounted while its children navigate, so
 * switching tabs never drops an unsaved edit or restarts the preview.
 */
export function EmailSettingsProvider({
  initialValue,
  initialAutomation,
  children,
}: {
  initialValue: EmailTemplateSettings;
  initialAutomation: EmailAutomation;
  children: ReactNode;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [savedValue, setSavedValue] = useState(initialValue);
  const [automation, setAutomation] = useState(initialAutomation);
  const [savedAutomation, setSavedAutomation] = useState(initialAutomation);
  const [activeType, setActiveType] =
    useState<EmailTemplateType>("BOOKING_CONFIRMED");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<EmailPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [device, setDevice] = useState<PreviewDevice>("DESKTOP");

  const sectionChanges = [
    ["Automatske poruke", countChanges(savedAutomation, automation)],
    ["Tekst poruka", countChanges(savedValue.templates, value.templates)],
    ["Izgled", countChanges(savedValue.design, value.design)],
  ] as const;
  const changes = {
    count: sectionChanges.reduce((total, [, count]) => total + count, 0),
    sections: sectionChanges
      .filter(([, count]) => count > 0)
      .map(([name]) => name),
  };
  const dirty = changes.count > 0;
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const validation = useMemo(
    () => emailTemplateSettingsSchema.safeParse(value),
    [value],
  );
  const automationValidation = useMemo(
    () => emailAutomationSchema.safeParse(automation),
    [automation],
  );
  // Debounced so dragging a slider does not fire a request per pixel. The key
  // is the request body itself, so an edit that renders identically — undoing
  // a colour, say — does not refetch, and every superseded request is aborted
  // by the effect cleanup rather than racing the one that replaced it.
  const previewKey = useMemo(
    () =>
      validation.success
        ? JSON.stringify({ type: activeType, settings: validation.data })
        : null,
    [validation, activeType],
  );
  useEffect(() => {
    if (!previewKey) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setPreviewLoading(true);
      fetch("/api/admin/settings/email-templates/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: previewKey,
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((body: EmailPreview | null) => {
          if (body) setPreview(body);
          setPreviewLoading(false);
        })
        .catch(() => {
          // Aborted or offline: keep the previous message on screen.
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [previewKey]);

  const error = validation.success
    ? automationValidation.success
      ? null
      : (automationValidation.error.issues[0]?.message ??
        "Provjerite unesene vrijednosti.")
    : (validation.error.issues[0]?.message ??
      "Provjerite unesene vrijednosti.");

  const store: EmailSettingsStore = {
    value,
    automation,
    activeType,
    setActiveType,
    setValue,
    setDesign: (patch) =>
      setValue((current) => ({
        ...current,
        design: { ...current.design, ...patch },
      })),
    setTemplateOptions: (patch) =>
      setValue((current) => ({
        ...current,
        templates: {
          ...current.templates,
          [activeType]: { ...current.templates[activeType], ...patch },
        },
      })),
    setAutomation,
    changes,
    saving,
    error,
    preview,
    previewLoading,
    device,
    setDevice,
    reset: () => {
      setValue(savedValue);
      setAutomation(savedAutomation);
    },
    save: async () => {
      if (!validation.success || !automationValidation.success) {
        toast.error(error ?? "Provjerite postavke.");
        return;
      }
      setSaving(true);
      try {
        const response = await fetch("/api/admin/settings/email-templates", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...validation.data,
            automation: automationValidation.data,
          }),
        });
        const body = (await response.json()) as EmailTemplateSettings & {
          automation: EmailAutomation;
          error?: string;
        };
        if (!response.ok)
          throw new Error(body.error ?? "Spremanje predložaka nije uspjelo.");
        const saved = { design: body.design, templates: body.templates };
        setValue(saved);
        setSavedValue(saved);
        setAutomation(body.automation);
        setSavedAutomation(body.automation);
        toast.success("E-mail postavke su spremljene.");
        router.refresh();
      } catch (saveError) {
        toast.error(
          saveError instanceof Error
            ? saveError.message
            : "Spremanje nije uspjelo.",
        );
      } finally {
        setSaving(false);
      }
    },
  };

  return (
    <EmailSettingsContext.Provider value={store}>
      {children}
    </EmailSettingsContext.Provider>
  );
}

export function useEmailSettings() {
  const store = useContext(EmailSettingsContext);
  if (!store) {
    throw new Error(
      "useEmailSettings must be used inside EmailSettingsProvider",
    );
  }
  return store;
}

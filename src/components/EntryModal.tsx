import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  CopyPlus,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Pencil,
  Plus,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  CATEGORY_DISPLAY_ORDER,
  CATEGORY_VISUAL_THEMES,
} from '../data/categories';
import { getCustomCategoryIcon, getCustomCategoryTheme } from '../data/customCategoryVisuals';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import { countWords, formatTimestamp, type Translations } from '../i18n/translations';
import { evaluatePasswordStrength } from '../security/crypto';
import { resolveEntryCustomCategory } from '../security/customCategories';
import {
  buildGroupedDetailSections,
  extractQuickCopyTargets,
  formatAgeDuration,
} from '../security/entryDetailHelpers';
import {
  validateEntryInput,
  type EntryValidationFieldKey,
} from '../security/entryValidation';
import {
  annotateLinkedTotpDisplay,
  getLinkedTotpAccountsForEntry,
  sortLinkedTotpAccounts,
} from '../security/linkedTotp';
import { resolveEffectivePasswordAge } from '../security/passwordChangeTracking';
import {
  countOtherEntriesWithPassword,
  type EntryPasswordHealth,
} from '../security/passwordTools';
import { normalizeTags } from '../security/tagSearch';
import type {
  AppLanguage,
  CustomCategory,
  TotpAccount,
  VaultCategoryId,
  VaultEntry,
  VaultEntryFields,
} from '../types/vault';
import { EntryDetailTotpCard, useLiveTotpMap } from './LinkedTotpWidgets';
import { PasswordGeneratorPanel } from './PasswordGeneratorPanel';
import {
  getPlatformChipStyle,
  isPresetSocialPlatform,
  normalizeSocialPlatform,
  SOCIAL_PLATFORM_PRESETS,
  SocialPlatformIcon,
} from './SocialPlatformIcons';
import { SelectorSheetDialog } from './SelectorSheetDialog';
import { TagInput } from './TagInput';

export interface EntryDraft {
  id?: string;
  categoryId: VaultCategoryId;
  customCategoryId?: string;
  title: string;
  content: string;
  isFavorite: boolean;
  fields: VaultEntryFields;
  tags?: string[];
}

interface EntryModalProps {
  t: Translations;
  language: AppLanguage;
  entry: VaultEntry | null; // null => creating a new entry
  defaultCategory: VaultCategoryId | null; // null => show category picker first (opened from All)
  defaultCustomCategoryId?: string | null;
  customCategories?: CustomCategory[];
  allEntries: VaultEntry[];
  totpAccounts?: TotpAccount[];
  existingTags?: string[];
  entryHealth?: EntryPasswordHealth;
  initialMode?: 'view' | 'edit';
  initialPickedCategory?: VaultCategoryId;
  initialOpenGenerator?: boolean;
  initialOpenPlatformPicker?: boolean;
  initialOpenCategoryPicker?: boolean;
  suspendEscape?: boolean;
  onCopy: (value: string) => Promise<void>;
  onCopyTotpCode?: (code: string) => Promise<void>;
  onLinkTotpToEntry?: (totpId: string, entryId: string | undefined) => Promise<void>;
  onAddTotpForEntry?: (entry: VaultEntry) => void;
  onManageTotp?: (account: TotpAccount) => void;
  onDuplicate?: (entry: VaultEntry) => Promise<void>;
  onFilterByTag?: (tag: string) => void;
  onClose: () => void;
  onSave: (draft: EntryDraft) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const INPUT_BASE_CLASS =
  'mt-1.5 min-h-[50px] sm:min-h-[46px] w-full rounded-xl border bg-white/95 dark:bg-slate-950/65 px-3.5 py-2.5 text-base sm:text-sm leading-normal text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none focus:ring-2 disabled:opacity-60 transition-colors';

const INPUT_VALID_BORDER =
  'border-slate-300/85 dark:border-white/15 focus:border-teal-600 dark:focus:border-teal-400 focus:ring-teal-500/20';

const INPUT_ERROR_BORDER =
  'border-red-500/85 dark:border-red-400/80 focus:border-red-600 dark:focus:border-red-400 focus:ring-red-500/20';

const INPUT_CLASS = `${INPUT_BASE_CLASS} ${INPUT_VALID_BORDER}`;

const LABEL_CLASS =
  'block text-[15px] sm:text-[13px] font-semibold leading-snug text-slate-800 dark:text-slate-100';

export const EntryModal: React.FC<EntryModalProps> = ({
  t,
  language,
  entry,
  defaultCategory,
  defaultCustomCategoryId = null,
  customCategories = [],
  allEntries,
  totpAccounts = [],
  existingTags = [],
  entryHealth,
  initialMode = 'view',
  initialPickedCategory,
  initialOpenGenerator = false,
  initialOpenPlatformPicker = false,
  initialOpenCategoryPicker = false,
  suspendEscape = false,
  onCopy,
  onCopyTotpCode,
  onLinkTotpToEntry,
  onAddTotpForEntry,
  onManageTotp,
  onDuplicate,
  onFilterByTag,
  onClose,
  onSave,
  onDelete,
}) => {
  const isNew = entry === null;
  const initialCustomCategoryId = entry
    ? resolveEntryCustomCategory(entry, customCategories)?.id
    : defaultCustomCategoryId && customCategories.some((c) => c.id === defaultCustomCategoryId)
      ? defaultCustomCategoryId
      : undefined;
  const hasPreselectedCategory = Boolean(defaultCategory || initialCustomCategoryId);
  const startedFromAll = isNew && !hasPreselectedCategory;
  const showFormCategorySelector = startedFromAll;
  const [mode, setMode] = useState<'pick-category' | 'view' | 'edit'>(
    isNew
      ? hasPreselectedCategory || initialPickedCategory
        ? 'edit'
        : 'pick-category'
      : initialMode
  );
  const [categoryId, setCategoryId] = useState<VaultCategoryId>(
    entry?.categoryId ??
      (initialCustomCategoryId ? 'note' : defaultCategory ?? initialPickedCategory ?? 'social')
  );
  const [customCategoryId, setCustomCategoryId] = useState<string | undefined>(
    initialCustomCategoryId
  );
  const [title, setTitle] = useState(entry?.title ?? '');
  const [content, setContent] = useState(entry?.content ?? '');
  const [isFavorite, setIsFavorite] = useState(entry?.isFavorite ?? false);
  const [tags, setTags] = useState<string[]>(() => normalizeTags(entry?.tags));
  const [fields, setFields] = useState<VaultEntryFields>(() => {
    if (entry) {
      const next: VaultEntryFields = { ...(entry.fields ?? {}) };
      if (entry.categoryId === 'social') {
        if (!next.registrationContact && next.email) {
          next.registrationContact = next.email;
        }
        if (next.platform) {
          next.platform = normalizeSocialPlatform(next.platform);
        } else if (entry.title) {
          const matchedPreset = SOCIAL_PLATFORM_PRESETS.find((p) =>
            entry.title.toLowerCase().startsWith(p.toLowerCase())
          );
          if (matchedPreset) {
            next.platform = matchedPreset;
          } else if (entry.title.toLowerCase().startsWith('twitter')) {
            next.platform = 'X';
          }
        }
      }
      if (entry.categoryId === 'bank' && !next.bankName && entry.title) {
        next.bankName = entry.title;
      }
      return next;
    }
    if ((defaultCategory ?? initialPickedCategory) === 'diary') {
      return { entryDate: getTodayIso() };
    }
    return {};
  });

  const [customPlatformMode, setCustomPlatformMode] = useState<boolean>(() => {
    const initialPlatform = normalizeSocialPlatform(entry?.fields?.platform);
    return Boolean(initialPlatform) && !isPresetSocialPlatform(initialPlatform);
  });
  const [platformPickerOpen, setPlatformPickerOpen] = useState<boolean>(
    () => initialOpenPlatformPicker
  );
  const [platformSearch, setPlatformSearch] = useState('');
  const [categoryPickerOpen, setCategoryPickerOpen] = useState<boolean>(
    () => showFormCategorySelector && initialOpenCategoryPicker
  );

  const [revealedFields, setRevealedFields] = useState<Record<string, boolean>>({});
  const [showGenerator, setShowGenerator] = useState<boolean>(
    () => !isNew && initialMode === 'edit' && initialOpenGenerator
  );
  const prevEntryIdRef = useRef<string | null>(entry?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [touchedFields, setTouchedFields] = useState<
    Partial<Record<EntryValidationFieldKey, boolean>>
  >({});

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const customPlatformInputRef = useRef<HTMLInputElement | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const copiedTotpTimerRef = useRef<number | null>(null);

  const [selectedTotpToLink, setSelectedTotpToLink] = useState('');
  const [linkingTotp, setLinkingTotp] = useState(false);
  const [copiedTotpId, setCopiedTotpId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandedFields, setExpandedFields] = useState<Record<string, boolean>>({});
  const [contentExpanded, setContentExpanded] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  const linkedTotpAccounts = useMemo(() => {
    if (!entry) return [];
    return getLinkedTotpAccountsForEntry(totpAccounts, entry.id);
  }, [totpAccounts, entry]);

  const annotatedLinkedTotp = useMemo(
    () => annotateLinkedTotpDisplay(linkedTotpAccounts, language, t.entryLinkedTotpTitle),
    [linkedTotpAccounts, language, t.entryLinkedTotpTitle]
  );

  const unlinkedOrOtherTotpAccounts = useMemo(() => {
    if (!entry) return [];
    return sortLinkedTotpAccounts(
      totpAccounts.filter((acc) => acc.linkedEntryId !== entry.id)
    );
  }, [totpAccounts, entry]);

  const liveLinkedTotpMap = useLiveTotpMap(mode === 'view' ? linkedTotpAccounts : []);

  const entryTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of allEntries) {
      map.set(item.id, item.title.trim() || t.untitledNote);
    }
    return map;
  }, [allEntries, t.untitledNote]);

  const showTotpSection =
    Boolean(entry) &&
    (linkedTotpAccounts.length > 0 ||
      categoryId === 'social' ||
      categoryId === 'email' ||
      categoryId === 'bank' ||
      categoryId === 'code');

  // Sync local state cleanly when switching to a different entry (e.g., after duplicating)
  useEffect(() => {
    const nextId = entry?.id ?? null;
    if (prevEntryIdRef.current === nextId) {
      return;
    }
    prevEntryIdRef.current = nextId;
    setRevealedFields({});
    setShowGenerator(false);
    setExpandedFields({});
    setContentExpanded(false);
    setConfirmingDelete(false);
    setCopiedKey(null);
    if (entry) {
      setCategoryId(entry.categoryId);
      setCustomCategoryId(resolveEntryCustomCategory(entry, customCategories)?.id);
      setTitle(entry.title);
      setContent(entry.content);
      setIsFavorite(entry.isFavorite);
      setTags(normalizeTags(entry.tags));
      const next: VaultEntryFields = { ...(entry.fields ?? {}) };
      if (entry.categoryId === 'social') {
        if (!next.registrationContact && next.email) {
          next.registrationContact = next.email;
        }
        if (next.platform) {
          next.platform = normalizeSocialPlatform(next.platform);
        }
      }
      setFields(next);
      const syncedPlatform = normalizeSocialPlatform(next.platform);
      setCustomPlatformMode(
        entry.categoryId === 'social' &&
          Boolean(syncedPlatform) &&
          !isPresetSocialPlatform(syncedPlatform)
      );
      setPlatformPickerOpen(false);
      setCategoryPickerOpen(false);
      setPlatformSearch('');
    }
  }, [entry?.id]);

  // Keep favorite indicator in sync with live vault updates in view mode
  useEffect(() => {
    if (entry && mode === 'view') {
      setIsFavorite(entry.isFavorite);
    }
  }, [entry?.isFavorite, entry, mode]);

  // Auto re-mask secrets and close generator whenever leaving edit mode or when tab/app becomes hidden
  useEffect(() => {
    setRevealedFields({});
    if (mode !== 'edit') {
      setShowGenerator(false);
    }
  }, [mode]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setRevealedFields({});
        setShowGenerator(false);
      }
    };
    const handlePageHide = () => {
      setRevealedFields({});
      setShowGenerator(false);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      if (copiedTotpTimerRef.current !== null) {
        window.clearTimeout(copiedTotpTimerRef.current);
      }
      setRevealedFields({});
      setShowGenerator(false);
    };
  }, []);

  useDialogAccessibility({
    isOpen: true,
    containerRef: dialogRef,
    onClose,
    disableClose:
      suspendEscape || platformPickerOpen || categoryPickerOpen || saving || deleting || duplicating,
  });

  const handleCopyWithFeedback = async (feedbackKey: string, value: string) => {
    await onCopy(value);
    setCopiedKey(feedbackKey);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedKey((prev) => (prev === feedbackKey ? null : prev));
    }, 1800);
  };

  const handleCopyLinkedTotp = async (accountId: string, code: string) => {
    const copyFn = onCopyTotpCode ?? onCopy;
    await copyFn(code);
    setCopiedTotpId(accountId);
    if (copiedTotpTimerRef.current !== null) {
      window.clearTimeout(copiedTotpTimerRef.current);
    }
    copiedTotpTimerRef.current = window.setTimeout(() => {
      copiedTotpTimerRef.current = null;
      setCopiedTotpId((prev) => (prev === accountId ? null : prev));
    }, 1800);
  };

  const handleAttachExistingTotp = async () => {
    if (!entry || !onLinkTotpToEntry || !selectedTotpToLink || linkingTotp) return;
    setLinkingTotp(true);
    try {
      await onLinkTotpToEntry(selectedTotpToLink, entry.id);
      setSelectedTotpToLink('');
    } finally {
      setLinkingTotp(false);
    }
  };

  const handleDetachTotp = async (totpId: string) => {
    if (!onLinkTotpToEntry || linkingTotp) return;
    setLinkingTotp(true);
    try {
      await onLinkTotpToEntry(totpId, undefined);
    } finally {
      setLinkingTotp(false);
    }
  };

  const handleDuplicate = async () => {
    if (!entry || !onDuplicate || duplicating || saving || deleting) return;
    setSaveError(null);
    setDuplicating(true);
    try {
      await onDuplicate(entry);
    } catch (err) {
      setSaveError(err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice);
    } finally {
      setDuplicating(false);
    }
  };


  const setField = (key: keyof VaultEntryFields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const markTouched = (field: EntryValidationFieldKey) => {
    setTouchedFields((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const handleCategoryChange = (
    nextCategory: VaultCategoryId,
    nextCustomCategoryId?: string
  ) => {
    setCategoryId(nextCategory);
    setCustomCategoryId(nextCustomCategoryId);
    setShowGenerator(false);
    setPlatformPickerOpen(false);
    setCategoryPickerOpen(false);
    setPlatformSearch('');
    setHasAttemptedSubmit(false);
    setTouchedFields({});
    if (nextCategory === 'diary' && !fields.entryDate) {
      setFields((prev) => ({ ...prev, entryDate: getTodayIso() }));
    }
  };

  const handleSelectInitialCategory = (
    nextCategory: VaultCategoryId,
    nextCustomCategoryId?: string
  ) => {
    handleCategoryChange(nextCategory, nextCustomCategoryId);
    setMode('edit');
  };

  const toggleReveal = (fieldKey: string) => {
    setRevealedFields((prev) => ({ ...prev, [fieldKey]: !prev[fieldKey] }));
  };

  const activeSecretKey: 'password' | 'pinOrPassword' | 'secretValue' | null =
    categoryId === 'social' || categoryId === 'email'
      ? 'password'
      : categoryId === 'bank'
        ? 'pinOrPassword'
        : categoryId === 'code'
          ? 'secretValue'
          : null;

  const activeSecretValue = activeSecretKey ? fields[activeSecretKey] ?? '' : '';

  const liveSecretStrength = useMemo(
    () => (activeSecretValue ? evaluatePasswordStrength(activeSecretValue) : null),
    [activeSecretValue]
  );

  const liveReuseCount = useMemo(
    () =>
      activeSecretValue
        ? countOtherEntriesWithPassword(allEntries, activeSecretValue, entry?.id)
        : 0,
    [allEntries, activeSecretValue, entry?.id]
  );

  const wordCount = countWords(`${title} ${content}`);
  const catDef = CATEGORY_DEFINITIONS[categoryId];
  const CatIcon = catDef.icon;
  const activeCustomCategory = useMemo(
    () =>
      customCategoryId ? customCategories.find((c) => c.id === customCategoryId) : undefined,
    [customCategories, customCategoryId]
  );
  const activeCustomTheme = activeCustomCategory
    ? getCustomCategoryTheme(activeCustomCategory.colorId)
    : null;
  const ActiveCustomIcon = activeCustomCategory
    ? getCustomCategoryIcon(activeCustomCategory.iconId)
    : null;

  const validation = useMemo(
    () =>
      validateEntryInput({
        categoryId,
        title,
        content,
        fields,
      }),
    [categoryId, title, content, fields]
  );

  const getVisibleError = (fieldKey: EntryValidationFieldKey): string | null => {
    const code = validation.errors[fieldKey];
    if (!code) return null;

    let shouldShow = hasAttemptedSubmit || Boolean(touchedFields[fieldKey]);

    // For paired "either-or" fields, avoid flashing an error while moving between the two inputs
    if (!hasAttemptedSubmit) {
      if (
        categoryId === 'social' &&
        (fieldKey === 'registrationContact' || fieldKey === 'username')
      ) {
        shouldShow = Boolean(touchedFields.registrationContact && touchedFields.username);
      } else if (
        categoryId === 'bank' &&
        (fieldKey === 'accountNumber' || fieldKey === 'cardNumber')
      ) {
        shouldShow = Boolean(touchedFields.accountNumber && touchedFields.cardNumber);
      } else if (
        categoryId === 'code' &&
        (fieldKey === 'secretValue' || fieldKey === 'content')
      ) {
        shouldShow = Boolean(touchedFields.secretValue && touchedFields.content);
      }
    }

    return shouldShow ? t.entryValidationErrors[code] : null;
  };

  const focusValidationField = (field: EntryValidationFieldKey) => {
    const targetMap: Record<EntryValidationFieldKey, { scrollId: string; focusId: string }> = {
      title: { scrollId: 'entry-title-input', focusId: 'entry-title-input' },
      platform: {
        scrollId: 'field-platform-section',
        focusId: customPlatformMode ? 'field-platform-custom' : 'field-platform-trigger',
      },
      registrationContact: { scrollId: 'field-reg-contact', focusId: 'field-reg-contact' },
      username: { scrollId: 'field-username', focusId: 'field-username' },
      email: { scrollId: 'field-email-addr', focusId: 'field-email-addr' },
      password: { scrollId: 'field-password', focusId: 'field-password' },
      bankName: { scrollId: 'field-bankName', focusId: 'field-bankName' },
      accountNumber: { scrollId: 'field-accountNumber', focusId: 'field-accountNumber' },
      cardNumber: { scrollId: 'field-cardNumber', focusId: 'field-cardNumber' },
      secretValue: { scrollId: 'field-secretValue', focusId: 'field-secretValue' },
      content: { scrollId: 'entry-content-input', focusId: 'entry-content-input' },
    };

    const target = targetMap[field];
    window.requestAnimationFrame(() => {
      const scrollEl = document.getElementById(target.scrollId);
      const focusEl = document.getElementById(target.focusId) as HTMLElement | null;
      if (scrollEl) {
        scrollEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (focusEl && typeof focusEl.focus === 'function') {
        focusEl.focus({ preventScroll: true });
      }
    });
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (saving) return;

    if (!validation.valid) {
      setHasAttemptedSubmit(true);
      if (validation.firstErrorField) {
        focusValidationField(validation.firstErrorField);
      }
      return;
    }

    const cleanedFields: VaultEntryFields = {};
    (Object.keys(fields) as (keyof VaultEntryFields)[]).forEach((k) => {
      const val = fields[k];
      if (typeof val === 'string' && val.trim().length > 0) {
        cleanedFields[k] =
          k === 'password' || k === 'pinOrPassword' || k === 'secretValue' ? val : val.trim();
      }
    });

    // Keep social registrationContact synced cleanly without leaving stale legacy email if replaced
    if (categoryId === 'social' && cleanedFields.registrationContact) {
      delete cleanedFields.email;
    }

    let derivedTitle = title.trim();
    if (categoryId === 'email') {
      derivedTitle = cleanedFields.email || '';
    } else if (categoryId === 'bank') {
      derivedTitle = cleanedFields.bankName || '';
    } else if (categoryId === 'social') {
      const platformPart = cleanedFields.platform ?? '';
      const handlePart =
        cleanedFields.username || cleanedFields.registrationContact || cleanedFields.email || '';
      if (platformPart && handlePart) {
        derivedTitle = `${platformPart} — ${handlePart}`;
      } else {
        derivedTitle = platformPart || handlePart;
      }
    }

    const cleanContent = content.trim().length > 0 ? content.trimEnd() : '';
    const cleanedTags = normalizeTags(tags);

    setSaveError(null);
    setSaving(true);
    try {
      await onSave({
        id: entry?.id,
        categoryId,
        customCategoryId: activeCustomCategory?.id,
        title: derivedTitle,
        content: cleanContent,
        isFavorite,
        fields: cleanedFields,
        tags: cleanedTags,
      });
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async () => {
    const prevFav = isFavorite;
    const nextFav = !isFavorite;
    setIsFavorite(nextFav);
    setSaveError(null);
    if (!isNew && mode === 'view' && entry) {
      setSaving(true);
      try {
        await onSave({
          id: entry.id,
          categoryId: entry.categoryId,
          customCategoryId: entry.customCategoryId,
          title: entry.title,
          content: entry.content,
          isFavorite: nextFav,
          fields: entry.fields,
          tags: entry.tags,
        });
      } catch (err) {
        setIsFavorite(prevFav);
        setSaveError(err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice);
      } finally {
        setSaving(false);
      }
    }
  };

  const handleDelete = async () => {
    if (!entry || !onDelete || deleting) return;
    setSaveError(null);
    setDeleting(true);
    try {
      await onDelete(entry.id);
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice);
    } finally {
      setDeleting(false);
    }
  };

  const modalHeading =
    mode === 'pick-category'
      ? t.pickCategoryTitle
      : isNew
        ? t.newNoteTitle
        : mode === 'edit'
          ? t.editNoteTitle
          : t.viewNoteTitle;

  const barColors: Record<number, string> = {
    1: 'bg-red-500',
    2: 'bg-amber-500',
    3: 'bg-teal-500',
    4: 'bg-emerald-500',
  };

  const labelColors: Record<number, string> = {
    0: 'text-slate-500 dark:text-slate-400',
    1: 'text-red-700 dark:text-red-400',
    2: 'text-amber-700 dark:text-amber-400',
    3: 'text-teal-700 dark:text-teal-300',
    4: 'text-emerald-700 dark:text-emerald-300',
  };

  const detailGroups = useMemo(() => {
    if (!entry || mode !== 'view') return [];
    return buildGroupedDetailSections(entry, t);
  }, [entry, mode, t]);

  const totalDetailFields = useMemo(
    () => detailGroups.reduce((sum, g) => sum + g.rows.length, 0),
    [detailGroups]
  );

  const quickTargets = useMemo(() => {
    if (!entry || mode !== 'view') return {};
    return extractQuickCopyTargets(entry, t);
  }, [entry, mode, t]);

  const resolvedPasswordAge = useMemo(
    () => (entry ? resolveEffectivePasswordAge(entry) : null),
    [entry]
  );
  const hasEntrySecret = resolvedPasswordAge !== null;
  const passwordAgeDays = resolvedPasswordAge?.ageDays ?? 0;
  const socialPlatformName =
    entry?.categoryId === 'social' && entry.fields?.platform
      ? normalizeSocialPlatform(entry.fields.platform)
      : null;
  const categoryTheme = CATEGORY_VISUAL_THEMES[categoryId];

  const contentLabel =
    categoryId === 'diary'
      ? t.diaryContentLabel
      : categoryId === 'code'
        ? t.codeContentLabel
        : categoryId === 'note'
          ? t.noteContentLabel
          : t.extraNotesLabel;

  const contentPlaceholder =
    categoryId === 'diary'
      ? t.diaryContentPlaceholder
      : categoryId === 'code'
        ? t.codeContentPlaceholder
        : categoryId === 'note'
          ? t.noteContentPlaceholder
          : t.extraNotesPlaceholder;

  const renderFieldHeader = (
    label: string,
    requirement: 'required' | 'either' | 'optional',
    htmlFor?: string,
    hasError?: boolean
  ) => {
    const tagText =
      requirement === 'required'
        ? t.fieldRequiredLabel
        : requirement === 'either'
          ? t.fieldRequiredEitherLabel
          : t.fieldOptionalLabel;

    const tagClass = hasError
      ? 'text-red-600 dark:text-red-400 font-semibold'
      : requirement === 'optional'
        ? 'text-slate-500 dark:text-slate-400 font-normal'
        : 'text-teal-700 dark:text-teal-300 font-medium';

    const requiredMark =
      requirement === 'required' ? (
        <span className="ml-0.5 text-red-600 dark:text-red-400" aria-hidden="true">
          *
        </span>
      ) : null;

    return (
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        {htmlFor ? (
          <label htmlFor={htmlFor} className={`${LABEL_CLASS} min-w-0 break-words`}>
            {label}
            {requiredMark}
          </label>
        ) : (
          <span className={`${LABEL_CLASS} min-w-0 break-words`}>
            {label}
            {requiredMark}
          </span>
        )}
        <span className={`text-[13px] sm:text-[11px] leading-snug shrink-0 ${tagClass}`}>{tagText}</span>
      </div>
    );
  };

  const renderInlineError = (errorId: string, message: string | null) =>
    message ? (
      <p
        id={errorId}
        role="alert"
        className="mt-1.5 flex items-start gap-1.5 text-[13.5px] sm:text-xs font-medium leading-snug text-red-600 dark:text-red-400"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{message}</span>
      </p>
    ) : null;

  const renderMaskedFieldInput = (
    fieldKey: 'accountNumber' | 'cardNumber' | 'phoneNumber',
    label: string,
    placeholder: string,
    requirement: 'required' | 'either' | 'optional' = 'optional',
    validationKey?: EntryValidationFieldKey
  ) => {
    const val = fields[fieldKey] ?? '';
    const isVisible = Boolean(revealedFields[fieldKey]);
    const fieldError = validationKey ? getVisibleError(validationKey) : null;
    const errorId = `error-${fieldKey}`;
    const isCopied = copiedKey === `edit-${fieldKey}`;

    return (
      <div>
        {renderFieldHeader(label, requirement, `field-${fieldKey}`, Boolean(fieldError))}
        <div className="mt-1.5 flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <input
              id={`field-${fieldKey}`}
              type={isVisible ? 'text' : 'password'}
              autoComplete="off"
              value={val}
              onChange={(e) => setField(fieldKey, e.target.value)}
              onBlur={validationKey ? () => markTouched(validationKey) : undefined}
              placeholder={placeholder}
              disabled={saving}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? errorId : undefined}
              className={`min-h-[50px] sm:min-h-[46px] w-full rounded-xl border bg-white/95 dark:bg-slate-950/65 px-3.5 py-2.5 font-mono text-base sm:text-sm leading-normal text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-colors ${
                fieldError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
              }`}
            />
          </div>
          <button
            type="button"
            onClick={() => toggleReveal(fieldKey)}
            aria-label={`${isVisible ? t.hideValue : t.revealValue}: ${label}`}
            aria-pressed={isVisible}
            className={`flex min-h-[50px] min-w-[48px] sm:min-h-[46px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
              isVisible
                ? 'border-teal-600/45 bg-teal-500/12 text-teal-800 dark:border-teal-400/45 dark:bg-teal-400/15 dark:text-teal-200'
                : 'border-slate-200/85 dark:border-white/12 bg-white/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {isVisible ? (
              <EyeOff className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
            )}
          </button>
          {val && (
            <button
              type="button"
              onClick={() => void handleCopyWithFeedback(`edit-${fieldKey}`, val)}
              aria-label={`${t.copy} ${label}`}
              className={`flex min-h-[50px] min-w-[48px] sm:min-h-[46px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                isCopied
                  ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/45 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-slate-200/85 dark:border-white/12 bg-white/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isCopied ? (
                <Check className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
        {renderInlineError(errorId, fieldError)}
      </div>
    );
  };

  const renderSecretInput = (
    fieldKey: 'password' | 'pinOrPassword' | 'secretValue',
    label: string,
    placeholder: string,
    requirement: 'required' | 'either' | 'optional' = 'optional',
    validationKey?: EntryValidationFieldKey
  ) => {
    const val = fields[fieldKey] ?? '';
    const isVisible = Boolean(revealedFields[fieldKey]);
    const fieldError = validationKey ? getVisibleError(validationKey) : null;
    const errorId = `error-${fieldKey}`;
    const isCopied = copiedKey === `edit-${fieldKey}`;

    return (
      <div>
        {renderFieldHeader(label, requirement, `field-${fieldKey}`, Boolean(fieldError))}

        <input
          id={`field-${fieldKey}`}
          type={isVisible ? 'text' : 'password'}
          autoComplete="new-password"
          value={val}
          onChange={(e) => setField(fieldKey, e.target.value)}
          onBlur={validationKey ? () => markTouched(validationKey) : undefined}
          placeholder={placeholder}
          disabled={saving}
          aria-invalid={Boolean(fieldError)}
          aria-describedby={fieldError ? errorId : undefined}
          className={`mt-1.5 min-h-[50px] sm:min-h-[46px] w-full rounded-xl border bg-white/95 dark:bg-slate-950/65 px-3.5 py-2.5 font-mono text-base sm:text-sm leading-normal text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-colors ${
            fieldError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
          }`}
        />

        {/* Clear labeled secret controls (>=44px touch targets) */}
        <div
          data-secret-actions-row="true"
          className="mt-2 flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => toggleReveal(fieldKey)}
            aria-label={`${isVisible ? t.hideValue : t.revealValue}: ${label}`}
            aria-pressed={isVisible}
            className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-[14px] sm:text-xs font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
              isVisible
                ? 'border-teal-600/45 bg-teal-500/12 text-teal-900 dark:border-teal-400/45 dark:bg-teal-400/15 dark:text-teal-200'
                : 'border-slate-200/85 dark:border-white/12 bg-white/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
            }`}
          >
            {isVisible ? (
              <EyeOff className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isVisible ? t.hideValue : t.revealValue}</span>
          </button>

          {val && (
            <button
              type="button"
              onClick={() => void handleCopyWithFeedback(`edit-${fieldKey}`, val)}
              aria-label={`${t.copy} ${label}`}
              className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-[14px] sm:text-xs font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                isCopied
                  ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/45 dark:bg-emerald-500/15 dark:text-emerald-200'
                  : 'border-slate-200/85 dark:border-white/12 bg-white/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              {isCopied ? (
                <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{isCopied ? t.copied : t.copy}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowGenerator((prev) => !prev)}
            aria-expanded={showGenerator}
            className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-left text-[14px] sm:text-xs font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
              showGenerator
                ? 'border-teal-600/50 bg-teal-500/15 text-teal-900 dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200'
                : 'border-teal-600/25 dark:border-teal-400/25 bg-teal-500/8 dark:bg-teal-400/10 text-teal-800 dark:text-teal-200 hover:bg-teal-500/15 dark:hover:bg-teal-400/15'
            }`}
          >
            <KeyRound className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            <span>{showGenerator ? t.generatorClose : t.generatorOpen}</span>
          </button>
        </div>

        {renderInlineError(errorId, fieldError)}

        {/* Calm live strength & reused warning */}
        {liveSecretStrength && (
          <div
            className="mt-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-950/45 px-3 py-2.5 space-y-1.5"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-2 text-[13.5px] sm:text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">{t.strengthLabel}</span>
              <span className={`font-semibold ${labelColors[liveSecretStrength.score]}`}>
                {t.strengthLevels[liveSecretStrength.level]}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5" role="presentation">
              {[1, 2, 3, 4].map((seg) => (
                <div
                  key={seg}
                  className={`h-2 sm:h-1.5 rounded-full transition-colors ${
                    liveSecretStrength.score >= seg
                      ? barColors[liveSecretStrength.score]
                      : 'bg-slate-200/90 dark:bg-slate-700/75'
                  }`}
                />
              ))}
            </div>
            {liveReuseCount > 0 && (
              <p className="flex items-start gap-1.5 pt-0.5 text-[13.5px] sm:text-xs font-medium leading-snug text-amber-800 dark:text-amber-300">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <span className="min-w-0 break-words">{t.healthReusedLiveWarning(liveReuseCount)}</span>
              </p>
            )}
          </div>
        )}

        {showGenerator && (
          <PasswordGeneratorPanel
            t={t}
            language={language}
            onCopy={onCopy}
            onApply={(generated) => {
              setField(fieldKey, generated);
              setShowGenerator(false);
            }}
          />
        )}
      </div>
    );
  };

  const titleError = getVisibleError('title');
  const platformError = getVisibleError('platform');
  const regContactError = getVisibleError('registrationContact');
  const usernameError = getVisibleError('username');
  const emailError = getVisibleError('email');
  const bankNameError = getVisibleError('bankName');
  const contentError = getVisibleError('content');
  const contentRequirement: 'required' | 'either' | 'optional' =
    categoryId === 'diary' || categoryId === 'note'
      ? 'required'
      : categoryId === 'code'
        ? 'either'
        : 'optional';
  const cleanWebsiteLabel = t.fieldWebsite.replace(/\s*\((optional|ঐচ্ছিক)\)\s*$/i, '');

  const normalizedPlatformValue = normalizeSocialPlatform(fields.platform);
  const selectedPresetPlatform =
    !customPlatformMode && isPresetSocialPlatform(normalizedPlatformValue)
      ? normalizedPlatformValue
      : null;
  const filteredPlatformPresets = useMemo(() => {
    const q = platformSearch.trim().toLowerCase();
    if (!q) return SOCIAL_PLATFORM_PRESETS;
    return SOCIAL_PLATFORM_PRESETS.filter((preset) => preset.toLowerCase().includes(q));
  }, [platformSearch]);

  const activeCategoryVisual = activeCustomTheme
    ? activeCustomTheme.visualTheme
    : CATEGORY_VISUAL_THEMES[categoryId];
  const activeCategoryDisplayName = activeCustomCategory
    ? activeCustomCategory.name
    : t.categories[categoryId].name;

  return (
    <>
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          !saving &&
          !deleting &&
          !duplicating &&
          !suspendEscape &&
          !platformPickerOpen &&
          !categoryPickerOpen
        ) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-modal-shell="true"
        className="glass-modal flex max-h-[92dvh] w-full flex-col rounded-t-3xl sm:max-h-[88dvh] sm:max-w-2xl sm:rounded-2xl overflow-hidden focus:outline-none"
      >
        {/* Mobile grab-handle affordance */}
        <div
          data-modal-grab-handle="true"
          className="flex shrink-0 justify-center pt-2.5 sm:hidden"
          aria-hidden="true"
        >
          <span className="h-1.5 w-10 rounded-full bg-slate-300/90 dark:bg-white/20" />
        </div>

        {/* Modal Header */}
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-2.5 border-b border-slate-200/70 dark:border-white/10 px-4 py-3 sm:items-center sm:px-6 sm:py-3.5">
          {mode === 'view' && entry ? (
            <div className="flex min-w-[160px] flex-1 items-start gap-3 sm:items-center">
              {socialPlatformName ? (() => {
                const chipStyle = getPlatformChipStyle(
                  isPresetSocialPlatform(socialPlatformName) ? socialPlatformName : 'Other'
                );
                return (
                  <span
                    className={`msi-icon-tile h-11 w-11 shrink-0 rounded-2xl border shadow-xs ${chipStyle.selectedClass}`}
                    aria-hidden="true"
                  >
                    <SocialPlatformIcon
                      platform={socialPlatformName}
                      className={`h-5 w-5 ${chipStyle.selectedIconClass}`}
                    />
                  </span>
                );
              })() : activeCustomCategory && activeCustomTheme && ActiveCustomIcon ? (
                <span
                  className={`msi-icon-tile h-11 w-11 shrink-0 rounded-2xl shadow-xs ${activeCustomTheme.visualTheme.circleIconClass}`}
                  aria-hidden="true"
                >
                  <ActiveCustomIcon className="h-5 w-5" />
                </span>
              ) : (
                <span
                  className={`msi-icon-tile h-11 w-11 shrink-0 rounded-2xl shadow-xs ${categoryTheme.circleIconClass}`}
                  aria-hidden="true"
                >
                  <CatIcon className="h-5 w-5" />
                </span>
              )}

              <div className="min-w-0 flex-1">
                <h2
                  id="entry-modal-title"
                  className="break-words [overflow-wrap:anywhere] text-[19px] font-bold leading-snug tracking-tight text-slate-900 dark:text-slate-50 sm:text-lg"
                >
                  {entry.title || t.untitledNote}
                </h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13.5px] sm:text-xs leading-snug text-slate-500 dark:text-slate-400">
                  <span className="min-w-0 break-words [overflow-wrap:anywhere] font-semibold text-slate-700 dark:text-slate-200">
                    {activeCustomCategory ? activeCustomCategory.name : t.categories[categoryId].name}
                  </span>
                  {socialPlatformName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="min-w-0 break-words font-medium text-teal-800 dark:text-teal-300">
                        {socialPlatformName}
                      </span>
                    </>
                  )}
                  {isFavorite && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                        <Star className="h-3.5 w-3.5 sm:h-3 sm:w-3 shrink-0 fill-current" aria-hidden="true" />
                        <span>{t.entryPinnedLabel}</span>
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{t.revisionLabel(entry.revision)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="min-w-[160px] flex-1">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h2
                  id="entry-modal-title"
                  className="min-w-0 break-words [overflow-wrap:anywhere] text-[18.5px] sm:text-base font-bold sm:font-semibold leading-snug text-slate-900 dark:text-slate-50"
                >
                  {modalHeading}
                </h2>
                {mode !== 'pick-category' && (
                  <span
                    data-entry-header-category-badge="true"
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] sm:text-xs font-semibold leading-snug ${
                      activeCustomTheme ? activeCustomTheme.badgeClass : catDef.badgeClass
                    }`}
                  >
                    {ActiveCustomIcon ? (
                      <ActiveCustomIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <CatIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                      {activeCustomCategory
                        ? activeCustomCategory.name
                        : t.categories[categoryId].name}
                    </span>
                  </span>
                )}
              </div>
              {entry && (
                <p className="mt-0.5 break-words font-mono text-[13px] sm:text-xs leading-relaxed tabular-nums text-slate-500 dark:text-slate-400">
                  {t.updatedPrefix} {formatTimestamp(entry.updatedAt, language)} ·{' '}
                  {t.revisionLabel(entry.revision)}
                </p>
              )}
            </div>
          )}

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
            {mode !== 'pick-category' && (
              <button
                type="button"
                onClick={handleToggleFavorite}
                aria-label={isFavorite ? t.favoriteRemove : t.favoriteAdd}
                aria-pressed={isFavorite}
                title={isFavorite ? t.favoriteRemove : t.favoriteAdd}
                className={`flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                  isFavorite
                    ? 'bg-amber-500/15 text-amber-500 dark:text-amber-400 hover:bg-amber-500/25'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                <Star className={`h-5 w-5 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
              </button>
            )}

            {!isNew && mode === 'view' && (
              <button
                type="button"
                onClick={() => {
                  setHasAttemptedSubmit(false);
                  setTouchedFields({});
                  setMode('edit');
                }}
                aria-label={t.edit}
                title={t.edit}
                className="inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 px-3 sm:px-3.5 py-2 text-[14px] sm:text-sm font-semibold sm:font-medium leading-snug text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 shrink-0"
              >
                <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden min-[420px]:inline">{t.edit}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              title={t.close}
              className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/60 dark:bg-white/5 sm:border-transparent sm:bg-transparent text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        {mode === 'pick-category' ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pt-4 sm:pb-6">
            <p className="text-[14.5px] sm:text-sm leading-snug text-slate-600 dark:text-slate-400">
              {t.pickCategorySubtitle}
            </p>
            <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
              {CATEGORY_DISPLAY_ORDER.map((cid) => {
                const def = CATEGORY_DEFINITIONS[cid];
                const themeStyle = CATEGORY_VISUAL_THEMES[cid];
                const Icon = def.icon;
                return (
                  <button
                    key={cid}
                    type="button"
                    data-picker-minimal-card="true"
                    onClick={() => handleSelectInitialCategory(cid)}
                    className={`group flex min-h-[58px] min-w-0 items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left shadow-[0_1px_6px_-2px_rgba(15,23,42,0.06)] transition-all active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 ${themeStyle.focusRingClass} ${themeStyle.vaultUnselectedCardClass}`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={`msi-icon-tile h-10 w-10 ${themeStyle.circleIconClass}`}
                        aria-hidden="true"
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {t.categories[cid].name}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}

              {customCategories.map((cat) => {
                const themeBundle = getCustomCategoryTheme(cat.colorId);
                const themeStyle = themeBundle.visualTheme;
                const Icon = getCustomCategoryIcon(cat.iconId);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-picker-minimal-card="true"
                    onClick={() => handleSelectInitialCategory('note', cat.id)}
                    className={`group flex min-h-[58px] min-w-0 items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left shadow-[0_1px_6px_-2px_rgba(15,23,42,0.06)] transition-all active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 ${themeStyle.focusRingClass} ${themeStyle.vaultUnselectedCardClass}`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={`msi-icon-tile h-10 w-10 ${themeStyle.circleIconClass}`}
                        aria-hidden="true"
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {cat.name}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ) : mode === 'edit' ? (
          <form
            onSubmit={handleSave}
            noValidate
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4 sm:space-y-5 px-4 pt-4 pb-8 sm:px-6 sm:pt-5 sm:pb-10">
              {/* Minimal Form Category Selector Card — ONLY when New Entry started from All */}
              {showFormCategorySelector && (
                <section data-form-section="category" className="space-y-1.5">
                  <label htmlFor="field-category-trigger" className="msi-section-title block px-1">
                    {t.categoryFieldLabel}
                  </label>
                  <button
                    id="field-category-trigger"
                    type="button"
                    data-form-category-selector-trigger="true"
                    aria-haspopup="dialog"
                    aria-expanded={categoryPickerOpen}
                    disabled={saving}
                    onClick={() => setCategoryPickerOpen(true)}
                    className="msi-card group flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={`msi-icon-tile h-10 w-10 ${activeCategoryVisual.circleIconClass}`}
                        aria-hidden="true"
                      >
                        {ActiveCustomIcon ? (
                          <ActiveCustomIcon className="h-[18px] w-[18px]" />
                        ) : (
                          <CatIcon className="h-[18px] w-[18px]" />
                        )}
                      </span>
                      <span className="min-w-0 truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {activeCategoryDisplayName}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-slate-400 dark:text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                      aria-hidden="true"
                    />
                  </button>
                </section>
              )}

              {/* SOCIAL MEDIA CATEGORY */}
              {categoryId === 'social' && (
                <>
                  {/* Minimal Platform Selector Card (opens Platform Sheet) */}
                  <section id="field-platform-section" data-form-section="platform" className="space-y-1.5">
                    <div className="px-1">
                      {renderFieldHeader(
                        t.fieldPlatform,
                        'required',
                        'field-platform-trigger',
                        Boolean(platformError)
                      )}
                    </div>
                    {(() => {
                      const selectedStyle = selectedPresetPlatform
                        ? getPlatformChipStyle(selectedPresetPlatform)
                        : null;
                      const customTypedName = (fields.platform ?? '').trim();
                      const hasCardError = Boolean(platformError && !customPlatformMode);
                      return (
                        <button
                          id="field-platform-trigger"
                          type="button"
                          data-platform-selector-trigger="true"
                          aria-haspopup="dialog"
                          aria-expanded={platformPickerOpen}
                          aria-invalid={hasCardError}
                          aria-describedby={platformError ? 'error-platform' : undefined}
                          disabled={saving}
                          onClick={() => {
                            setPlatformSearch('');
                            setPlatformPickerOpen(true);
                          }}
                          className={`msi-card group flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60 ${
                            hasCardError
                              ? 'border-red-500/80 dark:border-red-400/75 ring-2 ring-red-500/15'
                              : ''
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <span
                              className={`msi-icon-tile h-10 w-10 ${
                                selectedPresetPlatform
                                  ? 'bg-slate-100/95 dark:bg-white/10'
                                  : customPlatformMode
                                    ? 'bg-teal-500/12 dark:bg-teal-400/15'
                                    : 'bg-slate-100/85 dark:bg-white/6'
                              }`}
                              aria-hidden="true"
                            >
                              {selectedPresetPlatform && selectedStyle ? (
                                <SocialPlatformIcon
                                  platform={selectedPresetPlatform}
                                  className={`h-5 w-5 ${selectedStyle.unselectedIconClass}`}
                                />
                              ) : customPlatformMode ? (
                                <SocialPlatformIcon className="h-5 w-5 text-teal-700 dark:text-teal-300" />
                              ) : (
                                <SocialPlatformIcon className="h-5 w-5 text-slate-400 dark:text-slate-500" />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              {selectedPresetPlatform ? (
                                <span className="block truncate text-[16px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                                  {selectedPresetPlatform}
                                </span>
                              ) : customPlatformMode ? (
                                <>
                                  <span className="block truncate text-[16px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                                    {customTypedName || t.fieldPlatformOther}
                                  </span>
                                  {customTypedName && (
                                    <span className="block truncate text-[13px] sm:text-xs font-medium text-teal-700 dark:text-teal-300">
                                      {t.fieldPlatformOther}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="block truncate text-[15.5px] sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                                  {t.platformChoosePlaceholder}
                                </span>
                              )}
                            </span>
                          </span>
                          <ChevronRight
                            className="h-5 w-5 shrink-0 text-slate-400 dark:text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })()}

                    {customPlatformMode && (
                      <input
                        ref={customPlatformInputRef}
                        id="field-platform-custom"
                        type="text"
                        autoComplete="off"
                        value={fields.platform ?? ''}
                        onChange={(e) => setField('platform', e.target.value)}
                        onBlur={() => markTouched('platform')}
                        placeholder={t.fieldPlatformCustomPlaceholder}
                        disabled={saving}
                        aria-invalid={Boolean(platformError)}
                        aria-describedby={platformError ? 'error-platform' : undefined}
                        className={`${INPUT_BASE_CLASS} ${
                          platformError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                        }`}
                      />
                    )}
                    {renderInlineError('error-platform', platformError)}
                  </section>

                  {/* Account Details */}
                  <section data-form-section="account" className="space-y-1.5">
                    <h3 className="msi-section-title px-1">{t.formSectionAccount}</h3>
                    <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                        <div>
                          {renderFieldHeader(
                            t.fieldRegistrationContact,
                            'either',
                            'field-reg-contact',
                            Boolean(regContactError)
                          )}
                          <input
                            id="field-reg-contact"
                            type="text"
                            autoComplete="off"
                            value={fields.registrationContact ?? ''}
                            onChange={(e) => setField('registrationContact', e.target.value)}
                            onBlur={() => markTouched('registrationContact')}
                            placeholder={t.fieldRegistrationContactPlaceholder}
                            disabled={saving}
                            aria-invalid={Boolean(regContactError)}
                            aria-describedby={regContactError ? 'error-reg-contact' : undefined}
                            className={`${INPUT_BASE_CLASS} ${
                              regContactError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                            }`}
                          />
                          {renderInlineError('error-reg-contact', regContactError)}
                        </div>
                        <div>
                          {renderFieldHeader(
                            t.fieldSocialHandle,
                            'either',
                            'field-username',
                            Boolean(usernameError)
                          )}
                          <input
                            id="field-username"
                            type="text"
                            autoComplete="off"
                            value={fields.username ?? ''}
                            onChange={(e) => setField('username', e.target.value)}
                            onBlur={() => markTouched('username')}
                            placeholder={t.fieldSocialHandlePlaceholder}
                            disabled={saving}
                            aria-invalid={Boolean(usernameError)}
                            aria-describedby={usernameError ? 'error-username' : undefined}
                            className={`${INPUT_BASE_CLASS} ${
                              usernameError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                            }`}
                          />
                          {renderInlineError('error-username', usernameError)}
                        </div>
                      </div>

                      <div>
                        {renderFieldHeader(cleanWebsiteLabel, 'optional', 'field-website')}
                        <input
                          id="field-website"
                          type="text"
                          autoComplete="off"
                          value={fields.website ?? ''}
                          onChange={(e) => setField('website', e.target.value)}
                          placeholder={t.fieldWebsitePlaceholder}
                          disabled={saving}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </section>

                  {/* Security & Secret */}
                  <section data-form-section="secret" className="space-y-1.5">
                    <h3 className="msi-section-title px-1">{t.formSectionSecret}</h3>
                    <div className="msi-card rounded-2xl p-3.5 sm:p-4">
                      {renderSecretInput(
                        'password',
                        t.fieldPassword,
                        t.fieldPasswordPlaceholder,
                        'optional'
                      )}
                    </div>
                  </section>
                </>
              )}

              {/* EMAIL CATEGORY — no separate title field */}
              {categoryId === 'email' && (
                <>
                  <section data-form-section="account" className="space-y-1.5">
                    <h3 className="msi-section-title px-1">{t.formSectionAccount}</h3>
                    <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                      <div>
                        {renderFieldHeader(
                          t.fieldEmail,
                          'required',
                          'field-email-addr',
                          Boolean(emailError)
                        )}
                        <input
                          id="field-email-addr"
                          type="email"
                          autoComplete="off"
                          autoFocus
                          value={fields.email ?? ''}
                          onChange={(e) => setField('email', e.target.value)}
                          onBlur={() => markTouched('email')}
                          placeholder={t.fieldEmailPlaceholder}
                          disabled={saving}
                          aria-invalid={Boolean(emailError)}
                          aria-describedby={emailError ? 'error-email-addr' : undefined}
                          className={`${INPUT_BASE_CLASS} ${
                            emailError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                          }`}
                        />
                        {renderInlineError('error-email-addr', emailError)}
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                        <div>
                          {renderFieldHeader(t.fieldRecoveryInfo, 'optional', 'field-recovery')}
                          <input
                            id="field-recovery"
                            type="email"
                            autoComplete="off"
                            value={fields.recoveryInfo ?? ''}
                            onChange={(e) => setField('recoveryInfo', e.target.value)}
                            placeholder={t.fieldRecoveryInfoPlaceholder}
                            disabled={saving}
                            className={INPUT_CLASS}
                          />
                        </div>

                        {renderMaskedFieldInput(
                          'phoneNumber',
                          t.fieldPhoneNumber,
                          t.fieldPhoneNumberPlaceholder,
                          'optional'
                        )}
                      </div>
                    </div>
                  </section>

                  <section data-form-section="secret" className="space-y-1.5">
                    <h3 className="msi-section-title px-1">{t.formSectionSecret}</h3>
                    <div className="msi-card rounded-2xl p-3.5 sm:p-4">
                      {renderSecretInput(
                        'password',
                        t.fieldPassword,
                        t.fieldPasswordPlaceholder,
                        'required',
                        'password'
                      )}
                    </div>
                  </section>
                </>
              )}

              {/* BANK CATEGORY */}
              {categoryId === 'bank' && (
                <>
                  <section data-form-section="account" className="space-y-1.5">
                    <h3 className="msi-section-title px-1">{t.formSectionBank}</h3>
                    <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                        <div>
                          {renderFieldHeader(
                            t.fieldBankName,
                            'required',
                            'field-bankName',
                            Boolean(bankNameError)
                          )}
                          <input
                            id="field-bankName"
                            type="text"
                            autoComplete="off"
                            autoFocus
                            value={fields.bankName ?? ''}
                            onChange={(e) => setField('bankName', e.target.value)}
                            onBlur={() => markTouched('bankName')}
                            placeholder={t.fieldBankNamePlaceholder}
                            disabled={saving}
                            aria-invalid={Boolean(bankNameError)}
                            aria-describedby={bankNameError ? 'error-bankName' : undefined}
                            className={`${INPUT_BASE_CLASS} ${
                              bankNameError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                            }`}
                          />
                          {renderInlineError('error-bankName', bankNameError)}
                        </div>
                        <div>
                          {renderFieldHeader(t.fieldAccountHolder, 'optional', 'field-accountHolder')}
                          <input
                            id="field-accountHolder"
                            type="text"
                            autoComplete="off"
                            value={fields.accountHolder ?? ''}
                            onChange={(e) => setField('accountHolder', e.target.value)}
                            placeholder={t.fieldAccountHolderPlaceholder}
                            disabled={saving}
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                        {renderMaskedFieldInput(
                          'accountNumber',
                          t.fieldAccountNumber,
                          t.fieldAccountNumberPlaceholder,
                          'either',
                          'accountNumber'
                        )}
                        {renderMaskedFieldInput(
                          'cardNumber',
                          t.fieldCardNumber,
                          t.fieldCardNumberPlaceholder,
                          'either',
                          'cardNumber'
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                        <div>
                          {renderFieldHeader(t.fieldRoutingNumber, 'optional', 'field-routingNumber')}
                          <input
                            id="field-routingNumber"
                            type="text"
                            autoComplete="off"
                            value={fields.routingNumber ?? ''}
                            onChange={(e) => setField('routingNumber', e.target.value)}
                            placeholder={t.fieldRoutingNumberPlaceholder}
                            disabled={saving}
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>

                        <div>
                          {renderFieldHeader(t.fieldRoutingOrBranch, 'optional', 'field-routing')}
                          <input
                            id="field-routing"
                            type="text"
                            autoComplete="off"
                            value={fields.routingOrBranch ?? ''}
                            onChange={(e) => setField('routingOrBranch', e.target.value)}
                            placeholder={t.fieldRoutingOrBranchPlaceholder}
                            disabled={saving}
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                        <div>
                          {renderFieldHeader(t.fieldIban, 'optional', 'field-iban')}
                          <input
                            id="field-iban"
                            type="text"
                            autoComplete="off"
                            value={fields.iban ?? ''}
                            onChange={(e) => setField('iban', e.target.value)}
                            placeholder={t.fieldIbanPlaceholder}
                            disabled={saving}
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>

                        <div>
                          {renderFieldHeader(t.fieldSwiftBic, 'optional', 'field-swiftBic')}
                          <input
                            id="field-swiftBic"
                            type="text"
                            autoComplete="off"
                            value={fields.swiftBic ?? ''}
                            onChange={(e) => setField('swiftBic', e.target.value)}
                            placeholder={t.fieldSwiftBicPlaceholder}
                            disabled={saving}
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                        {renderMaskedFieldInput(
                          'phoneNumber',
                          t.fieldPhoneNumber,
                          t.fieldPhoneNumberPlaceholder,
                          'optional'
                        )}
                      </div>
                    </div>
                  </section>

                  <section data-form-section="secret" className="space-y-1.5">
                    <h3 className="msi-section-title px-1">{t.formSectionSecret}</h3>
                    <div className="msi-card rounded-2xl p-3.5 sm:p-4">
                      {renderSecretInput(
                        'pinOrPassword',
                        t.fieldPinOrPassword,
                        t.fieldPinOrPasswordPlaceholder,
                        'optional'
                      )}
                    </div>
                  </section>
                </>
              )}

              {/* CODE CATEGORY */}
              {categoryId === 'code' && (
                <>
                  <section data-form-section="account" className="space-y-1.5">
                    <h3 className="msi-section-title px-1">{t.formSectionCode}</h3>
                    <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                      <div>
                        {renderFieldHeader(
                          t.noteTitleLabel,
                          'required',
                          'entry-title-input',
                          Boolean(titleError)
                        )}
                        <input
                          id="entry-title-input"
                          type="text"
                          autoComplete="off"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          onBlur={() => markTouched('title')}
                          placeholder={t.fieldCodeTitlePlaceholder}
                          autoFocus
                          disabled={saving}
                          aria-invalid={Boolean(titleError)}
                          aria-describedby={titleError ? 'error-entry-title' : undefined}
                          className={`${INPUT_BASE_CLASS} font-semibold placeholder:font-normal ${
                            titleError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                          }`}
                        />
                        {renderInlineError('error-entry-title', titleError)}
                      </div>

                      <div>
                        {renderFieldHeader(t.fieldCodeLanguage, 'optional', 'field-codeLanguage')}
                        <input
                          id="field-codeLanguage"
                          type="text"
                          autoComplete="off"
                          value={fields.codeLanguage ?? ''}
                          onChange={(e) => setField('codeLanguage', e.target.value)}
                          placeholder={t.fieldCodeLanguagePlaceholder}
                          disabled={saving}
                          className={`${INPUT_CLASS} font-mono placeholder:font-sans`}
                        />
                      </div>
                    </div>
                  </section>

                  <section data-form-section="secret" className="space-y-1.5">
                    <h3 className="msi-section-title px-1">{t.formSectionSecret}</h3>
                    <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                      {renderSecretInput(
                        'secretValue',
                        t.fieldSecretValue,
                        t.fieldSecretValuePlaceholder,
                        'either',
                        'secretValue'
                      )}

                      <div className="flex flex-col">
                        {renderFieldHeader(
                          contentLabel,
                          contentRequirement,
                          'entry-content-input',
                          Boolean(contentError)
                        )}
                        <textarea
                          id="entry-content-input"
                          rows={8}
                          value={content}
                          onChange={(e) => setContent(e.target.value)}
                          onBlur={() => markTouched('content')}
                          placeholder={contentPlaceholder}
                          disabled={saving}
                          aria-invalid={Boolean(contentError)}
                          aria-describedby={contentError ? 'error-entry-content' : undefined}
                          className={`mt-1.5 min-h-[180px] w-full resize-y rounded-xl border bg-white/95 dark:bg-slate-950/65 px-3.5 py-3 font-mono text-base sm:text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-colors ${
                            contentError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                          }`}
                        />
                        {renderInlineError('error-entry-content', contentError)}
                      </div>
                    </div>
                  </section>
                </>
              )}

              {/* DIARY CATEGORY */}
              {categoryId === 'diary' && (
                <section data-form-section="account" className="space-y-1.5">
                  <h3 className="msi-section-title px-1">{t.formSectionDiary}</h3>
                  <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                    <div>
                      {renderFieldHeader(
                        t.noteTitleLabel,
                        'required',
                        'entry-title-input',
                        Boolean(titleError)
                      )}
                      <input
                        id="entry-title-input"
                        type="text"
                        autoComplete="off"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        onBlur={() => markTouched('title')}
                        placeholder={t.noteTitlePlaceholder}
                        autoFocus
                        disabled={saving}
                        aria-invalid={Boolean(titleError)}
                        aria-describedby={titleError ? 'error-entry-title' : undefined}
                        className={`${INPUT_BASE_CLASS} font-semibold placeholder:font-normal ${
                          titleError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                        }`}
                      />
                      {renderInlineError('error-entry-title', titleError)}
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                      <div>
                        {renderFieldHeader(t.fieldEntryDate, 'optional', 'field-entryDate')}
                        <input
                          id="field-entryDate"
                          type="date"
                          autoComplete="off"
                          value={fields.entryDate ?? ''}
                          onChange={(e) => setField('entryDate', e.target.value)}
                          disabled={saving}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                      </div>
                      <div>
                        {renderFieldHeader(t.fieldMood, 'optional', 'field-mood')}
                        <input
                          id="field-mood"
                          type="text"
                          autoComplete="off"
                          value={fields.mood ?? ''}
                          onChange={(e) => setField('mood', e.target.value)}
                          placeholder={t.fieldMoodPlaceholder}
                          disabled={saving}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col">
                      {renderFieldHeader(
                        contentLabel,
                        contentRequirement,
                        'entry-content-input',
                        Boolean(contentError)
                      )}
                      <textarea
                        id="entry-content-input"
                        rows={8}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        onBlur={() => markTouched('content')}
                        placeholder={contentPlaceholder}
                        disabled={saving}
                        aria-invalid={Boolean(contentError)}
                        aria-describedby={contentError ? 'error-entry-content' : undefined}
                        className={`mt-1.5 min-h-[180px] w-full resize-y rounded-xl border bg-white/95 dark:bg-slate-950/65 px-3.5 py-3 text-base leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-colors ${
                          contentError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                        }`}
                      />
                      {renderInlineError('error-entry-content', contentError)}
                    </div>
                  </div>
                </section>
              )}

              {/* NOTE & CUSTOM CATEGORIES */}
              {categoryId === 'note' && (
                <section data-form-section="account" className="space-y-1.5">
                  <h3 className="msi-section-title px-1">
                    {activeCustomCategory ? activeCustomCategory.name : t.formSectionNote}
                  </h3>
                  <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                    <div>
                      {renderFieldHeader(
                        t.noteTitleLabel,
                        'required',
                        'entry-title-input',
                        Boolean(titleError)
                      )}
                      <input
                        id="entry-title-input"
                        type="text"
                        autoComplete="off"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        onBlur={() => markTouched('title')}
                        placeholder={t.noteTitlePlaceholder}
                        autoFocus
                        disabled={saving}
                        aria-invalid={Boolean(titleError)}
                        aria-describedby={titleError ? 'error-entry-title' : undefined}
                        className={`${INPUT_BASE_CLASS} font-semibold placeholder:font-normal ${
                          titleError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                        }`}
                      />
                      {renderInlineError('error-entry-title', titleError)}
                    </div>

                    <div className="flex flex-col">
                      {renderFieldHeader(
                        contentLabel,
                        contentRequirement,
                        'entry-content-input',
                        Boolean(contentError)
                      )}
                      <textarea
                        id="entry-content-input"
                        rows={8}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        onBlur={() => markTouched('content')}
                        placeholder={contentPlaceholder}
                        disabled={saving}
                        aria-invalid={Boolean(contentError)}
                        aria-describedby={contentError ? 'error-entry-content' : undefined}
                        className={`mt-1.5 min-h-[180px] w-full resize-y rounded-xl border bg-white/95 dark:bg-slate-950/65 px-3.5 py-3 text-base leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-colors ${
                          contentError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                        }`}
                      />
                      {renderInlineError('error-entry-content', contentError)}
                    </div>
                  </div>
                </section>
              )}

              {/* Extra Notes (for Social/Email/Bank) & Tags */}
              <section data-form-section="extra" className="space-y-1.5">
                <h3 className="msi-section-title px-1">
                  {categoryId === 'social' || categoryId === 'email' || categoryId === 'bank'
                    ? t.formSectionExtra
                    : t.formSectionTags}
                </h3>
                <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                  {(categoryId === 'social' || categoryId === 'email' || categoryId === 'bank') && (
                    <div className="flex flex-col">
                      {renderFieldHeader(
                        contentLabel,
                        contentRequirement,
                        'entry-content-input',
                        Boolean(contentError)
                      )}
                      <textarea
                        id="entry-content-input"
                        rows={4}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        onBlur={() => markTouched('content')}
                        placeholder={contentPlaceholder}
                        disabled={saving}
                        aria-invalid={Boolean(contentError)}
                        aria-describedby={contentError ? 'error-entry-content' : undefined}
                        className={`mt-1.5 min-h-[110px] w-full resize-y rounded-xl border bg-white/95 dark:bg-slate-950/65 px-3.5 py-3 text-base sm:text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-colors ${
                          contentError ? INPUT_ERROR_BORDER : INPUT_VALID_BORDER
                        }`}
                      />
                      {renderInlineError('error-entry-content', contentError)}
                    </div>
                  )}

                  <TagInput
                    id="entry-tags-input"
                    t={t}
                    language={language}
                    tags={tags}
                    onChange={setTags}
                    suggestions={existingTags}
                    disabled={saving}
                  />
                </div>
              </section>
            </div>

            <div
              data-entry-form-footer="true"
              className="shrink-0 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between border-t border-slate-200/75 dark:border-white/10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pt-3.5 sm:pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))]"
            >
              {!validation.valid ? (
                <span className="min-w-0 break-words text-[13.5px] sm:text-xs font-medium leading-snug text-slate-600 dark:text-slate-300">
                  {t.validationFillRequiredHint}
                </span>
              ) : (
                <span className="min-w-0 break-words font-mono text-[13px] sm:text-xs leading-snug tabular-nums text-slate-600 dark:text-slate-300">
                  {t.wordsCount(wordCount)} · {t.encryptedSavedHint}
                </span>
              )}

              <div className="grid grid-cols-[auto_1fr] sm:flex sm:items-center gap-2 sm:ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    if (isNew) {
                      onClose();
                    } else if (entry) {
                      setCategoryId(entry.categoryId);
                      setCustomCategoryId(resolveEntryCustomCategory(entry, customCategories)?.id);
                      setTitle(entry.title);
                      setContent(entry.content);
                      setIsFavorite(entry.isFavorite);
                      setTags(normalizeTags(entry.tags));
                      setFields({ ...(entry.fields ?? {}) });
                      setHasAttemptedSubmit(false);
                      setTouchedFields({});
                      setMode('view');
                    }
                  }}
                  disabled={saving}
                  className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-200/85 dark:border-white/15 bg-white/90 dark:bg-slate-800/85 px-4 py-2 text-[15px] sm:text-sm font-semibold sm:font-medium leading-snug text-slate-700 dark:text-slate-200 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  aria-disabled={!validation.valid || saving}
                  className={`inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-[15px] sm:text-sm font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0 ${
                    !validation.valid
                      ? 'bg-slate-200/90 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed hover:bg-slate-200 dark:hover:bg-slate-800'
                      : 'bg-teal-700 hover:bg-teal-800 text-white dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-slate-950 shadow-sm disabled:opacity-50'
                  }`}
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{saving ? t.savingNote : t.saveNote}</span>
                </button>
              </div>
              {saveError && (
                <div
                  role="alert"
                  className="w-full flex items-start gap-2 rounded-xl border border-red-300/80 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 px-3.5 py-2.5 text-[13.5px] sm:text-xs font-medium leading-relaxed text-red-800 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">{saveError}</span>
                </div>
              )}
            </div>
          </form>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-8 space-y-4 sm:space-y-5">
              {/* Quick Actions Toolbar */}
              {entry && (
                <div
                  role="toolbar"
                  aria-label={t.entryQuickActionsAria}
                  className="flex flex-wrap items-center gap-2"
                >
                  {quickTargets.username && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyWithFeedback('quick-user', quickTargets.username!.value)
                      }
                      title={quickTargets.username.label}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-white/12 bg-white/85 dark:bg-slate-800/75 px-3.5 py-2 text-left text-[14px] sm:text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100 transition hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                    >
                      {copiedKey === 'quick-user' ? (
                        <Check
                          className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <User className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      )}
                      <span>
                        {copiedKey === 'quick-user' ? t.copied : quickTargets.username.label}
                      </span>
                    </button>
                  )}

                  {quickTargets.secret && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyWithFeedback('quick-secret', quickTargets.secret!.value)
                      }
                      title={quickTargets.secret.label}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-teal-500/35 bg-teal-500/10 dark:bg-teal-500/15 px-3.5 py-2 text-left text-[14px] sm:text-xs font-semibold leading-snug text-teal-900 dark:text-teal-200 transition hover:bg-teal-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                    >
                      {copiedKey === 'quick-secret' ? (
                        <Check
                          className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <KeyRound className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {copiedKey === 'quick-secret' ? t.copied : quickTargets.secret.label}
                      </span>
                    </button>
                  )}

                  {quickTargets.safeWebsiteUrl && (
                    <a
                      href={quickTargets.safeWebsiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t.entryQuickOpenWebsite}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-white/12 bg-white/85 dark:bg-slate-800/75 px-3.5 py-2 text-left text-[14px] sm:text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100 transition hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                    >
                      <ExternalLink
                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-sky-600 dark:text-sky-400"
                        aria-hidden="true"
                      />
                      <span>{t.entryQuickOpenWebsite}</span>
                    </a>
                  )}

                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={() => void handleDuplicate()}
                      disabled={duplicating || saving || deleting}
                      title={t.entryQuickDuplicate}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-white/12 bg-white/85 dark:bg-slate-800/75 px-3.5 py-2 text-left text-[14px] sm:text-xs font-semibold leading-snug text-slate-700 dark:text-slate-200 transition hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:opacity-50"
                    >
                      <CopyPlus
                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-500 dark:text-slate-400"
                        aria-hidden="true"
                      />
                      <span>{t.entryQuickDuplicate}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Clickable Entry Tags (tap to filter vault by tag) */}
              {entry?.tags && entry.tags.length > 0 && (
                <div
                  className="flex flex-wrap items-center gap-2"
                  role="list"
                  aria-label={t.tagsFieldLabel}
                >
                  {entry.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      role="listitem"
                      onClick={() => onFilterByTag?.(tag)}
                      aria-label={t.tagsClickToFilterAria(tag)}
                      className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-teal-500/25 bg-teal-500/10 dark:bg-teal-500/15 px-3 py-2 text-left text-[14px] sm:text-xs font-medium leading-snug text-teal-900 dark:text-teal-200 transition hover:bg-teal-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                    >
                      <Tag className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">#{tag}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Password Health Callout (if weak or reused) */}
              {entryHealth?.hasIssue && (
                <div className="flex flex-col gap-3 rounded-xl border border-amber-300/70 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/15 p-3.5 sm:p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle
                      className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-1 text-[13.5px] sm:text-xs leading-relaxed text-amber-950 dark:text-amber-200">
                      {entryHealth.isWeak && (
                        <p className="break-words font-medium">{t.healthWeakNotice}</p>
                      )}
                      {entryHealth.isReused && (
                        <p className="break-words font-medium">
                          {t.healthReusedNotice(entryHealth.reuseCount)}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('edit');
                      setShowGenerator(true);
                    }}
                    className="min-h-[46px] sm:min-h-[44px] rounded-xl bg-amber-700 dark:bg-amber-500 px-4 py-2 text-center text-[14px] sm:text-xs font-semibold leading-snug text-white dark:text-slate-950 transition-colors hover:bg-amber-800 dark:hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 shrink-0"
                  >
                    {t.healthStrengthenCta}
                  </button>
                </div>
              )}

              {entryHealth?.hasPassword && !entryHealth.hasIssue && (
                <div className="flex items-center gap-2 text-[14px] sm:text-xs font-semibold leading-snug text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className="break-words">{t.healthStrongBadge}</span>
                </div>
              )}

              {/* Grouped, Scannable Structured Fields (empty fields hidden automatically) */}
              {detailGroups.length > 0 && (
                <div className="space-y-4">
                  {detailGroups.map((group) => (
                    <section
                      key={group.id}
                      aria-labelledby={`detail-group-${group.id}`}
                      className="min-w-0"
                    >
                      <h3
                        id={`detail-group-${group.id}`}
                        className="msi-section-title mb-1.5 break-words px-1 leading-snug"
                      >
                        {group.title}
                      </h3>
                      <dl className="msi-list-group overflow-hidden divide-y divide-slate-200/70 dark:divide-white/8 rounded-2xl">
                        {group.rows.map((row) => {
                          const revealed = !row.sensitive || Boolean(revealedFields[row.key]);
                          const isLongValue =
                            row.value.length > 96 || row.value.includes('\n');
                          const isExpanded = Boolean(expandedFields[row.key]);
                          const isCopied = copiedKey === `field-${row.key}`;
                          const useBreakAll = Boolean(
                            row.mono ||
                              row.sensitive ||
                              row.safeHref ||
                              row.key === 'email' ||
                              row.key === 'username' ||
                              row.key === 'registrationContact' ||
                              row.key === 'website'
                          );

                          return (
                            <div
                              key={row.key}
                              data-detail-field-row={row.key}
                              className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-3 sm:px-4"
                            >
                              <div className="min-w-0 flex-1 pt-0.5">
                                <dt className="break-words text-[13.5px] sm:text-xs font-medium leading-snug text-slate-500 dark:text-slate-400">
                                  {row.label}
                                </dt>
                                <dd
                                  className={`mt-1 text-[15.5px] sm:text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100 ${
                                    row.mono || row.sensitive ? 'font-mono ' : ''
                                  }${
                                    useBreakAll
                                      ? 'break-all'
                                      : 'break-words [overflow-wrap:anywhere]'
                                  } ${
                                    revealed && isLongValue && !isExpanded
                                      ? 'line-clamp-2 pb-0.5'
                                      : ''
                                  } ${revealed && row.value.includes('\n') ? 'whitespace-pre-wrap' : ''}`}
                                >
                                  {revealed ? row.value : '••••••••••••'}
                                </dd>
                                {revealed && isLongValue && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedFields((prev) => ({
                                        ...prev,
                                        [row.key]: !prev[row.key],
                                      }))
                                    }
                                    aria-expanded={isExpanded}
                                    className="mt-1 inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 py-2 -ml-2.5 text-[13.5px] sm:text-xs font-semibold leading-snug text-teal-700 dark:text-teal-300 hover:bg-teal-500/10 focus-visible:outline-2 focus-visible:outline-teal-500"
                                  >
                                    {isExpanded ? (
                                      <>
                                        <ChevronUp className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                                        <span>{t.entryShowLess}</span>
                                      </>
                                    ) : (
                                      <>
                                        <ChevronDown className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                                        <span>{t.entryShowMore}</span>
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>

                              <div
                                data-detail-row-actions="true"
                                className="flex flex-wrap items-center gap-1.5 sm:ml-auto sm:shrink-0 sm:justify-end"
                              >
                                {row.safeHref && (
                                  <a
                                    href={row.safeHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`${t.entryQuickOpenWebsite}: ${row.value}`}
                                    title={t.entryQuickOpenWebsite}
                                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/75 px-3 py-2 text-[13.5px] sm:text-xs font-semibold leading-snug text-sky-700 dark:text-sky-300 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-500"
                                  >
                                    <ExternalLink className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                                    <span>{t.entryQuickOpenWebsite}</span>
                                  </a>
                                )}
                                {row.sensitive && (
                                  <button
                                    type="button"
                                    onClick={() => toggleReveal(row.key)}
                                    aria-label={`${revealed ? t.hideValue : t.revealValue}: ${row.label}`}
                                    aria-pressed={revealed}
                                    title={revealed ? t.hideValue : t.revealValue}
                                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-[13.5px] sm:text-xs font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-teal-500 ${
                                      revealed
                                        ? 'border-teal-600/45 bg-teal-500/12 text-teal-900 dark:border-teal-400/45 dark:bg-teal-400/15 dark:text-teal-200'
                                        : 'border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/75 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    {revealed ? (
                                      <EyeOff className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                                    ) : (
                                      <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                                    )}
                                    <span>{revealed ? t.hideValue : t.revealValue}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyWithFeedback(`field-${row.key}`, row.value)
                                  }
                                  aria-label={`${t.copy} ${row.label}`}
                                  title={`${t.copy} ${row.label}`}
                                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-[13.5px] sm:text-xs font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-teal-500 ${
                                    isCopied
                                      ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/45 dark:bg-emerald-500/15 dark:text-emerald-200'
                                      : 'border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/75 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {isCopied ? (
                                    <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>{isCopied ? t.copied : t.copy}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </dl>
                    </section>
                  ))}
                </div>
              )}

              {/* Linked 2FA Authenticator Section (single-elevation, zero nested-card clutter) */}
              {showTotpSection && entry && (
                <section
                  aria-label={t.entryLinkedTotpTitle}
                  data-entry-detail-totp-section="true"
                  className="min-w-0 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <h3 className="msi-section-title break-words leading-snug">
                        {t.entryLinkedTotpTitle}
                      </h3>
                      {linkedTotpAccounts.length > 0 && (
                        <span className="inline-flex shrink-0 items-center rounded-md bg-teal-600/12 px-2 py-0.5 font-mono text-[13px] sm:text-[11px] font-semibold tabular-nums text-teal-800 dark:bg-teal-400/15 dark:text-teal-200">
                          {t.entryLinkedTotpCountBadge(linkedTotpAccounts.length)}
                        </span>
                      )}
                    </div>

                    {onAddTotpForEntry && (
                      <button
                        type="button"
                        onClick={() => onAddTotpForEntry(entry)}
                        className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-teal-600/30 bg-teal-500/10 px-3 py-1.5 text-left text-[13.5px] sm:text-xs font-semibold leading-snug text-teal-800 dark:border-teal-400/30 dark:text-teal-200 transition hover:bg-teal-500/18 focus-visible:outline-2 focus-visible:outline-teal-500"
                      >
                        <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.entryAddNewTotpCta}</span>
                      </button>
                    )}
                  </div>

                  {annotatedLinkedTotp.length > 0 ? (
                    <div className="space-y-2.5">
                      {annotatedLinkedTotp.map((item) => (
                        <EntryDetailTotpCard
                          key={item.account.id}
                          t={t}
                          language={language}
                          account={item.account}
                          live={liveLinkedTotpMap[item.account.id]}
                          copied={copiedTotpId === item.account.id}
                          disambiguationBadge={item.disambiguationBadge}
                          accessibleName={item.accessibleName}
                          showParamMeta={item.showParamMeta}
                          onCopy={(id, code) => void handleCopyLinkedTotp(id, code)}
                          onManage={onManageTotp}
                          onUnlink={(id) => void handleDetachTotp(id)}
                        />
                      ))}
                    </div>
                  ) : (
                    <div
                      data-detail-empty-state="linked-totp"
                      className="msi-card flex items-center gap-3 rounded-2xl px-3.5 py-3"
                    >
                      <span
                        className="msi-icon-tile h-9 w-9 shrink-0 rounded-xl bg-slate-100/90 dark:bg-white/8 text-slate-500 dark:text-slate-400"
                        aria-hidden="true"
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <p className="min-w-0 break-words text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {t.entryNoLinkedTotpHint}
                      </p>
                    </div>
                  )}

                  {onLinkTotpToEntry && unlinkedOrOtherTotpAccounts.length > 0 && (
                    <div className="msi-card flex flex-col gap-2 rounded-2xl p-3 sm:flex-row sm:items-center">
                      <select
                        value={selectedTotpToLink}
                        onChange={(e) => setSelectedTotpToLink(e.target.value)}
                        aria-label={t.entryLinkExistingTotpCta}
                        disabled={linkingTotp}
                        className="min-h-[48px] sm:min-h-[44px] w-full min-w-0 flex-1 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/95 dark:bg-slate-950/70 px-3 py-2 text-base sm:text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      >
                        <option value="">{t.entrySelectTotpPlaceholder}</option>
                        {unlinkedOrOtherTotpAccounts.map((acc) => {
                          const baseName = acc.accountLabel
                            ? `${acc.issuer} (${acc.accountLabel})`
                            : acc.issuer;
                          const otherEntryTitle = acc.linkedEntryId
                            ? entryTitleById.get(acc.linkedEntryId)
                            : undefined;
                          return (
                            <option key={acc.id} value={acc.id}>
                              {otherEntryTitle
                                ? `${baseName} · ${t.entryLinkedTotpInUseNote(otherEntryTitle)}`
                                : baseName}
                            </option>
                          );
                        })}
                      </select>

                      <button
                        type="button"
                        onClick={() => void handleAttachExistingTotp()}
                        disabled={!selectedTotpToLink || linkingTotp}
                        className="inline-flex min-h-[48px] sm:min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[14.5px] sm:text-xs font-semibold leading-snug text-white dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-teal-500 disabled:opacity-45"
                      >
                        <Link2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.entryLinkExistingTotpCta}</span>
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* Content Body — strictly plain text (never HTML injected) */}
              {entry?.content ? (
                categoryId === 'code' ? (
                  <section className="min-w-0 space-y-2" aria-label={t.codeContentLabel}>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <h3 className="msi-section-title break-words leading-snug">
                        {t.codeContentLabel}
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyWithFeedback('content-body', entry.content)
                        }
                        className={`inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border px-3 py-1.5 text-left text-[13.5px] sm:text-xs font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-teal-500 ${
                          copiedKey === 'content-body'
                            ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/45 dark:bg-emerald-500/15 dark:text-emerald-200'
                            : 'border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                        }`}
                      >
                        {copiedKey === 'content-body' ? (
                          <>
                            <Check
                              className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{t.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.copySnippet}</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre
                      className={`max-w-full overflow-x-auto rounded-2xl border border-slate-700/60 bg-slate-950 p-3.5 sm:p-4 font-mono text-[13.5px] sm:text-xs leading-relaxed text-slate-100 ${
                        !contentExpanded && entry.content.split('\n').length > 14
                          ? 'max-h-72 overflow-y-hidden'
                          : ''
                      }`}
                    >
                      <code>{entry.content}</code>
                    </pre>
                    {entry.content.split('\n').length > 14 && (
                      <button
                        type="button"
                        onClick={() => setContentExpanded((prev) => !prev)}
                        aria-expanded={contentExpanded}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 py-2 -ml-2.5 text-[14px] sm:text-xs font-semibold leading-snug text-teal-700 dark:text-teal-300 hover:bg-teal-500/10 focus-visible:outline-2 focus-visible:outline-teal-500"
                      >
                        {contentExpanded ? (
                          <>
                            <ChevronUp className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.entryShowLess}</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.entryShowMore}</span>
                          </>
                        )}
                      </button>
                    )}
                  </section>
                ) : (
                  <section className="min-w-0 space-y-2" aria-label={contentLabel}>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <h3 className="msi-section-title break-words leading-snug">
                        {contentLabel}
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyWithFeedback('content-body', entry.content)
                        }
                        className={`inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border px-3 py-1.5 text-left text-[13.5px] sm:text-xs font-semibold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-teal-500 ${
                          copiedKey === 'content-body'
                            ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/45 dark:bg-emerald-500/15 dark:text-emerald-200'
                            : 'border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                        }`}
                      >
                        {copiedKey === 'content-body' ? (
                          <>
                            <Check
                              className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{t.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.entryCopyContent}</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="msi-card rounded-2xl px-4 py-3.5">
                      <div
                        className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[15.5px] sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 ${
                          !contentExpanded &&
                          (entry.content.length > 360 || entry.content.split('\n').length > 8)
                            ? 'line-clamp-6 pb-0.5'
                            : ''
                        }`}
                      >
                        {entry.content}
                      </div>
                      {(entry.content.length > 360 || entry.content.split('\n').length > 8) && (
                        <button
                          type="button"
                          onClick={() => setContentExpanded((prev) => !prev)}
                          aria-expanded={contentExpanded}
                          className="mt-2 inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 py-2 -ml-2.5 text-[14px] sm:text-xs font-semibold leading-snug text-teal-700 dark:text-teal-300 hover:bg-teal-500/10 focus-visible:outline-2 focus-visible:outline-teal-500"
                        >
                          {contentExpanded ? (
                            <>
                              <ChevronUp className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                              <span>{t.entryShowLess}</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                              <span>{t.entryShowMore}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </section>
                )
              ) : totalDetailFields === 0 ? (
                <div
                  data-detail-empty-state="empty-entry"
                  className="msi-card flex items-center gap-3 rounded-2xl px-4 py-3.5"
                >
                  <span
                    className="msi-icon-tile h-9 w-9 shrink-0 rounded-xl bg-slate-100/90 dark:bg-white/8 text-slate-500 dark:text-slate-400"
                    aria-hidden="true"
                  >
                    <CatIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <p className="min-w-0 break-words text-[15px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {t.emptyNotePreview}
                  </p>
                </div>
              ) : null}

              {/* Quiet Dates & Password Age Metadata */}
              {entry && (
                <div className="border-t border-slate-200/70 dark:border-white/10 pt-3.5 sm:pt-4 space-y-2 text-[13px] sm:text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 break-words font-mono tabular-nums">
                    <span>
                      {t.createdPrefix}: {formatTimestamp(entry.createdAt, language)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.updatedPrefix}: {formatTimestamp(entry.updatedAt, language)}
                    </span>
                  </div>
                  {hasEntrySecret && resolvedPasswordAge && (
                    <div className="flex items-start gap-1.5 leading-relaxed">
                      <Clock
                        className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-500 dark:text-slate-400"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 break-words">
                        {resolvedPasswordAge.isEstimated ? (
                          <span>
                            {t.entryPasswordAgeLabel}:{' '}
                            <span className="font-mono font-medium tabular-nums text-slate-700 dark:text-slate-300">
                              ~{formatAgeDuration(resolvedPasswordAge.timestamp, language)}
                            </span>{' '}
                            <span className="text-slate-600 dark:text-slate-400">
                              ({t.entryPasswordAgeEstimatedTag})
                            </span>
                          </span>
                        ) : (
                          <span>
                            {t.entryPasswordChangedLabel}:{' '}
                            <span className="font-mono font-medium tabular-nums text-slate-700 dark:text-slate-300">
                              {formatTimestamp(resolvedPasswordAge.timestamp, language)}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono font-medium tabular-nums text-slate-700 dark:text-slate-300">
                              {formatAgeDuration(resolvedPasswordAge.timestamp, language)}
                            </span>
                          </span>
                        )}
                        {passwordAgeDays >= 180 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-medium text-amber-700 dark:text-amber-300">
                              {t.entryPasswordOldHint}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              data-entry-detail-footer="true"
              className="shrink-0 border-t border-slate-200/75 dark:border-white/10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pt-3.5 sm:pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))]"
            >
              {confirmingDelete ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-0.5">
                    <p className="break-words text-[15px] sm:text-sm font-semibold leading-snug text-red-700 dark:text-red-400">
                      {t.confirmDeleteTitle}
                    </p>
                    <p className="break-words text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {t.confirmDeleteBody}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      disabled={deleting}
                      className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-200/85 dark:border-white/15 bg-white/90 dark:bg-slate-800/85 px-4 py-2 text-[15px] sm:text-sm font-semibold sm:font-medium leading-snug text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting}
                      className="min-h-[48px] sm:min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-[15px] sm:text-sm font-semibold leading-snug text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 disabled:opacity-50 shrink-0"
                    >
                      {t.confirmDeleteAction}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  {onDelete && entry ? (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-[15px] sm:text-sm font-semibold sm:font-medium leading-snug text-red-700 dark:text-red-400 transition-colors hover:bg-red-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 shrink-0"
                    >
                      <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t.deleteNote}</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    className="ml-auto min-h-[48px] sm:min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-5 py-2 text-[15px] sm:text-sm font-semibold leading-snug text-white dark:text-slate-950 shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
                  >
                    {t.done}
                  </button>
                </div>
              )}
              {saveError && (
                <div
                  role="alert"
                  className="mt-2.5 flex items-start gap-2 rounded-xl border border-red-300/80 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 px-3.5 py-2.5 text-[13.5px] sm:text-xs font-medium leading-relaxed text-red-800 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">{saveError}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>

    {/* Platform Selector Bottom Sheet / Centered Dialog */}
    <SelectorSheetDialog
      isOpen={mode === 'edit' && categoryId === 'social' && platformPickerOpen}
      title={t.platformPickerTitle}
      titleId="platform-picker-sheet-title"
      closeLabel={t.close}
      sheetId="platform-picker"
      onClose={() => {
        setPlatformPickerOpen(false);
        setPlatformSearch('');
      }}
      searchValue={platformSearch}
      onSearchChange={setPlatformSearch}
      searchPlaceholder={t.platformPickerSearchPlaceholder}
      clearSearchLabel={t.clearSearch}
    >
      <div className="msi-list-group overflow-hidden divide-y divide-slate-200/70 dark:divide-white/8 rounded-2xl">
        {filteredPlatformPresets.map((preset) => {
          const selected = !customPlatformMode && selectedPresetPlatform === preset;
          const chipStyle = getPlatformChipStyle(preset);
          return (
            <button
              key={preset}
              type="button"
              data-platform-option={preset}
              aria-pressed={selected}
              onClick={() => {
                setCustomPlatformMode(false);
                setField('platform', preset);
                markTouched('platform');
                setPlatformSearch('');
                setPlatformPickerOpen(false);
              }}
              className={`msi-row flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${
                selected ? 'bg-teal-500/8 dark:bg-teal-400/12' : ''
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  className="msi-icon-tile h-10 w-10 bg-slate-100/95 dark:bg-white/10"
                  aria-hidden="true"
                >
                  <SocialPlatformIcon
                    platform={preset}
                    className={`h-5 w-5 ${chipStyle.unselectedIconClass}`}
                  />
                </span>
                <span className="min-w-0 truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {preset}
                </span>
              </span>
              {selected && (
                <Check
                  className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300 stroke-[2.5]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}

        {filteredPlatformPresets.length === 0 && (
          <p className="px-4 py-3 text-center text-[14px] sm:text-xs font-medium text-slate-600 dark:text-slate-300">
            {t.platformPickerNoMatches}
          </p>
        )}

        <button
          type="button"
          data-platform-option="Other"
          aria-pressed={customPlatformMode}
          onClick={() => {
            setCustomPlatformMode(true);
            if (isPresetSocialPlatform(fields.platform)) {
              setField('platform', '');
            }
            setPlatformSearch('');
            setPlatformPickerOpen(false);
            window.requestAnimationFrame(() => {
              customPlatformInputRef.current?.focus();
            });
          }}
          className={`msi-row flex min-h-[58px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${
            customPlatformMode ? 'bg-teal-500/8 dark:bg-teal-400/12' : ''
          }`}
        >
          <span className="flex min-w-0 items-center gap-3">
            <span
              className="msi-icon-tile h-10 w-10 bg-teal-500/12 dark:bg-teal-400/15"
              aria-hidden="true"
            >
              <SocialPlatformIcon className="h-5 w-5 text-teal-700 dark:text-teal-300" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                {t.fieldPlatformOther}
              </span>
              <span className="block truncate text-[13px] sm:text-xs text-slate-600 dark:text-slate-400">
                {t.platformPickerCustomSubtitle}
              </span>
            </span>
          </span>
          {customPlatformMode && (
            <Check
              className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300 stroke-[2.5]"
              aria-hidden="true"
            />
          )}
        </button>
      </div>
    </SelectorSheetDialog>

    {/* Entry Form Category Selector Bottom Sheet — ONLY when New Entry started from All */}
    {showFormCategorySelector && (
      <SelectorSheetDialog
        isOpen={mode === 'edit' && categoryPickerOpen}
        title={t.categoryPickerSheetTitle}
        titleId="form-category-picker-sheet-title"
        closeLabel={t.close}
        sheetId="form-category-picker"
        onClose={() => setCategoryPickerOpen(false)}
      >
        <div className="msi-list-group overflow-hidden divide-y divide-slate-200/70 dark:divide-white/8 rounded-2xl">
          {CATEGORY_DISPLAY_ORDER.map((cid) => {
            const def = CATEGORY_DEFINITIONS[cid];
            const themeStyle = CATEGORY_VISUAL_THEMES[cid];
            const Icon = def.icon;
            const selected = !activeCustomCategory && cid === categoryId;
            return (
              <button
                key={cid}
                type="button"
                data-form-category-option={cid}
                aria-pressed={selected}
                onClick={() => handleCategoryChange(cid, undefined)}
                className={`msi-row flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${
                  selected ? 'bg-teal-500/8 dark:bg-teal-400/12' : ''
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`msi-icon-tile h-10 w-10 ${themeStyle.circleIconClass}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {t.categories[cid].name}
                  </span>
                </span>
                {selected && (
                  <Check
                    className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300 stroke-[2.5]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}

          {customCategories.map((cat) => {
            const themeBundle = getCustomCategoryTheme(cat.colorId);
            const themeStyle = themeBundle.visualTheme;
            const Icon = getCustomCategoryIcon(cat.iconId);
            const selected = activeCustomCategory?.id === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-form-category-option={cat.id}
                aria-pressed={selected}
                onClick={() => handleCategoryChange('note', cat.id)}
                className={`msi-row flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${
                  selected ? 'bg-teal-500/8 dark:bg-teal-400/12' : ''
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`msi-icon-tile h-10 w-10 ${themeStyle.circleIconClass}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {cat.name}
                  </span>
                </span>
                {selected && (
                  <Check
                    className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300 stroke-[2.5]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </SelectorSheetDialog>
    )}
    </>
  );
};

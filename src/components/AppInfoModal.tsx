import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  ChevronDown,
  FileText,
  HelpCircle,
  History,
  Lock,
  Mail,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import {
  APP_INFO_TABS,
  getAppInfoContent,
  type AppInfoTabId,
} from '../data/appInfo';
import {
  handleRovingKeyDown,
  useDialogAccessibility,
} from '../hooks/useDialogAccessibility';
import type { AppLanguage } from '../types/vault';
import { BrandMark } from './BrandMark';

interface AppInfoModalProps {
  open: boolean;
  initialTab: AppInfoTabId;
  language: AppLanguage;
  onClose: () => void;
}

const TAB_ICONS: Record<AppInfoTabId, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  privacy: Lock,
  terms: FileText,
  support: HelpCircle,
  security: ShieldCheck,
  changelog: History,
};

export const AppInfoModal: React.FC<AppInfoModalProps> = ({
  open,
  initialTab,
  language,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<AppInfoTabId>(initialTab);
  const [openFaqId, setOpenFaqId] = useState<string | null>('forgot-password');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useDialogAccessibility({
    isOpen: open,
    containerRef: dialogRef,
    onClose,
  });

  if (!open) return null;

  const content = getAppInfoContent(language);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 sm:items-center sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-info-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-modal-shell="true"
        className="glass-modal flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 shadow-2xl focus:outline-none"
      >
        {/* Mobile grab-handle affordance */}
        <div
          data-modal-grab-handle="true"
          className="flex shrink-0 justify-center pt-2.5 sm:hidden"
          aria-hidden="true"
        >
          <span className="h-1.5 w-10 rounded-full bg-slate-300/90 dark:bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200/75 dark:border-white/10 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark className="h-9 w-9 sm:h-8 sm:w-8 shrink-0" />
            <div className="min-w-0">
              <h2
                id="app-info-modal-title"
                className="truncate text-[18.5px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50"
              >
                {content.modalTitle}
              </h2>
              <p className="mt-0.5 font-mono text-[13px] sm:text-[11px] font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
                {content.versionBadge}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={content.closeLabel}
            className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/60 dark:bg-white/5 sm:border-transparent sm:bg-transparent text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label={content.modalTitle}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200/75 dark:border-white/10 px-3.5 sm:px-4 py-2 sm:py-2.5 bg-slate-50/70 dark:bg-slate-950/40"
        >
          {APP_INFO_TABS.map((tabId, tabIdx) => {
            const Icon = TAB_ICONS[tabId];
            const selected = activeTab === tabId;
            return (
              <button
                key={tabId}
                id={`app-info-tab-${tabId}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`app-info-panel-${tabId}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) =>
                  handleRovingKeyDown(e, tabIdx, APP_INFO_TABS.length, (nextIdx) =>
                    setActiveTab(APP_INFO_TABS[nextIdx])
                  )
                }
                className={`inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap ${
                  selected
                    ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden={true} />
                <span>{content.tabs[tabId]}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Panel */}
        <div
          id={`app-info-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`app-info-tab-${activeTab}`}
          data-app-info-panel={activeTab}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5 space-y-3.5 sm:space-y-4 text-[15px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300"
        >
          {/* Privacy Policy */}
          {activeTab === 'privacy' && (
            <div className="space-y-3 sm:space-y-3.5">
              <p className="text-[15px] sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                {content.privacy.intro}
              </p>
              {content.privacy.sections.map((section) => (
                <section
                  key={section.heading}
                  data-app-info-section="privacy"
                  className="msi-card p-4 sm:p-4.5 space-y-2.5"
                >
                  <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                    {section.heading}
                  </h3>
                  {section.body && (
                    <p className="text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {section.body}
                    </p>
                  )}
                  {section.bullets && (
                    <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {section.bullets.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {section.note && (
                    <p className="border-t border-slate-200/70 dark:border-white/10 pt-2.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {section.note}
                    </p>
                  )}
                  {section.contactEmail && (
                    <div className="space-y-2 pt-0.5">
                      <p className="flex items-start gap-1.5 text-[13.5px] sm:text-xs font-semibold leading-snug text-slate-800 dark:text-slate-200">
                        <Building2
                          className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-teal-700 dark:text-teal-300"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 break-words">{content.ownerAttributionLine}</span>
                      </p>
                      <a
                        href={`mailto:${section.contactEmail}`}
                        aria-label={content.supportEmailAriaLabel}
                        className="inline-flex min-h-[46px] sm:min-h-[44px] max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-teal-500/30 bg-teal-50/50 px-3.5 py-2 text-[14px] sm:text-sm font-semibold text-teal-900 transition-colors hover:border-teal-600/50 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-200 dark:hover:bg-teal-500/15"
                      >
                        <Mail
                          className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
                          aria-hidden="true"
                        />
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          {content.supportEmailLabel}:
                        </span>
                        <span className="font-mono break-all text-teal-800 dark:text-teal-200 underline decoration-teal-500/50 underline-offset-2">
                          {section.contactEmail}
                        </span>
                      </a>
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}

          {/* Terms of Use */}
          {activeTab === 'terms' && (
            <div className="space-y-3 sm:space-y-3.5">
              <p className="text-[15px] sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                {content.terms.intro}
              </p>
              {content.terms.sections.map((section) => (
                <section
                  key={section.heading}
                  data-app-info-section="terms"
                  className="msi-card p-4 sm:p-4.5 space-y-2.5"
                >
                  <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                    {section.heading}
                  </h3>
                  {section.body && (
                    <p className="text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {section.body}
                    </p>
                  )}
                  {section.bullets && (
                    <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {section.bullets.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {section.note && (
                    <p className="border-t border-slate-200/70 dark:border-white/10 pt-2.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {section.note}
                    </p>
                  )}
                  {section.contactEmail && (
                    <div className="space-y-2 pt-0.5">
                      <p className="flex items-start gap-1.5 text-[13.5px] sm:text-xs font-semibold leading-snug text-slate-800 dark:text-slate-200">
                        <Building2
                          className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-teal-700 dark:text-teal-300"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 break-words">{content.ownerAttributionLine}</span>
                      </p>
                      <a
                        href={`mailto:${section.contactEmail}`}
                        aria-label={content.supportEmailAriaLabel}
                        className="inline-flex min-h-[46px] sm:min-h-[44px] max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-teal-500/30 bg-teal-50/50 px-3.5 py-2 text-[14px] sm:text-sm font-semibold text-teal-900 transition-colors hover:border-teal-600/50 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-200 dark:hover:bg-teal-500/15"
                      >
                        <Mail
                          className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
                          aria-hidden="true"
                        />
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          {content.supportEmailLabel}:
                        </span>
                        <span className="font-mono break-all text-teal-800 dark:text-teal-200 underline decoration-teal-500/50 underline-offset-2">
                          {section.contactEmail}
                        </span>
                      </a>
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}

          {/* Support & Help (FAQ) */}
          {activeTab === 'support' && (
            <div className="space-y-3.5 sm:space-y-4">
              <p className="text-[15px] sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                {content.support.intro}
              </p>

              <div
                data-app-info-faq-list="true"
                className="msi-list-group overflow-hidden"
              >
                {content.support.faqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div
                      key={faq.id}
                      className="border-t border-slate-200/75 dark:border-white/10 first:border-t-0"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`faq-answer-${faq.id}`}
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="flex min-h-[50px] sm:min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50/90 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-500"
                      >
                        <span className="min-w-0">{faq.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-teal-700 dark:text-teal-300' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && (
                        <div
                          id={`faq-answer-${faq.id}`}
                          className="px-4 pb-4 text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                        >
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div
                data-app-info-section="support-contact"
                className="msi-card border-teal-500/25 dark:border-teal-400/20 bg-teal-50/55 dark:bg-teal-500/10 p-4 sm:p-4.5 space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="msi-icon-tile h-9 w-9 shrink-0 bg-teal-500/15 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                    <Mail className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <h3 className="text-[15.5px] sm:text-sm font-bold text-teal-950 dark:text-teal-100">
                    {content.support.contactTitle}
                  </h3>
                </div>
                <p className="text-[14.5px] sm:text-sm leading-relaxed text-teal-950/85 dark:text-teal-100/90">
                  {content.support.contactBody}
                </p>
                {content.support.contactEmail && (
                  <div className="space-y-2 pt-0.5">
                    <p className="flex items-start gap-1.5 text-[13.5px] sm:text-xs font-semibold leading-snug text-teal-950 dark:text-teal-100">
                      <Building2
                        className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-teal-700 dark:text-teal-300"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">{content.ownerAttributionLine}</span>
                    </p>
                    <a
                      href={`mailto:${content.support.contactEmail}`}
                      aria-label={content.supportEmailAriaLabel}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-teal-500/35 bg-white/95 px-3.5 py-2 text-[14px] sm:text-sm font-semibold text-teal-900 transition-colors hover:border-teal-600/50 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-teal-400/35 dark:bg-slate-900/80 dark:text-teal-200 dark:hover:bg-slate-900"
                    >
                      <Mail
                        className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-slate-600 dark:text-slate-300">
                        {content.supportEmailLabel}:
                      </span>
                      <span className="font-mono break-all text-teal-800 dark:text-teal-200 underline decoration-teal-500/50 underline-offset-2">
                        {content.support.contactEmail}
                      </span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Security Overview */}
          {activeTab === 'security' && (
            <div className="space-y-3 sm:space-y-3.5">
              <p className="text-[15px] sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                {content.security.intro}
              </p>
              {content.security.sections.map((section) => (
                <section
                  key={section.heading}
                  data-app-info-section="security"
                  className="msi-card p-4 sm:p-4.5 space-y-2.5"
                >
                  <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                    {section.heading}
                  </h3>
                  {section.body && (
                    <p className="text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {section.body}
                    </p>
                  )}
                  {section.bullets && (
                    <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {section.bullets.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {section.note && (
                    <p className="border-t border-slate-200/70 dark:border-white/10 pt-2.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {section.note}
                    </p>
                  )}
                </section>
              ))}
            </div>
          )}

          {/* What's New / Changelog */}
          {activeTab === 'changelog' && (
            <div className="space-y-3 sm:space-y-3.5">
              <p className="text-[15px] sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                {content.changelog.intro}
              </p>
              {content.changelog.releases.map((release) => (
                <section
                  key={release.version}
                  data-app-info-section="changelog"
                  className="msi-card p-4 sm:p-4.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                      {release.title}
                    </h3>
                    <span
                      data-status-pill="true"
                      className="rounded-lg bg-teal-500/12 px-2.5 py-0.5 font-mono text-[13px] sm:text-xs font-bold text-teal-800 dark:bg-teal-400/15 dark:text-teal-200 tabular-nums"
                    >
                      {release.version}
                    </span>
                  </div>
                  <p className="text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {release.summary}
                  </p>
                  <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {release.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/75 dark:border-white/10 bg-slate-50/80 dark:bg-slate-950/50 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-5 sm:py-3">
          <p className="flex items-center gap-1.5 text-[13px] sm:text-[11px] text-slate-600 dark:text-slate-400">
            <WifiOff className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
            <span>{content.offlineBundledNote}</span>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] sm:min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-5 py-2 text-[15px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap"
          >
            {content.closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { TRANSLATIONS, type LocaleCode } from '../i18n/translations';

interface EditorialFaqSectionProps {
  locale: LocaleCode;
}

/**
 * Collapsible editorial Frequently Asked Questions accordion that inherits active
 * day (#FAF7F2), night (#09090B), and wine (#14060D) CSS theme tokens seamlessly.
 */
export function EditorialFaqSection({ locale }: EditorialFaqSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const copy = TRANSLATIONS[locale].faq;

  return (
    <section
      id="faq"
      data-testid="editorial-faq-section"
      aria-labelledby="faq-heading"
      className="section-perf-contain bv-border scroll-mt-24 border-t pt-16"
    >
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 text-center">
          <h2
            id="faq-heading"
            className="font-editorial-italic bv-ink text-balance text-[34px] font-normal tracking-[-0.02em] sm:text-[42px]"
          >
            {copy.heading}
          </h2>
          <p className="bv-ink-secondary mx-auto mt-2 max-w-xl text-xs sm:text-sm">
            {copy.subheading}
          </p>
        </div>

        <div className="bv-surface bv-border overflow-hidden rounded-[22px] border">
          {copy.items.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.question}
                className="bv-border border-b last:border-b-0"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${idx}`}
                  data-testid={`faq-toggle-${idx}`}
                  onClick={() => setOpenIndex((cur) => (cur === idx ? null : idx))}
                  className="flex min-h-[52px] w-full items-center justify-between gap-4 px-5 py-4 text-start transition-opacity hover:opacity-85 sm:px-6"
                >
                  <span className="bv-ink text-sm font-medium leading-snug sm:text-[15px]">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`bv-ink-secondary h-4 w-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div
                    id={`faq-panel-${idx}`}
                    data-testid={`faq-answer-${idx}`}
                    className="bv-ink-secondary px-5 pb-4 text-xs leading-relaxed sm:px-6 sm:pb-5 sm:text-sm"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

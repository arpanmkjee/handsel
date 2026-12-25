import type { Language } from './customer';
import type { en } from './en';

/** The headings of our templates. The customer reads them, so they are in their language. */
type SectionName = keyof typeof en.templates;
type TemplateName = 'questionnaire' | 'scope' | 'technical' | 'start' | 'proposal';

interface Titles {
  sections: Record<SectionName, string>;
  documents: Record<TemplateName, string>;
}

export const TITLES: Record<Exclude<Language, 'en'>, Titles> = {
  de: {
    sections: {
      needs: 'Was Sie uns erzählt haben',
      scope: 'Was Sie bekommen',
      terms: 'Bedingungen',
      notIncluded: 'Was nicht enthalten ist',
      questions: 'Ein paar Fragen',
      system: 'So funktioniert es',
      data: 'Ihre Daten',
      security: 'Sicherheit',
      hosting: 'Wo es läuft',
      start: 'Bevor wir anfangen',
    },
    documents: {
      proposal: 'Angebot',
      questionnaire: 'Fragebogen',
      scope: 'Umfang und Schätzung',
      technical: 'Technisches Dokument',
      start: 'Bevor wir anfangen',
    },
  },
  ar: {
    sections: {
      needs: 'ما أخبرتمونا به',
      scope: 'ما ستحصلون عليه',
      terms: 'الشروط',
      notIncluded: 'ما هو غير مشمول',
      questions: 'بعض الأسئلة',
      system: 'كيف يعمل النظام',
      data: 'بياناتكم',
      security: 'الأمان',
      hosting: 'مكان الاستضافة',
      start: 'قبل أن نبدأ',
    },
    documents: {
      proposal: 'عرض',
      questionnaire: 'استبيان',
      scope: 'نطاق العمل والتقدير',
      technical: 'وثيقة تقنية',
      start: 'قبل أن نبدأ',
    },
  },
};

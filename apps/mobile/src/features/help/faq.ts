// M67's questions (05 M67: "FAQ (static, bundled, keys)"), in the order the screen lists them. Each is a
// question key and an answer key; the copy is a suggestion on the "Decided for you" list (B26) and says only
// what the concept decides (APP-CONCEPT §1, §2): who can join, how a ride works, who sees a route, phone
// numbers, reports.
import { tk } from '@cousj/i18n';

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ: readonly FaqItem[] = [
  { id: 'who', question: tk('help.faq.who.q'), answer: tk('help.faq.who.a') },
  { id: 'howItWorks', question: tk('help.faq.howItWorks.q'), answer: tk('help.faq.howItWorks.a') },
  { id: 'route', question: tk('help.faq.route.q'), answer: tk('help.faq.route.a') },
  { id: 'phone', question: tk('help.faq.phone.q'), answer: tk('help.faq.phone.a') },
  { id: 'report', question: tk('help.faq.report.q'), answer: tk('help.faq.report.a') },
];

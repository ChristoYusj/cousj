// The legal feature's public API (05 §2: a feature is imported only through its index): M66's route, its
// pure screen, the renderer of a legal text and the read of one (M38 over the publish review, B28).
export { LegalMarkdown, type LegalMarkdownProps } from './components/LegalMarkdown';
export { LegalDocumentRoute } from './screens/LegalDocumentRoute';
export {
  LegalDocumentScreen,
  type LegalDocumentScreenProps,
  type LegalDocumentState,
  type LegalDocumentView,
} from './screens/LegalDocumentScreen';
export { useLegalDocument } from './queries';

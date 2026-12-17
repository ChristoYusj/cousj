// The route of M58's list (`(account)/privacy/what-we-keep`; B43, the small privacy page): Back only.
import { usePrivacyBack } from './PrivacyCentreRoute';
import { WhatWeKeepScreen } from './WhatWeKeepScreen';

export function WhatWeKeepRoute() {
  const onBack = usePrivacyBack();
  return <WhatWeKeepScreen onBack={onBack} />;
}

export interface PersonCardScreenProps {
  fullName: string;
  verified: boolean;
  faculty: string | null;
  weeklyDays: string | null;
  onReport: () => void;
  onBlock?: () => void;
}

export function PersonCardScreen(_props: PersonCardScreenProps) {
  return null;
}

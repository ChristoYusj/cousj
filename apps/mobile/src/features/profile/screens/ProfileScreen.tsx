export type ProfileDestination =
  | 'editProfile'
  | 'privacyCentre'
  | 'blockedMembers'
  | 'myReports'
  | 'settings'
  | 'help'
  | 'charter';

export interface ProfileScreenProps {
  fullName: string;
  verified: boolean;
  faculty: string | null;
  onOpen: (destination: ProfileDestination) => void;
  onSignOut: () => void;
}

export function ProfileScreen(_props: ProfileScreenProps) {
  return null;
}

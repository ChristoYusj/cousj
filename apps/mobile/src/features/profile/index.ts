// The profile feature's public API (05 §2: a feature is imported only through its index). B26's screens are
// pure, fed by props. ProfileTab, which the Profile tab's route re-exports, shows B25's shell until M15 is
// wired with useMyProfile and its Sign out confirmation (ProfileTab.tsx).
export { EditProfileScreen, type EditProfileScreenProps } from './screens/EditProfileScreen';
export { PersonCardRoute } from './screens/PersonCardRoute';
export { PersonCardScreen, type PersonCardScreenProps } from './screens/PersonCardScreen';
export {
  ProfileScreen,
  type ProfileDestination,
  type ProfileScreenProps,
} from './screens/ProfileScreen';
export { ProfileTab } from './screens/ProfileTab';

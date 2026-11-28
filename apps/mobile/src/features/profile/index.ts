// The profile feature's public API (05 §2: a feature is imported only through its index). B26's screens are
// pure: ProfileTab, the screen the Profile tab's route re-exports, will read `get_my_profile` (B26's database
// part) and pass the data to ProfileScreen as props; until then it shows the loading state.
export { EditProfileScreen, type EditProfileScreenProps } from './screens/EditProfileScreen';
export { PersonCardScreen, type PersonCardScreenProps } from './screens/PersonCardScreen';
export {
  ProfileScreen,
  type ProfileDestination,
  type ProfileScreenProps,
} from './screens/ProfileScreen';
export { ProfileTab } from './screens/ProfileTab';

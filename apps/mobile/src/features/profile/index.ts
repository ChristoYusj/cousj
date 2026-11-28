// The profile feature's public API (05 §2: a feature is imported only through its index). B26's screens are
// pure: the route files (another branch owns the tab routes) read the RPCs and pass the data in as props.
export { EditProfileScreen, type EditProfileScreenProps } from './screens/EditProfileScreen';
export { PersonCardScreen, type PersonCardScreenProps } from './screens/PersonCardScreen';
export {
  ProfileScreen,
  type ProfileDestination,
  type ProfileScreenProps,
} from './screens/ProfileScreen';
export { ProfileTab } from './screens/ProfileTab';

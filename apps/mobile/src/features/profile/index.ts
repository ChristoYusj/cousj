// The profile feature's public API (05 §2: a feature is imported only through its index). B26's screens are
// pure, fed by props; the containers (ProfileTab, PersonCardRoute, EditProfileRoute) read the data and
// navigate, and the route files re-export them.
export { EditProfileRoute } from './screens/EditProfileRoute';
export {
  EditProfileScreen,
  type EditProfileScreenProps,
  type FacultyChoice,
} from './screens/EditProfileScreen';
export { PersonCardRoute } from './screens/PersonCardRoute';
export { PersonCardScreen, type PersonCardScreenProps } from './screens/PersonCardScreen';
export {
  ProfileScreen,
  type ProfileDestination,
  type ProfileScreenProps,
} from './screens/ProfileScreen';
export { ProfileTab } from './screens/ProfileTab';

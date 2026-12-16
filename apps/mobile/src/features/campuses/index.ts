// The campuses feature's public API (05 §2: a feature is imported only through its index): the active
// campuses read that M16's and M22's campus pickers share (B28, B30).
export {
  CAMPUSES_READ_TIMEOUT_MS,
  useActiveCampuses,
  type CampusesQuery,
} from './useActiveCampuses';

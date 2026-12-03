// The version of M08's wording (08 §20.8: `driver.attestation`, `driver_licence_insurance@v1`). The server
// keeps it as a constant, private.attestation_version('driver_licence_insurance'), in
// supabase/migrations/20261128090000_b24a_first_run.sql, and attest_driver refuses any other (invalid_input,
// stale_version). A new wording comes with a forward migration and a new text on M08, then this constant:
// DriverRoute.test.tsx compares it with the newest migration's, so a change on one side alone fails.
export const DRIVER_WORDING_VERSION = 'driver_licence_insurance@v1';

-- B39 follow-ups, the category (decided by Claude, decisions log; design 02 §4, 05 M62): report_category gains
-- `charter`, so "Didn't respect the charter" can stop being filed as `other`. Nothing else changes: who may report,
-- the audit code report.create and list_my_reports (still no outcome category) are as B39 part 2 left them.

-- 02 §4: before `other`, which stays last. Added here, used only by later transactions (a new enum value cannot be
-- used in the transaction that adds it).
alter type public.report_category add value if not exists 'charter' before 'other';

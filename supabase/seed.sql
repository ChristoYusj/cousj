-- The reference seed (design 02 §14.1): rows every environment needs, production included. No person, no
-- demo data (the demo seed is scripts/seed, B23). Run by `supabase db reset` after the migrations.
--
-- B11a: the 9 campuses of 02 §14.1 (campus update of Fri 2 Oct 2026, S0-30), from docs/design/campuses.json:
-- the English name, the short name, the 2025-26 catalogue address, the reference point (lat, lon; not a gate,
-- campuses.md Q1) and the aliases; every row active (Q2); sort = the order of USJ's campus page. geofence is
-- the OSM outline where OSM has one (CSM, CST, CSH, CIS, CLS), read from the OSM API on Fri 13 Nov 2026 at the
-- way version given; null elsewhere, so 04's 300 m circle applies (Q9). No campus_gate place: none is
-- confirmed (Q1). Map data (c) OpenStreetMap contributors, ODbL.
insert into public.campuses (code, name, short_name, aliases, address, location, geofence, active, sort) values
  ('CSM', 'Medical Sciences Campus', 'CSM Medical Sciences', '{}',
   'Rue de Damas, B.P. 11-5076 - Riad El Solh, Beyrouth 1107 2180',
   'SRID=4326;POINT(35.5120021 33.8826257)',
   -- OSM way 1222228730, version 1
   'SRID=4326;POLYGON((35.5129583 33.8809254, 35.5120276 33.8818952, 35.5115126 33.8824184, 35.5114590 33.8824763, 35.5114107 33.8825632, 35.5119149 33.8832412, 35.5126096 33.8828003, 35.5132011 33.8823561, 35.5136771 33.8821045, 35.5129731 33.8809143, 35.5129583 33.8809254))',
   true, 1),
  ('CFDSS', 'François Debbané Social Sciences Campus', 'CFDSS Huvelin', '{CSS}',
   'Rue Huvelin, B.P. 17-5208 - Mar Mikhaël, Beyrouth 1104 2020',
   'SRID=4326;POINT(35.508482 33.890227)', null, true, 2),
  ('CST', 'Science and Technology Campus', 'CST Mar Roukoz', '{}',
   'Mar Roukos - Dekwané, B.P. 11-0514 - Riad El Solh, Beyrouth 1107 2050',
   'SRID=4326;POINT(35.5635492 33.8653638)',
   -- OSM way 286252334, version 5
   'SRID=4326;POLYGON((35.5618826 33.8663029, 35.5650919 33.8665294, 35.5653463 33.8647149, 35.5617852 33.8646319, 35.5618255 33.8651362, 35.5618605 33.8655914, 35.5618826 33.8663029))',
   true, 3),
  ('CSH', 'Humanities Campus', 'CSH Humanities', '{}',
   'Rue de Damas, B.P. 17-5208 - Mar Mikhaël, Beyrouth 1104 2020',
   'SRID=4326;POINT(35.5116344 33.8809995)',
   -- OSM way 1222228733, version 2
   'SRID=4326;POLYGON((35.5112605 33.8806059, 35.5120383 33.8806916, 35.5120155 33.8814843, 35.5113879 33.8814598, 35.5113504 33.8814524, 35.5113155 33.8814389, 35.5112846 33.8814198, 35.5112592 33.8813961, 35.5112400 33.8813687, 35.5112277 33.8813387, 35.5112229 33.8813073, 35.5112605 33.8806059))',
   true, 4),
  ('CIS', 'Innovation and Sports Campus', 'CIS Innovation & Sport', '{}',
   'Rue de Damas, B.P. 17-5208 Mar Mikhaël, Beyrouth 1104 2020',
   'SRID=4326;POINT(35.5144745 33.8801981)',
   -- OSM way 655199183, version 3 (OSM mis-names it, campuses.md §1)
   'SRID=4326;POLYGON((35.5138863 33.8799599, 35.5141049 33.8801090, 35.5138568 33.8803874, 35.5140217 33.8806853, 35.5141196 33.8808505, 35.5151041 33.8804341, 35.5150665 33.8802872, 35.5141331 33.8797060, 35.5138863 33.8799599))',
   true, 5),
  ('CLN', 'North Lebanon Campus', 'CLN Ras Maska', '{}',
   'Ras Maska - Koura - B.P. 44, Tripoli',
   'SRID=4326;POINT(35.830723 34.401024)', null, true, 6),
  ('CLS', 'South Lebanon Campus - Rev. Fr. André Masse, SJ', 'CLS Bramieh, Saida', '{}',
   'Bramieh - B.P. 42, Saïda',
   'SRID=4326;POINT(35.3965499 33.5707822)',
   -- OSM way 1444813408, version 1
   'SRID=4326;POLYGON((35.3954977 33.5710767, 35.3956148 33.5712434, 35.3957138 33.5712854, 35.3958007 33.5713157, 35.3960330 33.5713191, 35.3961502 33.5712871, 35.3965663 33.5711003, 35.3968451 33.5709808, 35.3970652 33.5708293, 35.3971258 33.5707351, 35.3971582 33.5706492, 35.3971562 33.5705465, 35.3966996 33.5702907, 35.3964431 33.5704826, 35.3962916 33.5705970, 35.3961253 33.5707111, 35.3960976 33.5707300, 35.3956128 33.5710010, 35.3954977 33.5710767))',
   true, 7),
  ('CZB', 'Zahle and Beqaa Campus (Hazerta)', 'CZB Hazerta, Zahle', '{}',
   'Hazerta, Zahlé',
   'SRID=4326;POINT(35.8838517 33.8577297)', null, true, 8),
  ('CZB-TAA', 'Zahle and Beqaa Campus - Taanayel site', 'CZB Taanayel', '{}',
   'Campus de Taanaïl (no street address published)',
   'SRID=4326;POINT(35.8703168 33.7981015)', null, true, 9);

-- B23 part b1: the days repeating trips skip at every campus (02 §6.2.3, §14.1; 03 §3.2), from USJ's official
-- 2026-27 calendar as research 02 §4.1 read it on Fri 25 Sep 2026: the national and religious days of USJ's list
-- and the Christmas and New Year break (Thu 24 Dec 2026 to Sun 3 Jan 2027). The "pas de cours" days (7 to 16 Jan
-- 2027) are not holidays: offices are open (OQ-4). Eid al-Fitr is a lunar date, so it is to be confirmed until
-- an admin corrects it. The days after Thu 11 Mar 2027 are left for the console (B44) or a later seed pass.
insert into public.holidays (local_date, campus_id, name, kind, confirmed, source_url) values
  ('2026-11-01', null, 'All Saints'' Day', 'public', true, 'https://usj.edu.lb/fr/universite/calendrier'),
  ('2026-11-22', null, 'Independence Day', 'public', true, 'https://usj.edu.lb/fr/universite/calendrier'),
  ('2026-12-24', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2026-12-25', null, 'Christmas', 'public', true, 'https://usj.edu.lb/fr/universite/calendrier'),
  ('2026-12-26', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2026-12-27', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2026-12-28', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2026-12-29', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2026-12-30', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2026-12-31', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2027-01-01', null, 'New Year''s Day', 'public', true, 'https://usj.edu.lb/fr/universite/calendrier'),
  ('2027-01-02', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2027-01-03', null, 'Christmas and New Year break', 'usj', true, 'https://www.usj.edu.lb/pdf/calendrier27.pdf'),
  ('2027-01-06', null, 'Armenian Christmas', 'public', true, 'https://usj.edu.lb/fr/universite/calendrier'),
  ('2027-02-09', null, 'Saint Maron''s Day', 'public', true, 'https://usj.edu.lb/fr/universite/calendrier'),
  ('2027-03-10', null, 'Eid al-Fitr', 'public', false, 'https://usj.edu.lb/fr/universite/calendrier'),
  ('2027-03-11', null, 'Eid al-Fitr', 'public', false, 'https://usj.edu.lb/fr/universite/calendrier');

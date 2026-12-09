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

-- B23 part b2: the faculty list behind the optional profiles.faculty_code (02 §6.1.9, §14.1; DQ-5's suggestion:
-- the public list plus PSG services, until USJ gives its official codes). The codes and campuses are those of
-- docs/design/campuses.json (`faculties_hosted`; tools/checks/faculty-seed.test.ts holds them to it), each at the
-- campus that hosts it first; the English names are provisional renderings of the official French ones. Left out
-- until they are confirmed: ESAR / ESAB, FdLT, ESTS, IGE, ESMOD and CPM. A PSG service names no campus (02 §14.3).
insert into public.faculties (code, name, kind, campus_id, sort)
select v.code, v.name, v.kind::public.faculty_kind, c.id, v.sort
from (values
  ('FM', 'Faculty of Medicine', 'faculty', 'CSM', 1),
  ('FP', 'Faculty of Pharmacy', 'faculty', 'CSM', 2),
  ('FMD', 'Faculty of Dental Medicine', 'faculty', 'CSM', 3),
  ('FSI', 'Faculty of Nursing Sciences', 'faculty', 'CSM', 4),
  ('ESF', 'School of Midwifery', 'school', 'CSM', 5),
  ('ETLAM', 'School of Medical Laboratory Technicians', 'school', 'CSM', 6),
  ('ISSP', 'Higher Institute of Public Health', 'institute', 'CSM', 7),
  ('IPHY', 'Institute of Physiotherapy', 'institute', 'CSM', 8),
  ('FDSP', 'Faculty of Law and Political Science', 'faculty', 'CFDSS', 9),
  ('FGM', 'Faculty of Business and Management (USJ Business School)', 'faculty', 'CFDSS', 10),
  ('ISP', 'Institute of Political Science', 'institute', 'CFDSS', 11),
  ('ISEB', 'Higher Institute of Banking Studies', 'institute', 'CFDSS', 12),
  ('FIA', 'Faculty of Engineering and Architecture', 'faculty', 'CST', 13),
  ('FS', 'Faculty of Sciences', 'faculty', 'CST', 14),
  ('ESIB', 'Beirut School of Engineering', 'school', 'CST', 15),
  ('INCI', 'National Institute of Communication and Information', 'institute', 'CST', 16),
  ('FLSH', 'Faculty of Arts and Human Sciences', 'faculty', 'CSH', 17),
  ('FSEDU', 'Faculty of Educational Sciences', 'faculty', 'CSH', 18),
  ('FSR', 'Faculty of Religious Sciences', 'faculty', 'CSH', 19),
  ('ETIB', 'School of Translators and Interpreters of Beirut', 'school', 'CSH', 20),
  ('ILO', 'Institute of Oriental Letters', 'institute', 'CSH', 21),
  ('IESAV', 'Institute of Audiovisual and Film Studies', 'institute', 'CSH', 22),
  ('ILE', 'Lebanese Institute of Educators', 'institute', 'CSH', 23),
  ('ISSR', 'Higher Institute of Religious Sciences', 'institute', 'CSH', 24),
  ('IEIC', 'Institute of Islamic-Christian Studies', 'institute', 'CSH', 25),
  ('FSE', 'Faculty of Economics', 'faculty', 'CIS', 26),
  ('ISO', 'Higher Institute of Speech Therapy', 'institute', 'CIS', 27),
  ('IPM', 'Institute of Psychomotor Therapy', 'institute', 'CIS', 28),
  ('IET', 'Institute of Occupational Therapy', 'institute', 'CIS', 29),
  ('ESIA', 'School of Food Industry Engineering', 'school', 'CZB-TAA', 30),
  ('ESIAM', 'School of Mediterranean Agricultural Engineering', 'school', 'CZB-TAA', 31),
  ('STI', 'IT Services', 'service', null, 32),
  ('FACILITIES', 'Facilities', 'service', null, 33)
) as v (code, name, kind, campus, sort)
left join public.campuses as c on c.code = v.campus;

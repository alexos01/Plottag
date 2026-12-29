-- PlotTag: starter material for the Learn tab. Run after 09. Safe to run twice: links that are already there are skipped.
-- Only links to the publishers' own pages. Nothing is copied. Everyone using PlotTag sees these items.
-- Ask an extension officer to look through the list. The super admin can delete any item in the Learn tab.
insert into public.library_items (org_id, title, kind, url, body, crop, is_public)
select null, v.title, v.kind, v.url, v.body, v.crop, true
from (values
  ('Scouting for fall armyworms', 'video', 'https://www.accessagriculture.org/scouting-fall-armyworms', '14 min. How to check a maize field for fall armyworm in the first weeks and find it early. Video by Access Agriculture. Opens on their website.', 'Maize'),
  ('Killing fall armyworms naturally', 'video', 'https://www.accessagriculture.org/killing-fall-armyworms-naturally', '15 min. How natural enemies and local plants help to control fall armyworm. Video by Access Agriculture. Opens on their website.', 'Maize'),
  ('Storing maize grain', 'video', 'https://www.accessagriculture.org/good-storing-and-conserving-maize-grain', '13 min. Granaries, metal silos, drums and storage bags compared. Video by Access Agriculture. Opens on their website.', 'Maize'),
  ('Drip irrigation for tomato', 'video', 'https://www.accessagriculture.org/drip-irrigation-tomato', '12 min. Farmers in Burkina Faso set up a low-cost drip system. Video by Access Agriculture. Opens on their website.', 'Tomato'),
  ('Staking tomato plants', 'video', 'https://www.accessagriculture.org/staking-tomato-plants', 'Why staked plants stay healthier, and how to stake them. Video by Access Agriculture. Opens on their website.', 'Tomato'),
  ('Managing tomato late blight', 'video', 'https://www.accessagriculture.org/managing-tomato-late-blight', '9 min. How to spot late blight and slow its spread. Video by Access Agriculture. Opens on their website.', 'Tomato'),
  ('Managing tomato leaf curl virus', 'video', 'https://www.accessagriculture.org/managing-tomato-leaf-curl-virus', '13 min. How whiteflies spread the disease and how to prevent it. Video by Access Agriculture. Opens on their website.', 'Tomato'),
  ('The onion nursery', 'video', 'https://www.accessagriculture.org/onion-nursery', '13 min. Preparing a seedbed and raising strong onion seedlings. Video by Access Agriculture. Opens on their website.', 'Onion'),
  ('Planting an onion field', 'video', 'https://www.accessagriculture.org/installing-onion-field', '11 min. Preparing the field and transplanting onions. Video by Access Agriculture. Opens on their website.', 'Onion'),
  ('Harvesting and storing onions', 'video', 'https://www.accessagriculture.org/harvesting-and-storing-onions', '14 min. How to harvest, dry and store onions so they keep longer. Video by Access Agriculture. Opens on their website.', 'Onion'),
  ('Staking climbing beans', 'video', 'https://www.accessagriculture.org/staking-climbing-beans', '15 min. Farmers in Uganda show ways to stake beans, with and without wood. Video by Access Agriculture. Opens on their website.', 'Beans'),
  ('Storing potatoes in sawdust', 'video', 'https://www.accessagriculture.org/using-sawdust-store-potatoes', '9 min. How farmers without electricity keep potatoes until they can sell them. Video by Access Agriculture. Opens on their website.', 'Potato'),
  ('Mulch for a better soil and crop', 'video', 'https://www.accessagriculture.org/mulch-better-soil-and-crop', '12 min. How mulch saves water and labour and feeds the soil. Video by Access Agriculture. Opens on their website.', null),
  ('Crop rotation with legumes', 'video', 'https://www.accessagriculture.org/crop-rotation-legumes', '12 min. How legumes in a rotation improve soil and reduce weeds. Video by Access Agriculture. Opens on their website.', null),
  ('Stronger plants with raised beds', 'video', 'https://www.accessagriculture.org/stronger-plants-raised-beds', '13 min. How to build raised beds that drain well. Video by Access Agriculture. Opens on their website.', null),
  ('Saving vegetable seeds', 'video', 'https://www.accessagriculture.org/saving-vegetable-seeds', '18 min. Pollination, and how to keep vegetable seed in good condition. Video by Access Agriculture. Opens on their website.', null),
  ('Vegetable production guidelines', 'article', 'https://www.arc.agric.za/arc-vopi/Pages/Production-Guidelines.aspx', 'Free booklets on growing summer and winter vegetables, from the Agricultural Research Council, South Africa. The booklets are large files, so use Wi-Fi if you can.', null)
) as v(title, kind, url, body, crop)
where not exists (select 1 from public.library_items l where l.url = v.url);

select count(*) as public_learning_items from public.library_items where is_public;

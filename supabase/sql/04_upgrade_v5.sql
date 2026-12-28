-- PlotTag v5 upgrade (run after v4). Adds the "germination" record type used by the growth animation.
-- A germination record stores the % of seeds that came up in the qty column (0 = nothing came up).
alter table public.records drop constraint if exists records_type_check;
alter table public.records add constraint records_type_check
  check (type in ('planting','germination','input','irrigation','pest','soil_test','harvest','note'));

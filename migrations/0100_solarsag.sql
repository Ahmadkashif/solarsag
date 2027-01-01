-- One workspace is one installer or service firm. No result is stored: each is worked out again from the readings.
create table firm (
  id text primary key,
  workspace_id text not null unique references organization(id) on delete cascade,
  -- Printed on visit sheets and claims.
  name text not null default '',
  -- What a kWh is worth to the owner, in tenths of a cent, unless the system has its own figure.
  rate integer not null default 160,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table site (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  place text not null default '',
  zip text not null default '',
  lat real not null,
  lon real not null,
  elevation real not null default 0,
  kw real not null,
  -- Empty when nobody knows.
  tilt real,
  azimuth real,
  installed text,
  equipment text not null default '',
  rate integer,
  note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index site_workspace on site (workspace_id, name);

create table upload (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  file_id text,
  file_name text not null,
  file_hash text not null default '',
  from_day text not null default '',
  to_day text not null default '',
  -- Days kept and rows left out, with why.
  counts text not null default '{}',
  added_by text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index upload_workspace on upload (workspace_id, created_at);

-- One month of one system, or of one inverter or string of it, from one upload. Where uploads overlap, the later one counts.
create table output (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  upload_id text not null references upload(id) on delete cascade,
  site_id text not null references site(id) on delete cascade,
  -- '' is the whole system.
  part text not null default '',
  month text not null,
  -- The last day of the month that this upload had a row for, with or without a figure in it.
  last text not null,
  -- One entry a day. null is "no figure", which is not the same as 0.
  kwh text not null,
  peak text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index output_site on output (workspace_id, site_id, part, month);
create index output_upload on output (upload_id);

-- Which system a heading or a name in a file belongs to, as a person chose it.
create table heading (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  plain text not null,
  site_id text not null references site(id) on delete cascade,
  part text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index heading_one on heading (workspace_id, plain);

-- A drop a person has dealt with. `since` is the first low day as it stood then.
create table job (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  site_id text not null references site(id) on delete cascade,
  state text not null check (state in ('waiting', 'visit', 'explained', 'done')),
  since text not null,
  -- What the screen said when the job was made: level, basis, loss range, likely reason and its facts.
  seen text not null default '{}',
  why text not null default '',
  visit_on text,
  visitor text not null default '',
  -- Written by the person after the visit. It replaces the guess.
  found text not null default '',
  cause text not null default '',
  fixed_on text,
  -- Ids of photos taken on the visit.
  photos text not null default '[]',
  closed_by text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index job_site on job (workspace_id, site_id, created_at);
create index job_visit on job (workspace_id, visit_on);

create table claim (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  site_id text not null references site(id) on delete cascade,
  job_id text references job(id) on delete set null,
  addressed text not null default '',
  -- The measured facts, fixed when the draft was made.
  facts text not null,
  -- Filled in by a person.
  part text not null default '',
  serial text not null default '',
  cause text not null default '',
  ask text not null default '',
  state text not null default 'draft' check (state in ('draft', 'final')),
  final_by text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index claim_site on claim (workspace_id, site_id);

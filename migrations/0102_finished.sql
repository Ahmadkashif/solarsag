-- When a claim was first finished, and a visit first written up. The mark stays when someone opens the record again, so only an owner can delete it.
alter table claim add column finished_at text;
alter table job add column finished_at text;
update claim set finished_at = updated_at where state = 'final';
update job set finished_at = updated_at where state = 'done';
create trigger claim_finished after update of state on claim when new.state = 'final' and new.finished_at is null
begin update claim set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger claim_added_finished after insert on claim when new.state = 'final' and new.finished_at is null
begin update claim set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger job_finished after update of state on job when new.state = 'done' and new.finished_at is null
begin update job set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger job_added_finished after insert on job when new.state = 'done' and new.finished_at is null
begin update job set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;

-- The photos a finished claim was finished with. A draft shows those of its visit.
alter table claim add column photos text not null default '[]';
update claim set photos = coalesce((select photos from job where job.id = claim.job_id), '[]') where state = 'final';

-- A claim as it was finished, kept when someone opens it again. The measured facts stay on the claim, because they never change.
create table claim_version (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  claim_id text not null references claim(id) on delete cascade,
  addressed text not null,
  part text not null,
  serial text not null,
  cause text not null,
  ask text not null,
  dated text not null,
  photos text not null,
  final_by text not null,
  finished_at text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index claim_version_claim on claim_version (workspace_id, claim_id);

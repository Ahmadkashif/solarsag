-- The date at the top of a claim. It is kept, so that a new time zone does not move it. Old rows keep the day that was shown.
alter table claim add column dated text;
update claim set dated = substr(updated_at, 1, 10);

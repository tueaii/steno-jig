create table public.lapwing_sync_devices (
  vault text not null check (vault ~ '^[0-9a-f]{64}$'),
  device uuid not null,
  sealed text not null check (length(sealed) between 40 and 131072),
  primary key (vault, device)
);

alter table public.lapwing_sync_devices enable row level security;
revoke all on public.lapwing_sync_devices from public, anon, authenticated;
grant select, insert, update on public.lapwing_sync_devices to service_role;

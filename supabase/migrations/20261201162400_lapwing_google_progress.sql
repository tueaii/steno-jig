alter table public.lapwing_sync_devices
  drop constraint lapwing_sync_devices_vault_check,
  drop constraint lapwing_sync_devices_sealed_check;

alter table public.lapwing_sync_devices rename column vault to user_id;
alter table public.lapwing_sync_devices rename column sealed to snapshot;

alter table public.lapwing_sync_devices
  alter column user_id type uuid using user_id::uuid,
  alter column user_id set default auth.uid(),
  alter column snapshot type jsonb using snapshot::jsonb,
  add check (jsonb_typeof(snapshot) = 'object' and snapshot ->> 'version' = '1'
    and octet_length(snapshot::text) <= 131072);

grant select, insert, update on public.lapwing_sync_devices to authenticated;

create policy "Read own Lapwing progress" on public.lapwing_sync_devices
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Insert own Lapwing progress" on public.lapwing_sync_devices
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Update own Lapwing progress" on public.lapwing_sync_devices
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

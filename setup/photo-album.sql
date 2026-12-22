begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('teacher-photos', 'teacher-photos', false, 10485760, array['image/png'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "teacher photos read own folder" on storage.objects;
create policy "teacher photos read own folder"
on storage.objects for select to authenticated
using (bucket_id = 'teacher-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "teacher photos upload to own folder" on storage.objects;
create policy "teacher photos upload to own folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'teacher-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "teacher photos delete from own folder" on storage.objects;
create policy "teacher photos delete from own folder"
on storage.objects for delete to authenticated
using (bucket_id = 'teacher-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;

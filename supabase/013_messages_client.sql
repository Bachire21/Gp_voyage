-- GP VOYAGE · 013 : messages non lus par conversation (liste des conversations du client)
-- Dépend de 011. Peut être exécuté plusieurs fois sans danger.

create or replace function unread_by_request() returns table (request_id uuid, n integer)
language sql stable security definer set search_path = public as $$
  select m.request_id, count(*)::int
  from messages m
  where auth.uid() is not null
    and m.author_id <> auth.uid()
    and is_request_participant(m.request_id)
    and m.created_at > coalesce((select r.last_read_at from message_reads r where r.user_id = auth.uid() and r.request_id = m.request_id), 'epoch'::timestamptz)
  group by m.request_id;
$$;

revoke execute on function unread_by_request() from public, anon;
grant execute on function unread_by_request() to authenticated;

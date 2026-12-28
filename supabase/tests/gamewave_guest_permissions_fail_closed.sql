begin;
select plan(4);

select ok(
  lower((select column_default from information_schema.columns
    where table_schema = 'public'
      and table_name = 'gamewave_room_media_permissions'
      and column_name = 'allow_game_input')) like '%false%',
  'guest game input defaults to denied'
);

select ok(
  lower((select column_default from information_schema.columns
    where table_schema = 'public'
      and table_name = 'gamewave_room_media_permissions'
      and column_name = 'allow_chat')) like '%false%',
  'guest chat defaults to denied'
);

select ok(
  position('coalesce(p.allow_chat, false)' in pg_get_functiondef(
    'gamewave_private.gamewave_send_room_chat_message(uuid,text)'::regprocedure
  )) > 0,
  'missing guest chat permission is denied by the database RPC'
);

select ok(
  position('m.role = ''host''' in pg_get_functiondef(
    'gamewave_private.gamewave_send_room_chat_message(uuid,text)'::regprocedure
  )) > 0,
  'host chat remains enabled without a guest permission row'
);

select * from finish();
rollback;

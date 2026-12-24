-- Add one non-partial B-tree index for each public foreign-key key that lacks a
-- valid index with the FK columns as its leading key columns. Existing indexes
-- are never dropped or replaced.
DO $migration$
DECLARE
  fk record;
  base_name text;
  index_name text;
  column_list text;
  index_count integer := 0;
BEGIN
  FOR fk IN
    SELECT
      c.conrelid,
      n.nspname AS schema_name,
      cl.relname AS table_name,
      c.conkey,
      array_agg(a.attname ORDER BY k.ord) AS column_names
    FROM pg_constraint c
    JOIN pg_class cl ON cl.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = cl.relnamespace
    JOIN unnest(c.conkey) WITH ORDINALITY k(attnum, ord) ON true
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
    WHERE c.contype = 'f'
      AND c.connamespace = 'public'::regnamespace
      AND NOT EXISTS (
        SELECT 1
        FROM pg_index i
        WHERE i.indrelid = c.conrelid
          AND i.indisvalid
          AND i.indpred IS NULL
          AND (
            SELECT array_agg(x.attnum::smallint ORDER BY x.ord)
            FROM unnest(i.indkey) WITH ORDINALITY x(attnum, ord)
            WHERE x.ord <= cardinality(c.conkey)
          ) = c.conkey
      )
    GROUP BY c.conrelid, n.nspname, cl.relname, c.conkey
    ORDER BY n.nspname, cl.relname, c.conkey
  LOOP
    base_name := 'idx_' || fk.table_name || '_' ||
      array_to_string(fk.column_names, '_') || '_fk';
    index_name := CASE
      WHEN length(base_name) <= 63 THEN base_name
      ELSE left(base_name, 54) || '_' || substr(md5(base_name), 1, 8)
    END;

    SELECT string_agg(format('%I', u.column_name), ', ' ORDER BY u.ordinality)
    INTO column_list
    FROM unnest(fk.column_names) WITH ORDINALITY u(column_name, ordinality);

    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS %I ON %I.%I (%s)',
      index_name, fk.schema_name, fk.table_name, column_list
    );
    index_count := index_count + 1;
  END LOOP;

  RAISE NOTICE 'Ensured % foreign-key indexes', index_count;
END
$migration$;

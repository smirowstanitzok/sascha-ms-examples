-- sql/setup.sql (run in the DuckDB workgroup, replace <BUCKET>)
CREATE SCHEMA IF NOT EXISTS library;

CREATE TABLE library.loans
WITH (type = 'HIVE', format = 'parquet', location = 's3://<BUCKET>/loans/')
AS SELECT * FROM (VALUES
  ('The Little Dragon', 'Children', DATE '2026-11-03'),
  ('Reading the Clouds', 'Non-fiction', DATE '2026-11-04'),
  ('The Little Dragon', 'Children', DATE '2026-11-12'),
  ('Murder in the Reading Room', 'Crime', DATE '2026-11-15'),
  ('Bread Baking for Everyone', 'Non-fiction', DATE '2026-11-20'),
  ('Murder in the Reading Room', 'Crime', DATE '2026-11-21'),
  ('The Little Dragon', 'Children', DATE '2026-11-28'),
  ('Star Chart', 'Non-fiction', DATE '2026-10-30')
) AS t(title, category, borrowed_on);

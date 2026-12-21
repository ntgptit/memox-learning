-- The language pairs the user has: the stored (first, second) of every root deck, hidden ones included,
-- one row per ORDERED pair, never normalised, so a root stored (FRE, ENG) is a row of its own next to
-- (ENG, FRE) (BR-LANG-009). Rows follow the earliest root deck of each pair, by created_at then id, which
-- is the first appearance the current-pair self-heal picks from (BR-LANG-012). Sub-decks never count.
-- No parameters.
SELECT first_language_id, second_language_id
FROM (
  SELECT first_language_id, second_language_id, created_at, id,
    ROW_NUMBER() OVER (
      PARTITION BY first_language_id, second_language_id
      ORDER BY unixepoch(created_at, 'subsec') ASC, id ASC
    ) AS appearance
  FROM decks
  WHERE parent_id IS NULL
)
WHERE appearance = 1
ORDER BY unixepoch(created_at, 'subsec') ASC, id ASC

-- Removes one Mistake Vault entry of the learner. ?1 id, ?2 user.
DELETE FROM exam_mistake_vault WHERE id = ?1 AND user_id = ?2

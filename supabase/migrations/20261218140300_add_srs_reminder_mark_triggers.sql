-- Statement-level triggers that mark a learner's reminder schedule for recomputation when an input of the reminder engine changes
-- (M41, design section 3.3.1). Transition tables allow one event per trigger, hence one trigger per event.
-- Rollback plan: drop the twelve triggers trg_<table>__after_<event>_srs_reminder.

create trigger trg_card_progress__after_insert_srs_reminder after insert on public.card_progress
  referencing new table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();
create trigger trg_card_progress__after_update_srs_reminder after update on public.card_progress
  referencing new table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();
create trigger trg_card_progress__after_delete_srs_reminder after delete on public.card_progress
  referencing old table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();

create trigger trg_srs_boxes__after_update_srs_reminder after update on public.srs_boxes
  referencing new table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();
create trigger trg_srs_boxes__after_delete_srs_reminder after delete on public.srs_boxes
  referencing old table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();

create trigger trg_user_preferences__after_insert_srs_reminder after insert on public.user_preferences
  referencing new table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();
create trigger trg_user_preferences__after_update_srs_reminder after update on public.user_preferences
  referencing new table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();
create trigger trg_user_preferences__after_delete_srs_reminder after delete on public.user_preferences
  referencing old table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();

create trigger trg_decks__after_update_srs_reminder after update on public.decks
  referencing new table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();
create trigger trg_decks__after_delete_srs_reminder after delete on public.decks
  referencing old table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();

create trigger trg_cards__after_update_srs_reminder after update on public.cards
  referencing new table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();
create trigger trg_cards__after_delete_srs_reminder after delete on public.cards
  referencing old table as changed_rows for each statement execute function private.fc_srs_mark_reminder_inputs_trigger();

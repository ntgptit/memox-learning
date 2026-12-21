import { column, Table } from '@powersync/web'

export const curated_decks = new Table({
  first_language_id: column.integer,
  second_language_id: column.integer,
  first_name: column.text,
  second_name: column.text,
  description: column.text,
  source_id: column.text,
  version: column.integer,
  published_at: column.text,
})

export const curated_cards = new Table(
  {
    deck_id: column.text,
    position: column.integer,
    part_of_speech_id: column.integer,
    first_text: column.text,
    first_transcription: column.text,
    first_example: column.text,
    first_note: column.text,
    second_text: column.text,
    second_transcription: column.text,
    second_example: column.text,
    second_note: column.text,
  },
  { indexes: { deck_position: ['deck_id', 'position'] } },
)

export const curated_deck_tags = new Table({ deck_id: column.text, tag_id: column.text }, { indexes: { deck: ['deck_id'] } })

export const content_tags = new Table({ kind: column.text, slug: column.text, name: column.text, sort_order: column.integer })

export const content_sources = new Table({ name: column.text, url: column.text })

export const deck_curated_origins = new Table({ owner_id: column.text, curated_deck_id: column.text, curated_version: column.integer, cloned_at: column.text })

export const notifications = new Table(
  {
    recipient_id: column.text,
    category: column.text,
    kind: column.text,
    actionable: column.integer,
    counts_badge: column.integer,
    payload: column.text,
    ref_kind: column.text,
    ref_id: column.text,
    dedupe_key: column.text,
    count: column.integer,
    created_at: column.text,
    updated_at: column.text,
    read_at: column.text,
    resolved_at: column.text,
    expires_at: column.text,
  },
  { indexes: { recipient_updated: ['recipient_id', 'updated_at'] } },
)

export const notification_state = new Table({ owner_id: column.text, last_opened_at: column.text })

export const notification_marks = new Table({ op: column.text, notification_id: column.text, at: column.text, seen: column.text }, { insertOnly: true })

export const support_conversations = new Table({
  user_id: column.text,
  status: column.text,
  last_message_at: column.text,
  last_message_by: column.text,
  user_read_at: column.text,
  agent_read_at: column.text,
  blocked_until: column.text,
  closed_at: column.text,
  updated_at: column.text,
})

export const support_messages = new Table(
  {
    conversation_id: column.text,
    user_id: column.text,
    sender_kind: column.text,
    sender_name: column.text,
    body: column.text,
    system_event: column.text,
    hidden_at: column.text,
    created_at: column.text,
  },
  { indexes: { conversation_created: ['conversation_id', 'created_at'] } },
)

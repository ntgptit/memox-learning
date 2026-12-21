import { column, Table } from '@powersync/web'

export const exam_formats = new Table({ code: column.text, delivery: column.text, name: column.text })

export const exams = new Table({ vocabulary_deck_id: column.text })

export const exam_versions = new Table(
  {
    exam_id: column.text,
    version: column.integer,
    scale_id: column.text,
    total_questions: column.integer,
    total_score: column.integer,
    total_seconds: column.integer,
    published_at: column.text,
    unpublished_at: column.text,
    exam: column.text,
    format: column.text,
    sections: column.text,
    blueprint: column.text,
  },
  { indexes: { exam: ['exam_id'] } },
)

export const exam_scoring_scales = new Table({ blueprint_id: column.text, version: column.integer })

export const exam_scoring_bands = new Table({ scale_id: column.text, level: column.integer, min_total: column.integer }, { indexes: { scale: ['scale_id'] } })

export const exam_version_contents = new Table({ snapshot: column.text })

export const exam_version_keys = new Table({ keys: column.text })

export const exam_version_transcripts = new Table({ transcripts: column.text })

export const exam_version_index = new Table(
  {
    version_id: column.text,
    ref: column.text,
    number: column.integer,
    skill: column.text,
    group_ref: column.text,
    type: column.text,
    points: column.integer,
  },
  { indexes: { version: ['version_id'] } },
)

export const exam_attempts = new Table(
  {
    user_id: column.text,
    version_id: column.text,
    mode: column.text,
    skill: column.text,
    status: column.text,
    started_at: column.text,
    deadline_at: column.text,
    submitted_at: column.text,
    last_activity_at: column.text,
    assignment_id: column.text,
    assignment_status: column.text,
    assignment_note: column.text,
    received_at: column.text,
    last_question_ref: column.text,
    audio_positions: column.text,
    settings: column.text,
    active_ms: column.integer,
  },
  { indexes: { version: ['version_id'], started: ['started_at'] } },
)

export const exam_attempt_answers = new Table(
  {
    attempt_id: column.text,
    user_id: column.text,
    question_ref: column.text,
    answer: column.text,
    time_ms: column.integer,
    checked_at: column.text,
    is_correct: column.integer,
    saved_at: column.text,
  },
  { indexes: { attempt: ['attempt_id'] } },
)

export const exam_results = new Table({
  user_id: column.text,
  scale_id: column.text,
  total_score: column.integer,
  max_score: column.integer,
  correct_count: column.integer,
  answered_count: column.integer,
  question_count: column.integer,
  level: column.integer,
  duration_ms: column.integer,
  section_scores: column.text,
  detail: column.text,
  graded_at: column.text,
})

export const exam_question_marks = new Table(
  {
    user_id: column.text,
    version_id: column.text,
    question_ref: column.text,
    bookmarked: column.integer,
    note: column.text,
    updated_at: column.text,
  },
  { indexes: { version: ['version_id'] } },
)

export const exam_mistake_vault = new Table(
  {
    user_id: column.text,
    exam_id: column.text,
    version_id: column.text,
    question_ref: column.text,
    skill: column.text,
    box: column.integer,
    wrong_count: column.integer,
    streak: column.integer,
    next_review_at: column.text,
    last_wrong_at: column.text,
    last_reviewed_at: column.text,
    mastered_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { version_question: ['version_id', 'question_ref'], due: ['next_review_at'] } },
)

export const exam_targets = new Table(
  {
    user_id: column.text,
    format_id: column.text,
    target_level: column.integer,
    target_score: column.integer,
    exam_date: column.text,
    daily_minutes: column.integer,
    updated_at: column.text,
  },
  { indexes: { format: ['format_id'] } },
)

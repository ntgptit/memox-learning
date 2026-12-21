import { useMemo, useState } from 'react'

import type { AudioMode, OptionDraft, QuestionDraft } from '../domain/exam-authoring'
import { completeSteps, draftsOf, firstOpenStep, flowStepsOf, blockingOf, missingOf, type FlowDrafts, type FlowMissing, type FlowStep, type PreviewScope, type TemplateGroup } from '../domain/group-flow'

export type { TemplateGroup }

function stepSignature(step: FlowStep, drafts: FlowDrafts): string {
  if (step.kind === 'audio') return JSON.stringify([drafts.transcript, drafts.audioStart, drafts.groupMedia])
  if (step.kind === 'passage') return JSON.stringify([drafts.passage, drafts.groupMedia])
  return JSON.stringify(drafts.questions[step.index] ?? null)
}

export interface GroupFlow {
  group: TemplateGroup
  steps: readonly FlowStep[]
  drafts: FlowDrafts
  at: number
  step: FlowStep
  saved: number
  missing: FlowMissing[]
  warnings: FlowMissing[]
  last: boolean
  busy: boolean
  scope: PreviewScope
  showKey: boolean
  setScope: (scope: PreviewScope) => void
  setShowKey: (show: boolean) => void
  setPassage: (passage: string) => void
  setGroupMedia: (media: FlowDrafts['groupMedia']) => void
  setTranscript: (transcript: string) => void
  setAudioStart: (audioStart: string) => void
  setQuestion: (index: number, patch: Partial<QuestionDraft>) => void
  setOption: (index: number, option: number, patch: Partial<OptionDraft>) => void
  goTo: (target: number) => void
  next: () => Promise<void>
}

export function useGroupFlow(group: TemplateGroup, save: (step: FlowStep, drafts: FlowDrafts) => Promise<boolean>, onComplete: () => void, audioMode: AudioMode | null = null): GroupFlow {
  const steps = useMemo(() => flowStepsOf(group), [group])
  const [drafts, setDrafts] = useState<FlowDrafts>(() => draftsOf(group, audioMode))
  const [saved, setSaved] = useState(() => completeSteps(group, draftsOf(group, audioMode), steps) - 1)
  const [at, setAt] = useState(() => firstOpenStep(group, draftsOf(group, audioMode), steps))
  const [scope, setScope] = useState<PreviewScope>('one')
  const [showKey, setShowKey] = useState(false)
  const [busy, setBusy] = useState(false)
  const [stored, setStored] = useState(() => steps.map((one) => stepSignature(one, draftsOf(group, audioMode))))

  const step = steps[Math.min(at, steps.length - 1)] ?? { kind: 'passage' }
  const lacking = missingOf(group, drafts, step)
  const missing = blockingOf(group, lacking)
  const warnings = lacking.filter((one) => !missing.includes(one))
  const last = at >= steps.length - 1

  const setQuestion = (index: number, patch: Partial<QuestionDraft>) =>
    setDrafts((current) => ({ ...current, questions: current.questions.map((draft, position) => (position === index ? { ...draft, ...patch } : draft)) }))
  const setOption = (index: number, option: number, patch: Partial<OptionDraft>) =>
    setDrafts((current) => ({
      ...current,
      questions: current.questions.map((draft, position) => (position === index ? { ...draft, options: draft.options.map((one, at2) => (at2 === option ? { ...one, ...patch } : one)) } : draft)),
    }))

  const unfinishedStep = (before: number): number =>
    steps.findIndex((one, index) => index < before && stepSignature(one, drafts) !== stored[index] && blockingOf(group, missingOf(group, drafts, one)).length > 0)
  const flush = async (): Promise<boolean> => {
    let current = stored
    let ok = true
    for (const [index, one] of steps.entries()) {
      const signature = stepSignature(one, drafts)
      if (signature === current[index] || blockingOf(group, missingOf(group, drafts, one)).length > 0) continue
      const done = await save(one, drafts).catch(() => false)
      if (!done) {
        ok = false
        break
      }
      current = current.map((held, position) => (position === index ? signature : held))
    }
    setStored(current)
    return ok
  }

  const next = async () => {
    if (missing.length > 0 || busy) return
    setBusy(true)
    const done = await save(step, drafts).catch(() => false)
    if (done) setStored((current) => current.map((signature, position) => (position === at ? stepSignature(step, drafts) : signature)))
    const pending = done ? unfinishedStep(at) : -1
    setBusy(false)
    if (!done) return
    setSaved((current) => Math.max(current, at))
    if (pending >= 0) setAt(pending)
    else if (last) onComplete()
    else setAt(at + 1)
  }
  const leave = async (target: number) => {
    if (busy || target === at || target < 0 || target > saved + 1 || target >= steps.length) return
    const moveTo = () => {
      const pending = target > at ? unfinishedStep(target) : -1
      setAt(pending >= 0 ? pending : target)
    }
    const storable = steps.some((one, index) => stepSignature(one, drafts) !== stored[index] && blockingOf(group, missingOf(group, drafts, one)).length === 0)
    if (!storable) {
      moveTo()
      return
    }
    setBusy(true)
    const ok = await flush()
    setBusy(false)
    if (ok) moveTo()
  }
  const goTo = (target: number) => {
    void leave(target)
  }

  return {
    group, steps, drafts, at, step, saved, missing, warnings, last, busy, scope, showKey, setScope, setShowKey,
    setPassage: (passage) => setDrafts((current) => ({ ...current, passage })),
    setGroupMedia: (groupMedia) => setDrafts((current) => ({ ...current, groupMedia })),
    setTranscript: (transcript) => setDrafts((current) => ({ ...current, transcript })),
    setAudioStart: (audioStart) => setDrafts((current) => ({ ...current, audioStart })),
    setQuestion, setOption, goTo, next,
  }
}

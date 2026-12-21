export { canTeach, ClassError, listMyCapabilities } from './data/class-rpc'
export type { Capability, ClassErrorKind } from './data/class-rpc'
export { useTeachingAccess } from './hooks/use-teaching-access'
export { useMyClasses } from './hooks/use-my-classes'
export { classMark } from './domain/class-mark'
export type { JoinedClass, MyClass } from './data/class-rpc'
export { createClassAssignment, decidePendingAttempt, listAssignmentResults, listClassAssignments, listMyAssignments, registerAssignmentAttempt, revokeClassAssignment, setAssignmentGradingPolicy } from './data/assignment-rpc'
export type {
  AssignmentMode,
  AssignmentResults,
  AssignmentSettings,
  AssignmentStatus,
  AttemptOutcome,
  ClassAssignment,
  GradingPolicy,
  LearnerResult,
  MyAssignment,
  ResultAttempt,
} from './data/assignment-rpc'
export { useClassAssignments, useMyAssignments } from './hooks/use-my-assignments'
export { TeacherBuilderSite } from './hooks/teacher-builder-site'
export type { ClassMember, TeachingClass } from './data/class-rpc'
export type { Classmate } from './data/class-rpc'
export type { MyExam } from './data/my-content-rpc'
export type { AssignableExam } from './ui/assign-exam-types'

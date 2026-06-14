---
name: proposeFollowUpTasks one-shot
description: How proposeFollowUpTasks behaves at task completion — categories and the one-shot trap
---

# proposeFollowUpTasks is strictly one-shot per assigned task

`proposeFollowUpTasks({ tasks: [...] })` (called via the code_execution sandbox at
task completion) can be invoked **only once** per assigned project task. After the
first successful call it is permanently blocked — even if you immediately retract
every proposed task with `markFollowUpTaskObsolete({ taskRef })`, re-proposing fails
with "Follow-up tasks were already proposed for this task (all were marked obsolete).
Do not propose again."

**Why:** The first call here was a throwaway "probe" to discover the required
`category` field; that single call consumed the one-shot and the three real
follow-ups could never be submitted.

**How to apply:**
- Never call `proposeFollowUpTasks` to experiment or probe its schema. Build the
  full, final task list and submit it exactly once.
- Each task object requires: `title`, `description`, and `category`.
- `category` must be one of: `incomplete_scope`, `next_steps`, `tech_debt`,
  `test_gaps`, `new_artifact`.
- The call returns task refs (e.g. `#13`) with `dependsOn` set to the current task.

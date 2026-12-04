-- Design refinement R4: a post-study stage for the security-recognition check. It is answered only
-- after the after-both form, so it cannot prime either coding task.
ALTER TABLE questionnaires DROP CONSTRAINT IF EXISTS questionnaires_stage_check;
ALTER TABLE questionnaires ADD CONSTRAINT questionnaires_stage_check
  CHECK (stage IN ('pre_task','after_task','after_both','post_study','interview'));

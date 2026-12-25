# TIKORA Academy shared learning backend

## Deployment state

The shared Supabase project has the Academy schema applied and the `academy-learning` Edge Function deployed with JWT verification enabled. The function uses the existing TIKORA Auth project and service-role credentials only inside the Edge Function runtime.

## API

The function supports:
- `overview`: signed-in learner enrolments, progress, assessment attempts and certificates.
- `progress-save`: learner progress for an existing curriculum lesson.
- `assessment-start`: server-randomized assessment questions without answer keys.
- `assessment-submit`: single-use challenge validation and server-side grading.

Lesson completion is learner self-attested; it does not prove practical skill. Assessments use an 80% pass threshold. A course-completion certificate is issued only when every required lesson unit and every quiz in that course is complete/passed. Certificates are Academy completion records, not HEART/NSTA or government-accredited qualifications.

## Protected assessment bank

The public source repository intentionally does not contain the 945 answer indexes or answer explanations. The production Supabase `academy_assessment_question_bank` table was securely provisioned through the privileged Supabase workflow and is protected by RLS with direct browser-role access revoked. For a new environment, the private answer-key dataset must be provisioned through an approved service-role-only operation; do not restore the answer keys into public JavaScript bundles, SQL files, logs or Git history.

## Migration history

Production already has migration records `20261225053256` (Academy LMS schema/catalog) and `20261225053356` (assessment challenges). These source files are added to the repository manifest for traceability. The main project currently has historical version/name drift; do not run `supabase db push` or bulk migration reconciliation until the independent history audit is completed.

## Shared identity and configuration

Standalone Academy and embedded Academy both use TIKORA's existing Supabase Auth and database. No independent Academy identity, Supabase project, LiveKit project or credentials are created. Browser configuration contains only the public Supabase URL and publishable key; service-role, LiveKit API and private keys remain server-side.

# JIE–PERB Cohort Two Mentorship

Public site plus a members portal for the Jamaica Institution of Engineers × Professional Engineers Registration Board Cohort Two engineering mentorship.

## Public site (`/`)
- Mentee / Mentor toggle (remembered; `?role=mentor` opens the mentor view)
- Sections: Overview, Competencies, Meetings & actions, Resources (`#competencies`, `#meetings`, `#resources`)
- Links to both Google Forms and the programme email
- Light and dark mode (follows the device, toggle in the top bar)

## Members portal (`/portal`)
- Sign up as a mentee or mentor; a JIE admin approves the account before members-only content is visible
- Mentees: EC1–EC13 self-assessment (level, up to three priorities, evidence notes), meetings and actions, their mentor's contact details
- Mentors: the same views for each paired mentee
- Admins: approve, suspend and change roles; pair mentors with mentees; post announcements and resources (all members, mentors only or mentees only); manage admin emails (anyone signing up with one becomes an approved admin)

Backend: Supabase (project `iqzygutdxbacvzqrnixi`) for auth and Postgres. Access rules are enforced with row-level security; the schema is in `supabase/schema.sql`. The publishable key in `assets/config.js` is safe to ship.

No build step: deploy the folder as a static site on Vercel (`vercel.json` turns on clean URLs).

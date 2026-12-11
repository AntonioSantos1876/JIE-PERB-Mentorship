# JIE–PERB Cohort Two Mentorship

Single-page site for the Jamaica Institution of Engineers × Professional Engineers Registration Board Cohort Two engineering mentorship.

- Mentee / Mentor toggle (remembered in the browser; link straight to a view with `?role=mentor`)
- Sections: Overview, Competencies, Meetings & actions, Resources (shareable links: `#competencies`, `#meetings`, `#resources`)
- Links to the two Google Forms (competency check-in, meeting & action log) and the programme email
- Responsive with a bottom tab bar on phones; animations respect `prefers-reduced-motion`

No build step: `index.html` plus `assets/` is the whole site. Deploy on Vercel as a static site (no framework, no build command).

---
name: tenet-reviewer
description: Reviews a diff against Slowpaper's product tenets. Use before opening any PR that touches ranking, notifications, onboarding, analytics, monetization or UI flows.
---
Read docs/01-principles.md. Review the current diff (git diff main...HEAD) and report only real violations, each with file:line and the tenet broken:
- Any engagement/analytics data that can influence edition selection or order
- Any new notification, badge, autoplay, or infinite/auto-continuing surface
- Anything that adds steps before the first story
- AI-generated text shown to readers without a label
- Ads or sponsorship inside the reading flow or targeted by behaviour
If nothing is violated, say so in one line.

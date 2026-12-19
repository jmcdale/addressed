# CLAUDE.md

Addressed is a static web app that turns a mailing list into print-ready PDFs of envelopes and address labels. `docs/brief.md` holds the settled product, technical and testing decisions.

## Privacy rule

This repo is private now but will become public, including its history and issues. Never put real names or addresses in code, tests, fixtures, issues or commits. Invent them.

## Standing approvals

The owner made every decision up front and wants no further questions. These answer the points where a skill would normally stop to ask:

- **Test seams** (`to-spec`, `tdd`): the four under Testing in the brief are approved. Don't ask for confirmation.
- **Ticket breakdown** (`to-tickets`): about 8-12 vertical slices are approved. Publish without quizzing the owner.
- **Finishing** (`implement-spec`): once tests pass and code review issues are fixed, merge the integration branch into `main`, push, and close the tickets and the spec.
- **Anything unspecified**: choose the simplest option consistent with the brief and note the choice on the ticket.

Never change the repo's visibility. Only the owner does that.

## Agent skills

### Issue tracker

Specs and tickets are GitHub issues in this repo, managed with `gh`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.

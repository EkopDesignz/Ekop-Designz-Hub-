# Pull request preview QA

Use the Render pull request preview for each CMS editor change before merging.

## CMS editor checks
- Sign in with an authorised administrator account.
- Open Content Studio on a desktop viewport and confirm the split-view editor is visible.
- Create and edit a draft; verify the live preview updates while typing.
- Check formatting controls, title/excerpt/body character counts, and safe Markdown rendering.
- Verify save, private preview, and media upload flows.
- Repeat the layout checks at tablet and mobile widths.
- Confirm the preview uses the PR commit and does not alter production data.

Do not merge until GitHub CI passes and the Render preview has been reviewed.

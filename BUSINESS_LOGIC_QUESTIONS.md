# 🤔 Business Logic Questions & Clarifications Needed

## Critical Questions Before Production Deployment

---

## 1. **Review Workflow - Can Editors Edit Their Reviews?**

**Current Implementation:**
- Editors CAN change their rating and comment after initial submission
- Previous review is fetched and displayed when revisiting a submission
- Update mutation overwrites the existing review

**Questions:**
- ✅ Is this the desired behavior?
- ❓ Should reviews be "locked" after first submission?
- ❓ Should we show a warning when editing: "You already reviewed this submission"?
- ❓ Should we keep a history of review changes?

**Recommendation:**
Allow editing (current behavior) but add visual indication that this is a review update, not a new review.

---

## 2. **Admin Decision Workflow - Can Admins Change Decisions?**

**Current Implementation:**
- Once admin makes a decision (PRINT/WEBSITE/REJECT), the submission status changes to ACCEPTED or REJECTED
- Status is no longer IN_REVIEW, so it won't appear in the review queue
- To change decision, admin would need to manually change status back to IN_REVIEW first

**Questions:**
- ❓ Should admins be able to re-decide on ACCEPTED/REJECTED submissions?
- ❓ If yes, should there be an "Undo Decision" button?
- ❓ Should decision changes be logged/audited?
- ❓ Should there be a separate workflow for "Re-review" requests?

**Scenarios:**
- Admin accidentally clicks REJECT instead of PRINT
- Editor submits new version after rejection
- Admin wants to change PRINT to WEBSITE

**Recommendation:**
1. Add "Reopen for Review" action for ACCEPTED/REJECTED submissions
2. Log all decision changes for audit trail
3. Require confirmation before changing decisions

---

## 3. **Minimum Reviews Required Before Decision?**

**Current Implementation:**
- Admins can make decisions even with 0 reviews
- No validation on minimum review count
- Statistics show "0" if no reviews exist

**Questions:**
- ❓ Should there be a minimum number of reviews required?
  - Suggested: At least 2 reviews before admin can decide?
- ❓ Should this be configurable per tenant?
- ❓ What if there aren't enough editors to meet the minimum?
- ❓ Should we show a warning but still allow decision, or block it completely?

**Scenarios:**
- Urgent submission needs quick decision
- Small tenant with only 1 editor
- High-quality submission with unanimous 5-star ratings

**Recommendation:**
- Set soft minimum (e.g., 2 reviews) with warning
- Allow admin override with "Decide Anyway" button
- Make it configurable in tenant settings (future enhancement)

---

## 4. **Review Attribution - Can Admins See Which Editor Reviewed?**

**Current Implementation:**
- Reviews are shown as "Editör #1", "Editör #2", etc.
- Admin cannot see which specific editor gave which rating
- This maintains double-blind review (editors don't see authors, admins don't see editors)

**Questions:**
- ✅ Is double-blind the desired behavior?
- ❓ Should admins see editor names?
- ❓ Should admins be able to contact editors about specific reviews?
- ❓ Should editors see each other's reviews?

**Considerations:**
- **Pro Anonymous:** Reduces bias, encourages honest feedback
- **Pro Named:** Accountability, can discuss reviews, identify patterns
- **Con Anonymous:** Can't address problematic reviewers
- **Con Named:** May pressure editors to be overly positive

**Recommendation:**
Keep current double-blind behavior by default, but add option in tenant settings to show editor names to admins only.

---

## 5. **Closed Issue Behavior - What Happens to IN_REVIEW Submissions?**

**Current Implementation:**
- When an issue is closed, its IN_REVIEW submissions remain IN_REVIEW
- They are no longer visible in the review queue (because queue filters for ACTIVE issue)
- They are "orphaned" in a sense - can't be reviewed or decided on

**Questions:**
- ❓ Should IN_REVIEW submissions be auto-rejected when issue closes?
- ❓ Should they remain IN_REVIEW for when issue is reactivated?
- ❓ Should closing an issue with pending reviews be blocked?
- ❓ Should admin get a warning: "5 submissions still pending review. Close anyway?"

**Scenarios:**
- Admin closes issue by mistake while reviews are ongoing
- Issue needs to close by deadline but reviews aren't done
- Admin wants to pause review process

**Recommendation:**
1. Show warning when closing issue with IN_REVIEW submissions
2. Allow three options:
   - "Close and Keep Pending" (current behavior)
   - "Close and Auto-Reject Pending"
   - "Cancel" (don't close)
3. When reactivating, show how many pending submissions are restored

---

## 6. **Publication Type Exclusivity - Database Constraint?**

**Current Implementation:**
- UI prevents selecting both PRINT and WEBSITE (buttons are separate)
- Database allows publication_type = 'PRINT' OR 'WEBSITE' OR NULL
- No database constraint preventing changing from PRINT to WEBSITE

**Questions:**
- ✅ Is mutual exclusivity enforced in UI only?
- ❓ Should we add database check constraint?
- ❓ Can a submission be in both PRINT and WEBSITE?
- ❓ If published in PRINT, can it later be published on WEBSITE too?

**Clarification Needed:**
Does "Basılı and Site is exclusive" mean:
- A) At decision time, choose one or reject (can't choose both simultaneously) ✅ Current
- B) Once published in one, cannot publish in other (lifetime exclusive)
- C) Can publish in both, but not at the same time (sequential)

**Recommendation:**
Current implementation assumes (A). If (B) is desired, add database constraint or application validation.

---

## 7. **File Upload Requirements - S3 Configuration**

**Current Implementation:**
- File uploads require AWS S3 credentials in .env
- If S3 not configured, uploads will fail with error
- Manual submissions work fine without S3

**Questions:**
- ❓ Is S3 mandatory for all deployments?
- ❓ Should we support local file storage as fallback?
- ❓ Should file upload UI be hidden if S3 not configured?
- ❓ What's the max file size? (Currently 10MB)
- ❓ What file types are allowed? (Currently .docx, .pdf)

**Recommendations:**
1. Add clear error message if S3 not configured
2. Hide file upload button if S3 credentials missing
3. Consider local storage fallback for development
4. Make max file size configurable
5. Add more file types: .doc, .odt, .txt, .rtf?

---

## 8. **Duplicate Submissions - Should We Check?**

**Current Implementation:**
- No duplicate detection
- Same title and author can be submitted multiple times to same issue
- No warning shown to admin

**Questions:**
- ❓ Should we check for duplicate titles in same issue?
- ❓ Should we check for duplicate authors?
- ❓ Should we check for duplicate content (similarity)?
- ❓ Should we warn or block duplicates?

**Scenarios:**
- Author resubmits improved version
- Admin accidentally uploads same file twice
- Different authors with similar titles
- Same author submits to multiple issues

**Recommendation:**
1. Check for exact title match in same issue
2. Show warning: "Submission with similar title exists. Continue anyway?"
3. Allow override (don't block)
4. Future: Add content similarity check

---

## 9. **Workbench - Edit Reviewed Submissions?**

**Current Implementation:**
- Admins can edit submission content in Workbench
- Changes can be made even after submission is IN_REVIEW
- No notification to editors that content changed

**Questions:**
- ❓ Should content be locked once IN_REVIEW?
- ❓ Should editors be notified if content changes?
- ❓ Should reviews be invalidated if content changes significantly?
- ❓ Should we keep version history?

**Scenarios:**
- Admin fixes typos in submitted content
- Admin makes substantial edits after reviews are done
- Editor reviews old version, admin updates content
- Need to prove original submission vs edited version

**Recommendation:**
1. Allow minor edits (typos) but track changes
2. Add "Last edited" timestamp
3. Show warning to admin: "This submission has 3 reviews. Editing may invalidate them."
4. Consider read-only mode once reviews start

---

## 10. **Keyboard Shortcuts - Accessibility Considerations**

**Current Implementation:**
- Global keyboard shortcuts (1-5, P, W, R, Enter, arrows)
- Active even when typing in text fields (partially)
- No visual indicator of available shortcuts (except small hint text)

**Questions:**
- ❓ Should we add a keyboard shortcut help modal (press "?")?
- ❓ Should shortcuts be disabled when typing in text fields?
- ❓ Should we add visual keyboard hints on buttons?
- ❓ Are these shortcuts accessible to screen reader users?

**Recommendation:**
1. Add "?" key to show keyboard shortcuts modal
2. Disable number shortcuts when textarea is focused
3. Add keyboard hint badges on buttons: "P", "W", "R"
4. Ensure screen readers announce shortcuts

---

## 11. **Mobile Review Experience - Should We Optimize Further?**

**Current Implementation:**
- Review page stacks vertically on mobile
- All features available on mobile
- Keyboard shortcuts work on software keyboards
- Touch targets are 48px+

**Questions:**
- ❓ Should we add swipe gestures for navigation?
- ❓ Should we simplify mobile UI (fewer options)?
- ❓ Should mobile have different workflow?
- ❓ Do we expect significant mobile usage?

**User Scenarios:**
- Editor reviewing on phone during commute
- Admin making quick decision on tablet
- Editor using iPad for comfortable reading

**Recommendation:**
Current implementation is good. Future enhancements:
1. Add swipe left/right to navigate
2. Add haptic feedback on decisions
3. Optimize font sizes for mobile reading
4. Add "Reading Mode" for content preview

---

## 12. **Tenant Isolation - Cross-Tenant Data Leaks?**

**Current Implementation:**
- All queries include tenant_id filter
- JWT token contains tenant_id
- Super admin can bypass tenant isolation

**Questions:**
- ✅ Is tenant isolation thoroughly tested?
- ❓ Should we add database-level row security?
- ❓ Should we audit cross-tenant queries?
- ❓ Should super admin actions be logged?

**Security Concerns:**
- Editor from Tenant A accessing Tenant B data
- SQL injection bypassing tenant filter
- JWT token manipulation
- Super admin abuse of privileges

**Recommendation:**
1. Add integration tests for tenant isolation
2. Add logging for all super admin actions
3. Consider PostgreSQL Row Level Security (if switching DBs)
4. Add honeypot test: create fake tenant data and monitor for unauthorized access

---

## 13. **User Invitation Flow - Email Setup Required?**

**Current Implementation:**
- User invitation creates pending user
- Invitation token sent to email
- Assumes email server configured

**Questions:**
- ❓ Is email server (SMTP) configured?
- ❓ What happens if email fails to send?
- ❓ Should we support alternative invitation methods (copy link)?
- ❓ Should invitation links expire?
- ❓ Can invitation be resent?

**Current Gaps:**
- No email configuration in .env.example
- No email sending service integrated
- Invitation flow may not work without email

**Recommendation:**
1. Add email configuration to .env
2. Integrate email service (SendGrid, AWS SES, etc.)
3. Add "Copy Invitation Link" button as fallback
4. Set invitation expiry (e.g., 7 days)
5. Add "Resend Invitation" option

---

## 14. **Theme Preference - Per User or Per Device?**

**Current Implementation:**
- Theme stored in browser localStorage
- Not synced across devices
- Not stored in user profile

**Questions:**
- ❓ Should theme preference be saved to user profile (server-side)?
- ❓ Should it sync across devices?
- ❓ Or is localStorage sufficient?

**Scenarios:**
- User switches from laptop to phone - expects same theme
- User logs in from different computer
- User clears browser data

**Recommendation:**
Current localStorage approach is sufficient for MVP. Future enhancement: save to user profile and sync.

---

## 15. **Issue Cover Image - Upload and Display?**

**Current Database Schema:**
- `cover_image_key` field added to issues table
- No UI to upload cover image yet
- No display of cover image

**Questions:**
- ❓ Where should cover image be uploaded?
- ❓ Should it appear on issue list?
- ❓ Should it appear in review page header?
- ❓ What's the recommended image size/format?
- ❓ Is this feature needed for MVP?

**Recommendation:**
1. Deprioritize for MVP (field exists but unused)
2. Future enhancement: add image upload in issue edit dialog
3. Display on issue cards and review page header
4. Suggested specs: 1200x630px, JPEG/PNG, max 2MB

---

## 🎯 Summary of Questions by Priority

### 🔴 Critical (Answer Before Production):
1. Can admins change decisions after making them? (How?)
2. What happens to IN_REVIEW submissions when issue closes?
3. Is double-blind review the desired behavior? (Editors anonymous to admins?)
4. Are PRINT and WEBSITE lifetime exclusive or just at decision time?
5. Is email server configured for user invitations?

### 🟡 Important (Answer Soon):
6. Should there be minimum reviews required?
7. Can editors edit their reviews? (Keep current or lock?)
8. Should we check for duplicate submissions?
9. What's the file upload strategy if S3 not configured?
10. Should content be locked once IN_REVIEW?

### 🟢 Nice to Have (Future Enhancements):
11. Add swipe gestures for mobile?
12. Implement cover image upload/display?
13. Sync theme preference across devices?
14. Add keyboard shortcuts help modal?
15. Add review version history?

---

## ✅ Recommended Defaults (If User Doesn't Answer)

Based on common practices:

1. **Allow review editing** - Give editors flexibility
2. **Require 2 reviews minimum** - But allow override
3. **Keep double-blind** - Reduce bias
4. **Mutual exclusivity at decision time** - Can change later if needed
5. **Warn when closing with pending reviews** - Don't auto-reject
6. **Allow duplicate submissions** - With warning
7. **Allow content editing** - With change tracking
8. **localStorage theme** - Sufficient for MVP
9. **Disable file upload if no S3** - Clear error message
10. **Email invitations** - Add manual link copy as fallback

---

## 📝 Next Steps

1. Review these questions with product owner/stakeholders
2. Document final decisions in BUSINESS_RULES.md
3. Implement any required changes based on answers
4. Update user documentation with confirmed behaviors
5. Add integration tests for critical workflows
6. Proceed with manual testing using MANUAL_TESTING_GUIDE.md

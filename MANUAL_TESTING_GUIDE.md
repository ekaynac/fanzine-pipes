# 🧪 Manual Testing Guide - Mevzular FMS

## ⚙️ Prerequisites & Setup

### 1. Environment Setup

**Create `.env` file in `/packages/backend/`:**
```bash
cp packages/backend/.env.example packages/backend/.env
```

**Required Environment Variables:**
- `DB_HOST=localhost`
- `DB_PORT=3312`
- `DB_NAME=mevzular_fms`
- `DB_USER=mevzular`
- `DB_PASSWORD=mevzular123`
- `JWT_SECRET=your-secure-secret-at-least-32-characters-long`
- AWS S3 credentials (optional for basic testing)

### 2. Database Setup

**Ensure MySQL is running on port 3312**

**Run Migrations:**
```sql
-- Apply schema migrations in order
-- 1. migrations/001_initial_schema.sql
-- 2. migrations/002_add_publication_fields.sql
```

**Seed Database:**
```bash
cd packages/backend
npm run seed
```

This creates:
- 5 sample tenants
- 15 users (super admin, fanzine admins, editors)
- 10 issues
- 30 submissions

### 3. Start Servers

**Terminal 1 - Backend:**
```bash
cd packages/backend
npm run dev
```
✅ Backend should be running on `http://localhost:4000`

**Terminal 2 - Frontend:**
```bash
cd packages/frontend
npm run dev
```
✅ Frontend should be running on `http://localhost:5173`

---

## 👥 Test User Accounts

| Role | Email | Password | Tenant |
|------|-------|----------|--------|
| **Super Admin** | admin@mevzular.com | admin123 | N/A (all tenants) |
| **Fanzine Admin** | admin@edebiyatdergisi.com | admin123 | Edebiyat Dergisi |
| **Editor** | editor1@edebiyatdergisi.com | editor123 | Edebiyat Dergisi |

---

## 🎨 Feature 1: Dark Theme Testing

### Test Steps:
1. Login with any account
2. Locate theme toggle button (sun/moon icon) in top-right header
3. Click to toggle to dark mode
4. **Expected:** Entire UI switches to dark theme instantly
5. Navigate to different pages (Dashboard, Issues, Submissions, Reviews)
6. **Expected:** All pages render correctly in dark mode
7. Refresh the page (F5)
8. **Expected:** Dark theme persists after reload
9. Toggle back to light mode
10. Refresh again
11. **Expected:** Light theme persists

### Success Criteria:
- ✅ Theme toggle button visible and clickable
- ✅ All text readable in both themes
- ✅ No broken layouts in dark mode
- ✅ Theme preference persists across page reloads
- ✅ Smooth transition between themes (no flashing)

### Common Issues:
- ❌ White text on white background
- ❌ Dark text on dark background
- ❌ Images/logos not visible in dark mode
- ❌ Theme resets to light on reload

---

## 📝 Feature 2: Issue Management Testing

### As Fanzine Admin (admin@edebiyatdergisi.com)

#### Test 2.1: Create New Issue
1. Navigate to `/issues`
2. Click "New Issue" button
3. Enter title: "Test Issue - January 2026"
4. Click "Create"
5. **Expected:** New issue appears in list with status "DRAFT"

#### Test 2.2: Activate Issue
1. Find the created issue in the list
2. Click menu (⋮) → "Activate"
3. **Expected:** Issue status changes to "ACTIVE"
4. **Expected:** Issue appears with green "ACTIVE" chip
5. Try to activate another issue
6. **Expected:** Error message: "Another issue is already active"

#### Test 2.3: Close Active Issue
1. Find the ACTIVE issue
2. Click menu (⋮) → "Close"
3. **Expected:** Issue status changes to "CLOSED"
4. **Expected:** Issue appears with default "CLOSED" chip

#### Test 2.4: Reactivate Closed Issue
1. Find a CLOSED issue
2. Click menu (⋮) → "Reactivate"
3. **Expected:** Issue status changes back to "ACTIVE"

### Success Criteria:
- ✅ Only one issue can be ACTIVE at a time per tenant
- ✅ CLOSED issues can be reactivated
- ✅ Status transitions are immediate and clear
- ✅ Menu options change based on current status

---

## 📄 Feature 3: Submission Management Testing

### As Fanzine Admin

#### Test 3.1: Manual Submission Creation
1. Navigate to `/submissions`
2. Click "Create Submission"
3. Select active issue from dropdown
4. Enter:
   - Title: "Test Story - Manual Entry"
   - Author Name: "John Doe"
   - Content HTML: `<p>This is a test submission created manually.</p>`
5. Click "Create"
6. **Expected:** New submission appears with status "DRAFT"

#### Test 3.2: File Upload Submission
1. Click "Upload Submission"
2. Select active issue
3. Upload a .docx or .pdf file
4. Enter title and author name
5. Click "Upload"
6. **Expected:** Submission created with parsed content
7. **Expected:** Original file is stored (check Workbench)

#### Test 3.3: Submit for Review
1. Find a DRAFT submission
2. Click menu (⋮) → "Submit for Review"
3. **Expected:** Status changes to "IN_REVIEW"
4. **Expected:** Submission now appears in review queue

### Success Criteria:
- ✅ Manual submissions work without files
- ✅ File uploads parse content correctly
- ✅ Submissions belong to correct issue
- ✅ Status transitions work correctly

---

## ⭐ Feature 4: Editor Review Workflow Testing

### As Editor (editor1@edebiyatdergisi.com)

#### Test 4.1: Access Review Page
1. Login as editor
2. Navigate to `/reviews/swipe`
3. **Expected:** See only IN_REVIEW submissions from ACTIVE issue
4. **Expected:** Author names are hidden (shows "Anonymous")
5. **Expected:** See progress indicator (e.g., "1 of 5")

#### Test 4.2: Submit Review with Keyboard
1. **Expected:** EditorReviewPanel visible on right side
2. Press number key "4" (for 4-star rating)
3. **Expected:** 4 stars highlighted
4. Type comment: "Good story, needs minor edits"
5. Press "Enter" key
6. **Expected:** Review submitted
7. **Expected:** Auto-navigate to next submission
8. **Expected:** Progress updates (e.g., "2 of 5")

#### Test 4.3: Submit Review with Mouse
1. Click on star rating (e.g., 5 stars)
2. Enter comment in textarea
3. Click "Değerlendirmeyi Gönder" (Submit Review) button
4. **Expected:** Review submitted
5. **Expected:** Auto-navigate to next submission

#### Test 4.4: Skip Submission
1. Click "Şimdilik Atla" (Skip for Now) button
2. **Expected:** Move to next submission without submitting review

#### Test 4.5: Edit Existing Review
1. Navigate back to a previously reviewed submission (use ← arrow)
2. **Expected:** Your previous rating and comment are shown
3. Change rating to different number
4. Click "Değerlendirmeyi Gönder"
5. **Expected:** Review updated successfully

#### Test 4.6: Empty State
1. Review all submissions
2. **Expected:** See completion message: "All caught up!"
3. **Expected:** Clear message: "No submissions pending review"

### Success Criteria:
- ✅ **Blind Review:** Author names NEVER visible to editors
- ✅ **Only Active Issue:** Only see submissions from ACTIVE issue
- ✅ **Only IN_REVIEW:** Only see submissions with IN_REVIEW status
- ✅ **Keyboard Shortcuts Work:** 1-5 for rating, Enter to submit, arrows to navigate
- ✅ **Auto-Navigation:** Automatically move to next after submit
- ✅ **Progress Indicator:** Clear progress (X of Y submissions)
- ✅ **Empty State:** Clear when all reviewed

### Common Issues:
- ❌ Editor sees author names (blind review broken)
- ❌ Editor sees DRAFT or ACCEPTED submissions
- ❌ Rating not required (should prevent submit if no rating)
- ❌ No auto-navigation after submit
- ❌ Keyboard shortcuts don't work

---

## 🎯 Feature 5: Admin Decision Workflow Testing

### As Fanzine Admin (admin@edebiyatdergisi.com)

#### Test 5.1: Access Review Page
1. Login as fanzine admin
2. Navigate to `/reviews/swipe`
3. **Expected:** See only IN_REVIEW submissions from ACTIVE issue
4. **Expected:** AdminReviewPanel visible on right side
5. **Expected:** Author names HIDDEN by default (blind mode ON)

#### Test 5.2: View Statistics
1. **Expected:** See statistics card showing:
   - Average rating (e.g., "4.2")
   - Review count (e.g., "3")
2. **Expected:** See all editor reviews listed below:
   - Each review shows: rating stars + comment
   - Shows as "Editör #1", "Editör #2" (anonymous)

#### Test 5.3: Toggle Blind Mode
1. Toggle the switch at top-right of panel
2. **Expected:** Author name now visible: "Yazar: John Doe"
3. Toggle back OFF
4. **Expected:** Author name hidden again

#### Test 5.4: Make PRINT Decision with Keyboard
1. Press "P" key
2. **Expected:** Submission status → ACCEPTED
3. **Expected:** publication_type → PRINT
4. **Expected:** Auto-navigate to next submission
5. **Expected:** Toast notification: "Decision saved!"

#### Test 5.5: Make WEBSITE Decision with Mouse
1. Click "Site" button (blue/info color)
2. **Expected:** Submission status → ACCEPTED
3. **Expected:** publication_type → WEBSITE
4. **Expected:** Auto-navigate to next submission

#### Test 5.6: Make REJECT Decision
1. Press "R" key or click "Red" button (red/error color)
2. **Expected:** Submission status → REJECTED
3. **Expected:** publication_type → null
4. **Expected:** Auto-navigate to next submission

#### Test 5.7: Verify Mutual Exclusivity
1. Make PRINT decision on one submission
2. Check database or submissions list
3. **Expected:** publication_type = 'PRINT'
4. Make WEBSITE decision on another submission
5. **Expected:** publication_type = 'WEBSITE'
6. **Expected:** Cannot have both PRINT and WEBSITE on same submission

### Success Criteria:
- ✅ **Blind Mode Default:** Author hidden by default
- ✅ **Toggle Works:** Can toggle to see author
- ✅ **Statistics Visible:** Average rating and count prominent
- ✅ **All Reviews Shown:** See all editor comments
- ✅ **Decisions Update Status:** PRINT/WEBSITE → ACCEPTED, REJECT → REJECTED
- ✅ **Publication Type Set:** PRINT or WEBSITE or null
- ✅ **Mutual Exclusivity:** Only one publication type per submission
- ✅ **Keyboard Shortcuts:** P, W, R keys work
- ✅ **Auto-Navigation:** Move to next after decision

### Common Issues:
- ❌ Blind mode doesn't work (author always visible)
- ❌ Statistics show 0 reviews when reviews exist
- ❌ Decision doesn't update status
- ❌ publication_type not set correctly
- ❌ Can make multiple decisions on same submission

---

## 🔐 Feature 6: Role-Based Access Control Testing

### Test 6.1: Editor Permissions
1. Login as editor
2. Try to access `/tenants`
3. **Expected:** Redirect to dashboard or 403 error
4. Try to access `/users`
5. **Expected:** Redirect or 403 error
6. Try to access `/issues`
7. **Expected:** ✅ Can VIEW issues (read-only)
8. Try to create new issue
9. **Expected:** Button hidden or disabled
10. Navigate to `/submissions`
11. **Expected:** ✅ Can VIEW submissions (read-only)
12. Try to create submission
13. **Expected:** Button hidden or disabled

### Test 6.2: Fanzine Admin Permissions
1. Login as fanzine admin
2. **Expected:** ✅ Can manage issues (create, edit, activate, close)
3. **Expected:** ✅ Can manage submissions (create, edit, submit for review)
4. **Expected:** ✅ Can manage users (invite editors)
5. **Expected:** ✅ Can make final decisions on submissions
6. Try to access `/tenants`
7. **Expected:** ❌ Redirect or 403 error (only super admin)
8. **Expected:** Can only see/manage own tenant's data

### Test 6.3: Super Admin Permissions
1. Login as super admin
2. **Expected:** ✅ Can access all pages
3. **Expected:** ✅ Can see all tenants
4. **Expected:** ✅ Can see all issues across tenants
5. Navigate to `/issues`
6. **Expected:** See "Tenant" column showing which tenant owns each issue
7. **Expected:** Can activate/close issues for any tenant
8. Navigate to `/super-admin`
9. **Expected:** See global statistics dashboard

### Success Criteria:
- ✅ Editors have read-only access to issues and submissions
- ✅ Editors can only review, not make final decisions
- ✅ Fanzine admins can manage their tenant
- ✅ Fanzine admins cannot see other tenants
- ✅ Super admin can see and manage all tenants
- ✅ Proper 403 errors or redirects for unauthorized access

---

## 🌐 Feature 7: Mobile Responsiveness Testing

### Test 7.1: ReviewSwipePage on Mobile
1. Open browser DevTools (F12)
2. Toggle device toolbar (Ctrl+Shift+M)
3. Select mobile device (e.g., iPhone 12 Pro)
4. Navigate to `/reviews/swipe`
5. **Expected:** Layout stacks vertically:
   - Content preview on top
   - Review panel on bottom
6. **Expected:** Buttons full-width
7. **Expected:** Text readable (not too small)
8. **Expected:** Touch targets large enough (48px+ minimum)

### Test 7.2: Theme Toggle on Mobile
1. In mobile view, toggle theme
2. **Expected:** Toggle button accessible
3. **Expected:** Theme changes correctly
4. **Expected:** No horizontal scroll issues

### Test 7.3: Navigation on Mobile
1. Open navigation drawer (hamburger menu)
2. **Expected:** Drawer opens smoothly
3. **Expected:** All menu items visible
4. **Expected:** Can navigate between pages

### Success Criteria:
- ✅ No horizontal scrolling
- ✅ All text readable without zooming
- ✅ Touch targets at least 48px
- ✅ Buttons easy to tap
- ✅ Layout stacks properly on small screens

---

## ⚠️ Error Handling & Edge Cases Testing

### Test 8.1: No Active Issue
1. Close all active issues (as admin)
2. Login as editor
3. Navigate to `/reviews/swipe`
4. **Expected:** Clear message: "No active issue found. Please activate an issue to start reviewing."
5. **Expected:** No crash or error

### Test 8.2: No Submissions to Review
1. Ensure active issue has no IN_REVIEW submissions
2. Navigate to `/reviews/swipe`
3. **Expected:** "All caught up!" message
4. **Expected:** No empty/broken state

### Test 8.3: Network Error Simulation
1. Stop backend server
2. Try to submit a review
3. **Expected:** Error toast: "An error occurred" or similar
4. **Expected:** No crash
5. **Expected:** Can retry after server restarts

### Test 8.4: Invalid Rating
1. As editor, don't select any rating
2. Try to submit review
3. **Expected:** Submit button disabled
4. **Expected:** Cannot submit without rating

### Test 8.5: Concurrent Access
1. Open two browser tabs
2. Login as editor in both
3. Submit review in tab 1
4. Navigate in tab 2
5. **Expected:** Tab 2 updates to show submission is reviewed
6. **Expected:** No duplicate reviews created

---

## 📊 Data Verification Testing

### Test 9.1: Verify Database Updates
After making decisions as admin, check database:

**Query submissions:**
```sql
SELECT id, title, status, publication_type
FROM submissions
WHERE status IN ('ACCEPTED', 'REJECTED');
```

**Expected:**
- PRINT decisions: `status='ACCEPTED'`, `publication_type='PRINT'`
- WEBSITE decisions: `status='ACCEPTED'`, `publication_type='WEBSITE'`
- REJECT decisions: `status='REJECTED'`, `publication_type=NULL`

**Query reviews:**
```sql
SELECT s.title, r.rating, r.comment, u.email
FROM reviews r
JOIN submissions s ON r.submission_id = s.id
JOIN users u ON r.user_id = u.id
ORDER BY r.created_at DESC;
```

**Expected:**
- All reviews have rating between 1-5
- Reviews belong to correct editor
- Reviews linked to correct submission

---

## 🎯 Business Logic Verification Checklist

### Critical Workflows:
- [ ] Only one ACTIVE issue per tenant at a time
- [ ] Submissions belong to correct issue
- [ ] Editors see only IN_REVIEW from ACTIVE issue
- [ ] Blind review works (editors don't see authors)
- [ ] Admin decisions update status correctly
- [ ] PRINT and WEBSITE are mutually exclusive
- [ ] Reviews persist correctly
- [ ] Theme preference persists

### Data Integrity:
- [ ] No orphaned submissions (all have valid issue_id)
- [ ] No orphaned reviews (all have valid submission_id and user_id)
- [ ] Status transitions are valid (DRAFT → IN_REVIEW → ACCEPTED/REJECTED)
- [ ] publication_type only set when status is ACCEPTED

### User Experience:
- [ ] Clear feedback on all actions (toasts, status changes)
- [ ] Loading states show during async operations
- [ ] Empty states are clear and helpful
- [ ] Error states are informative
- [ ] Success states celebrate completion

---

## ❓ Questions for User (Business Logic Clarifications)

### 1. **Review Editing:**
- **Q:** Can editors edit their reviews after submission?
- **Current Behavior:** Yes, editors can change rating/comment
- **Should we:** Allow editing, or lock after first submission?

### 2. **Admin Decision Changes:**
- **Q:** Can admins change their decision after making it?
- **Current Behavior:** Yes, can re-decide (submission goes back to IN_REVIEW first?)
- **Should we:** Allow re-decision, or lock after first decision?

### 3. **Minimum Reviews:**
- **Q:** Should there be a minimum number of reviews before admin can decide?
- **Current Behavior:** Admin can decide even with 0 reviews
- **Should we:** Enforce minimum (e.g., at least 2 reviews)?

### 4. **Review Attribution:**
- **Q:** Can admins see which editor gave which rating?
- **Current Behavior:** Reviews are anonymous (Editör #1, #2, etc.)
- **Should we:** Show editor names to admins?

### 5. **Closed Issue Submissions:**
- **Q:** What happens to IN_REVIEW submissions when issue is closed?
- **Current Behavior:** They remain IN_REVIEW but not visible in review queue
- **Should we:** Auto-reject them? Keep them for next activation?

### 6. **Multiple Active Issues (Super Admin):**
- **Q:** Can super admin activate issues across different tenants simultaneously?
- **Current Behavior:** Yes, one active per tenant
- **Confirmed:** This is correct behavior

### 7. **File Storage:**
- **Q:** What happens if S3 credentials are not configured?
- **Current Behavior:** File uploads will fail
- **Should we:** Show clear error? Disable upload button? Fall back to local storage?

### 8. **Duplicate Submissions:**
- **Q:** Can same title/author be submitted multiple times to same issue?
- **Current Behavior:** Yes, no duplicate check
- **Should we:** Warn user about potential duplicates?

---

## 🚀 Deployment Readiness Checklist

Before deploying to production:

### Security:
- [ ] JWT_SECRET is strong random string (32+ chars)
- [ ] Database credentials are secure
- [ ] AWS S3 credentials configured (if using file uploads)
- [ ] CORS configured correctly for production domain
- [ ] Rate limiting enabled
- [ ] SQL injection protection verified

### Performance:
- [ ] Database indexes created (on tenant_id, issue_id, status, etc.)
- [ ] Large file uploads tested
- [ ] Batch uploads tested (20 files)
- [ ] Concurrent user testing completed

### Data:
- [ ] Production database created
- [ ] Migrations applied in order
- [ ] Initial super admin created
- [ ] Sample tenants created (or removed)
- [ ] Backup strategy in place

### Monitoring:
- [ ] Error logging configured
- [ ] Performance monitoring set up
- [ ] Database backup automated
- [ ] Alerts configured

---

## 📝 Testing Report Template

```markdown
## Test Session Report

**Date:** YYYY-MM-DD
**Tester:** Your Name
**Environment:** Development / Staging / Production
**Build Version:** vX.X.X

### Test Results Summary:
- Total Tests: X
- Passed: X
- Failed: X
- Skipped: X

### Critical Issues Found:
1. [Issue description]
   - Severity: Critical / High / Medium / Low
   - Steps to reproduce:
   - Expected vs Actual:
   - Screenshots:

### Non-Critical Issues:
1. [Issue description]

### UX Improvements Suggested:
1. [Suggestion]

### Questions Raised:
1. [Question about business logic]

### Overall Assessment:
[ ] Ready for production
[ ] Ready with minor fixes
[ ] Requires major fixes
[ ] Not ready
```

---

## 🎉 Success Criteria for "Ready to Deploy"

System is ready when:
- ✅ All critical workflows work end-to-end
- ✅ No crashes or unhandled errors
- ✅ All roles have correct permissions
- ✅ Data persists correctly
- ✅ Dark theme works on all pages
- ✅ Mobile experience is usable
- ✅ Business logic questions answered
- ✅ Security checklist completed
- ✅ Performance acceptable (< 2s page loads)
- ✅ User feedback is positive

---

**Good luck with testing! 🚀**

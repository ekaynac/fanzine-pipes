Project Name: Mevzular FMS (Fanzine Management System)
1. Overview

The Mevzular FMS is a multi-tenant web application designed to digitize the editorial process of fanzine magazines. It supports both file-based automated workflows and manual submission entries.

2. User Roles

Super Admin (System Owner): Manages Tenants.

Fanzine Admin: Manages Issues, Submissions (Upload/Manual), and Editors.

Editor: Reviews and rates submissions.

3. Functional Requirements

3.1. Authentication & Tenancy

Invitation System: Admin invites users via email.

Multi-Tenancy: Strict data isolation via tenant_id.

3.2. Issue Management

Admin creates Issues. Only one issue is ACTIVE at a time per tenant.

3.3. Submission Creation (Hybrid)

Mode A: Batch Upload (Files)

Admin uploads multiple files (.docx, .pdf) to S3.

System parses text -> Saves as DRAFT.

Mode B: Manual Entry (No File)

Admin clicks "Create New Submission".

Manually fills Title, Author, and Content (via Rich Text Editor).

Saves directly as DRAFT or IN_REVIEW.

Support: System must handle cases where no original file exists.

3.4. Verification Workbench & Editor

Split-Screen UI:

Left Panel: File Preview (if file exists). If manual entry, shows "No Source File" placeholder.

Right Panel: Rich Text Editor (HTML).

Workflow: Admin corrects parsing errors or types content -> Approves -> Status becomes IN_REVIEW.

3.5. Review & Decision

Editors view formatted HTML content.

Blind Review support.

Admin makes final decisions based on average ratings.

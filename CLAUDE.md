# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Mevzular FMS (Fanzine Management System)** is a multi-tenant web application for digitizing the editorial workflow of fanzine magazines. It supports both automated file-based submission processing and manual entry workflows.

## Technology Stack

- **Frontend**: React (Vite) with Material UI (MUI) v5+
- **Rich Text Editor**: tiptap or quill
- **File Preview**: react-doc-viewer
- **Backend**: Node.js with Express.js
- **Database**: MySQL (hosted on cPanel/shared hosting, managed via phpMyAdmin)
- **Object Storage**: AWS S3 for original submission files

**Important**: Use MUI components (`@mui/material`, `@mui/icons-material`, `@mui/x-data-grid`) for all layout and styling. No Tailwind CSS.

## Architecture

### Multi-Tenancy
All data is isolated by `tenant_id`. Every query must include tenant scoping.

### User Roles
- **Super Admin**: Manages tenants
- **Fanzine Admin**: Manages issues, submissions (upload/manual), and editors
- **Editor**: Reviews and rates submissions

### Core Data Model
- `tenants` (id, name, slug)
- `users` (id, email, password_hash, role, tenant_id)
- `issues` (id, title, status, tenant_id) - only one ACTIVE issue per tenant
- `submissions` (id, issue_id, tenant_id, title, author_name, content_html, original_file_key [nullable], status)
- `reviews` (id, submission_id, user_id, rating, comment)

### Submission Workflow
1. **Mode A - Batch Upload**: Admin uploads .docx/.pdf files → S3 → system parses text → saves as DRAFT
2. **Mode B - Manual Entry**: Admin creates submission directly via rich text editor → saves as DRAFT or IN_REVIEW

Status flow: `DRAFT` → `IN_REVIEW` → `ACCEPTED` | `REJECTED`

### Verification Workbench UI
Split-screen interface:
- **Left Panel**: File preview (if `original_file_key` exists), otherwise hidden/placeholder
- **Right Panel**: Rich text editor for HTML content

When `original_file_key` is null, expand the right panel to full width.

## Key Implementation Notes

- Backend submission endpoint must accept payloads without a file key (set `original_file_key` to NULL for manual entries)
- Frontend verification component must check if `original_file_key` is null to determine panel layout
- Blind review support for editors
- Invitation-based authentication system

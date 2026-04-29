1. Technology Stack

Frontend: React (Vite).

UI Framework: Material UI (MUI) v5+. Use MUI components (@mui/material, @mui/icons-material, @mui/x-data-grid) for all layout and styling. No Tailwind CSS.

Rich Text: tiptap or quill.

File Preview: react-doc-viewer.

Backend: Node.js with Express.js.

Database: Standard MySQL (Hosted on cPanel/Shared Hosting, managed via phpMyAdmin).

Object Storage: AWS S3 (for storing original submission files).

2. Database Schema Design (Conceptual)

Core Tables

tenants (id, name, slug)

users (id, email, password_hash, role, tenant_id)

issues (id, title, status, tenant_id)

submissions

- id (PK)

- issue_id (FK), tenant_id (FK)

- title, author_name

- content_html (LONGTEXT)

- original_file_key (String, NULLABLE) -> Allows manual entries.

- status (ENUM: DRAFT, IN_REVIEW, ACCEPTED, REJECTED)

reviews (id, submission_id, user_id, rating, comment)

3. Key Logic Adjustments

Manual Entry Handling: The backend endpoint for creating a submission must accept a payload without a file key. In this case, original_file_key is set to NULL.

Verification UI: The frontend component must check if original_file_key is null. If so, it hides the Left Panel or expands the Right Panel to full width.

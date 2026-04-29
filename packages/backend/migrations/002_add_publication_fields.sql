-- Add publication_type to submissions table
ALTER TABLE submissions
ADD COLUMN publication_type ENUM('PRINT', 'WEBSITE') NULL
AFTER status;

-- Add cover_image_key to issues table
ALTER TABLE issues
ADD COLUMN cover_image_key VARCHAR(500) NULL
AFTER status;

-- Add index for publication_type
CREATE INDEX idx_publication_type ON submissions(publication_type);

import { useState, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Underline } from '@tiptap/extension-underline';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import { Highlight } from '@tiptap/extension-highlight';
import { TextAlign } from '@tiptap/extension-text-align';
import { Link } from '@tiptap/extension-link';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableHeader } from '@tiptap/extension-table-header';
import { TableCell } from '@tiptap/extension-table-cell';
import {
  Box,
  IconButton,
  Divider,
  ToggleButton,
  ToggleButtonGroup,
  Paper,
  Popover,
  TextField,
  Button,
  Menu,
  MenuItem,
  Tooltip,
} from '@mui/material';
import {
  FormatBold,
  FormatItalic,
  FormatUnderlined,
  StrikethroughS,
  FormatListBulleted,
  FormatListNumbered,
  FormatQuote,
  Code,
  Undo,
  Redo,
  FormatAlignLeft,
  FormatAlignCenter,
  FormatAlignRight,
  FormatAlignJustify,
  FormatColorText,
  Highlight as HighlightIcon,
  Link as LinkIcon,
  LinkOff,
  TableChart,
  AddBox,
  Delete,
} from '@mui/icons-material';

interface TiptapEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  editable?: boolean;
}

const TEXT_COLORS = [
  { name: 'Default', value: '' },
  { name: 'Black', value: '#000000' },
  { name: 'Gray', value: '#6B7280' },
  { name: 'Red', value: '#EF4444' },
  { name: 'Orange', value: '#F97316' },
  { name: 'Yellow', value: '#EAB308' },
  { name: 'Green', value: '#22C55E' },
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Purple', value: '#8B5CF6' },
];

const HIGHLIGHT_COLORS = [
  { name: 'None', value: '' },
  { name: 'Yellow', value: '#FEF08A' },
  { name: 'Green', value: '#BBF7D0' },
  { name: 'Blue', value: '#BFDBFE' },
  { name: 'Pink', value: '#FBCFE8' },
  { name: 'Orange', value: '#FED7AA' },
];

export function TiptapEditor({
  content,
  onChange,
  placeholder = 'Start writing...',
  editable = true,
}: TiptapEditorProps) {
  const [colorAnchor, setColorAnchor] = useState<HTMLElement | null>(null);
  const [highlightAnchor, setHighlightAnchor] = useState<HTMLElement | null>(null);
  const [linkAnchor, setLinkAnchor] = useState<HTMLElement | null>(null);
  const [tableAnchor, setTableAnchor] = useState<HTMLElement | null>(null);
  const [linkUrl, setLinkUrl] = useState('');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({
        multicolor: true,
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'editor-link',
        },
      }),
      Table.configure({
        resizable: true,
        HTMLAttributes: {
          class: 'editor-table',
        },
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content,
    editable,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  const setLink = useCallback(() => {
    if (!editor) return;

    if (linkUrl === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      const url = linkUrl.startsWith('http') ? linkUrl : `https://${linkUrl}`;
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    }

    setLinkAnchor(null);
    setLinkUrl('');
  }, [editor, linkUrl]);

  const openLinkPopover = (event: React.MouseEvent<HTMLElement>) => {
    if (!editor) return;

    const previousUrl = editor.getAttributes('link').href || '';
    setLinkUrl(previousUrl);
    setLinkAnchor(event.currentTarget);
  };

  if (!editor) {
    return null;
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {editable && (
        <>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              p: 1,
              borderBottom: 1,
              borderColor: 'divider',
              flexWrap: 'wrap',
            }}
          >
            {/* Text Formatting */}
            <ToggleButtonGroup size="small">
              <ToggleButton
                value="bold"
                selected={editor.isActive('bold')}
                onClick={() => editor.chain().focus().toggleBold().run()}
              >
                <Tooltip title="Bold">
                  <FormatBold fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton
                value="italic"
                selected={editor.isActive('italic')}
                onClick={() => editor.chain().focus().toggleItalic().run()}
              >
                <Tooltip title="Italic">
                  <FormatItalic fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton
                value="underline"
                selected={editor.isActive('underline')}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
              >
                <Tooltip title="Underline">
                  <FormatUnderlined fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton
                value="strike"
                selected={editor.isActive('strike')}
                onClick={() => editor.chain().focus().toggleStrike().run()}
              >
                <Tooltip title="Strikethrough">
                  <StrikethroughS fontSize="small" />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>

            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

            {/* Text Alignment */}
            <ToggleButtonGroup size="small">
              <ToggleButton
                value="left"
                selected={editor.isActive({ textAlign: 'left' })}
                onClick={() => editor.chain().focus().setTextAlign('left').run()}
              >
                <Tooltip title="Align Left">
                  <FormatAlignLeft fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton
                value="center"
                selected={editor.isActive({ textAlign: 'center' })}
                onClick={() => editor.chain().focus().setTextAlign('center').run()}
              >
                <Tooltip title="Align Center">
                  <FormatAlignCenter fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton
                value="right"
                selected={editor.isActive({ textAlign: 'right' })}
                onClick={() => editor.chain().focus().setTextAlign('right').run()}
              >
                <Tooltip title="Align Right">
                  <FormatAlignRight fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton
                value="justify"
                selected={editor.isActive({ textAlign: 'justify' })}
                onClick={() => editor.chain().focus().setTextAlign('justify').run()}
              >
                <Tooltip title="Justify">
                  <FormatAlignJustify fontSize="small" />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>

            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

            {/* Colors */}
            <Tooltip title="Text Color">
              <IconButton
                size="small"
                onClick={(e) => setColorAnchor(e.currentTarget)}
                sx={{
                  color: editor.getAttributes('textStyle').color || 'inherit',
                }}
              >
                <FormatColorText fontSize="small" />
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={colorAnchor}
              open={Boolean(colorAnchor)}
              onClose={() => setColorAnchor(null)}
            >
              {TEXT_COLORS.map((color) => (
                <MenuItem
                  key={color.name}
                  onClick={() => {
                    if (color.value) {
                      editor.chain().focus().setColor(color.value).run();
                    } else {
                      editor.chain().focus().unsetColor().run();
                    }
                    setColorAnchor(null);
                  }}
                  sx={{ gap: 1 }}
                >
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      bgcolor: color.value || 'transparent',
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  />
                  {color.name}
                </MenuItem>
              ))}
            </Menu>

            <Tooltip title="Highlight">
              <IconButton
                size="small"
                onClick={(e) => setHighlightAnchor(e.currentTarget)}
              >
                <HighlightIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={highlightAnchor}
              open={Boolean(highlightAnchor)}
              onClose={() => setHighlightAnchor(null)}
            >
              {HIGHLIGHT_COLORS.map((color) => (
                <MenuItem
                  key={color.name}
                  onClick={() => {
                    if (color.value) {
                      editor.chain().focus().toggleHighlight({ color: color.value }).run();
                    } else {
                      editor.chain().focus().unsetHighlight().run();
                    }
                    setHighlightAnchor(null);
                  }}
                  sx={{ gap: 1 }}
                >
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      bgcolor: color.value || 'transparent',
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  />
                  {color.name}
                </MenuItem>
              ))}
            </Menu>

            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

            {/* Links */}
            <Tooltip title="Insert Link">
              <IconButton
                size="small"
                onClick={openLinkPopover}
                color={editor.isActive('link') ? 'primary' : 'default'}
              >
                <LinkIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {editor.isActive('link') && (
              <Tooltip title="Remove Link">
                <IconButton
                  size="small"
                  onClick={() => editor.chain().focus().unsetLink().run()}
                >
                  <LinkOff fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <Popover
              open={Boolean(linkAnchor)}
              anchorEl={linkAnchor}
              onClose={() => setLinkAnchor(null)}
              anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'left',
              }}
            >
              <Box sx={{ p: 2, display: 'flex', gap: 1, alignItems: 'center' }}>
                <TextField
                  size="small"
                  placeholder="https://example.com"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setLink();
                    }
                  }}
                  sx={{ width: 250 }}
                />
                <Button size="small" variant="contained" onClick={setLink}>
                  {linkUrl ? 'Set' : 'Remove'}
                </Button>
              </Box>
            </Popover>

            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

            {/* Table */}
            <Tooltip title="Table">
              <IconButton
                size="small"
                onClick={(e) => setTableAnchor(e.currentTarget)}
              >
                <TableChart fontSize="small" />
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={tableAnchor}
              open={Boolean(tableAnchor)}
              onClose={() => setTableAnchor(null)}
            >
              <MenuItem
                onClick={() => {
                  editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
                  setTableAnchor(null);
                }}
              >
                <AddBox fontSize="small" sx={{ mr: 1 }} />
                Insert Table (3x3)
              </MenuItem>
              {editor.isActive('table') && (
                <>
                  <Divider />
                  <MenuItem onClick={() => { editor.chain().focus().addColumnAfter().run(); setTableAnchor(null); }}>
                    Add Column After
                  </MenuItem>
                  <MenuItem onClick={() => { editor.chain().focus().addColumnBefore().run(); setTableAnchor(null); }}>
                    Add Column Before
                  </MenuItem>
                  <MenuItem onClick={() => { editor.chain().focus().deleteColumn().run(); setTableAnchor(null); }}>
                    Delete Column
                  </MenuItem>
                  <Divider />
                  <MenuItem onClick={() => { editor.chain().focus().addRowAfter().run(); setTableAnchor(null); }}>
                    Add Row After
                  </MenuItem>
                  <MenuItem onClick={() => { editor.chain().focus().addRowBefore().run(); setTableAnchor(null); }}>
                    Add Row Before
                  </MenuItem>
                  <MenuItem onClick={() => { editor.chain().focus().deleteRow().run(); setTableAnchor(null); }}>
                    Delete Row
                  </MenuItem>
                  <Divider />
                  <MenuItem
                    onClick={() => { editor.chain().focus().deleteTable().run(); setTableAnchor(null); }}
                    sx={{ color: 'error.main' }}
                  >
                    <Delete fontSize="small" sx={{ mr: 1 }} />
                    Delete Table
                  </MenuItem>
                </>
              )}
            </Menu>

            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

            {/* Lists */}
            <ToggleButtonGroup size="small">
              <ToggleButton
                value="bulletList"
                selected={editor.isActive('bulletList')}
                onClick={() => editor.chain().focus().toggleBulletList().run()}
              >
                <Tooltip title="Bullet List">
                  <FormatListBulleted fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton
                value="orderedList"
                selected={editor.isActive('orderedList')}
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
              >
                <Tooltip title="Numbered List">
                  <FormatListNumbered fontSize="small" />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>

            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

            {/* Block Elements */}
            <ToggleButtonGroup size="small">
              <ToggleButton
                value="blockquote"
                selected={editor.isActive('blockquote')}
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
              >
                <Tooltip title="Quote">
                  <FormatQuote fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton
                value="codeBlock"
                selected={editor.isActive('codeBlock')}
                onClick={() => editor.chain().focus().toggleCodeBlock().run()}
              >
                <Tooltip title="Code Block">
                  <Code fontSize="small" />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>

            <Box sx={{ flexGrow: 1 }} />

            {/* Undo/Redo */}
            <Tooltip title="Undo">
              <span>
                <IconButton
                  size="small"
                  onClick={() => editor.chain().focus().undo().run()}
                  disabled={!editor.can().undo()}
                >
                  <Undo fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Redo">
              <span>
                <IconButton
                  size="small"
                  onClick={() => editor.chain().focus().redo().run()}
                  disabled={!editor.can().redo()}
                >
                  <Redo fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        </>
      )}

      <Box
        sx={{
          flex: 1,
          overflow: 'auto',
          p: 2,
          '& .ProseMirror': {
            outline: 'none',
            minHeight: '100%',
            '& p.is-editor-empty:first-child::before': {
              color: 'text.disabled',
              content: 'attr(data-placeholder)',
              float: 'left',
              height: 0,
              pointerEvents: 'none',
            },
            '& p': {
              margin: '0 0 1em 0',
            },
            '& h1, & h2, & h3': {
              margin: '1.5em 0 0.5em 0',
            },
            '& ul, & ol': {
              paddingLeft: '1.5em',
              margin: '0 0 1em 0',
            },
            '& blockquote': {
              borderLeft: '3px solid',
              borderColor: 'primary.main',
              paddingLeft: '1em',
              margin: '1em 0',
              fontStyle: 'italic',
            },
            '& pre': {
              backgroundColor: 'grey.100',
              borderRadius: 1,
              padding: '0.75em 1em',
              overflow: 'auto',
            },
            '& code': {
              backgroundColor: 'grey.100',
              borderRadius: '0.25em',
              padding: '0.1em 0.3em',
            },
            '& .editor-link': {
              color: 'primary.main',
              textDecoration: 'underline',
              cursor: 'pointer',
            },
            '& .editor-table': {
              borderCollapse: 'collapse',
              margin: '1em 0',
              overflow: 'hidden',
              width: '100%',
              '& td, & th': {
                border: '1px solid',
                borderColor: 'divider',
                padding: '0.5em',
                minWidth: '100px',
                verticalAlign: 'top',
                position: 'relative',
              },
              '& th': {
                backgroundColor: 'grey.100',
                fontWeight: 'bold',
                textAlign: 'left',
              },
              '& .selectedCell': {
                backgroundColor: 'primary.light',
              },
            },
          },
        }}
      >
        <EditorContent editor={editor} style={{ height: '100%' }} />
      </Box>
    </Paper>
  );
}

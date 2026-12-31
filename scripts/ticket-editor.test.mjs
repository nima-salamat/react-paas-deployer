import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeTicketMessageBody, resolveTicketListLayout } from "../src/components/tickets/ticketRichText.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("editor maintains an explicit undo/redo history", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const historyRef = useRef\(\[value \|\| ""\]\)/);
  assert.match(source, /const recordHistory = useCallback/);
  assert.match(source, /const applyHistory = useCallback/);
  assert.match(source, /const undo = useCallback/);
  assert.match(source, /const redo = useCallback/);
  assert.match(source, /e\.shiftKey \? redo\(\) : undo\(\)/);
  assert.match(source, /defaultExpanded = false/);
});

test("toolbar reflects the active block and inline formatting", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const updateActiveFormats = useCallback/);
  assert.match(source, /aria-pressed=\{activeFormats\.bold\}/);
  assert.match(source, /aria-pressed=\{activeFormats\.bullet\}/);
  assert.match(source, /aria-pressed=\{activeFormats\.ordered\}/);
  assert.match(source, /aria-pressed=\{activeFormats\.code\}/);
  assert.match(source, /aria-pressed=\{activeFormats\.quote\}/);
  assert.match(source, /const applyAlignment = useCallback/);
  assert.match(source, /ticket-align-center/);
  assert.match(source, /setBlockAlignment\(block, align\)/);
  assert.match(source, /activeFormats\.align === "center"/);
  assert.match(source, /FormatAlignRightIcon/);
  assert.match(source, /CODE_LANGUAGES/);
  assert.match(source, /Choose code language/);
  assert.match(source, /applyCodeLanguage/);
  assert.match(source, /highlightEditorCode/);
  assert.match(source, /onKeyUp=\{saveSelection\}/);
  assert.doesNotMatch(source, /requestAnimationFrame\(\(\) => highlightEditorCode/);
  assert.match(source, /overflowX: "auto"/);
  assert.match(source, /WebkitOverflowScrolling: "touch"/);
  assert.match(source, /minWidth: "max-content"/);
  assert.match(source, /fontSize: "14px"/);
});

test("headings H1-H4 are supported as block formats", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /applyBlockFormat/);
  assert.match(source, /Heading 1/);
  assert.match(source, /Heading 2/);
  assert.match(source, /Heading 3/);
  assert.match(source, /Heading 4/);
  assert.match(source, /["P", "H1", "H2", "H3", "H4"]/);
});

test("ensureBlock never calls replaceWith on an arbitrary target node", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /parent\.replaceChild\(wrapper, target\)/);
  assert.doesNotMatch(source, /target\.replaceWith\(wrapper\)/);
});

test("code blocks exit through normal paragraphs and keep explicit newlines", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const convertCodeBlockToParagraph = useCallback/);
  assert.match(source, /const insertSoftBreak = useCallback/);
  assert.match(source, /const insertCodeNewline = useCallback/);
  assert.match(source, /splitCodeBlockAtCaret\(pre, range\)/);
  assert.match(source, /insertCodeNewline\(range, selection\)/);
});

test("message code renderer highlights and copies code without DOM replacement crashes", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");

  assert.doesNotMatch(source, /highlightAuto/);
  assert.match(source, /data-code-copy/);
  assert.match(source, /getCodeLanguageLabel/);
  assert.match(source, /requestedLanguageLabel/);
  assert.match(source, /parent\.replaceChild\(shell, pre\)/);
  assert.match(source, /shell\.append\(header, pre\)/);
  assert.doesNotMatch(source, /pre\.parentNode\?\.replaceChild\(shell, pre\)/);
});

test("quote blocks have a distinct visual treatment", () => {
  const editor = read("src/components/tickets/SimpleHtmlEditor.jsx");
  const renderer = read("src/components/tickets/MessageBubble.jsx");

  assert.match(editor, /blockquote::before/);
  assert.match(editor, /fontStyle: "italic"/);
  assert.match(renderer, /blockquote::before/);
  assert.match(renderer, /fontStyle: "italic"/);
  assert.match(renderer, /const codeText = \(\(\) =>/);
  assert.match(renderer, /requestedLanguage === "plaintext"/);
  assert.match(renderer, /const codeText = \(\(\) =>/);
  assert.match(renderer, /borderRadius: "0 8px 8px 0"/);
});


test("Create Ticket uses defaultExpanded so the formatting toggle remains functional", () => {
  const source = read("src/components/tickets/CreateTicket.jsx");

  assert.match(source, /defaultExpanded/);
  assert.doesNotMatch(source, /expanded=\{true\}/);
});


test("ticket message code renderer keeps explicit language selection visible", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");

  assert.match(source, /requestedLanguageLabel/);
  assert.match(source, /label\.textContent = requestedLanguage/);
});

test("ticket editor toolbar is touch-scrollable without widening the page", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /overflowX: "auto"/);
  assert.match(source, /overflowY: "hidden"/);
  assert.match(source, /WebkitOverflowScrolling: "touch"/);
  assert.match(source, /overscrollBehaviorX: "contain"/);
  assert.match(source, /minWidth: "max-content"/);
});


test("collapsed inline formatting is explicitly toggleable before typing", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const toggleInlineFormat = \(command\) =>/);
  assert.match(source, /data-editor-typing-mark/);
  assert.match(source, /const boundary = document\.createTextNode\("\\u200B"\)/);
  assert.match(source, /active\.remove\(\)/);
  assert.match(source, /Boolean\(findInlineAncestor\("bold"\)\)/);
});

test("alignment applies directly to the containing and selected blocks", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /if \(range\.collapsed\)/);
  assert.match(source, /function getSelectedEditorBlocks/);
  assert.match(source, /blocks = getSelectedEditorBlocks\(editor, range\)/);
  assert.match(source, /setBlockAlignment\(block, align\)/);
  assert.match(source, /const current = findBlock\(\) \|\| ensureBlock\(\)/);
});


test("code block header label follows its selected language", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /getCodeLanguageLabel/);
  assert.match(source, /data-language-label/);
  assert.match(source, /content: "attr\(data-language-label\)"/);
  assert.match(source, /language \? getCodeLanguageLabel\(language\) : "Code"/);
});

test("paragraph selector has no Heading style tooltip that can overlap its menu", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.doesNotMatch(source, /const \[blockMenuOpen, setBlockMenuOpen\]/);
  assert.doesNotMatch(source, /title="Heading style"/);
  assert.doesNotMatch(source, /disableHoverListener=\{blockMenuOpen\}/);
  assert.doesNotMatch(source, /disableFocusListener=\{blockMenuOpen\}/);
  assert.doesNotMatch(source, /disableTouchListener=\{blockMenuOpen\}/);
  assert.match(source, /aria-label="Block style"/);
});


test("inline formatter does not evaluate later hook bindings during component initialization", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");
  const formatterStart = source.indexOf("const toggleInlineFormat =");
  const emitStart = source.indexOf("const emit = useCallback");

  assert.notEqual(formatterStart, -1);
  assert.notEqual(emitStart, -1);
  assert.ok(
    source.slice(formatterStart, formatterStart + 120).includes("const toggleInlineFormat = (command) =>"),
    "toggleInlineFormat must not be a useCallback whose dependency array references later bindings"
  );
});


test("alignment is persisted with allowlisted classes instead of stripped inline styles", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const ALIGNMENT_CLASSES =/);
  assert.match(source, /ticket-align-left/);
  assert.match(source, /ticket-align-center/);
  assert.match(source, /ticket-align-right/);
  assert.match(source, /block\.style\?\.removeProperty\("text-align"\)/);
});

test("italic can exit cleanly at the end of an inline mark without leaving an empty formatted node", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const afterFragment = afterRange\.extractContents\(\)/);
  assert.match(source, /const beforeFragment = beforeRange\.cloneContents\(\)/);
  assert.match(source, /const afterFragment = afterRange\.cloneContents\(\)/);
});

test("Create Ticket does not force the editor expanded state", () => {
  const source = read("src/components/tickets/CreateTicket.jsx");

  assert.doesNotMatch(source, /<SimpleHtmlEditor[\s\S]*?expanded\s*\/>/);
});


test("renderer uses adaptive quote contrast and shared persisted alignment normalization", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");
  const richText = read("src/components/tickets/ticketRichText.js");

  assert.match(source, /borderColor: mine \? "rgba\(255,255,255,0\.62\)" : "divider"/);
  assert.match(source, /bgcolor: mine \? "rgba\(255,255,255,0\.09\)" : "action\.hover"/);
  assert.match(source, /normalizeTicketRichTextBlocks/);
  assert.match(richText, /data-ticket-align/);
  assert.match(richText, /style\.setProperty\("text-align", alignment, "important"\)/);
  assert.match(richText, /data-rendered-ticket-align/);
});


test("empty paragraphs can choose alignment before typing", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const focusEditorSelection = useCallback/);
  assert.match(source, /const current = findBlock\(\) \|\| ensureBlock\(\)/);
  assert.match(source, /setBlockAlignment\(block, align\)/);
  assert.match(source, /ALIGNMENT_CLASSES/);
});

test("Enter exits code blocks while Shift+Enter inserts a soft line break inside them", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const splitCodeBlockAtCaret = useCallback/);
  assert.match(source, /if \(e\.shiftKey\)/);
  assert.match(source, /insertCodeNewline\(range, selection\)/);
  assert.match(source, /splitCodeBlockAtCaret\(pre, range\)/);
});

test("Enter exits quote blocks while Shift+Enter remains inside the same quote", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const splitQuoteAtCaret = useCallback/);
  assert.match(source, /const quote = anchor\?\.closest\?\.\("blockquote"\) \|\| rangeNode\?\.closest\?\.\("blockquote"\)/);
  assert.match(source, /insertSoftBreak\(range, selection\)/);
  assert.match(source, /splitQuoteAtCaret\(quote, quoteRange\)/);
  assert.doesNotMatch(source, /quote\.after\(document\.createElement\("blockquote"\)\)/);
});

test("list commands restore the editor selection before invoking browser list behavior", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");
  const start = source.indexOf("const toggleList =");
  const end = source.indexOf("const openLink =", start);
  const block = source.slice(start, end);

  assert.match(block, /if \(!focusEditorSelection\(\)\) return;/);
  assert.match(block, /document\.execCommand\(command/);
});


test("inline formatting creates an unformatted typing boundary when toggled off", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const boundary = document\.createTextNode\("\\u200B"\)/);
  assert.match(source, /const beforeFragment = beforeRange\.cloneContents\(\)/);
  assert.match(source, /const afterFragment = afterRange\.cloneContents\(\)/);
  assert.match(source, /selection\.addRange\(caret\)/);
});

test("code and quote exits place the caret in the new paragraph", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const placeCaretAtStart = useCallback/);
  assert.match(source, /if \(paragraph\) placeCaretAtStart\(paragraph\)/);
});

test("list conversion preserves paragraph alignment", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  const start = source.indexOf("const toggleList =");
  const end = source.indexOf("const openLink =", start);
  const block = source.slice(start, end);

  assert.match(block, /const alignments = targets\.map\(\(block\) => getBlockAlignment\(block\)\)/);
  assert.match(block, /setBlockAlignment\(item, alignments\[index\]/);
  assert.match(block, /const desiredListTag = ordered \? "OL" : "UL"/);
});


test("selection restoration is hook-safe and reusable by every toolbar action", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const restoreSelection = useCallback/);
  assert.match(source, /const focusEditorSelection = useCallback/);
  assert.match(source, /\}, \[restoreSelection\]\);/);
});


test("ticket editor uses a compact corner radius while preserving a slightly larger expanded editor radius", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /borderRadius: compact \? "10px" : "12px"/);
});


test("quote formatting targets only the selected block range and preserves alignment/direction", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /function getSelectedEditorBlocks/);
  assert.match(source, /let targets = range\.collapsed/);
  assert.match(source, /copyBlockAlignment\(block, quoteBlock\)/);
  assert.match(source, /quoteBlock\.setAttribute\("dir", getEditorDirection\(block\)\)/);
});

test("editor blocks use automatic text direction for RTL/LTR content", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /setAttribute\("dir", "auto"\)/);
  assert.match(source, /unicodeBidi: "plaintext"/);
  assert.match(source, /function normalizeEditorDirection/);
});

test("an empty editor can create a paragraph and retain an initial alignment before typing", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const current = findBlock\(\) \|\| ensureBlock\(\)/);
  assert.match(source, /blocks = \[current\]/);
  assert.match(source, /setBlockAlignment\(block, align\)/);
});


test("quote toggle tracks the exact first converted block", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /let firstResult = null/);
  assert.match(source, /if \(!firstResult\) firstResult = paragraph/);
  assert.match(source, /if \(!firstResult\) firstResult = quoteBlock/);
  assert.match(source, /placeCaretAtEnd\(firstResult \|\| currentBlock\)/);
});

test("RTL MUI selectors are syntactically valid and direction-aware", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /'& \[dir="rtl"\]'/);
  assert.match(source, /'& \[dir="ltr"\]'/);
  assert.match(source, /'& \[dir="auto"\]'/);
  assert.match(source, /unicodeBidi: "plaintext"/);
});


test("shared message renderer normalizes semantic alignment and RTL before injecting rich text", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");
  const richText = read("src/components/tickets/ticketRichText.js");

  assert.match(source, /normalizeTicketRichTextBlocks\(root\)/);
  assert.match(richText, /export function normalizeTicketRichTextBlocks/);
  assert.match(richText, /function getTicketBlockAlignment/);
  assert.match(richText, /style\.setProperty\("text-align", alignment, "important"\)/);
  assert.match(richText, /block\.style\.setProperty\("direction", direction, "important"\)/);
});

test("message renderer visibly supports headings, lists and inline formatting", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");

  assert.match(source, /"& h1, & h2, & h3, & h4"/);
  assert.match(source, /"& ul, & ol"/);
  assert.match(source, /"& strong, & b"/);
  assert.match(source, /"& em, & i"/);
  assert.match(source, /"& u"/);
});


test("ticket renderer scopes alignment and direction styles to semantic message blocks", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");

  assert.match(source, /'& \[dir="rtl"\]'/);
  assert.match(source, /'& \[dir="ltr"\]'/);
  assert.match(source, /ticket-align-right/);
});


test("ticket message bubbles contain long rich-text content inside the bubble", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");

  assert.match(source, /minWidth: 0/);
  assert.match(source, /boxSizing: "border-box"/);
  assert.match(source, /overflow: "hidden"/);
  assert.match(source, /overflowWrap: "anywhere"/);
  assert.match(source, /width: "100%"/);
  assert.match(source, /"& \*": \{ boxSizing: "border-box", maxWidth: "100%" \}/);
});

test("code blocks have a useful minimum width, preserve code lines, and scroll inside both ticket bubbles", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");
  const admin = read("src/components/admin/components/AdminTicketMessage.jsx");

  for (const bubble of [source, admin]) {
    assert.match(bubble, /hasCodeBlock/);
    assert.ok(bubble.includes('minWidth: hasCodeBlock ? { xs: "min(280px, calc(100vw - 92px))", sm: 340 } : 0,'));
    assert.ok(bubble.includes('width: hasCodeBlock ? { xs: "min(100%, 360px)", sm: "min(100%, 640px)" } : "fit-content",'));
    assert.ok(bubble.includes('maxWidth: hasCodeBlock ? "100%" : "min(68ch, 100%)",'));
    assert.match(bubble, /"& pre": \{/);
    assert.match(bubble, /overflowX: "auto"/);
    assert.match(bubble, /whiteSpace: "pre"/);
    assert.match(bubble, /minWidth: "max-content"/);
    assert.match(bubble, /WebkitOverflowScrolling: "touch"/);
  }

  assert.match(source, /"& \.ticket-code-shell": \{/);
  assert.match(source, /"& \.ticket-code-shell pre": \{/);
  assert.match(source, /minWidth: "100%"/);
  assert.match(source, /maxWidth: "min\(68ch, 100%\)"/);
  assert.match(admin, /maxWidth: "min\(68ch, 100%\)"/);
});


test("ticket composer stays docked below a separately scrolling message history with a bottom safe-area gap", () => {
  const userDetail = read("src/components/tickets/TicketDetail.jsx");
  const userComposer = read("src/components/tickets/ChatComposer.jsx");
  const adminDrawer = read("src/components/admin/components/TicketDetailDrawer.jsx");
  const adminComposer = read("src/components/admin/components/AdminTicketComposer.jsx");
  const staffDrawer = read("src/components/tickets/StaffTickets.jsx");

  assert.match(userDetail, /flex: 1,[\s\S]*minHeight: 0,[\s\S]*overflowY: "auto"/);
  assert.ok(userDetail.includes('pb: "calc(10px + env(safe-area-inset-bottom, 0px))"'));
  assert.ok(userDetail.includes('list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });'));
  assert.doesNotMatch(userDetail, /bottomRef\.current\?\.scrollIntoView/);

  assert.ok(adminDrawer.includes('pb: "calc(12px + env(safe-area-inset-bottom, 0px))"'));
  assert.match(adminDrawer, /root\.scrollTo\(/);
  assert.ok(staffDrawer.includes('pb: "calc(12px + env(safe-area-inset-bottom, 0px))"'));
  assert.match(staffDrawer, /overflow: "auto"/);

  assert.match(userComposer, /borderRadius: "18px"/);
  assert.match(userComposer, /boxShadow: "none"/);
  assert.ok(userComposer.includes('bgcolor: "transparent"'));
  assert.doesNotMatch(userComposer, /backdropFilter|WebkitBackdropFilter|0 8px 28px/);

  assert.match(adminComposer, /borderRadius: 2\.5/);
  assert.match(adminComposer, /boxShadow:/);
  assert.ok(adminComposer.includes('bgcolor: "background.paper"'));
});


test("alignment can be chosen before any text exists and is inherited by the first typed block", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const pendingAlignmentRef = useRef\("left"\)/);
  assert.match(source, /pendingAlignmentRef\.current = align/);
  assert.match(source, /pendingAlignmentRef\.current = align/);
  assert.match(source, /const block = findBlock\(\) \|\| ensureBlock\(\)/);
  assert.match(source, /setBlockAlignment\(block, currentAlignmentRef\.current\)/);
  assert.match(source, /align: block \? getBlockAlignment\(block\) : pendingAlignmentRef\.current/);
});


test("ticket renderer preserves nested ordered and unordered list semantics", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");
  const richText = read("src/components/tickets/ticketRichText.js");

  assert.match(source, /"& ul": \{/);
  assert.match(source, /listStyleType: "disc"/);
  assert.match(source, /"& ol": \{/);
  assert.match(source, /listStyleType: "decimal"/);
  assert.match(source, /"& ol ol": \{/);
  assert.match(source, /listStyleType: "lower-alpha"/);
  assert.match(richText, /block\.style\.setProperty\("display", "list-item"\)/);
  assert.doesNotMatch(richText, /list\.style\.setProperty\("list-style-type", "decimal"/);
});

test("ticket renderer does not auto-detect an unspecified code language", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");

  assert.doesNotMatch(source, /highlightAuto\(codeText\)/);
  assert.match(source, /requestedLanguage === "plaintext"/);
  assert.match(source, /hljs\.highlight\(codeText, \{ language: requestedLanguage \}\)/);
});


test("empty editor can create code and quote blocks without a pre-existing selection", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /Toolbar actions must also work when the editor has never received text/);
  assert.match(source, /if \(!hasVisualContent && !structuralBlock\)/);
  assert.match(source, /const wrapper = document\.createElement\("p"\)/);
  assert.match(source, /const block = findBlock\(\) \|\| ensureBlock\(\)/);
  assert.match(source, /const quoteBlock = document\.createElement\("blockquote"\)/);
  assert.match(source, /const pre = document\.createElement\("pre"\)/);
});

test("alignment is explicit on an empty editor instead of relying on browser automatic alignment", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /setBlockAlignment\(emptyBlock, align\)/);
  assert.match(source, /pendingAlignmentRef\.current = "left"/);
  assert.doesNotMatch(source, /document\.execCommand\(["']justify/);
});


test("empty editor detection handles a browser-left <br> placeholder", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const structuralBlock = editor\.querySelector\(EDITOR_BLOCK_SELECTOR\)/);
  assert.match(source, /const hasVisualContent = Boolean\(/);
  assert.match(source, /editor\.replaceChildren\(\)/);
  assert.match(source, /const wrapper = document\.createElement\("p"\)/);
  assert.match(source, /setBlockAlignment\(wrapper, pendingAlignmentRef\.current\)/);
});

test("editor defaults to explicit left alignment instead of automatic start alignment", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /lineHeight: 1\.45,[\s\S]*textAlign: "left"/);
});


test("rendered ticket messages do not impose a renderer-wide alignment default", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");
  const richText = read("src/components/tickets/ticketRichText.js");

  assert.match(source, /normalizeTicketRichTextBlocks/);
  assert.match(richText, /function getTicketBlockAlignment/);
  assert.match(richText, /style\.setProperty\("text-align", alignment, "important"\)/);
  assert.doesNotMatch(richText, /textAlign: "left",/);
});


test("editor coalesces high-frequency history and selection renders", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const historyRevisionFrameRef = useRef\(null\)/);
  assert.match(source, /historyRevisionFrameRef\.current = requestAnimationFrame/);
  assert.match(source, /cancelAnimationFrame\(frame\)/);
  assert.match(source, /frame = requestAnimationFrame\(\(\) =>/);
});

test("quote Enter creates a hard boundary in one keypress", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /!quote\.contains\(range\.startContainer\)/);
  assert.match(source, /paragraph\.setAttribute\("dir", getEditorDirection\(quote\)\)/);
  assert.match(source, /placeCaretAtStart\(paragraph\)/);
  assert.match(source, /ref\.current\?\.focus\(\{ preventScroll: true \}\)/);
});

test("chat composer coalesces draft updates without delaying Send", () => {
  const source = read("src/components/tickets/ChatComposer.jsx");

  assert.match(source, /const changeFrameRef = useRef\(null\)/);
  assert.match(source, /const scheduleChange = useCallback/);
  assert.match(source, /requestAnimationFrame/);
  assert.match(source, /valueRef\.current = nextValue/);
  assert.match(source, /onChange=\{scheduleChange\}/);
});

test("ticket messages are memoized so draft typing does not rerender the full message history", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");

  assert.match(source, /export default React\.memo\(MessageBubble\)/);
});


test("quote Enter resolves the quote from either the anchor or range container", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const range = selection\?\.rangeCount \? selection\.getRangeAt\(0\) : null/);
  assert.match(source, /const rangeNode = range\?\.commonAncestorContainer/);
  assert.match(source, /const quote = anchor\?\.closest\?\.\("blockquote"\) \|\| rangeNode\?\.closest\?\.\("blockquote"\)/);
  assert.match(source, /quote: false/);
  assert.match(source, /block: "P"/);
});


test("ticket renderer is source-faithful for explicit alignment and never invents dir=auto", () => {
  const source = read("src/components/tickets/MessageBubble.jsx");
  const richText = read("src/components/tickets/ticketRichText.js");

  assert.match(source, /normalizeTicketRichTextBlocks/);
  assert.match(richText, /function getTicketBlockAlignment/);
  assert.match(richText, /data-ticket-align/);
  assert.match(richText, /style\.setProperty\("text-align", alignment, "important"\)/);
  assert.match(richText, /data-rendered-ticket-align/);
  assert.doesNotMatch(richText, /block\.setAttribute\("dir", "auto"\)/);
  assert.doesNotMatch(richText, /textAlign: "left",/);
});

test("ticket message body normalization preserves stored HTML and safe scalar values", () => {
  assert.equal(normalizeTicketMessageBody("<p dir='auto'>سلام</p>"), "<p dir='auto'>سلام</p>");
  assert.equal(normalizeTicketMessageBody({ html: "<ol><li>one</li></ol>" }), "<ol><li>one</li></ol>");
  assert.equal(normalizeTicketMessageBody(42), "42");
  assert.equal(normalizeTicketMessageBody(null), "");
});

test("ticket renderer places ordered markers with right-aligned and mixed-direction list items", () => {
  const richText = read("src/components/tickets/ticketRichText.js");

  assert.match(richText, /export function resolveTicketListLayout/);
  assert.match(richText, /list\.style\.setProperty\("direction", layout\.direction, "important"\)/);
  assert.match(richText, /list\.style\.setProperty\("list-style-position", layout\.listStylePosition\)/);
  assert.match(richText, /setListItemDirectionForMarker/);
  assert.match(richText, /item\.style\.setProperty\("unicode-bidi", "plaintext"\)/);

  assert.deepEqual(resolveTicketListLayout("", ["right", "right", "right"]), {
    alignment: "right",
    direction: "rtl",
    listStylePosition: "inside",
  });
  assert.deepEqual(resolveTicketListLayout("", ["left", "left"]), {
    alignment: "left",
    direction: "ltr",
    listStylePosition: "outside",
  });
  assert.deepEqual(resolveTicketListLayout("right", ["left", "right"]), {
    alignment: "right",
    direction: "rtl",
    listStylePosition: "inside",
  });
  assert.deepEqual(resolveTicketListLayout("", ["right", "left"]), {
    alignment: "",
    direction: "",
    listStylePosition: "mixed",
  });
  assert.deepEqual(resolveTicketListLayout("", ["center", "center"]), {
    alignment: "center",
    direction: "",
    listStylePosition: "inside",
  });
});


test("admin and user ticket threads share rich-text normalization and coordinated surfaces", () => {
  const userBubble = read("src/components/tickets/MessageBubble.jsx");
  const adminBubble = read("src/components/admin/components/AdminTicketMessage.jsx");
  const userThread = read("src/components/tickets/TicketDetail.jsx");
  const adminThread = read("src/components/admin/components/TicketDetailDrawer.jsx");

  assert.match(userBubble, /normalizeTicketRichTextBlocks\(root\)/);
  assert.match(adminBubble, /normalizeTicketRichTextHtml\(bodyHtml\)/);
  assert.match(adminBubble, /dangerouslySetInnerHTML=\{\{ __html: renderedBodyHtml \}\}/);
  assert.match(userBubble, /16px 16px 5px 16px/);
  assert.match(adminBubble, /16px 16px 5px 16px/);
  assert.match(userThread, /linear-gradient\(180deg/);
  assert.match(adminThread, /linear-gradient\(180deg/);
  assert.match(adminBubble, /paddingInlineStart: "1.5em"/);
});

test("Create Ticket has a back arrow and uses the shared attachment preview below the attach control", () => {
  const source = read("src/components/tickets/CreateTicket.jsx");

  assert.match(source, /ArrowBackIcon/);
  assert.match(source, /Back to tickets/);
  assert.match(source, /PendingFilesBar/);
  assert.match(source, /onRemove=\{/);
  assert.match(source, /onClear=\{\(\) => setFiles\(\[\]\)\}/);
});

test("ticket list has an explicit Open button on desktop and mobile", () => {
  const source = read("src/components/tickets/TicketList.jsx");

  assert.match(source, /TableCell align="right">\{tr\("Action"\)\}/);
  assert.match(source, /Open ticket/);
  assert.match(source, /e\.stopPropagation\(\)/);
  assert.match(source, /<TableCell colSpan=\{7\}>/);
});


test("normal Enter creates a new block that preserves the current alignment", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const splitStandardBlockAtCaret = useCallback/);
  assert.match(source, /copyBlockAlignment\(block, next\)/);
  assert.match(source, /copyBlockDirection\(block, next\)/);
  assert.doesNotMatch(source, /enterSends/);
  assert.match(source, /const next = splitStandardBlockAtCaret\(currentBlock, range\)/);
  assert.match(source, /if \(next\) placeCaretAtStart\(next\)/);
});


test("editor block conversions preserve the selected alignment while typing", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /copyBlockAlignment\(block, next\)/);
  assert.match(source, /copyBlockDirection\(block, next\)/);
  assert.match(source, /copyBlockAlignment\(block, pre\)/);
  assert.match(source, /\.ticket-align-center": \{ textAlign: "center !important" \}/);
  assert.match(source, /\.ticket-align-right": \{ textAlign: "right !important" \}/);
});

test("normal editor line breaks remain source-aligned rather than browser-auto-aligned", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const splitStandardBlockAtCaret = useCallback/);
  assert.match(source, /copyBlockAlignment\(block, next\)/);
  assert.doesNotMatch(source, /enterSends/);
});


test("editor preserves the selected alignment when contentEditable loses it during typing", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /function hasExplicitBlockAlignment/);
  assert.match(source, /const currentAlignmentRef = useRef\("left"\)/);
  assert.match(source, /currentAlignmentRef\.current = align/);
  assert.match(source, /if \(hasExplicitBlockAlignment\(block\)\)/);
  assert.match(source, /currentAlignmentRef\.current = getBlockAlignment\(block\)/);
  assert.match(source, /setBlockAlignment\(block, currentAlignmentRef\.current\)/);
  assert.match(source, /pendingAlignmentRef\.current = "left"/);
});


test("moving to an unaligned block resets the typing alignment to explicit left", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /if \(block\) \{[\s\S]*currentAlignmentRef\.current = getBlockAlignment\(block\)/);
  assert.match(source, /An unaligned block is[\s\S]*explicitly treated as left/);
});


test("toolbar preserves the editor selection on touch and remains scroll-safe", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /onPointerDown=\{saveSelection\}/);
  assert.match(source, /<IconButton type="button"/);
  assert.match(source, /<Button\ntype="button"/);
  assert.match(source, /overflowX: "auto"/);
  assert.match(source, /WebkitOverflowScrolling: "touch"/);
  assert.match(source, /minWidth: "max-content"/);
});

test("typing history is coalesced instead of creating one undo snapshot per keystroke", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /const historyInputTimerRef = useRef\(null\)/);
  assert.match(source, /const scheduleHistory = useCallback/);
  assert.match(source, /historyInputTimerRef\.current = window\.setTimeout/);
  assert.match(source, /emit\(false\);[\s\S]*scheduleHistory\(\);/);
  assert.match(source, /onBlur=\{\(\) => \{ saveSelection\(\); commitHistory\(\); emit\(false\); \}\}/);
});

test("syntax highlighting is not recomputed on every keyup while editing a code block", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  assert.match(source, /onKeyUp=\{saveSelection\}/);
  assert.match(source, /const highlightEditorCode = useCallback/);
  assert.match(source, /highlightEditorCode\(code, language\)/);
  assert.doesNotMatch(source, /onKeyUp=\{\(\) => \{[\s\S]*highlightEditorCode/);
});

test("common formatting stays visible while advanced tools are collapsible", () => {
  const source = read("src/components/tickets/SimpleHtmlEditor.jsx");

  const boldIndex = source.indexOf('aria-label="Bold"');
  const advancedCollapseIndex = source.indexOf("<Collapse in={expanded}>");
  assert.ok(boldIndex >= 0 && advancedCollapseIndex > boldIndex);
  assert.match(source, /aria-expanded=\{expanded\}/);
  assert.match(source, /\{expanded \? "Less" : "More"\}/);
  assert.match(source, /aria-label="Block style"/);
  assert.match(source, /onClick=\{\(\) => toggleInlineFormat\("bold"\)\}/);
});


test("V1 ticket conversation keeps the transcript scrollable and the composer in a fixed footer", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const detail = read("src/components/tickets/TicketDetail.jsx");
  const composer = read("src/components/tickets/ChatComposer.jsx");

  assert.match(dashboard, /const isTicketDetailRoute =/);
  assert.match(dashboard, /overflowY: isTicketDetailRoute \? "hidden" : "auto"/);
  assert.match(dashboard, /px: isServiceDetailRoute \? 0 : isTicketDetailRoute \? 0/);
  assert.match(detail, /height: isV1DashboardRoute \? "100%"/);
  assert.match(detail, /overscrollBehaviorY: "contain"/);
  assert.match(detail, /The footer stays in the layout; only the transcript above it scrolls/);
  assert.match(composer, /alignItems="center"/);
  assert.match(composer, /blur\(var\(--dashboard-card-blur/);
  assert.match(composer, /data-dashboard-surface="ticket-composer"/);
  assert.match(composer, /unstyled/);
});

test("ticket list, creation, and detail preserve the active dashboard route family", () => {
  const list = read("src/components/tickets/TicketList.jsx");
  const create = read("src/components/tickets/CreateTicket.jsx");
  const detail = read("src/components/tickets/TicketDetail.jsx");

  for (const source of [list, create, detail]) {
    assert.match(source, /location\.pathname\.startsWith\("\/dashboard\/v1\/"\)/);
    assert.match(source, /\/dashboard\/v1\/tickets/);
  }
});

test("ticket panels opt into the dashboard glass treatment without enabling global blur", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const list = read("src/components/tickets/TicketList.jsx");
  const create = read("src/components/tickets/CreateTicket.jsx");
  const detail = read("src/components/tickets/TicketDetail.jsx");

  assert.match(dashboard, /data-dashboard-surface="ticket-panel"/);
  assert.match(dashboard, /data-dashboard-surface="ticket-composer"/);
  for (const source of [list, create, detail]) {
    assert.match(source, /data-dashboard-surface="ticket-panel"/);
  }
});


test("V1 ticket detail bounds the Outlet shell so the composer cannot be pushed below the viewport", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const detail = read("src/components/tickets/TicketDetail.jsx");

  assert.match(dashboard, /isTicketDetailRoute \? \{[\s\S]*?flex: "1 1 0%",[\s\S]*?height: "100%",[\s\S]*?minHeight: 0,[\s\S]*?display: "flex",[\s\S]*?flexDirection: "column",[\s\S]*?overflow: "hidden"/);
  assert.match(detail, /height: isV1DashboardRoute \? "100%"/);
  assert.match(detail, /flex: "1 1 0%",[\s\S]*?minHeight: 0/);
  assert.match(detail, /flex: 1,[\s\S]*minHeight: 0,[\s\S]*overflowY: "auto"/);
});

test("ticket create and conversation surfaces use liquid glass without a white outer stroke", () => {
  const create = read("src/components/tickets/CreateTicket.jsx");
  const detail = read("src/components/tickets/TicketDetail.jsx");
  const bubble = read("src/components/tickets/MessageBubble.jsx");
  const composer = read("src/components/tickets/ChatComposer.jsx");
  const editor = read("src/components/tickets/SimpleHtmlEditor.jsx");
  const glass = read("src/components/tickets/TicketLiquidGlass.jsx");

  assert.match(create, /<TicketLiquidGlass data-ticket-glass="create"/);
  assert.match(create, /border: 0/);
  assert.match(create, /<SimpleHtmlEditor[\s\S]*?glass/);
  assert.match(detail, /<TicketLiquidGlass[\s\S]*?borderRadius: 0/);
  assert.match(bubble, /component=\{TicketLiquidGlass\}/);
  assert.match(bubble, /tone=\{mine \? "messageSent" : "messageReceived"\}/);
  assert.doesNotMatch(bubble, /backdropFilter: "blur/);
  assert.match(composer, /component=\{TicketLiquidGlass\}/);
  assert.match(composer, /tone="composer"/);
  assert.match(composer, /<SimpleHtmlEditor[\s\S]*?glass/);
  assert.match(editor, /component=\{glass \? TicketLiquidGlass : "div"\}/);
  assert.match(editor, /data-ticket-editor-glass=\{glass \? "true" : undefined\}/);
  assert.match(glass, /from "@samasante\/liquid-glass"/);
  assert.match(glass, /strength: 0\.064/);
  assert.match(glass, /bend: 0\.62/);
  assert.match(glass, /dispersion: 0\.38/);
  assert.match(glass, /frost: 7/);
  assert.match(glass, /saturate: 1\.28/);
  assert.doesNotMatch(glass, /backdropFilter:/);
  assert.match(glass, /border: 0/);
  assert.doesNotMatch(create, /NoGlowGlass/);
  assert.doesNotMatch(detail, /NoGlowGlass/);
});

test("dashboard card containment leaves ticket liquid-glass refraction enabled", () => {
  const dashboard = read("src/components/dashboard/DashboardV1.jsx");
  const glass = read("src/components/tickets/TicketLiquidGlass.jsx");

  assert.match(glass, /data-ticket-liquid-glass="true"/);
  assert.match(dashboard, /:not\(\[data-ticket-liquid-glass="true"\]\)/);
});

test("ticket visual surfaces use the package material optics instead of CSS-only backdrop blur", () => {
  const detail = read("src/components/tickets/TicketDetail.jsx");
  const composer = read("src/components/tickets/ChatComposer.jsx");
  const editor = read("src/components/tickets/SimpleHtmlEditor.jsx");
  const pending = read("src/components/tickets/PendingFilesBar.jsx");
  const glass = read("src/components/tickets/TicketLiquidGlass.jsx");

  assert.match(detail, /tone="panel"/);
  assert.match(detail, /tone="header"/);
  assert.match(detail, /tone="footer"/);
  assert.match(composer, /tone="composer"/);
  assert.match(editor, /component=\{glass \? TicketLiquidGlass : "div"\}/);
  assert.match(pending, /component=\{glass \? TicketLiquidGlass : "div"\}/);
  assert.match(pending, /display: "flex", alignItems: "center"/);
  assert.match(glass, /data-ticket-glass-tone=\{tone\}/);
  assert.match(glass, /Object\.freeze\(\{[\s\S]*?messageReceived[\s\S]*?messageSent/);
});

test("ticket liquid-glass palette is distinctly blue rather than neutral grey", () => {
  const glass = read("src/components/tickets/TicketLiquidGlass.jsx");
  const create = read("src/components/tickets/CreateTicket.jsx");
  const editor = read("src/components/tickets/SimpleHtmlEditor.jsx");
  const pending = read("src/components/tickets/PendingFilesBar.jsx");

  assert.match(glass, /rgba\(41,121,230,0\.22\)/);
  assert.match(glass, /rgba\(54,132,255,0\.12\)/);
  assert.match(glass, /rgba\(40, 112, 226, 0\.70\)/);
  assert.match(glass, /saturate: 1\.48/);
  assert.match(create, /rgba\(35,112,218,0\.16\)/);
  assert.match(editor, /rgba\(39,111,211,0\.12\)/);
  assert.match(pending, /rgba\(61,134,238,0\.34\)/);
  assert.doesNotMatch(editor, /148,163,184/);
  assert.doesNotMatch(pending, /148,163,184/);
});

import React, { useCallback, useRef, useState } from "react";
import Menu from "@mui/material/Menu";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import hljs from "highlight.js/lib/common";
import { CODE_LANGUAGES, getCodeLanguage, getCodeLanguageLabel } from "./codeLanguages.js";
import { Box, Button, ButtonGroup, Collapse, FormControl, IconButton, MenuItem, Paper, Popover, Select, Stack, TextField, Tooltip, Typography } from "@mui/material";
import FormatBoldIcon from "@mui/icons-material/FormatBold";
import FormatItalicIcon from "@mui/icons-material/FormatItalic";
import FormatUnderlinedIcon from "@mui/icons-material/FormatUnderlined";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import FormatListNumberedIcon from "@mui/icons-material/FormatListNumbered";
import CodeIcon from "@mui/icons-material/Code";
import LinkIcon from "@mui/icons-material/Link";
import FormatQuoteIcon from "@mui/icons-material/FormatQuote";
import FormatSizeIcon from "@mui/icons-material/FormatSize";
import FormatAlignLeftIcon from "@mui/icons-material/FormatAlignLeft";
import FormatAlignCenterIcon from "@mui/icons-material/FormatAlignCenter";
import FormatAlignRightIcon from "@mui/icons-material/FormatAlignRight";
import UndoIcon from "@mui/icons-material/Undo";
import RedoIcon from "@mui/icons-material/Redo";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

const INLINE_TAGS = {
  bold: ["STRONG", "B"],
  italic: ["EM", "I"],
  underline: ["U"],
};

const ALIGNMENT_CLASSES = {
  left: "ticket-align-left",
  center: "ticket-align-center",
  right: "ticket-align-right",
};

const ALIGNMENT_VALUES = Object.keys(ALIGNMENT_CLASSES);

function getBlockAlignment(block) {
  if (!block) return "left";
  const classEntry = ALIGNMENT_VALUES.find((align) =>
    block.classList?.contains(ALIGNMENT_CLASSES[align])
  );
  if (classEntry) return classEntry;

  const dataAlignment = block.getAttribute?.("data-ticket-align") || "";
  if (ALIGNMENT_VALUES.includes(dataAlignment)) return dataAlignment;

  const inlineStyle = block.style?.textAlign || "";
  return ALIGNMENT_VALUES.includes(inlineStyle) ? inlineStyle : "left";
}

function hasExplicitBlockAlignment(block) {
  if (!block) return false;
  if (ALIGNMENT_VALUES.some((align) => block.classList?.contains(ALIGNMENT_CLASSES[align]))) {
    return true;
  }
  if (ALIGNMENT_VALUES.includes(block.getAttribute?.("data-ticket-align") || "")) {
    return true;
  }
  return ALIGNMENT_VALUES.includes((block.style?.textAlign || "").trim().toLowerCase());
}

function setBlockAlignment(block, align) {
  if (!block || !ALIGNMENT_VALUES.includes(align)) return;
  Object.values(ALIGNMENT_CLASSES).forEach((className) => {
    block.classList?.remove(className);
  });
  block.classList?.add(ALIGNMENT_CLASSES[align]);
  block.setAttribute?.("data-ticket-align", align);
  block.style?.removeProperty("text-align");
}

function copyBlockAlignment(source, target) {
  if (!source || !target) return;
  const hasExplicitClass = ALIGNMENT_VALUES.some((align) =>
    source.classList?.contains(ALIGNMENT_CLASSES[align])
  );
  const hasInlineAlignment = Boolean(source.style?.textAlign);
  if (hasExplicitClass || hasInlineAlignment) {
    setBlockAlignment(target, getBlockAlignment(source));
  }
}

function copyBlockDirection(source, target) {
  if (!target) return;
  const direction = source?.getAttribute?.("dir");
  target.setAttribute("dir", direction === "ltr" || direction === "rtl" ? direction : "auto");
}

const EDITOR_BLOCK_SELECTOR = "p, div, li, blockquote, h1, h2, h3, h4";

function getSelectedEditorBlocks(editor, range) {
  if (!editor || !range) return [];

  const candidates = Array.from(editor.querySelectorAll(EDITOR_BLOCK_SELECTOR)).filter((node) => {
    try {
      if (range.collapsed) return false;
      const nodeRange = document.createRange();
      nodeRange.selectNodeContents(node);
      const endsBeforeSelection = nodeRange.compareBoundaryPoints(Range.END_TO_START, range) <= 0;
      const startsAfterSelection = nodeRange.compareBoundaryPoints(Range.START_TO_END, range) >= 0;
      return !endsBeforeSelection && !startsAfterSelection;
    } catch {
      return false;
    }
  });

  const selected = new Set(candidates);
  return candidates.filter((node) => {
    let ancestor = node.parentElement;
    while (ancestor && ancestor !== editor) {
      if (selected.has(ancestor)) return false;
      ancestor = ancestor.parentElement;
    }
    return true;
  });
}

function getEditorDirection(block) {
  const explicit = block?.getAttribute?.("dir");
  return explicit === "ltr" || explicit === "rtl" ? explicit : "auto";
}

function normalizeEditorDirection(editor) {
  if (!editor) return;
  editor.querySelectorAll?.(EDITOR_BLOCK_SELECTOR).forEach((block) => {
    if (!block.getAttribute("dir")) block.setAttribute("dir", "auto");
  });
}

/**
 * Compact ticket editor. Toolbar is optional; Enter always creates a new line.
 * Message submission is owned by the parent composer or form.
 */
export default function SimpleHtmlEditor({
  value = "",
  onChange,
  placeholder = "Message…",
  minHeight = 40,
  maxHeight = 192,
  disabled = false,
  compact = true,
  showToolbarToggle = true,
  defaultExpanded = false,
  unstyled = false,
  glass = false,
}) {
  const ref = useRef(null);
  const lastHtml = useRef(value || "");
  const savedRange = useRef(null);
  const pendingAlignmentRef = useRef("left");
  const currentAlignmentRef = useRef("left");
  const editingRef = useRef(false);
  const historyRef = useRef([value || ""]);
  const historyIndexRef = useRef(0);
  const historyRevisionFrameRef = useRef(null);
  const historyInputTimerRef = useRef(null);
  const [, setHistoryRevision] = useState(0);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    bullet: false,
    ordered: false,
    code: false,
    quote: false,
    block: "P",
    align: "left",
  });
  const [linkAnchor, setLinkAnchor] = useState(null);
  const [codeMenuAnchor, setCodeMenuAnchor] = useState(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [expanded, setExpanded] = useState(Boolean(defaultExpanded));

  React.useEffect(() => {
    const editor = ref.current;
    if (!editor) return;
    const incoming = typeof value === "string" ? value : "";
    if (incoming === lastHtml.current || editingRef.current) return;
    editor.innerHTML = incoming;
    normalizeEditorDirection(editor);
    editor.querySelectorAll("pre.editor-code-block").forEach((pre) => {
      const code = pre.querySelector("code");
      const language = getCodeLanguage(code);
      pre.setAttribute(
        "data-language-label",
        language ? getCodeLanguageLabel(language) : "Code"
      );
    });
    if (historyInputTimerRef.current != null) {
      window.clearTimeout(historyInputTimerRef.current);
      historyInputTimerRef.current = null;
    }
    lastHtml.current = incoming;
    historyRef.current = [incoming];
    historyIndexRef.current = 0;
    setHistoryRevision((v) => v + 1);
  }, [value]);

  const saveSelection = useCallback(() => {
    const editor = ref.current;
    const selection = window.getSelection?.();
    if (!editor || !selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) savedRange.current = range.cloneRange();
  }, []);

  const restoreSelection = useCallback(() => {
    const editor = ref.current;
    const selection = window.getSelection?.();
    const range = savedRange.current;
    if (!editor || !selection || !range || !editor.contains(range.commonAncestorContainer)) return false;
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }, []);

  const focusEditorSelection = useCallback(() => {
    const editor = ref.current;
    if (!editor) return false;

    editor.focus({ preventScroll: true });

    if (restoreSelection()) return true;

    const selection = window.getSelection?.();
    if (!selection) return false;

    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
    savedRange.current = range.cloneRange();
    return true;
  }, [restoreSelection]);

  const findInlineAncestor = useCallback((command) => {
    const editor = ref.current;
    const selection = window.getSelection?.();
    if (!editor || !selection?.rangeCount) return null;

    const tags = INLINE_TAGS[command] || [];
    let node = selection.anchorNode?.nodeType === Node.ELEMENT_NODE
      ? selection.anchorNode
      : selection.anchorNode?.parentElement;

    while (node && node !== editor) {
      if (tags.includes(node.tagName)) return node;
      node = node.parentElement;
    }
    return null;
  }, []);

  const toggleInlineFormat = (command) => {
    if (disabled || !ref.current || !INLINE_TAGS[command]) return;
    if (!focusEditorSelection()) return;

    const selection = window.getSelection?.();
    if (!selection?.rangeCount) return;

    const range = selection.getRangeAt(0);
    editingRef.current = true;

    if (range.collapsed) {
      const active = findInlineAncestor(command);
      const tagName = (INLINE_TAGS[command]?.[0] || "STRONG").toLowerCase();

      if (!active) {
        const mark = document.createElement(tagName);
        const marker = document.createTextNode("\u200B");
        mark.setAttribute("data-editor-typing-mark", command);
        mark.appendChild(marker);
        range.insertNode(mark);

        const caret = document.createRange();
        caret.setStart(marker, marker.length);
        caret.collapse(true);
        selection.removeAllRanges();
        selection.addRange(caret);
      } else {
        const parent = active.parentNode;
        if (parent) {
          const beforeRange = range.cloneRange();
          beforeRange.selectNodeContents(active);
          beforeRange.setEnd(range.startContainer, range.startOffset);

          const afterRange = range.cloneRange();
          afterRange.selectNodeContents(active);
          afterRange.setStart(range.startContainer, range.startOffset);

          const beforeFragment = beforeRange.cloneContents();
          const afterFragment = afterRange.cloneContents();
          const beforeVisible = (beforeFragment.textContent || "").replace(/\u200B/g, "");
          const afterVisible = (afterFragment.textContent || "").replace(/\u200B/g, "");
          const index = Array.prototype.indexOf.call(parent.childNodes, active);

          const boundary = document.createTextNode("\u200B");
          const beforeMark = active.cloneNode(false);
          beforeMark.removeAttribute("data-editor-typing-mark");

          const afterMark = active.cloneNode(false);
          afterMark.removeAttribute("data-editor-typing-mark");

          if (beforeVisible) beforeMark.appendChild(beforeFragment);
          if (afterVisible) afterMark.appendChild(afterFragment);

          active.remove();

          if (beforeVisible) {
            parent.insertBefore(beforeMark, parent.childNodes[index] || null);
            parent.insertBefore(boundary, beforeMark.nextSibling);
          } else {
            parent.insertBefore(boundary, parent.childNodes[index] || null);
          }

          if (afterVisible) {
            parent.insertBefore(afterMark, boundary.nextSibling);
          }

          const caret = document.createRange();
          caret.setStart(boundary, boundary.length);
          caret.collapse(true);
          selection.removeAllRanges();
          selection.addRange(caret);
        }
      }
    } else {
      try {
        document.execCommand(command, false, null);
      } catch {
        // noop
      }
    }

    saveSelection();
    editingRef.current = false;
    emit();
    updateActiveFormats();
  };

  const findBlock = useCallback(() => {
    const editor = ref.current;
    const selection = window.getSelection?.();
    if (!editor || !selection || !selection.rangeCount) return null;
    const node = selection.anchorNode;
    let block = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    while (block && block !== editor && !["P", "DIV", "PRE", "LI", "BLOCKQUOTE", "H1", "H2", "H3", "H4"].includes(block.tagName)) {
      block = block.parentElement;
    }
    if (block && block !== editor) return block;
    return null;
  }, []);

  const ensureBlock = useCallback(() => {
    const editor = ref.current;
    if (!editor) return null;

    const selection = window.getSelection?.();
    let block = selection?.rangeCount ? findBlock() : null;
    if (block && editor.contains(block)) return block;

    // Toolbar actions must also work when the editor has never received text
    // or when the browser left behind only an empty <br> after all text was deleted.
    const structuralBlock = editor.querySelector(EDITOR_BLOCK_SELECTOR);
    const hasVisualContent = Boolean(
      editor.textContent?.replace(/\u200B/g, "").trim() ||
      editor.querySelector("img, video, audio, iframe, table")
    );
    if (!hasVisualContent && !structuralBlock) {
      editor.replaceChildren();

      const wrapper = document.createElement("p");
      wrapper.setAttribute("dir", "auto");
      wrapper.innerHTML = "<br>";
      setBlockAlignment(wrapper, currentAlignmentRef.current);
      editor.appendChild(wrapper);

      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(wrapper);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      return wrapper;
    }

    const anchor = selection?.rangeCount ? selection.anchorNode : null;
    if (!anchor || !editor.contains(anchor)) return null;

    let target = anchor;
    while (target.parentNode && target.parentNode !== editor) target = target.parentNode;

    const wrapper = document.createElement("p");
    wrapper.setAttribute("dir", "auto");
    if (target === editor) {
      wrapper.innerHTML = "<br>";
      editor.appendChild(wrapper);
    } else {
      const parent = target.parentNode;
      if (!parent) return null;
      parent.replaceChild(wrapper, target);
      wrapper.appendChild(target);
    }

    if (pendingAlignmentRef.current !== "left") {
      setBlockAlignment(wrapper, pendingAlignmentRef.current);
      pendingAlignmentRef.current = "left";
    }

    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(wrapper);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    return wrapper;
  }, [findBlock]);

  const placeCaretAtEnd = useCallback((element) => {
    const selection = window.getSelection?.();
    if (!selection || !element) return;
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }, []);

  const placeCaretAtStart = useCallback((element) => {
    const selection = window.getSelection?.();
    if (!selection || !element) return;
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  }, []);

  const readHtml = useCallback(() => {
    if (!ref.current) return "";

    const clone = ref.current.cloneNode(true);
    clone.querySelectorAll?.("[data-editor-typing-mark]").forEach((node) => {
      const visible = (node.textContent || "").replace(/\u200B/g, "");
      if (!visible) {
        node.remove();
      } else {
        node.removeAttribute("data-editor-typing-mark");
      }
    });

    const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      node.nodeValue = node.nodeValue?.replace(/\u200B/g, "") || "";
      node = walker.nextNode();
    }

    return clone.innerHTML.replace(/^(?:<div><br><\/div>|<br>)$/i, "");
  }, []);

  const recordHistory = useCallback((html) => {
    if (historyInputTimerRef.current != null) {
      window.clearTimeout(historyInputTimerRef.current);
      historyInputTimerRef.current = null;
    }
    const history = historyRef.current;
    const index = historyIndexRef.current;
    if (history[index] === html) return;

    history.splice(index + 1);
    history.push(html);
    if (history.length > 100) history.shift();
    historyIndexRef.current = history.length - 1;

    if (historyRevisionFrameRef.current == null) {
      historyRevisionFrameRef.current = requestAnimationFrame(() => {
        historyRevisionFrameRef.current = null;
        setHistoryRevision((v) => v + 1);
      });
    }
  }, []);

  const scheduleHistory = useCallback(() => {
    if (!ref.current) return;
    if (historyInputTimerRef.current != null) {
      window.clearTimeout(historyInputTimerRef.current);
    }
    historyInputTimerRef.current = window.setTimeout(() => {
      historyInputTimerRef.current = null;
      recordHistory(readHtml());
    }, 350);
  }, [readHtml, recordHistory]);

  const commitHistory = useCallback(() => {
    if (historyInputTimerRef.current != null) {
      window.clearTimeout(historyInputTimerRef.current);
      historyInputTimerRef.current = null;
    }
    recordHistory(readHtml());
  }, [readHtml, recordHistory]);

  const emit = useCallback((record = true) => {
    if (!ref.current) return;
    const html = readHtml();
    lastHtml.current = html;
    onChange?.(html);
    if (record) recordHistory(html);
  }, [onChange, readHtml, recordHistory]);

  React.useEffect(() => () => {
    if (historyInputTimerRef.current != null) {
      window.clearTimeout(historyInputTimerRef.current);
    }
    if (historyRevisionFrameRef.current != null) {
      cancelAnimationFrame(historyRevisionFrameRef.current);
    }
  }, []);

  const updateActiveFormats = useCallback(() => {
    const editor = ref.current;
    const selection = window.getSelection?.();
    if (!editor || !selection || !selection.rangeCount || !editor.contains(selection.anchorNode)) return;

    const safeQueryState = (command) => {
      try { return document.queryCommandState(command); } catch { return false; }
    };

    const block = findBlock();
    const list = block?.tagName === "LI" ? block.parentElement : null;
    if (block) {
      // The active block is the source of truth. An unaligned block is
      // explicitly treated as left, never as "inherit the previous block".
      currentAlignmentRef.current = getBlockAlignment(block);
    }
    setActiveFormats({
      bold: Boolean(findInlineAncestor("bold")),
      italic: Boolean(findInlineAncestor("italic")),
      underline: Boolean(findInlineAncestor("underline")),
      bullet: safeQueryState("insertUnorderedList") || list?.tagName === "UL",
      ordered: safeQueryState("insertOrderedList") || list?.tagName === "OL",
      code: block?.tagName === "PRE",
      quote: block?.tagName === "BLOCKQUOTE",
      block: block?.tagName || "P",
      align: block ? getBlockAlignment(block) : pendingAlignmentRef.current,
      language: block?.tagName === "PRE"
        ? getCodeLanguage(block.querySelector?.("code"))
        : "",
    });
  }, [findBlock, findInlineAncestor]);

  React.useEffect(() => {
    let frame = null;
    const refresh = () => {
      if (frame != null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        updateActiveFormats();
      });
    };
    document.addEventListener("selectionchange", refresh);
    window.addEventListener("focus", refresh);
    refresh();
    return () => {
      document.removeEventListener("selectionchange", refresh);
      window.removeEventListener("focus", refresh);
      if (frame != null) cancelAnimationFrame(frame);
    };
  }, [updateActiveFormats]);

  const applyHistory = useCallback((index) => {
    const editor = ref.current;
    const history = historyRef.current;
    if (!editor || index < 0 || index >= history.length) return;

    const html = history[index];
    historyIndexRef.current = index;
    editingRef.current = true;
    editor.innerHTML = html;
    lastHtml.current = html;
    onChange?.(html);
    setHistoryRevision((v) => v + 1);
    placeCaretAtEnd(editor);
    requestAnimationFrame(() => {
      editingRef.current = false;
      updateActiveFormats();
    });
  }, [onChange, placeCaretAtEnd, updateActiveFormats]);

  const undo = useCallback(() => {
    const next = historyIndexRef.current - 1;
    if (next >= 0) applyHistory(next);
  }, [applyHistory]);

  const redo = useCallback(() => {
    const next = historyIndexRef.current + 1;
    if (next < historyRef.current.length) applyHistory(next);
  }, [applyHistory]);

  const applyAlignment = useCallback((align) => {
    if (disabled || !ref.current || !["left", "center", "right"].includes(align)) return;
    const editor = ref.current;
    if (!focusEditorSelection()) return;

    const selection = window.getSelection?.();
    if (!selection?.rangeCount || !editor.contains(selection.anchorNode)) return;

    let range = selection.getRangeAt(0);
    let blocks = [];

    if (range.collapsed) {
      const current = findBlock() || ensureBlock();
      if (current) {
        blocks = [current];
        range = selection.getRangeAt(0);
      }
    } else {
      blocks = getSelectedEditorBlocks(editor, range);

      if (!blocks.length) {
        const current = findBlock() || ensureBlock();
        if (current) blocks = [current];
      }
    }

    if (!blocks.length) {
      const visibleText = (editor.textContent || "").replace(/\u200B/g, "").trim();
      const hasVisualContent = Boolean(
        visibleText ||
        editor.querySelector("img, video, audio, iframe, table")
      );
      if (!hasVisualContent) {
        // Materialize an actual paragraph immediately. This makes the selected
        // alignment visible before the user types anything.
        const emptyBlock = ensureBlock();
        if (emptyBlock) {
          setBlockAlignment(emptyBlock, align);
          currentAlignmentRef.current = align;
          pendingAlignmentRef.current = "left";
          setActiveFormats((current) => ({ ...current, align }));
          placeCaretAtEnd(emptyBlock);
          saveSelection();
          editingRef.current = false;
          emit();
          updateActiveFormats();
        }
        return;
      }
      return;
    }

    pendingAlignmentRef.current = align;
    currentAlignmentRef.current = align;
    editingRef.current = true;
    blocks.forEach((block) => {
      setBlockAlignment(block, align);
    });
    saveSelection();
    editingRef.current = false;
    emit();
    updateActiveFormats();
  }, [disabled, emit, ensureBlock, findBlock, focusEditorSelection, placeCaretAtEnd, saveSelection, updateActiveFormats]);

  const applyBlockFormat = useCallback((tagName) => {
    if (disabled || !ref.current) return;
    if (!focusEditorSelection()) return;
    const block = findBlock() || ensureBlock();
    if (!block || block.tagName === "PRE" || block.tagName === "LI") return;

    const normalized = String(tagName || "P").toUpperCase();
    if (!["P", "H1", "H2", "H3", "H4"].includes(normalized)) return;
    if (block.tagName === normalized) return;

    editingRef.current = true;
    const next = document.createElement(normalized.toLowerCase());
    copyBlockAlignment(block, next);
    copyBlockDirection(block, next);
    next.innerHTML = block.innerHTML || "<br>";
    const parent = block.parentNode;
    if (!parent) return;
    parent.replaceChild(next, block);
    placeCaretAtEnd(next);
    saveSelection();
    editingRef.current = false;
    emit();
    updateActiveFormats();
  }, [disabled, emit, ensureBlock, findBlock, focusEditorSelection, placeCaretAtEnd, saveSelection, updateActiveFormats]);

  const readCodeText = useCallback((node) => {
    if (!node) return "";
    const clone = node.cloneNode(true);
    clone.querySelectorAll?.("br").forEach((br) => {
      br.replaceWith(document.createTextNode("\n"));
    });
    return clone.textContent || "";
  }, []);

  const createParagraphFromText = useCallback((text, alignmentSource = null) => {
    const paragraph = document.createElement("p");
    const normalized = String(text || "").replace(/\r\n?/g, "\n");
    const lines = normalized.split("\n");

    lines.forEach((line, index) => {
      if (index > 0) paragraph.appendChild(document.createElement("br"));
      if (line) paragraph.appendChild(document.createTextNode(line));
    });

    if (!normalized) paragraph.innerHTML = "<br>";
    copyBlockAlignment(alignmentSource, paragraph);
    copyBlockDirection(alignmentSource, paragraph);
    return paragraph;
  }, []);

  const convertCodeBlockToParagraph = useCallback((pre) => {
    const code = pre?.querySelector?.("code") || pre;
    const text = readCodeText(code);
    const paragraph = createParagraphFromText(text, pre);
    const parent = pre?.parentNode;
    if (parent) parent.replaceChild(paragraph, pre);
    return paragraph;
  }, [createParagraphFromText, readCodeText]);

  const splitCodeBlockAtCaret = useCallback((pre, range) => {
    const code = pre?.querySelector?.("code") || pre;
    const parent = pre?.parentNode;
    if (!pre || !code || !parent || !range) return null;

    const beforeRange = range.cloneRange();
    beforeRange.selectNodeContents(code);
    beforeRange.setEnd(range.startContainer, range.startOffset);

    const afterRange = range.cloneRange();
    afterRange.selectNodeContents(code);
    afterRange.setStart(range.startContainer, range.startOffset);

    const beforeText = readCodeText(beforeRange.cloneContents());
    const afterText = readCodeText(afterRange.cloneContents());

    if (!beforeText) {
      const paragraph = createParagraphFromText(afterText, pre);
      parent.replaceChild(paragraph, pre);
      return paragraph;
    }

    code.textContent = beforeText;
    const paragraph = createParagraphFromText(afterText, pre);
    parent.insertBefore(paragraph, pre.nextSibling);
    return paragraph;
  }, [createParagraphFromText, readCodeText]);

  const insertSoftBreak = useCallback((range, selection) => {
    if (!range || !selection) return;
    range.deleteContents();
    const br = document.createElement("br");
    range.insertNode(br);
    range.setStartAfter(br);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  }, []);

  const splitStandardBlockAtCaret = useCallback((block, range) => {
    const parent = block?.parentNode;
    if (!block || !parent || !range || !block.contains(range.startContainer)) return null;

    const tagName = ["P", "H1", "H2", "H3", "H4"].includes(block.tagName)
      ? block.tagName.toLowerCase()
      : "p";
    const beforeRange = range.cloneRange();
    beforeRange.selectNodeContents(block);
    beforeRange.setEnd(range.startContainer, range.startOffset);

    const afterRange = range.cloneRange();
    afterRange.selectNodeContents(block);
    afterRange.setStart(range.startContainer, range.startOffset);
    const afterFragment = afterRange.extractContents();

    const next = document.createElement(tagName);
    copyBlockAlignment(block, next);
    copyBlockDirection(block, next);

    if (afterFragment.childNodes.length) {
      next.appendChild(afterFragment);
    } else {
      next.innerHTML = "<br>";
    }

    // Keep the content before the caret in the original block. Empty blocks
    // use a real <br> so the caret remains visible and editable.
    const beforeFragment = beforeRange.cloneContents();
    block.replaceChildren();
    if (beforeFragment.childNodes.length) {
      block.appendChild(beforeFragment);
    } else {
      block.innerHTML = "<br>";
    }

    parent.insertBefore(next, block.nextSibling);
    return next;
  }, []);

  const splitQuoteAtCaret = useCallback((quote, range) => {
    const parent = quote?.parentNode;
    if (!quote || !parent || !range || !quote.contains(range.startContainer)) return null;

    const afterRange = range.cloneRange();
    afterRange.selectNodeContents(quote);
    afterRange.setStart(range.startContainer, range.startOffset);
    const afterFragment = afterRange.extractContents();

    const paragraph = document.createElement("p");
    paragraph.setAttribute("dir", getEditorDirection(quote));
    copyBlockAlignment(quote, paragraph);

    if (afterFragment.childNodes.length) {
      paragraph.appendChild(afterFragment);
    } else {
      paragraph.innerHTML = "<br>";
    }

    parent.insertBefore(paragraph, quote.nextSibling);
    return paragraph;
  }, []);

  const insertCodeNewline = useCallback((range, selection) => {
    insertSoftBreak(range, selection);
  }, [insertSoftBreak]);

  const highlightEditorCode = useCallback((code, language) => {
    if (!code) return;
    const text = readCodeText(code);
    const canHighlight = language && language !== "plaintext" && hljs.getLanguage(language);
    const selection = window.getSelection?.();
    let caretOffset = null;

    if (selection?.rangeCount && code.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      const caretRange = document.createRange();
      caretRange.selectNodeContents(code);
      caretRange.setEnd(range.startContainer, range.startOffset);
      caretOffset = caretRange.toString().length;
    }

    if (canHighlight) {
      code.innerHTML = hljs.highlight(text, { language }).value;
    } else {
      code.textContent = text;
    }

    if (caretOffset == null) return;
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    let remaining = caretOffset;
    let node = walker.nextNode();
    while (node) {
      if (remaining <= node.textContent.length) {
        const range = document.createRange();
        range.setStart(node, remaining);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      remaining -= node.textContent.length;
      node = walker.nextNode();
    }

    const range = document.createRange();
    range.selectNodeContents(code);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }, [readCodeText]);

  const applyCodeLanguage = useCallback((language) => {
    if (disabled || !ref.current) return;
    if (!focusEditorSelection()) return;
    const block = findBlock() || ensureBlock();
    if (!block) return;

    editingRef.current = true;
    let codeBlock = block;
    let code = block.querySelector?.("code");

    if (block.tagName !== "PRE") {
      const pre = document.createElement("pre");
      pre.className = "editor-code-block";
      pre.setAttribute("dir", getEditorDirection(block));
      copyBlockAlignment(block, pre);
      code = document.createElement("code");
      const text = block.innerText || block.textContent || "";
      code.textContent = text;
      if (!text) code.innerHTML = "<br>";
      pre.setAttribute("data-language-label", "Code");
      pre.appendChild(code);
      block.replaceWith(pre);
      codeBlock = pre;
    }

    code = code || codeBlock.querySelector("code");
    if (!code) {
      editingRef.current = false;
      return;
    }

    Array.from(code.classList)
      .filter((name) => name.startsWith("language-"))
      .forEach((name) => code.classList.remove(name));

    if (language) code.classList.add("language-" + language);
    codeBlock.setAttribute(
      "data-language-label",
      language ? getCodeLanguageLabel(language) : "Code"
    );
    highlightEditorCode(code, language);
    placeCaretAtEnd(code);
    saveSelection();
    editingRef.current = false;
    emit();
    updateActiveFormats();
    setCodeMenuAnchor(null);
  }, [
    disabled,
    emit,
    ensureBlock,
    findBlock,
    focusEditorSelection,
    highlightEditorCode,
    placeCaretAtEnd,
    saveSelection,
    updateActiveFormats,
  ]);

  const openCodeLanguageMenu = (event) => {
    if (disabled) return;
    saveSelection();
    setCodeMenuAnchor(event.currentTarget);
  };

  const setCodeLanguage = (language) => {
    applyCodeLanguage(language);
  };

  const toggleCode = () => {
    if (disabled || !ref.current) return;
    if (!focusEditorSelection()) return;
    const selection = window.getSelection?.();
    const block = findBlock() || ensureBlock();
    if (!selection || !block) return;

    editingRef.current = true;
    if (block.tagName === "PRE") {
      const paragraph = convertCodeBlockToParagraph(block);
      if (paragraph) placeCaretAtEnd(paragraph);
    } else {
      const pre = document.createElement("pre");
      pre.className = "editor-code-block";
      pre.setAttribute("dir", getEditorDirection(block));
      copyBlockAlignment(block, pre);
      const code = document.createElement("code");
      const text = block.innerText || block.textContent || "";
      code.textContent = text;
      if (!text) code.innerHTML = "<br>";
      pre.appendChild(code);
      block.replaceWith(pre);
      placeCaretAtEnd(code);
    }
    saveSelection();
    editingRef.current = false;
    emit();
    updateActiveFormats();
  };

  const toggleList = (ordered) => {
    if (disabled || !ref.current) return;
    if (!focusEditorSelection()) return;

    const editor = ref.current;
    const selection = window.getSelection?.();
    if (!selection?.rangeCount) return;

    const range = selection.getRangeAt(0);
    const anchorBlock = findBlock() || ensureBlock();
    if (!anchorBlock || anchorBlock.tagName === "PRE") return;

    const candidates = Array.from(
      editor.querySelectorAll(EDITOR_BLOCK_SELECTOR)
    ).filter((node) => {
      try {
        return range.collapsed
          ? node === anchorBlock
          : range.intersectsNode(node);
      } catch {
        return false;
      }
    });

    const selected = new Set(candidates);
    const blocks = candidates.filter((node) => {
      let ancestor = node.parentElement;
      while (ancestor && ancestor !== editor) {
        if (selected.has(ancestor)) return false;
        ancestor = ancestor.parentElement;
      }
      return true;
    });

    const targets = blocks.length ? blocks : [anchorBlock];
    const alignments = targets.map((block) => getBlockAlignment(block));
    const desiredListTag = ordered ? "OL" : "UL";

    editingRef.current = true;
    let applied = false;
    try {
      const command = ordered ? "insertOrderedList" : "insertUnorderedList";
      applied = Boolean(document.execCommand(command, false, null));
    } catch {
      applied = false;
    }

    if (!applied) {
      const block = targets[0];
      if (block.tagName === "LI" && block.parentElement?.tagName === desiredListTag) {
        const p = document.createElement("p");
        p.innerHTML = block.innerHTML || "<br>";
        copyBlockAlignment(block, p);
        const list = block.parentElement;
        const listParent = list?.parentNode;
        if (list && listParent) {
          if (block === list.firstElementChild) {
            list.before(p);
          } else {
            list.after(p);
          }
          block.remove();
          if (!list.children.length) {
            list.remove();
          }
          placeCaretAtEnd(p);
        }
      } else {
        const listElement = document.createElement(ordered ? "ol" : "ul");
        targets.forEach((block, index) => {
          const item = document.createElement("li");
          item.innerHTML = block.innerHTML || "<br>";
          setBlockAlignment(item, alignments[index] || "left");
          listElement.appendChild(item);
        });
        const first = targets[0];
        first.parentNode?.insertBefore(listElement, first);
        targets.forEach((block) => block.remove());
        placeCaretAtEnd(listElement.lastElementChild || listElement);
      }
    } else {
      const resultingItems = Array.from(editor.querySelectorAll("li"));
      if (targets.length === 1) {
        const current = findBlock();
        if (current?.tagName === "LI") {
          setBlockAlignment(current, alignments[0]);
        }
      } else if (resultingItems.length >= targets.length) {
        const recent = resultingItems.slice(-targets.length);
        recent.forEach((item, index) => setBlockAlignment(item, alignments[index] || "left"));
      }
    }

    saveSelection();
    editingRef.current = false;
    emit();
    updateActiveFormats();
  };

  const openLink = () => {
    if (disabled) return;
    saveSelection();
    const range = savedRange.current;
    const node = range?.startContainer?.nodeType === Node.ELEMENT_NODE ? range.startContainer : range?.startContainer?.parentElement;
    const anchor = node?.closest?.("a");
    setLinkUrl(anchor?.getAttribute("href") || "");
    setLinkText((range?.toString() || anchor?.textContent || "").trim());
    setLinkAnchor(document.activeElement);
  };

  const validLink = /^(?:https?:\/\/|mailto:|\/|#)/i.test(linkUrl.trim());
  const applyLink = () => {
    if (disabled || !validLink) return;
    ref.current?.focus();
    if (!restoreSelection()) return;
    editingRef.current = true;
    const range = savedRange.current;
    if (range && !range.collapsed) {
      try { document.execCommand("createLink", false, linkUrl.trim()); } catch { /* noop */ }
      const selection = window.getSelection?.();
      const node = selection?.anchorNode?.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection?.anchorNode?.parentElement;
      const anchor = node?.closest?.("a");
      if (anchor) { anchor.target = "_blank"; anchor.rel = "noopener noreferrer"; }
    } else if (range && linkText.trim()) {
      const a = document.createElement("a");
      a.href = linkUrl.trim(); a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = linkText.trim();
      range.insertNode(a);
      const caret = document.createRange(); caret.setStartAfter(a); caret.collapse(true);
      const selection = window.getSelection?.(); selection?.removeAllRanges(); selection?.addRange(caret);
    }
    setLinkAnchor(null); saveSelection(); editingRef.current = false; emit();
  };

  const removeLink = () => {
    if (disabled) return;
    ref.current?.focus();
    if (!restoreSelection()) return;
    editingRef.current = true;
    try { document.execCommand("unlink", false, null); } catch { /* noop */ }
    setLinkAnchor(null); saveSelection(); editingRef.current = false; emit();
  };

  const toggleQuote = () => {
    if (disabled || !ref.current) return;
    if (!focusEditorSelection()) return;

    const editor = ref.current;
    const selection = window.getSelection?.();
    if (!selection?.rangeCount) return;

    const range = selection.getRangeAt(0);
    const currentBlock = findBlock() || ensureBlock();
    if (!currentBlock || currentBlock.tagName === "PRE") return;

    let targets = range.collapsed
      ? [currentBlock]
      : getSelectedEditorBlocks(editor, range);

    if (!targets.length) targets = [currentBlock];

    editingRef.current = true;

    let firstResult = null;

    targets.forEach((block) => {
      if (block.tagName === "BLOCKQUOTE") {
        const paragraph = createParagraphFromText("", block);
        const fragment = document.createDocumentFragment();
        while (block.firstChild) fragment.appendChild(block.firstChild);
        if (fragment.childNodes.length) {
          paragraph.replaceChildren(fragment);
        }
        block.parentNode?.replaceChild(paragraph, block);
        if (!firstResult) firstResult = paragraph;
        return;
      }

      const quoteBlock = document.createElement("blockquote");
      quoteBlock.setAttribute("dir", getEditorDirection(block));
      copyBlockAlignment(block, quoteBlock);
      quoteBlock.innerHTML = block.innerHTML || "<br>";

      if (block.tagName === "LI") {
        block.replaceChildren(quoteBlock);
      } else {
        block.parentNode?.replaceChild(quoteBlock, block);
      }

      if (!firstResult) firstResult = quoteBlock;
    });

    placeCaretAtEnd(firstResult || currentBlock);
    saveSelection();
    editingRef.current = false;
    emit();
    updateActiveFormats();
  };

  const onKeyDown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    saveSelection();
    const mod = e.ctrlKey || e.metaKey;
    if (mod && ["b", "i", "u"].includes(e.key.toLowerCase())) {
      e.preventDefault();
      toggleInlineFormat({ b: "bold", i: "italic", u: "underline" }[e.key.toLowerCase()]);
      return;
    }
    if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); openLink(); return; }
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
    if (e.key !== "Enter") return;
    if (e.isComposing || e.keyCode === 229) return;
    const selection = window.getSelection?.();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const anchor = selection?.anchorNode?.nodeType === Node.ELEMENT_NODE
      ? selection.anchorNode
      : selection?.anchorNode?.parentElement;
    const rangeNode = range?.commonAncestorContainer?.nodeType === Node.ELEMENT_NODE
      ? range.commonAncestorContainer
      : range?.commonAncestorContainer?.parentElement;
    const pre = anchor?.closest?.("pre") || rangeNode?.closest?.("pre");
    const quote = anchor?.closest?.("blockquote") || rangeNode?.closest?.("blockquote");

    if (pre && selection?.rangeCount) {
      const range = selection.getRangeAt(0).cloneRange();
      if (range.collapsed && pre.contains(range.startContainer)) {
        e.preventDefault();
        editingRef.current = true;

        if (e.shiftKey) {
          insertCodeNewline(range, selection);
          saveSelection();
          editingRef.current = false;
          emit();
          return;
        }

        const paragraph = splitCodeBlockAtCaret(pre, range);
        if (paragraph) placeCaretAtStart(paragraph);

        saveSelection();
        editingRef.current = false;
        emit();
        updateActiveFormats();
        return;
      }
    }

    if (quote && selection?.rangeCount) {
      const quoteRange = selection.getRangeAt(0).cloneRange();
      if (quoteRange.collapsed && quote.contains(quoteRange.startContainer)) {
        e.preventDefault();
        editingRef.current = true;

        if (e.shiftKey) {
          insertSoftBreak(quoteRange, selection);
        } else {
          const paragraph = splitQuoteAtCaret(quote, quoteRange);
          if (paragraph) {
            placeCaretAtStart(paragraph);
            ref.current?.focus({ preventScroll: true });
            setActiveFormats((current) => ({
              ...current,
              quote: false,
              block: "P",
              align: getBlockAlignment(paragraph),
            }));
          }
        }

        saveSelection();
        editingRef.current = false;
        emit();
        updateActiveFormats();
        return;
      }
    }

    const li = anchor?.closest?.("li");
    if (li && !li.textContent.trim()) {
      e.preventDefault();
      const list = li.parentElement;
      const p = document.createElement("p"); p.innerHTML = "<br>";
      list.after(p); li.remove(); if (!list.children.length) list.remove();
      const caret = document.createRange(); caret.selectNodeContents(p); caret.collapse(false); selection.removeAllRanges(); selection.addRange(caret);
      saveSelection(); emit();
      return;
    }

    // Normal content blocks get an explicit next paragraph so the browser
    // cannot silently change the selected alignment when creating a new line.
    if (!e.shiftKey && selection?.rangeCount) {
      const range = selection.getRangeAt(0).cloneRange();
      const currentBlock = findBlock();
      if (
        range.collapsed &&
        currentBlock &&
        ["P", "H1", "H2", "H3", "H4"].includes(currentBlock.tagName) &&
        currentBlock.contains(range.startContainer)
      ) {
        e.preventDefault();
        editingRef.current = true;
        const next = splitStandardBlockAtCaret(currentBlock, range);
        if (next) placeCaretAtStart(next);
        saveSelection();
        editingRef.current = false;
        emit();
        updateActiveFormats();
        return;
      }
    }

    // Enter remains an editing command. Sending is owned by the parent
    // composer, so typing can never accidentally submit the surrounding form.
  };

  return (
    <Paper
      variant={unstyled ? undefined : "outlined"}
      elevation={0}
      data-ticket-editor-glass={glass ? "true" : undefined}
      sx={{
        opacity: disabled ? 0.6 : 1,
        flex: 1,
        minWidth: 0,
        border: unstyled || glass ? 0 : undefined,
        borderRadius: compact ? "10px" : "12px",
        background: glass && !unstyled
          ? "linear-gradient(145deg, rgba(255,255,255,0.12), rgba(110,150,210,0.055))"
          : unstyled ? "transparent" : "background.paper",
        backgroundImage: "none",
        backdropFilter: glass && !unstyled ? "blur(14px) saturate(155%)" : "none",
        WebkitBackdropFilter: glass && !unstyled ? "blur(14px) saturate(155%)" : "none",
        boxShadow: glass && !unstyled
          ? "inset 0 1px 0 rgba(255,255,255,0.12)"
          : "none",
        overflow: "hidden",
        "&:focus-within": unstyled || glass ? undefined : {
          borderColor: "primary.main",
          boxShadow: "0 0 0 2px rgba(47,102,255,0.08)",
        },
      }}
    >
      {showToolbarToggle && (
        <Box sx={{
          borderBottom: 1,
          borderColor: glass ? "rgba(148,163,184,0.16)" : "divider",
        }}>
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.75}
            sx={{
              px: 0.75,
              py: 0.35,
              bgcolor: glass ? "rgba(148,163,184,0.075)" : "action.hover",
              backgroundImage: glass ? "linear-gradient(120deg, rgba(255,255,255,0.06), transparent 70%)" : "none",
              minWidth: 0,
            }}
          >
            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                overflowX: "auto",
                overflowY: "hidden",
                WebkitOverflowScrolling: "touch",
                scrollbarWidth: "thin",
                overscrollBehaviorX: "contain",
              }}
            >
              <ButtonGroup size="small" variant="text" sx={{ minWidth: "max-content", flexWrap: "nowrap" }}>
                <Tooltip title="Bold"><span><IconButton type="button" size="small" aria-label="Bold" aria-pressed={activeFormats.bold} onPointerDown={saveSelection} onClick={() => toggleInlineFormat("bold")} disabled={disabled} sx={{ bgcolor: activeFormats.bold ? "action.selected" : undefined, color: activeFormats.bold ? "primary.main" : undefined }}><FormatBoldIcon fontSize="small" /></IconButton></span></Tooltip>
                <Tooltip title="Italic"><span><IconButton type="button" size="small" aria-label="Italic" aria-pressed={activeFormats.italic} onPointerDown={saveSelection} onClick={() => toggleInlineFormat("italic")} disabled={disabled} sx={{ bgcolor: activeFormats.italic ? "action.selected" : undefined, color: activeFormats.italic ? "primary.main" : undefined }}><FormatItalicIcon fontSize="small" /></IconButton></span></Tooltip>
                <Tooltip title="Underline"><span><IconButton type="button" size="small" aria-label="Underline" aria-pressed={activeFormats.underline} onPointerDown={saveSelection} onClick={() => toggleInlineFormat("underline")} disabled={disabled} sx={{ bgcolor: activeFormats.underline ? "action.selected" : undefined, color: activeFormats.underline ? "primary.main" : undefined }}><FormatUnderlinedIcon fontSize="small" /></IconButton></span></Tooltip>
                <Tooltip title="Bullets"><span><IconButton type="button" size="small" aria-label="Bulleted list" aria-pressed={activeFormats.bullet} onPointerDown={saveSelection} onClick={() => toggleList(false)} disabled={disabled} sx={{ bgcolor: activeFormats.bullet ? "action.selected" : undefined, color: activeFormats.bullet ? "primary.main" : undefined }}><FormatListBulletedIcon fontSize="small" /></IconButton></span></Tooltip>
                <Tooltip title="Numbered"><span><IconButton type="button" size="small" aria-label="Numbered list" aria-pressed={activeFormats.ordered} onPointerDown={saveSelection} onClick={() => toggleList(true)} disabled={disabled} sx={{ bgcolor: activeFormats.ordered ? "action.selected" : undefined, color: activeFormats.ordered ? "primary.main" : undefined }}><FormatListNumberedIcon fontSize="small" /></IconButton></span></Tooltip>
              </ButtonGroup>
            </Box>
            <Button
              type="button"
              size="small"
              onClick={() => setExpanded((current) => !current)}
              aria-expanded={expanded}
              endIcon={expanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
              sx={{ flexShrink: 0, textTransform: "none", fontWeight: 750, borderRadius: 1.5, minWidth: "auto", px: 1 }}
            >
              {expanded ? "Less" : "More"}
            </Button>
          </Stack>
          <Collapse in={expanded}>
            <Box
              sx={{
                px: 0.5,
                py: 0.35,
                bgcolor: glass ? "rgba(148,163,184,0.045)" : "background.paper",
                backgroundImage: glass ? "linear-gradient(120deg, rgba(255,255,255,0.045), transparent 72%)" : "none",
                overflowX: "auto",
                overflowY: "hidden",
                WebkitOverflowScrolling: "touch",
                scrollbarWidth: "thin",
                overscrollBehaviorX: "contain",
              }}
            >
              <ButtonGroup size="small" variant="text" sx={{ minWidth: "max-content", flexWrap: "nowrap" }}>
              <Box sx={{ display: "inline-flex", alignItems: "center", mx: 0.25 }}>
                <Button
type="button"
                  size="small"
                  aria-label="Code block"
                  aria-pressed={activeFormats.code}
                  startIcon={<CodeIcon fontSize="small" />}
                  onPointerDown={saveSelection}
                  onClick={toggleCode}
                  disabled={disabled}
                  sx={{
                    minWidth: 0,
                    px: 1,
                    height: 30,
                    textTransform: "none",
                    fontSize: 12,
                    fontWeight: 700,
                    bgcolor: activeFormats.code ? "action.selected" : undefined,
                    color: activeFormats.code ? "primary.main" : undefined,
                  }}
                >
                  Code
                </Button>
                <IconButton
                  size="small"
                  aria-label="Choose code language"
                  aria-haspopup="menu"
                  aria-expanded={Boolean(codeMenuAnchor)}
                  onPointerDown={saveSelection}
                  onClick={openCodeLanguageMenu}
                  disabled={disabled}
                  sx={{
                    width: 24,
                    height: 30,
                    borderRadius: "0 7px 7px 0",
                    bgcolor: activeFormats.code ? "action.selected" : undefined,
                    color: activeFormats.code ? "primary.main" : undefined,
                  }}
                >
                  <ArrowDropDownIcon fontSize="small" />
                </IconButton>
              </Box>
              <Tooltip title="Quote"><span><IconButton type="button" size="small" aria-label="Quote" aria-pressed={activeFormats.quote} onPointerDown={saveSelection} onClick={toggleQuote} disabled={disabled} sx={{ bgcolor: activeFormats.quote ? "action.selected" : undefined, color: activeFormats.quote ? "primary.main" : undefined }}><FormatQuoteIcon fontSize="small" /></IconButton></span></Tooltip>
              <Tooltip title="Link"><span><IconButton type="button" size="small" aria-label="Link" onPointerDown={saveSelection} onClick={openLink} disabled={disabled}><LinkIcon fontSize="small" /></IconButton></span></Tooltip>
              <Tooltip title="Align left"><span><IconButton type="button" size="small" aria-label="Align left" aria-pressed={activeFormats.align === "left"} onPointerDown={saveSelection} onClick={() => applyAlignment("left")} disabled={disabled} sx={{ bgcolor: activeFormats.align === "left" ? "action.selected" : undefined, color: activeFormats.align === "left" ? "primary.main" : undefined }}><FormatAlignLeftIcon fontSize="small" /></IconButton></span></Tooltip>
              <Tooltip title="Align center"><span><IconButton type="button" size="small" aria-label="Align center" aria-pressed={activeFormats.align === "center"} onPointerDown={saveSelection} onClick={() => applyAlignment("center")} disabled={disabled} sx={{ bgcolor: activeFormats.align === "center" ? "action.selected" : undefined, color: activeFormats.align === "center" ? "primary.main" : undefined }}><FormatAlignCenterIcon fontSize="small" /></IconButton></span></Tooltip>
              <Tooltip title="Align right"><span><IconButton type="button" size="small" aria-label="Align right" aria-pressed={activeFormats.align === "right"} onPointerDown={saveSelection} onClick={() => applyAlignment("right")} disabled={disabled} sx={{ bgcolor: activeFormats.align === "right" ? "action.selected" : undefined, color: activeFormats.align === "right" ? "primary.main" : undefined }}><FormatAlignRightIcon fontSize="small" /></IconButton></span></Tooltip>
              <FormControl size="small" sx={{ minWidth: 112, mx: 0.25 }}>
                <Select
                  aria-label="Block style"
                  value={["P", "H1", "H2", "H3", "H4"].includes(activeFormats.block) ? activeFormats.block : "P"}
                  onChange={(e) => applyBlockFormat(e.target.value)}
                  onPointerDown={saveSelection}
                  IconComponent={FormatSizeIcon}
                  sx={{ height: 30, minWidth: { xs: 96, sm: 112 }, fontSize: 12, fontWeight: 700 }}
                  disabled={disabled}
                >
                  <MenuItem value="P">Paragraph</MenuItem>
                  <MenuItem value="H1">Heading 1</MenuItem>
                  <MenuItem value="H2">Heading 2</MenuItem>
                  <MenuItem value="H3">Heading 3</MenuItem>
                  <MenuItem value="H4">Heading 4</MenuItem>
                </Select>
              </FormControl>
              <Tooltip title="Undo"><span><IconButton type="button" size="small" aria-label="Undo" onPointerDown={saveSelection} onClick={undo} disabled={disabled || historyIndexRef.current <= 0} sx={{ opacity: historyIndexRef.current <= 0 ? 0.45 : 1 }}><UndoIcon fontSize="small" /></IconButton></span></Tooltip>
              <Tooltip title="Redo"><span><IconButton type="button" size="small" aria-label="Redo" onPointerDown={saveSelection} onClick={redo} disabled={disabled || historyIndexRef.current >= historyRef.current.length - 1} sx={{ opacity: historyIndexRef.current >= historyRef.current.length - 1 ? 0.45 : 1 }}><RedoIcon fontSize="small" /></IconButton></span></Tooltip>

              </ButtonGroup>
            </Box>
          </Collapse>
        </Box>
      )}

      <Menu
        anchorEl={codeMenuAnchor}
        open={Boolean(codeMenuAnchor)}
        onClose={() => setCodeMenuAnchor(null)}
        MenuListProps={{ dense: true }}
        slotProps={{ paper: { sx: { minWidth: 190, maxHeight: 420 } } }}
      >
        {CODE_LANGUAGES.map((language) => (
          <MenuItem
            key={language.value || "auto"}
            selected={activeFormats.language === language.value}
            onClick={() => setCodeLanguage(language.value)}
          >
            {language.label}
          </MenuItem>
        ))}
      </Menu>

      <Box sx={{ display: "flex", alignItems: "flex-end" }}>
        <Box
          ref={ref}
          contentEditable={!disabled}
          role="textbox"
          aria-multiline="true"
          aria-label={placeholder}
          dir="auto"
          suppressContentEditableWarning
          onInput={() => {
            editingRef.current = true;

            // Preserve the user's explicit alignment even if contentEditable
            // creates or mutates a text node without carrying the block class.
            const block = findBlock() || ensureBlock();
            if (block) {
              if (hasExplicitBlockAlignment(block)) {
                currentAlignmentRef.current = getBlockAlignment(block);
              } else {
                setBlockAlignment(block, currentAlignmentRef.current);
              }
            }

            pendingAlignmentRef.current = "left";
            emit(false);
            scheduleHistory();
            saveSelection();
            requestAnimationFrame(() => {
              editingRef.current = false;
              updateActiveFormats();
            });
          }}
          onFocus={saveSelection}
          onBlur={() => { saveSelection(); commitHistory(); emit(false); }}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          onKeyDown={onKeyDown}
          onPaste={(e) => { const text = e.clipboardData?.getData("text/plain"); if (text == null) return; e.preventDefault(); const selection = window.getSelection?.(); if (!selection?.rangeCount) return; const range = selection.getRangeAt(0); range.deleteContents(); const parts = text.replace(/\r\n?/g, "\n").split("\n"); parts.forEach((part, i) => { if (i) range.insertNode(document.createElement("br")); if (part) range.insertNode(document.createTextNode(part)); range.collapse(false); }); saveSelection(); emit(); }}
          data-placeholder={placeholder}
          sx={{
            flex: 1,
            minHeight: expanded ? Math.max(minHeight, 72) : minHeight,
            maxHeight: expanded ? Math.max(maxHeight, 220) : maxHeight,
            overflow: "auto",
            px: 1.5,
            py: compact ? 1 : 1.25,
            outline: "none",
            overflowWrap: "anywhere",
            wordBreak: "break-word",
            fontSize: "14px",
            lineHeight: 1.45,
            textAlign: "left",
            "& p, & li, & blockquote": { fontSize: "14px" },
            "&:empty:before": {
              content: "attr(data-placeholder)",
              color: "text.disabled",
            },
            "& p": { m: 0 },
            "& .ticket-align-left": { textAlign: "left !important" },
            "& .ticket-align-center": { textAlign: "center !important" },
            "& .ticket-align-right": { textAlign: "right !important" },
            '& [dir="rtl"]': { direction: "rtl", unicodeBidi: "plaintext" },
            '& [dir="ltr"]': { direction: "ltr", unicodeBidi: "plaintext" },
            '& [dir="auto"]': { unicodeBidi: "plaintext" },
            "& pre.editor-code-block": {
              m: "0.65rem 0",
              p: 0,
              borderRadius: 0.75,
              overflow: "auto",
              bgcolor: "#0b1220",
              border: "1px solid",
              borderColor: "rgba(120,140,170,0.22)",
              whiteSpace: "pre",
            },
            "& pre.editor-code-block.ticket-align-left": { textAlign: "left !important" },
            "& pre.editor-code-block.ticket-align-center": { textAlign: "center !important" },
            "& pre.editor-code-block.ticket-align-right": { textAlign: "right !important" },
            "& pre.editor-code-block::before": {
              content: "attr(data-language-label)",
              display: "block",
              px: 1,
              py: 0.45,
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "0.12em",
              color: "rgba(255,255,255,0.48)",
              bgcolor: "rgba(255,255,255,0.045)",
              borderBottom: "1px solid rgba(255,255,255,0.08)",
            },
            "& pre.editor-code-block > code": {
              display: "block",
              p: 1.25,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              fontSize: 12.5,
              lineHeight: 1.6,
              color: "rgba(255,255,255,0.9)",
              whiteSpace: "pre",
              "& .hljs-comment, & .hljs-quote": { opacity: 0.65 },
              "& .hljs-keyword, & .hljs-selector-tag, & .hljs-literal": { fontWeight: 700 },
              "& .hljs-string, & .hljs-attr, & .hljs-title": { fontWeight: 600 },
            },
            "& ul, & ol": { pl: 2.25, my: 0.4 },
            "& blockquote": {
              m: "0.65rem 0",
              pl: 1.5,
              pr: 1,
              py: 0.8,
              borderLeft: "3px solid",
              borderColor: "primary.main",
              borderRadius: "0 8px 8px 0",
              bgcolor: "action.hover",
              color: "text.secondary",
              fontStyle: "italic",
              position: "relative",
            },
            "& blockquote::before": {
              content: '"“"',
              position: "absolute",
              left: 6,
              top: -4,
              fontSize: 28,
              fontWeight: 800,
              lineHeight: 1,
              color: "primary.main",
              opacity: 0.65,
            },
            "& a": { color: "primary.main" },
          }}
        />

      </Box>

      <Popover
        open={Boolean(linkAnchor)}
        anchorEl={linkAnchor}
        onClose={() => setLinkAnchor(null)}
        slotProps={{ paper: { sx: { p: 1.5, width: { xs: 300, sm: 360 }, maxWidth: "calc(100vw - 24px)" } } }}
      >
        <Stack spacing={1}>
          <Typography variant="subtitle2" fontWeight={800}>Insert link</Typography>
          <TextField size="small" autoFocus label="URL" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} error={Boolean(linkUrl) && !validLink} helperText="HTTP(S), mailto, or internal link" />
          <TextField size="small" label="Text" value={linkText} onChange={(e) => setLinkText(e.target.value)} />
          <Stack direction="row" justifyContent="space-between" spacing={1}>
            <Button size="small" color="error" onClick={removeLink} disabled={!linkUrl.trim()}>Remove</Button>
            <Stack direction="row" spacing={0.5}>
              <Button size="small" onClick={() => setLinkAnchor(null)}>Cancel</Button>
              <Button size="small" variant="contained" onClick={applyLink} disabled={!validLink}>Apply</Button>
            </Stack>
          </Stack>
        </Stack>
      </Popover>
    </Paper>
  );
}

export function htmlToPlain(html) {
  if (html == null || html === "") return "";
  // Guard against objects (avoids innerHTML becoming "[object Object]")
  let s = html;
  if (typeof html !== "string") {
    if (typeof html === "object") {
      s =
        (typeof html.html === "string" && html.html) ||
        (typeof html.body === "string" && html.body) ||
        (typeof html.text === "string" && html.text) ||
        (typeof html.content === "string" && html.content) ||
        "";
    } else {
      s = String(html);
    }
  }
  if (!s) return "";
  const d = document.createElement("div");
  d.innerHTML = s;
  return (d.textContent || d.innerText || "").trim();
}

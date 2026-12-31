import React, { useCallback, useEffect, useRef } from "react";
import { Box, IconButton, Stack, Tooltip, alpha } from "@mui/material";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import SendIcon from "@mui/icons-material/Send";
import SimpleHtmlEditor, { htmlToPlain } from "./SimpleHtmlEditor";
import PendingFilesBar from "./PendingFilesBar";

/**
 * Messenger-style composer:
 * [attach] [ text input …………… ] [send]
 * Enter = new line · send via button only
 */
export default function ChatComposer({
  value,
  onChange,
  files = [],
  onFilesChange,
  onSend,
  sending = false,
  disabled = false,
  placeholder = "Message…",
}) {
  const valueRef = useRef(value);
  const filesRef = useRef(files);
  const changeFrameRef = useRef(null);
  const pendingValueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
    pendingValueRef.current = value;
  }, [value]);
  useEffect(() => { filesRef.current = files; }, [files]);
  useEffect(() => () => {
    if (changeFrameRef.current != null) cancelAnimationFrame(changeFrameRef.current);
  }, []);

  const scheduleChange = useCallback((nextValue) => {
    valueRef.current = nextValue;
    pendingValueRef.current = nextValue;
    if (changeFrameRef.current != null) return;
    changeFrameRef.current = requestAnimationFrame(() => {
      changeFrameRef.current = null;
      onChange?.(pendingValueRef.current);
    });
  }, [onChange]);

  const canSend = !sending && !disabled && (htmlToPlain(value) || files.length > 0);

  const onPick = (e) => {
    const picked = Array.from(e.target.files || []);
    onFilesChange?.([...(files || []), ...picked].slice(0, 5));
    e.target.value = "";
  };

  const handleSend = useCallback((htmlArg) => {
    if (sending || disabled) return;
    // onClick passes a React synthetic event — only treat real strings as HTML body
    const html = typeof htmlArg === "string" ? htmlArg : valueRef.current;
    const fl = filesRef.current || [];
    if (!htmlToPlain(html) && !fl.length) return;
    onSend?.(html);
  }, [sending, disabled, onSend]);

  return (
    <Box
      data-ticket-composer="true"
      sx={{
        minWidth: 0,
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        backgroundClip: "padding-box",
        border: 1,
        borderColor: (theme) => alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.13 : 0.12),
        borderRadius: "15px",
        background: (theme) => theme.palette.mode === "dark"
          ? "linear-gradient(135deg, rgba(255,255,255,0.075), rgba(32,52,82,0.4))"
          : "linear-gradient(135deg, rgba(255,255,255,0.52), rgba(222,237,255,0.38))",
        backdropFilter: "blur(18px) saturate(160%)",
        WebkitBackdropFilter: "blur(18px) saturate(160%)",
        transition: "border-color 160ms ease, background 160ms ease",
        "&:focus-within": {
          borderColor: (theme) => alpha(theme.palette.primary.main, 0.48),
          boxShadow: (theme) => `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.32)}, inset 0 1px 0 rgba(255,255,255,0.12)`,
        },
        boxShadow: (theme) => theme.palette.mode === "dark"
          ? "inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.12)"
          : "inset 0 1px 0 rgba(255,255,255,0.62), inset 0 -1px 0 rgba(36,66,110,0.045)",
        px: { xs: 0.75, sm: 1 },
        py: { xs: 0.6, sm: 0.8 },
      }}
    >
      <PendingFilesBar
        glass
        files={files}
        onRemove={(i) => onFilesChange?.((files || []).filter((_, idx) => idx !== i))}
        onClear={() => onFilesChange?.([])}
      />
      <Stack direction="row" alignItems="center" gap={0.75}>
        <Tooltip title="Attach">
          <IconButton component="label" disabled={disabled || sending} size="medium" sx={{ width: 40, height: 40, flexShrink: 0 }}>
            <AttachFileIcon />
            <input
              hidden
              type="file"
              multiple
              accept="image/*,audio/*,video/*,.pdf,.zip,.txt,.doc,.docx,.xls,.xlsx"
              onChange={onPick}
            />
          </IconButton>
        </Tooltip>

        <SimpleHtmlEditor
          value={value}
          onChange={scheduleChange}
          placeholder={placeholder}
          minHeight={42}
          maxHeight={148}
          disabled={disabled || sending}
          compact
          unstyled
          glass
          showToolbarToggle
        />

        <Tooltip title="Send">
          <span>
            <IconButton
              color="primary"
              disabled={!canSend}
              onClick={handleSend}
              size="medium"
              sx={{
                width: 40,
                height: 40,
                flexShrink: 0,
                bgcolor: canSend ? "primary.main" : undefined,
                color: canSend ? "primary.contrastText" : undefined,
                "&:hover": { bgcolor: canSend ? "primary.dark" : undefined },
              }}
            >
              <SendIcon />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    </Box>
  );
}

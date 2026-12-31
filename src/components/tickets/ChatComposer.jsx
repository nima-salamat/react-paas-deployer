import React, { useCallback, useEffect, useRef } from "react";
import { Box, IconButton, Stack, Tooltip } from "@mui/material";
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
      data-dashboard-surface="ticket-composer"
      sx={{
        minWidth: 0,
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        backgroundClip: "padding-box",
        border: 1,
        borderColor: "divider",
        borderRadius: "18px",
        bgcolor: "background.paper",
        backgroundImage: "none",
        backdropFilter: "blur(var(--dashboard-card-blur, 14px)) saturate(145%)",
        WebkitBackdropFilter: "blur(var(--dashboard-card-blur, 14px)) saturate(145%)",
        transition: "border-color 150ms ease, box-shadow 150ms ease",
        "&:focus-within": {
          borderColor: "primary.main",
          boxShadow: (theme) => `0 0 0 3px ${theme.palette.mode === "dark" ? "rgba(138,180,255,0.16)" : "rgba(47,102,255,0.12)"}`,
        },
        boxShadow: (theme) => theme.palette.mode === "dark"
          ? "0 3px 10px rgba(0,0,0,.16)"
          : "0 3px 10px rgba(15,23,42,.04)",
        px: { xs: 0.75, sm: 1 },
        py: { xs: 0.6, sm: 0.8 },
      }}
    >
      <PendingFilesBar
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

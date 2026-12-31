import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Popover,
  Select,
  Slider,
  Stack,
  Switch,
  TextField,
  Typography,
  alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import DeleteIcon from "@mui/icons-material/Delete";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import LockIcon from "@mui/icons-material/Lock";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import PersonIcon from "@mui/icons-material/Person";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import DevicesRoundedIcon from "@mui/icons-material/DevicesRounded";
import StarIcon from "@mui/icons-material/Star";
import BrokenImageIcon from "@mui/icons-material/BrokenImage";
import InsertEmoticonIcon from "@mui/icons-material/InsertEmoticon";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import RotateRightIcon from "@mui/icons-material/RotateRight";
import OpenWithIcon from "@mui/icons-material/OpenWith";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import ReactAvatarEditor from "react-avatar-editor";
import { format, parseISO } from "date-fns";
import { useLocation, useNavigate } from "react-router-dom";
import apiRequest from "../customHooks/apiRequest";
import { useProfiles, resolveProfileImageUrl } from "./profileContext";
import DashboardAppearanceSettings from "../dashboard/DashboardAppearanceSettings.jsx";
const API_BASE = `https://${import.meta.env.VITE_API_BASE}/users/`;

const PROFILE_SECTION_IDS = [
  "profile-account",
  "profile-interface",
  "profile-photos",
  "profile-security",
  "profile-sessions",
];

const EDITOR_SIZE_DESKTOP = 360;
const EDITOR_SIZE_MOBILE = 280;

const COLOR_CHOICES = [
  { value: 0, label: "Default" },
  { value: 1, label: "Red" },
  { value: 2, label: "Blue" },
  { value: 3, label: "Green" },
  { value: 4, label: "Yellow" },
  { value: 5, label: "Purple" },
  { value: 6, label: "Orange" },
  { value: 7, label: "Pink" },
  { value: 8, label: "Teal" },
  { value: 9, label: "Indigo" },
  { value: 10, label: "Gray" },
  { value: 11, label: "Black" },
  { value: 12, label: "White" },
];

const THEME_CHOICES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const PRESET_EMOJIS = [
  "😀", "😂", "😍", "😎", "🤩", "👑",
  "💡", "🔥", "❤️", "⭐", "🚀", "🍕",
  "🎉", "🏆", "💎", "✨", "🎵", "💬",
];

function getProfileId(profile) {
  if (!profile) return null;
  return profile.id ?? profile.pk ?? profile.uuid ?? profile.user_id ?? null;
}

function friendlyErr(err, fallback = "Something went wrong.") {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data === "string") return data;
  if (typeof data.message === "string") return data.message.replace(/^(error|success)::/, "");
  if (data.errors) {
    if (typeof data.errors === "string") return data.errors;
    try {
      const parts = Object.entries(data.errors).flatMap(([k, v]) =>
        Array.isArray(v) ? v.map((x) => `${k}: ${x}`) : [`${k}: ${v}`]
      );
      if (parts.length) return parts.join(" · ");
    } catch {
      /* ignore malformed error payloads */
    }
  }
  if (data.detail) return String(data.detail);
  return fallback;
}

function revokeUrl(url) {
  if (typeof url !== "string" || !url.startsWith("blob:")) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    /* ignore */
  }
}

function isImageFile(file) {
  if (!file) return false;
  if (file.type?.startsWith("image/")) return true;
  return /\.(jpe?g|png|gif|webp|bmp|heic|heif|avif)$/i.test(file.name || "");
}

import DashboardNavbar from "../dashboard/DashboardNavbar.jsx";
import CursorPreferencePicker from "../layout/CursorPreferencePicker.jsx";
import SessionManager from "../security/SessionManager.jsx";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

// --- DND-Kit Imports ---
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

// ─── Sortable Photo — whole card is draggable; click still opens preview ───

const SortablePhoto = ({ id, profile, index, handleDeleteProfile, onPreview }) => {
  const { t } = useLocale();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  // Track whether a drag actually started so click doesn't fire after drag
  const didDragRef = useRef(false);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.55 : 1,
  };

  const src = resolveProfileImageUrl(profile);

  useEffect(() => {
    if (isDragging) didDragRef.current = true;
  }, [isDragging]);

  const handlePreviewClick = (e) => {
    e.stopPropagation();
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if (src) onPreview(src);
  };

  // Merge with dnd-kit listeners — never replace onPointerDown or drag breaks
  const mergedListeners = listeners
    ? {
        ...listeners,
        onPointerDown: (e) => {
          didDragRef.current = false;
          listeners.onPointerDown?.(e);
        },
      }
    : undefined;

  return (
    <Paper
      ref={setNodeRef}
      style={style}
      elevation={isDragging ? 10 : 0}
      {...attributes}
      {...mergedListeners}
      sx={{
        p: 1.25,
        borderRadius: "14px",
        border: "1px solid",
        borderColor: isDragging
          ? "primary.main"
          : index === 0
          ? "primary.main"
          : "divider",
        position: "relative",
        width: 132,
        cursor: isDragging ? "grabbing" : "grab",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        transition: "box-shadow 0.15s, border-color 0.15s, opacity 0.15s",
        "&:hover": {
          boxShadow: isDragging ? undefined : 3,
        },
      }}
    >
      {/* Number Badge */}
      <Box
        sx={{
          position: "absolute",
          top: 6,
          left: 6,
          width: 24,
          height: 24,
          bgcolor: index === 0 ? "primary.main" : "grey.800",
          color: "white",
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 12,
          fontWeight: "bold",
          boxShadow: 2,
          zIndex: 3,
          pointerEvents: "none",
        }}
      >
        {index + 1}
      </Box>

      {/* Primary Tag */}
      {index === 0 && (
        <Chip
          icon={<StarIcon sx={{ fontSize: 14 }} />}
          label={t("Primary")}
          size="small"
          color="primary"
          sx={{
            position: "absolute",
            top: -10,
            left: "50%",
            transform: "translateX(-50%)",
            height: 20,
            fontSize: 10,
            fontWeight: 800,
            zIndex: 3,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Delete — stop drag from starting on this control */}
      <IconButton
        color="error"
        size="small"
        sx={{
          position: "absolute",
          top: 4,
          right: 4,
          bgcolor: alpha("#000", 0.4),
          color: "#fff",
          "&:hover": { bgcolor: "error.main" },
          zIndex: 3,
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          handleDeleteProfile(getProfileId(profile));
        }}
      >
        <DeleteIcon fontSize="small" />
      </IconButton>

      {/* Photo — click opens preview; drag reorders */}
      <Box
        onClick={handlePreviewClick}
        sx={{
          cursor: isDragging ? "grabbing" : "grab",
          borderRadius: "9px",
          overflow: "hidden",
          mt: 1.5,
          position: "relative",
          "&:hover": { opacity: 0.92 },
        }}
      >
        <Avatar
          src={src || undefined}
          alt={`${t("Photo")} ${index + 1}`}
          sx={{
            width: 108,
            height: 108,
            mx: "auto",
            borderRadius: "9px",
            pointerEvents: "none",
            bgcolor: "action.hover",
          }}
          variant="rounded"
          draggable={false}
        >
          {/* Fallback shown when src is missing or fails to load (404).
              The user might have a stale URL cached from a deleted photo. */}
          <BrokenImageIcon sx={{ fontSize: 36, color: "text.disabled" }} />
        </Avatar>
      </Box>
    </Paper>
  );
};

// ─── Profile page ──────────────────────────────────────────────────────────

const Profile = ({ embedded = false }) => {
  const { t } = useLocale();
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isV1DashboardProfile = location.pathname.startsWith("/dashboard/v1/profile");
  // Desktop only for OS file drag-and-drop (not tablet / phone)
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
  const isMobileViewport = useMediaQuery(theme.breakpoints.down("sm"), { noSsr: true });
  const prefersFinePointer = useMediaQuery("(pointer: fine)", { noSsr: true });
  const enableFileDrop = isDesktop && prefersFinePointer;

  // When rendered inside the dashboard shell, chrome is provided by the shell.
  const fromDashboard =
    embedded ||
    location.pathname.startsWith("/dashboard/profile") ||
    Boolean(location.state?.fromDashboard) ||
    (typeof window !== "undefined" &&
      window.sessionStorage?.getItem("profileFromDashboard") === "1");
  const returnTo =
    location.state?.returnTo ||
    (typeof window !== "undefined"
      ? window.sessionStorage?.getItem("profileReturnTo")
      : null) ||
    "/dashboard/services";

  const handleBackToDashboard = () => {
    try {
      sessionStorage.removeItem("profileFromDashboard");
      sessionStorage.removeItem("profileReturnTo");
    } catch {
      // Ignore storage errors.
    }
    navigate(returnTo);
  };

  // Keep crop canvas square and large on mobile (fill nearly full width, never ellipse)
  const [editorSize, setEditorSize] = useState(
    typeof window !== "undefined" && window.innerWidth < 600
      ? Math.min(EDITOR_SIZE_MOBILE, Math.max(220, window.innerWidth - 48))
      : EDITOR_SIZE_DESKTOP
  );
  useEffect(() => {
    const update = () => {
      if (typeof window === "undefined") return;
      const w = window.innerWidth;
      if (w < 600) {
        setEditorSize(Math.min(320, Math.max(240, w - 40)));
      } else {
        setEditorSize(EDITOR_SIZE_DESKTOP);
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const {
    profiles,
    setProfiles,
    fetchProfiles,
    loadingProfiles,
    profileError,
  } = useProfiles();

  const [userData, setUserData] = useState({
    username: "",
    email: "",
    phone_number: "",
    theme: "light",
    color: 0,
    birthdate: null,
    email_verified: false,
    phone_number_verified: false,
  });

  const [loadingUser, setLoadingUser] = useState(true);
  const [passwordStatusLoading, setPasswordStatusLoading] = useState(true);
  const [hasPassword, setHasPassword] = useState(null);
  const [passwordOperationLoading, setPasswordOperationLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [deletePasswordDialogOpen, setDeletePasswordDialogOpen] = useState(false);
  const [previewImageSrc, setPreviewImageSrc] = useState(null);
  const [activeProfileSection, setActiveProfileSection] = useState("profile-account");
  const profileNavigationRef = useRef(null);

  // Email changes are handled by the verified contact-change flow.
  const [emailChangeOpen, setEmailChangeOpen] = useState(false);
  const [emailChangeStep, setEmailChangeStep] = useState("request");
  const [emailChangeValue, setEmailChangeValue] = useState("");
  const [emailChangeCode, setEmailChangeCode] = useState("");
  const [emailChangeId, setEmailChangeId] = useState("");
  const [emailChangeDestination, setEmailChangeDestination] = useState("");
  const [emailChangeLoading, setEmailChangeLoading] = useState(false);
  const [emailChangeError, setEmailChangeError] = useState("");

  const [passwordData, setPasswordData] = useState({
    password: "",
    confirm_password: "",
    new_password: "",
    new_confirm_password: "",
  });
  const [deletePasswordData, setDeletePasswordData] = useState({
    password: "",
    confirm_password: "",
  });

  // ── Image pipeline ─────────────────────────────────────────────────────
  // original* = source chosen by user (never mutated by Apply)
  // newImageFile / previewUrl = final composite ready for upload / thumbnail
  const [originalFile, setOriginalFile] = useState(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState(null);
  const [newImageFile, setNewImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [hasAppliedEdit, setHasAppliedEdit] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 });
  const [circularCrop, setCircularCrop] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const editorRef = useRef(null);
  const fileInputRef = useRef(null);

  // Desktop drop-zone highlight
  const [isDragOver, setIsDragOver] = useState(false);
  const dragCounterRef = useRef(0);

  // --- EMOJI & ICON EDITOR STATE ---
  const [emojis, setEmojis] = useState([]);
  const [selectedEmojiId, setSelectedEmojiId] = useState(null);
  const [draggingEmojiId, setDraggingEmojiId] = useState(null);
  const [emojiAnchorEl, setEmojiAnchorEl] = useState(null);
  const editorContainerRef = useRef(null);

  // Snapshot of editor settings so reopening restores exact state (without baking image)
  const editorSnapshotRef = useRef({
    zoom: 1,
    rotation: 0,
    position: { x: 0.5, y: 0.5 },
    circularCrop: true,
    emojis: [],
  });

  // --- DND-Kit Sensors ---
  // Pointer: small distance so click ≠ drag (preview still works)
  // Touch: short delay so scroll/tap work on mobile; reorder still possible
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 180,
        tolerance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    fetchUserData();
    fetchPasswordStatus();
  }, []);

  useEffect(() => {
    if (!success) return undefined;
    const t = setTimeout(() => setSuccess(""), 3500);
    return () => clearTimeout(t);
  }, [success]);

  useEffect(() => {
    if (!error) return undefined;
    const t = setTimeout(() => setError(""), 4500);
    return () => clearTimeout(t);
  }, [error]);

  useEffect(() => {
    if (!isV1DashboardProfile || loadingUser || loadingProfiles || typeof window === "undefined") return undefined;

    const scrollRoot = document.querySelector('[data-dashboard-v1-scroll="content"]');
    const sections = PROFILE_SECTION_IDS
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (typeof IntersectionObserver === "undefined" || !sections.length) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveProfileSection(visible[0].target.id);
        }
      },
      {
        root: scrollRoot || null,
        rootMargin: "-88px 0px -58% 0px",
        threshold: 0,
      }
    );

    sections.forEach((section) => observer.observe(section));

    const syncFromHash = () => {
      const hash = window.location.hash.slice(1);
      if (PROFILE_SECTION_IDS.includes(hash)) {
        setActiveProfileSection(hash);
        window.requestAnimationFrame(() => {
          document.getElementById(hash)?.scrollIntoView({ block: "start" });
        });
      }
    };

    window.addEventListener("hashchange", syncFromHash);
    syncFromHash();

    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", syncFromHash);
    };
  }, [isV1DashboardProfile, loadingUser, loadingProfiles]);

  useEffect(() => {
    if (!isV1DashboardProfile || typeof window === "undefined") return undefined;

    const frame = window.requestAnimationFrame(() => {
      const selected = profileNavigationRef.current?.querySelector(
        `[data-profile-nav-id="${activeProfileSection}"]`
      );
      selected?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [activeProfileSection, isV1DashboardProfile]);

  // Keep latest blob URLs for unmount cleanup
  const originalPreviewUrlRef = useRef(originalPreviewUrl);
  const previewUrlRef = useRef(previewUrl);
  originalPreviewUrlRef.current = originalPreviewUrl;
  previewUrlRef.current = previewUrl;

  useEffect(() => {
    return () => {
      revokeUrl(originalPreviewUrlRef.current);
      if (previewUrlRef.current !== originalPreviewUrlRef.current) {
        revokeUrl(previewUrlRef.current);
      }
    };
  }, []);

  const fetchUserData = async () => {
    setLoadingUser(true);
    try {
      const response = await apiRequest({ url: `${API_BASE}user/`, method: "GET" });
      const user = response.data?.user ?? response.data;
      const validColor =
        COLOR_CHOICES.find((opt) => opt.value === user.color)?.value ??
        COLOR_CHOICES[0].value;
      setUserData({
        ...user,
        birthdate: user.birthdate ? parseISO(user.birthdate) : null,
        email: user.email ?? "",
        phone_number: user.phone_number ?? "",
        color: validColor,
        theme: user.theme || "light",
      });
    } catch (err) {
      setError(friendlyErr(err, "Failed to fetch user data"));
    } finally {
      setLoadingUser(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setUserData((prev) => ({ ...prev, [name]: value }));
  };

  const handleDateChange = (date) => {
    setUserData((prev) => ({ ...prev, birthdate: date }));
  };

  const handleUpdateUser = async () => {
    // Email and phone changes use the verified contact-change endpoint.
    const dataToSend = {
      username: userData.username,
      theme: userData.theme,
      color: userData.color,
      birthdate: userData.birthdate
        ? format(userData.birthdate, "yyyy-MM-dd")
        : null,
    };
    try {
      await apiRequest({
        url: API_BASE + "user/",
        method: "PUT",
        data: dataToSend,
      });
      setSuccess("Profile updated successfully");
      setEditMode(false);
      fetchUserData();
    } catch (err) {
      setError(friendlyErr(err, "Failed to update user"));
    }
  };

  const openEmailChangeDialog = () => {
    setEmailChangeValue(userData.email || "");
    setEmailChangeCode("");
    setEmailChangeId("");
    setEmailChangeDestination("");
    setEmailChangeError("");
    setEmailChangeStep("request");
    setEmailChangeOpen(true);
  };

  const closeEmailChangeDialog = () => {
    if (emailChangeLoading) return;
    setEmailChangeOpen(false);
    setEmailChangeError("");
  };

  const requestEmailChange = async () => {
    const nextEmail = String(emailChangeValue || "").trim().toLowerCase();
    if (!nextEmail) {
      setEmailChangeError("Enter the new email address.");
      return;
    }
    if (nextEmail === String(userData.email || "").trim().toLowerCase()) {
      setEmailChangeError("Enter a different email address.");
      return;
    }

    setEmailChangeLoading(true);
    setEmailChangeError("");
    try {
      const response = await apiRequest({
        url: API_BASE + "user/contact-change/",
        method: "POST",
        data: { email: nextEmail },
      });
      setEmailChangeId(String(response.data?.change_id || ""));
      setEmailChangeDestination(String(response.data?.destination || nextEmail));
      setEmailChangeCode("");
      setEmailChangeStep("verify");
    } catch (err) {
      setEmailChangeError(friendlyErr(err, "Could not send the verification code."));
    } finally {
      setEmailChangeLoading(false);
    }
  };

  const confirmEmailChange = async () => {
    const code = String(emailChangeCode || "").trim();
    if (!emailChangeId) {
      setEmailChangeError("The email-change request is no longer available. Start again.");
      setEmailChangeStep("request");
      return;
    }
    if (!code) {
      setEmailChangeError("Enter the verification code.");
      return;
    }

    setEmailChangeLoading(true);
    setEmailChangeError("");
    try {
      await apiRequest({
        url: API_BASE + "user/contact-change/" + emailChangeId + "/confirm/",
        method: "POST",
        data: { code },
      });
      const confirmedEmail = String(emailChangeValue || "").trim().toLowerCase();
      setUserData((prev) => ({
        ...prev,
        email: confirmedEmail,
        email_verified: true,
      }));
      setEmailChangeOpen(false);
      setEmailChangeStep("request");
      setEmailChangeId("");
      setEmailChangeCode("");
      setEmailChangeDestination("");
      setSuccess("Email address updated and verified.");
      try {
        window.dispatchEvent(new Event("auth-changed"));
      } catch {
        /* ignore */
      }
      await fetchUserData();
    } catch (err) {
      setEmailChangeError(friendlyErr(err, "The verification code is incorrect or expired."));
    } finally {
      setEmailChangeLoading(false);
    }
  };

  const nextOrder = useMemo(() => {
    if (!profiles.length) return 0;
    return Math.max(...profiles.map((p) => Number(p.order) || 0)) + 1;
  }, [profiles]);

  const clearPendingImage = () => {
    if (previewUrl && previewUrl !== originalPreviewUrl) {
      revokeUrl(previewUrl);
    }
    revokeUrl(originalPreviewUrl);
    setOriginalFile(null);
    setOriginalPreviewUrl(null);
    setNewImageFile(null);
    setPreviewUrl(null);
    setHasAppliedEdit(false);
    setZoom(1);
    setRotation(0);
    setPosition({ x: 0.5, y: 0.5 });
    setCircularCrop(true);
    setEmojis([]);
    setSelectedEmojiId(null);
    editorSnapshotRef.current = {
      zoom: 1,
      rotation: 0,
      position: { x: 0.5, y: 0.5 },
      circularCrop: true,
      emojis: [],
    };
  };

  const handleAddProfile = async () => {
    const fileToUpload = newImageFile || originalFile;
    if (!fileToUpload) return;

    setUploadingImage(true);
    const formData = new FormData();
    formData.append("image", fileToUpload, "profile.jpg");
    formData.append("order", String(nextOrder));
    try {
      await apiRequest({
        url: `${API_BASE}profile/set/`,
        method: "POST",
        data: formData,
      });
      setSuccess("Profile photo added");
      clearPendingImage();
      await fetchProfiles();
      try {
        window.dispatchEvent(new Event("auth-changed"));
      } catch {
        /* ignore */
      }
    } catch (err) {
      setError(friendlyErr(err, "Failed to add profile photo"));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteProfile = async (id) => {
    if (!window.confirm("Remove this profile photo?")) return;
    try {
      await apiRequest({
        url: `${API_BASE}profile/delete/`,
        method: "POST",
        data: { id },
      });
      setSuccess("Profile photo removed");
      await fetchProfiles();
      try {
        window.dispatchEvent(new Event("auth-changed"));
      } catch {
        /* ignore */
      }
    } catch (err) {
      setError(friendlyErr(err, "Failed to delete profile photo"));
    }
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const oldIndex = profiles.findIndex((p) => String(getProfileId(p)) === active.id);
    const newIndex = profiles.findIndex((p) => String(getProfileId(p)) === over.id);

    if (oldIndex < 0 || newIndex < 0) return;

    const updatedProfiles = arrayMove(profiles, oldIndex, newIndex);
    const reorderedProfiles = updatedProfiles.map((p, index) => ({ ...p, order: index }));

    setProfiles(reorderedProfiles);

    const orderDict = reorderedProfiles.reduce((acc, p) => {
      const id = getProfileId(p);
      if (id != null) acc[String(id)] = p.order;
      return acc;
    }, {});

    (async () => {
      try {
        await apiRequest({
          url: `${API_BASE}profile/order/`,
          method: "POST",
          data: { order: orderDict },
        });
        setSuccess("Photo order updated");
        try {
          window.dispatchEvent(new Event("auth-changed"));
        } catch {
          /* ignore */
        }
      } catch (err) {
        setError(friendlyErr(err, "Failed to update order"));
        fetchProfiles();
      }
    })();
  };

  const fetchPasswordStatus = async () => {
    setPasswordStatusLoading(true);
    try {
      const response = await apiRequest({
        url: `${API_BASE}password/status/`,
        method: "GET",
      });
      setHasPassword(Boolean(response.data?.has_password));
    } catch (err) {
      try {
        const response = await apiRequest({
          url: `${API_BASE}password-status/`,
          method: "GET",
        });
        setHasPassword(Boolean(response.data?.has_password));
      } catch {
        setHasPassword(false);
      }
    } finally {
      setPasswordStatusLoading(false);
    }
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
  };

  const handleDeletePasswordChange = (e) => {
    const { name, value } = e.target;
    setDeletePasswordData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSetPassword = async () => {
    if (passwordData.new_password !== passwordData.new_confirm_password) {
      setError("New password and confirmation do not match.");
      return;
    }
    setPasswordOperationLoading(true);
    try {
      await apiRequest({
        url: `${API_BASE}password/set/`,
        method: "POST",
        data: {
          new_password: passwordData.new_password,
          new_confirm_password: passwordData.new_confirm_password,
        },
      });
      setSuccess("Password has been set.");
      setPasswordDialogOpen(false);
      setPasswordData({
        password: "",
        confirm_password: "",
        new_password: "",
        new_confirm_password: "",
      });
      await fetchPasswordStatus();
    } catch (err) {
      setError(friendlyErr(err, "Failed to set password"));
    } finally {
      setPasswordOperationLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (passwordData.password !== passwordData.confirm_password) {
      setError("Current password confirmation does not match.");
      return;
    }
    if (passwordData.new_password !== passwordData.new_confirm_password) {
      setError("New password and confirmation do not match.");
      return;
    }
    setPasswordOperationLoading(true);
    try {
      await apiRequest({
        url: `${API_BASE}password/change/`,
        method: "POST",
        data: {
          current_password: passwordData.password,
          new_password: passwordData.new_password,
          new_confirm_password: passwordData.new_confirm_password,
        },
      });
      setSuccess("Password changed successfully.");
      setPasswordDialogOpen(false);
      setPasswordData({
        password: "",
        confirm_password: "",
        new_password: "",
        new_confirm_password: "",
      });
      await fetchPasswordStatus();
    } catch (err) {
      setError(friendlyErr(err, "Failed to change password"));
    } finally {
      setPasswordOperationLoading(false);
    }
  };

  const handleRemovePassword = async () => {
    if (deletePasswordData.password !== deletePasswordData.confirm_password) {
      setError("Password confirmation does not match.");
      return;
    }
    setPasswordOperationLoading(true);
    try {
      await apiRequest({
        url: `${API_BASE}password/remove/`,
        method: "DELETE",
        data: { current_password: deletePasswordData.password },
      });
      setSuccess("Password removed successfully.");
      setDeletePasswordDialogOpen(false);
      setDeletePasswordData({ password: "", confirm_password: "" });
      await fetchPasswordStatus();
    } catch (err) {
      setError(friendlyErr(err, "Failed to remove password"));
    } finally {
      setPasswordOperationLoading(false);
    }
  };

  /** Load a File into the editor pipeline and open Adjust & Decorate */
  const loadImageFile = (file) => {
    if (!file || !isImageFile(file)) {
      setError("Please choose a valid image file.");
      return;
    }

    if (previewUrl && previewUrl !== originalPreviewUrl) {
      revokeUrl(previewUrl);
    }
    revokeUrl(originalPreviewUrl);

    const url = URL.createObjectURL(file);
    setOriginalFile(file);
    setOriginalPreviewUrl(url);
    setNewImageFile(null);
    setPreviewUrl(url);
    setHasAppliedEdit(false);

    setZoom(1);
    setRotation(0);
    setPosition({ x: 0.5, y: 0.5 });
    setCircularCrop(true);
    setEmojis([]);
    setSelectedEmojiId(null);
    editorSnapshotRef.current = {
      zoom: 1,
      rotation: 0,
      position: { x: 0.5, y: 0.5 },
      circularCrop: true,
      emojis: [],
    };

    setEditorOpen(true);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    loadImageFile(file);
  };

  // ── Desktop file drag & drop ────────────────────────────────────────────
  const handleDropZoneDragEnter = (e) => {
    if (!enableFileDrop) return;
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer?.types?.includes("Files")) {
      setIsDragOver(true);
    }
  };

  const handleDropZoneDragLeave = (e) => {
    if (!enableFileDrop) return;
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragOver(false);
    }
  };

  const handleDropZoneDragOver = (e) => {
    if (!enableFileDrop) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDropZoneDrop = (e) => {
    if (!enableFileDrop) return;
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragOver(false);

    const files = e.dataTransfer?.files;
    if (!files?.length) return;
    const file = files[0];
    loadImageFile(file);
  };

  const openEditor = () => {
    if (!originalPreviewUrl) return;
    const snap = editorSnapshotRef.current;
    setZoom(snap.zoom);
    setRotation(snap.rotation);
    setPosition(snap.position || { x: 0.5, y: 0.5 });
    setCircularCrop(snap.circularCrop);
    setEmojis(snap.emojis || []);
    setSelectedEmojiId(null);
    setEditorOpen(true);
  };

  // --- EMOJI EDITOR LOGIC ---
  const handleAddEmoji = (emojiChar) => {
    const newEmoji = {
      id: Date.now().toString(),
      char: emojiChar,
      x: editorSize / 2,
      y: editorSize / 2,
      size: 48,
    };
    setEmojis((prev) => [...prev, newEmoji]);
    setSelectedEmojiId(newEmoji.id);
    setEmojiAnchorEl(null);
  };

  const handleEmojiPointerDown = (e, id) => {
    e.stopPropagation();
    e.preventDefault();
    setDraggingEmojiId(id);
    setSelectedEmojiId(id);
  };

  const handleEditorPointerMove = (e) => {
    if (!draggingEmojiId || !editorContainerRef.current) return;
    const rect = editorContainerRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    let x = clientX - rect.left;
    let y = clientY - rect.top;

    x = Math.max(0, Math.min(editorSize, x));
    y = Math.max(0, Math.min(editorSize, y));

    setEmojis((prev) =>
      prev.map((em) => (em.id === draggingEmojiId ? { ...em, x, y } : em))
    );
  };

  const handleEditorPointerUp = () => {
    setDraggingEmojiId(null);
  };

  const buildFinalBlob = () =>
    new Promise((resolve) => {
      if (!editorRef.current) {
        resolve(null);
        return;
      }

      const canvas = editorRef.current.getImageScaledToCanvas();
      const ctx = canvas.getContext("2d");

      const scaleX = canvas.width / editorSize;
      const scaleY = canvas.height / editorSize;

      emojis.forEach((emp) => {
        ctx.font = `${emp.size * scaleX}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(emp.char, emp.x * scaleX, emp.y * scaleY);
      });

      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
    });

  const handleApplyEdit = async () => {
    const blob = await buildFinalBlob();
    if (blob) {
      if (previewUrl && previewUrl !== originalPreviewUrl) {
        revokeUrl(previewUrl);
      }
      const url = URL.createObjectURL(blob);
      setNewImageFile(blob);
      setPreviewUrl(url);
      setHasAppliedEdit(true);
    }

    editorSnapshotRef.current = {
      zoom,
      rotation,
      position: { ...position },
      circularCrop,
      emojis: emojis.map((e) => ({ ...e })),
    };

    setEditorOpen(false);
  };

  const handleCancelEditor = () => {
    const snap = editorSnapshotRef.current;
    setZoom(snap.zoom);
    setRotation(snap.rotation);
    setPosition(snap.position || { x: 0.5, y: 0.5 });
    setCircularCrop(snap.circularCrop);
    setEmojis(snap.emojis || []);
    setSelectedEmojiId(null);
    setEditorOpen(false);
  };

  const primaryUrl = profiles[0] ? resolveProfileImageUrl(profiles[0]) : null;

  if (loadingUser && loadingProfiles) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "50vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  const sectionPaper = {
    p: { xs: 2.5, sm: 3.5 },
    borderRadius: "14px",
    border: "1px solid",
    borderColor: alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.075 : 0.055),
    backgroundColor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.54 : 0.7),
    backgroundImage: "none",
    backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
    WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
    boxShadow: theme.palette.mode === "dark"
      ? "0 8px 24px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.03)"
      : "0 8px 24px rgba(34,52,80,0.055), inset 0 1px 0 rgba(255,255,255,0.54)",
  };

  const canUpload = Boolean(newImageFile || originalFile);
  const profileNavigation = [
    {
      id: "profile-account",
      label: "Account details",
      description: "Username, contact details and personal information",
      icon: PersonIcon,
    },
    {
      id: "profile-interface",
      label: "Interface",
      description: "Cursor, glass and background preferences",
      icon: TuneRoundedIcon,
    },
    {
      id: "profile-photos",
      label: "Profile photos",
      description: "Your photo gallery and primary picture",
      icon: PhotoLibraryIcon,
    },
    {
      id: "profile-security",
      label: "Password & security",
      description: "Password sign-in and account protection",
      icon: LockIcon,
    },
    {
      id: "profile-sessions",
      label: "Active sessions",
      description: "Devices and browsers signed in to your account",
      icon: DevicesRoundedIcon,
    },
  ];

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      {/* Shell already provides navbar when embedded under /dashboard/profile */}
      {fromDashboard && !embedded && (
        <DashboardNavbar profileMode onBack={handleBackToDashboard} />
      )}
      <Container maxWidth={isV1DashboardProfile ? "xl" : "md"} sx={{ py: isV1DashboardProfile ? { xs: 1.5, sm: 2.5, lg: 3 } : { xs: 2, sm: 4 } }}>
        {/* Hero Section */}
        <Paper className="dashboard-glass-card" elevation={0} sx={{ ...sectionPaper, mb: 3 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2.5}
            alignItems={{ xs: "center", sm: "flex-start" }}
          >
            <Avatar
              src={primaryUrl || undefined}
              alt={userData.username || "User"}
              sx={{
                width: 88,
                height: 88,
                border: "3px solid",
                borderColor: "primary.main",
                boxShadow: 3,
                fontSize: 36,
                bgcolor: alpha(theme.palette.primary.main, 0.15),
                color: "primary.main",
              }}
            >
              {!primaryUrl && (userData.username?.[0]?.toUpperCase() || <PersonIcon />)}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0, textAlign: { xs: "center", sm: "left" } }}>
              <Typography variant="h4" fontWeight={900} sx={{ letterSpacing: "-0.02em" }}>
                {userData.username || t("Your profile")}
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                {userData.email || userData.phone_number || t("Manage account, photos & security")}
              </Typography>
              <Stack
                direction="row"
                spacing={1}
                sx={{ mt: 1.5, justifyContent: { xs: "center", sm: "flex-start" } }}
                flexWrap="wrap"
                useFlexGap
              >
                {userData.email_verified && (
                  <Chip size="small" color="success" label={t("Email verified")} sx={{ fontWeight: 700 }} />
                )}
                {userData.phone_number_verified && (
                  <Chip size="small" color="success" label={t("Phone verified")} sx={{ fontWeight: 700 }} />
                )}
                {!passwordStatusLoading && (
                  <Chip
                    size="small"
                    icon={hasPassword ? <LockIcon /> : <LockOpenIcon />}
                    label={t(hasPassword ? "Password on" : "No password")}
                    color={hasPassword ? "primary" : "default"}
                    variant={hasPassword ? "filled" : "outlined"}
                    sx={{ fontWeight: 700 }}
                  />
                )}
              </Stack>
            </Box>
          </Stack>
        </Paper>

        {/* System Alerts */}
        {(error || profileError || success) && (
          <Stack spacing={1} sx={{ mb: 2 }}>
            {error && (
              <Alert severity="error" onClose={() => setError("")} sx={{ borderRadius: "12px" }}>
                {t(error)}
              </Alert>
            )}
            {profileError && (
              <Alert severity="error" sx={{ borderRadius: "12px" }}>
                {t(profileError)}
              </Alert>
            )}
            {success && (
              <Alert severity="success" onClose={() => setSuccess("")} sx={{ borderRadius: "12px" }}>
                {t(success)}
              </Alert>
            )}
          </Stack>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: isV1DashboardProfile
              ? { xs: "minmax(0, 1fr)", md: "228px minmax(0, 1fr)" }
              : "minmax(0, 1fr)",
            alignItems: "start",
            gap: { xs: 1.25, sm: 1.75, md: 2.25 },
          }}
        >
          {isV1DashboardProfile && (
            <Box
              component="nav"
              aria-label={t("Profile sections")}
              sx={{
                position: "sticky",
                top: { xs: 0, md: 16 },
                zIndex: (theme) => theme.zIndex.appBar - 1,
                alignSelf: "start",
                minWidth: 0,
              }}
            >
              <Paper
                className="dashboard-glass-card"
                variant="outlined"
                sx={{
                  p: { xs: 0.55, md: 1.35 },
                  borderRadius: "14px",
                  bgcolor: (theme) => alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.96 : 0.94),
                  backdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
                  WebkitBackdropFilter: "blur(var(--dashboard-glass-blur, 18px)) saturate(155%)",
                  boxShadow: { xs: "0 5px 22px rgba(15,23,42,0.07)", md: "0 8px 28px rgba(15,23,42,0.045)" },
                }}
              >
                <Typography
                  sx={{
                    display: { xs: "none", md: "block" },
                    px: 1.1,
                    pt: 0.4,
                    pb: 1,
                    color: "text.disabled",
                    fontSize: 10,
                    fontWeight: 900,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                  }}
                >
                  {t("Profile settings")}
                </Typography>
                <Stack
                  ref={profileNavigationRef}
                  data-profile-nav-list="true"
                  direction={{ xs: "row", md: "column" }}
                  spacing={0.45}
                  sx={{
                    minWidth: 0,
                    overflowX: { xs: "auto", md: "visible" },
                    overflowY: "hidden",
                    overscrollBehaviorX: "contain",
                    scrollBehavior: "smooth",
                    scrollPaddingInline: "12px",
                    scrollSnapType: { xs: "x proximity", md: "none" },
                    scrollbarWidth: "none",
                    WebkitOverflowScrolling: "touch",
                    "&::-webkit-scrollbar": { display: "none" },
                  }}
                >
                  {profileNavigation.map(({ id, label, description, icon: Icon }) => {
                    const selected = activeProfileSection === id;
                    return (
                      <Button
                        key={id}
                        component="a"
                        href={`#${id}`}
                        data-profile-nav-id={id}
                        onClick={() => setActiveProfileSection(id)}
                        aria-current={selected ? "location" : undefined}
                        color="inherit"
                        startIcon={<Icon sx={{ fontSize: 18 }} />}
                        sx={{
                          flexShrink: 0,
                          scrollSnapAlign: "center",
                          scrollMarginInline: "14px",
                          width: { xs: "auto", md: "100%" },
                          minWidth: { xs: "max-content", md: 0 },
                          minHeight: { xs: 42, md: 54 },
                          px: { xs: 1.25, md: 1.1 },
                          py: { xs: 0.65, md: 0.85 },
                          borderRadius: "9px",
                          justifyContent: "flex-start",
                          textAlign: "start",
                          whiteSpace: "nowrap",
                          color: selected ? "primary.main" : "text.secondary",
                          bgcolor: selected
                            ? (theme) => alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.2 : 0.09)
                            : "transparent",
                          "&:hover": {
                            bgcolor: selected
                              ? (theme) => alpha(theme.palette.primary.main, 0.14)
                              : "action.hover",
                          },
                          "& .MuiButton-startIcon": {
                            mr: { xs: 0.7, md: 1.1 },
                            ml: 0,
                            color: "inherit",
                          },
                        }}
                      >
                        <Box sx={{ minWidth: 0, textAlign: "start" }}>
                          <Typography
                            component="span"
                            sx={{
                              display: "block",
                              fontSize: { xs: 11.5, md: 12.5 },
                              lineHeight: 1.25,
                              fontWeight: selected ? 850 : 700,
                            }}
                          >
                            {t(label)}
                          </Typography>
                          <Typography
                            component="span"
                            sx={{
                              display: { xs: "none", md: "block" },
                              mt: 0.35,
                              color: "text.secondary",
                              fontSize: 10.5,
                              lineHeight: 1.35,
                              fontWeight: 450,
                              whiteSpace: "normal",
                            }}
                          >
                            {t(description)}
                          </Typography>
                        </Box>
                      </Button>
                    );
                  })}
                </Stack>
              </Paper>
            </Box>
          )}

          <Box sx={{ minWidth: 0, display: "grid", gap: isV1DashboardProfile ? { xs: 1.5, sm: 1.8 } : 0 }}>
        {/* User Info Form */}
        <Box
          id="profile-account"
          sx={{ minWidth: 0, scrollMarginTop: { xs: "82px", md: "24px" } }}
        >
          <Paper className="dashboard-glass-card" elevation={0} sx={{ ...sectionPaper, mb: isV1DashboardProfile ? 0 : 3 }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
            <PersonIcon color="primary" />
            <Typography variant="h6" fontWeight={800}>
              Account details
            </Typography>
          </Stack>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label={t("Username")}
                name="username"
                value={userData.username}
                onChange={handleInputChange}
                fullWidth
                disabled={!editMode}
                size="small"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label={t("Email")}
                name="email"
                value={userData.email}
                fullWidth
                disabled
                size="small"
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <EmailOutlinedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        {userData.email_verified && (
                          <VerifiedRoundedIcon sx={{ fontSize: 18 }} color="success" />
                        )}
                        <Button
                          size="small"
                          onClick={openEmailChangeDialog}
                          disabled={emailChangeLoading}
                          sx={{ textTransform: "none", minWidth: 0, px: 0.5 }}
                        >
                          {userData.email_verified ? "Change" : "Verify / change"}
                        </Button>
                      </Stack>
                    </InputAdornment>
                  ),
                }}
                helperText={
                  userData.email_verified
                    ? t("Verified. Changing it requires a code sent to the new address.")
                    : t("This address is not verified yet. Verify it with a code.")
                }
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label={t("Phone number")}
                name="phone_number"
                value={userData.phone_number}
                fullWidth
                disabled
                helperText={
                  userData.phone_number_verified
                    ? t("Verified. Contact changes use verification.")
                    : t("Contact changes use the verification flow.")
                }
                size="small"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <DatePicker
                label={t("Birthdate")}
                value={userData.birthdate}
                onChange={handleDateChange}
                maxDate={new Date()}
                disabled={!editMode}
                slotProps={{
                  textField: { fullWidth: true, size: "small" },
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small" disabled={!editMode}>
                <InputLabel>{t("Theme preference")}</InputLabel>
                <Select
                  name="theme"
                  value={userData.theme}
                  onChange={handleInputChange}
                  label={t("Theme preference")}
                >
                  {THEME_CHOICES.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {t(opt.label)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small" disabled={!editMode}>
                <InputLabel>{t("Accent color")}</InputLabel>
                <Select
                  name="color"
                  value={userData.color}
                  onChange={handleInputChange}
                  label={t("Accent color")}
                >
                  {COLOR_CHOICES.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {t(opt.label)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>
          <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
            {editMode ? (
              <>
                <Button
                  variant="contained"
                  onClick={handleUpdateUser}
                  sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
                >
                  Save changes
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => {
                    setEditMode(false);
                    fetchUserData();
                  }}
                  sx={{ textTransform: "none", borderRadius: "9px" }}
                >
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                variant="contained"
                startIcon={<EditIcon />}
                onClick={() => setEditMode(true)}
                sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
              >
                Edit profile
              </Button>
            )}
          </Stack>
          </Paper>
        </Box>

        <Box
          id="profile-interface"
          sx={{ minWidth: 0, scrollMarginTop: { xs: "82px", md: "24px" } }}
        >
          <Paper className="dashboard-glass-card" elevation={0} sx={{ ...sectionPaper, mb: isV1DashboardProfile ? 0 : 3 }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
              <TuneRoundedIcon color="primary" />
              <Typography variant="h6" fontWeight={800}>
                Interface
              </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("Choose how the mouse cursor is displayed. This preference is stored locally in this browser.")}
          </Typography>
          <CursorPreferencePicker />
          {isV1DashboardProfile ? (
            <>
              <Divider sx={{ my: 2.25, borderColor: alpha(theme.palette.text.primary, 0.08) }} />
              <DashboardAppearanceSettings />
            </>
          ) : null}
          </Paper>
        </Box>

        {/* Photos List */}
        <Box
          id="profile-photos"
          sx={{ minWidth: 0, scrollMarginTop: { xs: "82px", md: "24px" } }}
        >
          <Paper className="dashboard-glass-card" elevation={0} sx={{ ...sectionPaper, mb: isV1DashboardProfile ? 0 : 3 }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
            <PhotoLibraryIcon color="primary" />
            <Typography variant="h6" fontWeight={800}>
              {t("Profile photos")}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("Tap a photo to preview. Drag the photo itself to reorder.")}
            {enableFileDrop ? t("On desktop you can also drop an image below.") : ""}
          </Typography>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={profiles.map((p) => String(getProfileId(p)))}
              strategy={rectSortingStrategy}
            >
              <Stack
                direction="row"
                spacing={2}
                sx={{
                  flexWrap: "wrap",
                  gap: 2,
                  minHeight: 120,
                  alignItems: "flex-start",
                }}
              >
                {profiles.map((profile, index) => {
                  const id = String(getProfileId(profile));
                  return (
                    <SortablePhoto
                      key={id}
                      id={id}
                      profile={profile}
                      index={index}
                      handleDeleteProfile={handleDeleteProfile}
                      onPreview={(src) => setPreviewImageSrc(src)}
                    />
                  );
                })}
                {!profiles.length && (
                  <Typography color="text.secondary" sx={{ py: 2 }}>
                    No photos yet — add one below.
                  </Typography>
                )}
              </Stack>
            </SortableContext>
          </DndContext>

          <Divider sx={{ my: 2.5 }} />

          {/* Desktop-only drop zone */}
          {enableFileDrop && (
            <Box
              onDragEnter={handleDropZoneDragEnter}
              onDragLeave={handleDropZoneDragLeave}
              onDragOver={handleDropZoneDragOver}
              onDrop={handleDropZoneDrop}
              sx={{
                mb: 2,
                p: 3,
                borderRadius: "14px",
                border: "2px dashed",
                borderColor: isDragOver ? "primary.main" : "divider",
                bgcolor: isDragOver
                  ? alpha(theme.palette.primary.main, 0.08)
                  : alpha(theme.palette.action.hover, 0.04),
                textAlign: "center",
                transition: "border-color 0.15s, background-color 0.15s",
                cursor: "copy",
              }}
            >
              <CloudUploadIcon
                sx={{
                  fontSize: 40,
                  color: isDragOver ? "primary.main" : "text.secondary",
                  mb: 1,
                }}
              />
              <Typography variant="body1" fontWeight={700} sx={{ mb: 0.5 }}>
                {t(isDragOver ? "Drop image to edit" : "Drag & drop a photo here")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("Opens Adjust & Decorate automatically · JPG, PNG, WebP…")}
              </Typography>
            </Box>
          )}

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            {previewUrl && (
              <Avatar
                src={previewUrl}
                sx={{
                  width: 64,
                  height: 64,
                  borderRadius: "9px",
                  border: hasAppliedEdit ? "2px solid" : "1px dashed",
                  borderColor: hasAppliedEdit ? "primary.main" : "divider",
                }}
                variant="rounded"
              />
            )}
            <Button
              variant="outlined"
              component="label"
              startIcon={<AddPhotoAlternateIcon />}
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
            >
              {t("Choose photo")}
              <input
                ref={fileInputRef}
                type="file"
                hidden
                accept="image/*"
                onChange={handleImageChange}
              />
            </Button>
            {originalPreviewUrl && (
              <Button
                variant="outlined"
                startIcon={<EditIcon />}
                onClick={openEditor}
                sx={{ textTransform: "none", borderRadius: "9px" }}
              >
                {t("Adjust & Decorate")}
              </Button>
            )}
            <Button
              variant="contained"
              onClick={handleAddProfile}
              disabled={!canUpload || uploadingImage}
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
            >
              {t(uploadingImage ? "Uploading…" : "Upload photo")}
            </Button>
            {(originalFile || newImageFile) && (
              <Button
                variant="text"
                color="inherit"
                onClick={clearPendingImage}
                sx={{ textTransform: "none", borderRadius: "9px" }}
              >
                {t("Clear")}
              </Button>
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
            {t(hasAppliedEdit
              ? "Edits are ready — they will be applied when you upload."
              : "Order is assigned automatically. The #1 photo is set as primary.")}
          </Typography>
          </Paper>
        </Box>

        {/* Security Section */}
        <Box
          id="profile-security"
          sx={{ minWidth: 0, scrollMarginTop: { xs: "82px", md: "24px" } }}
        >
          <Paper className="dashboard-glass-card" elevation={0} sx={{ ...sectionPaper, mb: 0 }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
            <LockIcon color="primary" />
            <Typography variant="h6" fontWeight={800}>
              {t("Password & security")}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t(passwordStatusLoading
              ? "Checking password status…"
              : hasPassword
              ? "A password is set. You can change or remove it."
              : "No password yet. Set one if you want password login in addition to code login.")}
          </Typography>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
            {hasPassword ? (
              <>
                <Button
                  variant="contained"
                  onClick={() => setPasswordDialogOpen(true)}
                  sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
                >
                  Change password
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => setDeletePasswordDialogOpen(true)}
                  sx={{ textTransform: "none", borderRadius: "9px" }}
                >
                  Remove password
                </Button>
              </>
            ) : (
              <Button
                variant="contained"
                onClick={() => setPasswordDialogOpen(true)}
                disabled={passwordStatusLoading}
                sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
              >
                Set password
              </Button>
            )}
          </Stack>
          </Paper>
        </Box>

        <Box
          id="profile-sessions"
          sx={{
            minWidth: 0,
            mt: isV1DashboardProfile ? 0 : 2,
            scrollMarginTop: { xs: "82px", md: "24px" },
          }}
        >
          {isV1DashboardProfile ? (
            <Paper className="dashboard-glass-card" elevation={0} sx={{ ...sectionPaper, mb: 0 }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
                <DevicesRoundedIcon color="primary" />
                <Typography variant="h6" fontWeight={800}>
                  {t("Active sessions")}
                </Typography>
              </Stack>
              <SessionManager />
            </Paper>
          ) : (
            <SessionManager />
          )}
        </Box>
          </Box>
        </Box>

        {/* Photo Preview Dialog */}
        <Dialog
          open={Boolean(previewImageSrc)}
          onClose={() => setPreviewImageSrc(null)}
          maxWidth="md"
          fullWidth
          PaperProps={{ sx: { borderRadius: "16px", maxHeight: "92vh" } }}
        >
          <DialogTitle
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontWeight: 800,
            }}
          >
            Photo Preview
            <IconButton onClick={() => setPreviewImageSrc(null)} size="small">
              &times;
            </IconButton>
          </DialogTitle>
          <DialogContent
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              p: { xs: 1.5, sm: 3 },
              bgcolor: (t) =>
                t.palette.mode === "dark" ? "grey.900" : "grey.100",
            }}
          >
            {previewImageSrc && (
              <Box
                component="img"
                src={previewImageSrc}
                alt="Preview"
                sx={{
                  maxWidth: "100%",
                  maxHeight: "78vh",
                  borderRadius: "9px",
                  objectFit: "contain",
                  boxShadow: 4,
                }}
              />
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setPreviewImageSrc(null)} sx={{ textTransform: "none" }}>
              Close
            </Button>
          </DialogActions>
        </Dialog>

        {/* Image Editor & Emoji Decoration Dialog */}
        <Dialog
          open={editorOpen}
          onClose={handleCancelEditor}
          maxWidth="md"
          fullWidth
          fullScreen={isMobileViewport}
          PaperProps={{
            sx: {
              borderRadius: isMobileViewport ? 0 : "16px",
              m: isMobileViewport ? 0 : undefined,
              maxHeight: isMobileViewport ? "100%" : undefined,
            },
          }}
        >
          <DialogTitle sx={{ fontWeight: 800, pb: 1, px: { xs: 2, sm: 3 } }}>
            {t("Adjust & Decorate Photo")}
          </DialogTitle>
          <DialogContent
            onPointerMove={handleEditorPointerMove}
            onPointerUp={handleEditorPointerUp}
            onPointerLeave={handleEditorPointerUp}
            sx={{ pt: 1, px: { xs: 1.5, sm: 3 }, overflowX: "hidden" }}
          >
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mb: 2, display: "flex", alignItems: "center", gap: 0.75 }}
            >
              <OpenWithIcon fontSize="small" />
              {t("Drag the photo to reposition · use sliders for zoom & rotation")}
            </Typography>

            <Box
              ref={editorContainerRef}
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                mb: 2.5,
                position: "relative",
                width: editorSize,
                height: editorSize,
                aspectRatio: "1 / 1",
                maxWidth: "100%",
                mx: "auto",
                overflow: "hidden",
                borderRadius: circularCrop ? "50%" : "14px",
                boxShadow: 4,
                border: "2px solid",
                borderColor: "divider",
                bgcolor: "grey.900",
                cursor: "grab",
                touchAction: "none",
                WebkitUserSelect: "none",
                userSelect: "none",
                "&:active": { cursor: "grabbing" },
                flexShrink: 0,
              }}
            >
              {originalPreviewUrl && (
                <ReactAvatarEditor
                  ref={editorRef}
                  image={originalPreviewUrl}
                  width={editorSize}
                  height={editorSize}
                  border={0}
                  borderRadius={circularCrop ? Math.round(editorSize / 2) : 0}
                  color={[0, 0, 0, 0.55]}
                  scale={zoom}
                  rotate={rotation}
                  position={position}
                  onPositionChange={setPosition}
                  style={{
                    width: editorSize,
                    height: editorSize,
                    maxWidth: "100%",
                    maxHeight: "100%",
                    touchAction: "none",
                  }}
                />
              )}

              {emojis.map((em) => (
                <Box
                  key={em.id}
                  onPointerDown={(e) => handleEmojiPointerDown(e, em.id)}
                  sx={{
                    position: "absolute",
                    left: em.x,
                    top: em.y,
                    transform: "translate(-50%, -50%)",
                    fontSize: `${em.size}px`,
                    cursor: "grab",
                    userSelect: "none",
                    lineHeight: 1,
                    touchAction: "none",
                    border: selectedEmojiId === em.id ? "2px dashed #1976d2" : "none",
                    padding: "2px",
                    borderRadius: "4px",
                    bgcolor:
                      selectedEmojiId === em.id
                        ? alpha("#1976d2", 0.15)
                        : "transparent",
                    zIndex: 2,
                    "&:active": { cursor: "grabbing" },
                  }}
                >
                  {em.char}
                </Box>
              ))}
            </Box>

            <Stack
              direction="row"
              spacing={1}
              justifyContent="center"
              sx={{ mb: 2 }}
              flexWrap="wrap"
              useFlexGap
            >
              <Button
                size="small"
                variant="outlined"
                startIcon={<InsertEmoticonIcon />}
                onClick={(e) => setEmojiAnchorEl(e.currentTarget)}
                sx={{ textTransform: "none", borderRadius: "9px" }}
              >
                {t("Add Emoji / Icon")}
              </Button>
              <Popover
                open={Boolean(emojiAnchorEl)}
                anchorEl={emojiAnchorEl}
                onClose={() => setEmojiAnchorEl(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
                transformOrigin={{ vertical: "top", horizontal: "center" }}
              >
                <Box
                  sx={{
                    p: 1.25,
                    display: "grid",
                    gridTemplateColumns: "repeat(6, 1fr)",
                    gap: 0.5,
                  }}
                >
                  {PRESET_EMOJIS.map((em) => (
                    <IconButton key={em} onClick={() => handleAddEmoji(em)} size="small">
                      {em}
                    </IconButton>
                  ))}
                </Box>
              </Popover>
            </Stack>

            {selectedEmojiId && (
              <Paper
                sx={{ p: 1.5, mb: 2, bgcolor: alpha(theme.palette.primary.main, 0.06) }}
                variant="outlined"
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ mb: 1 }}
                >
                  <Typography variant="body2" fontWeight="bold">
                    {t("Emoji size")}
                  </Typography>
                  <IconButton
                    color="error"
                    size="small"
                    onClick={() => {
                      setEmojis((prev) => prev.filter((em) => em.id !== selectedEmojiId));
                      setSelectedEmojiId(null);
                    }}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Stack>
                <Slider
                  value={emojis.find((e) => e.id === selectedEmojiId)?.size || 48}
                  onChange={(_, val) =>
                    setEmojis((prev) =>
                      prev.map((em) =>
                        em.id === selectedEmojiId ? { ...em, size: val } : em
                      )
                    )
                  }
                  min={16}
                  max={140}
                  size="small"
                />
              </Paper>
            )}

            <Stack spacing={1.5}>
              <Box>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
                  <ZoomInIcon fontSize="small" color="action" />
                  <Typography variant="body2" fontWeight={600}>
                    {t("Zoom")}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
                    {zoom.toFixed(2)}×
                  </Typography>
                </Stack>
                <Slider
                  value={zoom}
                  onChange={(_, v) => setZoom(v)}
                  min={1}
                  max={4}
                  step={0.01}
                  size="small"
                />
              </Box>

              <Box>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
                  <RotateRightIcon fontSize="small" color="action" />
                  <Typography variant="body2" fontWeight={600}>
                    {t("Rotation")}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
                    {rotation}°
                  </Typography>
                </Stack>
                <Slider
                  value={rotation}
                  onChange={(_, v) => setRotation(v)}
                  min={-180}
                  max={180}
                  step={1}
                  size="small"
                />
              </Box>

              <Stack direction="row" alignItems="center">
                <Switch
                  checked={circularCrop}
                  onChange={(e) => setCircularCrop(e.target.checked)}
                  size="small"
                />
                <Typography variant="body2">{t("Circular crop")}</Typography>
              </Stack>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
            <Button onClick={handleCancelEditor} sx={{ textTransform: "none" }}>
              Cancel
            </Button>
            <Button
              onClick={handleApplyEdit}
              variant="contained"
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
            >
              Apply
            </Button>
          </DialogActions>
        </Dialog>

        {/* Change Email Dialog */}
        <Dialog
          open={emailChangeOpen}
          onClose={closeEmailChangeDialog}
          maxWidth="sm"
          fullWidth
          PaperProps={{ sx: { borderRadius: "16px" } }}
        >
          <DialogTitle sx={{ fontWeight: 800 }}>
            {emailChangeStep === "request" ? "Change email address" : "Verify new email"}
          </DialogTitle>
          <DialogContent>
            {emailChangeStep === "request" ? (
              <Stack spacing={1.5} sx={{ mt: 1 }}>
                <Alert severity="info" sx={{ borderRadius: "12px" }}>
                  {t("Your current email stays unchanged until the new address is verified.")}
                </Alert>
                <TextField
                  autoFocus
                  fullWidth
                  size="small"
                  type="email"
                  label={t("New email address")}
                  value={emailChangeValue}
                  onChange={(e) => setEmailChangeValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !emailChangeLoading) {
                      e.preventDefault();
                      requestEmailChange();
                    }
                  }}
                  error={Boolean(emailChangeError)}
                />
                {emailChangeError && (
                  <Alert severity="error" sx={{ borderRadius: "12px" }}>
                    {emailChangeError}
                  </Alert>
                )}
              </Stack>
            ) : (
              <Stack spacing={1.5} sx={{ mt: 1 }}>
                <Alert severity="success" icon={<EmailOutlinedIcon />} sx={{ borderRadius: "12px" }}>
                  {t("We sent a verification code to")} <strong>{emailChangeDestination}</strong>.
                </Alert>
                <TextField
                  autoFocus
                  fullWidth
                  size="small"
                  label={t("Verification code")}
                  value={emailChangeCode}
                  onChange={(e) => setEmailChangeCode(e.target.value.replace(/\s/g, ""))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !emailChangeLoading) {
                      e.preventDefault();
                      confirmEmailChange();
                    }
                  }}
                  inputProps={{ inputMode: "numeric", maxLength: 32 }}
                  error={Boolean(emailChangeError)}
                  helperText={t("Enter the code sent to the new email address.")}
                />
                {emailChangeError && (
                  <Alert severity="error" sx={{ borderRadius: "12px" }}>
                    {emailChangeError}
                  </Alert>
                )}
              </Stack>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
            {emailChangeStep === "verify" && (
              <Button
                onClick={() => {
                  if (!emailChangeLoading) {
                    setEmailChangeStep("request");
                    setEmailChangeCode("");
                    setEmailChangeError("");
                  }
                }}
                disabled={emailChangeLoading}
                sx={{ textTransform: "none", mr: "auto" }}
              >
                Change address
              </Button>
            )}
            <Button
              onClick={closeEmailChangeDialog}
              disabled={emailChangeLoading}
              sx={{ textTransform: "none" }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={emailChangeStep === "request" ? requestEmailChange : confirmEmailChange}
              disabled={emailChangeLoading}
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
            >
              {emailChangeLoading
                ? "Working…"
                : emailChangeStep === "request"
                ? "Send verification code"
                : "Verify & update email"}
            </Button>
          </DialogActions>
        </Dialog>
        {/* Set / Change Password Dialog */}
        <Dialog
          open={passwordDialogOpen}
          onClose={() => setPasswordDialogOpen(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{ sx: { borderRadius: "16px" } }}
        >
          <DialogTitle sx={{ fontWeight: 800 }}>
            {hasPassword ? "Change password" : "Set password"}
          </DialogTitle>
          <DialogContent>
            {hasPassword && (
              <>
                <TextField
                  label={t("Current password")}
                  name="password"
                  type={showCurrentPassword ? "text" : "password"}
                  value={passwordData.password}
                  onChange={handlePasswordChange}
                  fullWidth
                  size="small"
                  sx={{ mb: 1.5, mt: 1 }}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          edge="end"
                          onClick={() => setShowCurrentPassword((p) => !p)}
                        >
                          {showCurrentPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />
                <TextField
                  label={t("Confirm current password")}
                  name="confirm_password"
                  type={showCurrentPassword ? "text" : "password"}
                  value={passwordData.confirm_password}
                  onChange={handlePasswordChange}
                  fullWidth
                  size="small"
                  sx={{ mb: 1.5 }}
                />
              </>
            )}
            <TextField
              label={t("New password")}
              name="new_password"
              type={showNewPassword ? "text" : "password"}
              value={passwordData.new_password}
              onChange={handlePasswordChange}
              fullWidth
              size="small"
              sx={{ mb: 1.5, mt: hasPassword ? 0 : 1 }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton edge="end" onClick={() => setShowNewPassword((p) => !p)}>
                      {showNewPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              label={t("Confirm new password")}
              name="new_confirm_password"
              type={showConfirmPassword ? "text" : "password"}
              value={passwordData.new_confirm_password}
              onChange={handlePasswordChange}
              fullWidth
              size="small"
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton edge="end" onClick={() => setShowConfirmPassword((p) => !p)}>
                      {showConfirmPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setPasswordDialogOpen(false)} sx={{ textTransform: "none" }}>
              Cancel
            </Button>
            <Button
              variant="contained"
              disabled={passwordOperationLoading}
              onClick={hasPassword ? handleChangePassword : handleSetPassword}
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
            >
              {passwordOperationLoading
                ? "Saving…"
                : hasPassword
                ? "Save"
                : "Set password"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Remove Password Dialog */}
        <Dialog
          open={deletePasswordDialogOpen}
          onClose={() => setDeletePasswordDialogOpen(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{ sx: { borderRadius: "16px" } }}
        >
          <DialogTitle sx={{ fontWeight: 800 }}>{t("Remove password")}</DialogTitle>
          <DialogContent>
            <TextField
              label={t("Current password")}
              name="password"
              type={showDeletePassword ? "text" : "password"}
              value={deletePasswordData.password}
              onChange={handleDeletePasswordChange}
              fullWidth
              size="small"
              sx={{ mb: 1.5, mt: 1 }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton edge="end" onClick={() => setShowDeletePassword((p) => !p)}>
                      {showDeletePassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              label={t("Confirm current password")}
              name="confirm_password"
              type={showDeletePassword ? "text" : "password"}
              value={deletePasswordData.confirm_password}
              onChange={handleDeletePasswordChange}
              fullWidth
              size="small"
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              onClick={() => setDeletePasswordDialogOpen(false)}
              sx={{ textTransform: "none" }}
            >
              Cancel
            </Button>
            <Button
              color="error"
              variant="contained"
              disabled={passwordOperationLoading}
              onClick={handleRemovePassword}
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: "9px" }}
            >
              {passwordOperationLoading ? "Removing…" : "Remove password"}
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </LocalizationProvider>
  );
};

export default Profile;

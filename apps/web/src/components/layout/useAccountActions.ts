import { useAuth } from "../../features/auth/AuthProvider";
import {
  openCaptureConnectPage,
  openCaptureStoreListing,
  useCaptureExtension,
} from "../../features/extension/lib/useCaptureExtension";
import { useHelp } from "../../features/help/HelpProvider";
import { isPlatformStaff, PLATFORM_HOME } from "../../features/platform/platformSections";
import { useTheme } from "../../features/theme/useTheme";
import { ICONS } from "./Icon";
import { appShellWording } from "./wording";

export interface AccountAction {
  key: "profile" | "security" | "theme" | "extension" | "help" | "platform" | "signOut";
  label: string;
  icon: string;
  /** A screen to go to; otherwise `onSelect` does the work. */
  to?: string;
  onSelect?: () => void;
  /** Set on a toggle: whether it is on. */
  checked?: boolean;
}

/** What the person can do about their own account — one list, drawn by the avatar's menu and by a phone's More. */
export function useAccountActions(): AccountAction[] {
  const { user, signOut } = useAuth();
  const { openHelp } = useHelp();
  const { theme, toggle } = useTheme();
  const capture = useCaptureExtension();
  return [
    { key: "profile", label: appShellWording.text("useAccountActions.yourProfile"), icon: ICONS.profile, to: "/settings/profile" },
    { key: "security", label: appShellWording.text("useAccountActions.security"), icon: ICONS.lock, to: "/settings/security" },
    { key: "theme", label: appShellWording.text("useAccountActions.darkMode"), icon: ICONS.moon, onSelect: toggle, checked: theme === "dark" },
    ...(capture === "notInstalled"
      ? [{ key: "extension", label: appShellWording.text("useAccountActions.getChromeExtension"), icon: ICONS.puzzle, onSelect: openCaptureStoreListing } satisfies AccountAction]
      : capture === "notConnected"
        ? [{ key: "extension", label: appShellWording.text("useAccountActions.connectChromeExtension"), icon: ICONS.puzzle, onSelect: openCaptureConnectPage } satisfies AccountAction]
        : []),
    { key: "help", label: appShellWording.text("useAccountActions.helpShortcuts"), icon: ICONS.help, onSelect: () => openHelp() },
    ...(isPlatformStaff(user)
      ? [{ key: "platform", label: appShellWording.text("useAccountActions.platform"), icon: ICONS.shield, to: PLATFORM_HOME } satisfies AccountAction]
      : []),
    { key: "signOut", label: appShellWording.text("useAccountActions.signOut"), icon: ICONS.signOut, onSelect: () => void signOut() },
  ];
}

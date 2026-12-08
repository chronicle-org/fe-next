"use client";
import Link from "next/link";
import { useTheme } from "next-themes";
import Image from "next/image";
import { Button } from "./Button";
import {
  DarkModeIcon,
  LightModeIcon,
  NotificationsIcon,
  SystemModeIcon,
} from "../Icons";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useColorScheme } from "@/lib/hooks/useColorScheme";
import { COLOR_SCHEMES, isColorScheme } from "@/lib/colorScheme";
import { cn, debounce, deleteCookie } from "@/lib/utils";
import { logUserOut, TLoginResponse } from "@/lib/api/auth";
import { getReportAccess } from "@/lib/api/report";
import { toast } from "sonner";
import { TApiErrorResponse, getApiErrorMessage } from "@/lib/api";
import {
  GalleryThumbnailsIcon,
  Pencil,
  Settings,
  UserIcon,
  X,
} from "lucide-react";
import { useUserStore } from "@/lib/stores/user.store";
import { useStore } from "zustand";
import { SearchBar } from "./SearchBar";
import { useNotificationStore } from "@/lib/stores/notification.store";
import {
  deleteNotification,
  getNotifications,
  markNotificationsAsRead,
  NOTIFICATION_TYPE_ENUM,
  TNotificationItem,
} from "@/lib/api/notification";
import { InfiniteScroll } from "./InfiniteScroll";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { useMemo } from "react";

const Navigation = () => {
  const { theme, setTheme } = useTheme();
  const { push } = useRouter();
  const pathname = usePathname();
  const user = useStore(useUserStore, (s) => s.user);
  const notifications = useStore(useNotificationStore, (s) => s.notifications);
  const setNotifications = useStore(
    useNotificationStore,
    (s) => s.setNotifications,
  );
  const newNotificationsCount = useStore(
    useNotificationStore,
    (s) => s.newNotificationsCount,
  );
  const onOpenNotifications = useStore(
    useNotificationStore,
    (s) => s.onOpenNotifications,
  );
  const removeNotification = useStore(
    useNotificationStore,
    (s) => s.removeNotification,
  );
  const markNotificationsRead = useStore(
    useNotificationStore,
    (s) => s.markNotificationsRead,
  );
  const searchParams = useSearchParams();

  const { isLoading, fetchNextPage, hasNextPage } = useInfiniteQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    placeholderData: keepPreviousData,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const res = await getNotifications({
        page: pageParam,
        limit: 6,
      });
      // Read the latest store state; the render-time list can be stale
      // (e.g. still holding the previous account's notifications)
      const current = useNotificationStore.getState().notifications;
      const newNotifications = (res.data.content?.data || []).filter(
        (newNotif) => !current.some((existing) => existing.id === newNotif.id),
      );
      if (newNotifications.length > 0) {
        setNotifications([...current, ...newNotifications]);
      }
      return res;
    },
    getNextPageParam: (lastPage, allPages) => {
      const currentPage = allPages.length;

      const loadedContent = allPages
        .map((page) => page.data.content?.data?.length)
        .reduce((a, b) => (a || 0) + (b || 0), 0);
      if ((loadedContent || 0) < (lastPage.data.content?.total || 0)) {
        return currentPage + 1;
      }
      return undefined;
    },
  });

  const { mutate: markAsRead } = useMutation({
    mutationFn: async (ids: number[]) => await markNotificationsAsRead(ids),
    onSuccess: (res) => {
      markNotificationsRead((res.data.content || []).map((read) => read.id));
    },
    onError: (err: TApiErrorResponse) => {
      toast.error(
        getApiErrorMessage(err, "Failed to mark notifications as read"),
      );
    },
  });

  const { mutate: dismissNotification } = useMutation({
    mutationFn: async (id: number) => await deleteNotification(id),
    onMutate: (id) => {
      const previous = useNotificationStore.getState().notifications;
      removeNotification(id);
      return { previous };
    },
    onError: (err: TApiErrorResponse, _id, context) => {
      if (context?.previous) setNotifications(context.previous);
      toast.error(
        getApiErrorMessage(err, "Failed to dismiss notification"),
      );
    },
  });

  // Memoized so the pending timer survives re-renders; `markAsRead` from
  // useMutation is referentially stable.
  const onMarkAsReadWithDebounce = useMemo(
    () =>
      debounce((ids: number[]) => {
        if (ids.length === 0) return;
        markAsRead(ids);
      }, 1000),
    [markAsRead],
  );

  return (
    <nav className="bg-ink text-white w-full sticky top-0 z-50 border-b border-white/5">
      <ul
        className="flex gap-1 w-full justify-between p-2 px-10 max-lg:px-4 [&>li]:w-full"
        suppressHydrationWarning
      >
        <li className="flex items-center">
          <Link
            href={!!user ? "/dashboard" : "/"}
            className="flex gap-2 w-fit items-center font-serif text-lg font-semibold tracking-tight"
          >
            <Image
              src={"/chronicle-logo.svg"}
              alt="Chronicle"
              width={28}
              height={28}
            />
            Chronicle
          </Link>
        </li>
        <li className="flex items-center justify-center">
          <SearchBar
            key={
              pathname.includes("search") ? "search-active" : "search-inactive"
            }
            defaultValue={
              pathname.includes("search") ? searchParams.get("q") || "" : ""
            }
            onSubmit={(value) => {
              if (!value.trim()) return;
              push(`/search?q=${encodeURIComponent(value.trim())}`);
            }}
            shortcut={"/"}
          />
        </li>
        <li>
          <div className="flex justify-end items-center gap-4 min-h-9">
            {pathname !== "/auth" && !user && (
              <Button variant={"brand"} onClick={() => push("/auth")}>
                <span className="max-sm:hidden">Start Writing!</span>
                <span className="sm:hidden">
                  <Pencil className="w-4 h-4" />
                </span>
              </Button>
            )}
            <ThemeMenu theme={theme} setTheme={setTheme} />
            {pathname !== "/" && !pathname.includes("auth") && !!user && (
              <>
                <DropdownNotifications
                  notifications={notifications}
                  newNotificationsCount={newNotificationsCount}
                  onOpenNotifications={onOpenNotifications}
                  onAutoMarkAsRead={onMarkAsReadWithDebounce}
                  onDismiss={dismissNotification}
                  isFetching={isLoading}
                  movePage={fetchNextPage}
                  hasNextPage={hasNextPage || false}
                />
                <DropdownNavMenu user={user} />
              </>
            )}
          </div>
        </li>
      </ul>
    </nav>
  );
};

export default Navigation;

const DropdownNavMenu = ({ user }: { user: TLoginResponse | null }) => {
  const { push } = useRouter();

  const setUser = useStore(useUserStore, (s) => s.setUser);
  // Only admins get the Reports link; an older API without reports says no.
  const { data: isAdmin } = useQuery({
    queryKey: ["reports", "access", user?.id],
    enabled: !!user,
    staleTime: Infinity,
    queryFn: async () => {
      try {
        return (await getReportAccess()).data.content?.is_admin ?? false;
      } catch {
        return false;
      }
    },
  });

  const handleLogout = () => {
    toast.promise(logUserOut(), {
      loading: "Loading...",
      success: async () => {
        await deleteCookie();
        setUser(null);
        push("/auth");
        return "Successfully logged out";
      },
      error: async (err: TApiErrorResponse) => {
        // Disconnect socket and clear user even on logout API failure
        await deleteCookie();
        setUser(null);
        return getApiErrorMessage(err);
      },
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <div className="relative w-[30px] h-[30px] cursor-pointer">
          {!user?.picture_url ? (
            <UserIcon width={30} height={30} />
          ) : (
            <Image
              src={user?.picture_url || ""}
              alt={user?.name}
              fill
              className="rounded-full"
            />
          )}
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" alignOffset={-30}>
        <DropdownMenuItem onClick={() => push("/profile")}>
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => push("/stats")}>
          Your stats
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem onClick={() => push("/admin/reports")}>
            Reports
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => push("/setting")}>
          Setting
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleLogout()}>
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const MODES = [
  { value: "light", label: "Light", Icon: LightModeIcon },
  { value: "dark", label: "Dark", Icon: DarkModeIcon },
  { value: "system", label: "System", Icon: SystemModeIcon },
] as const;

const ThemeMenu = ({
  theme,
  setTheme,
}: {
  theme?: string;
  setTheme: (theme: string) => void;
}) => {
  const { colorScheme, setColorScheme } = useColorScheme();
  const mode = MODES.find((m) => m.value === theme) ?? MODES[2];
  const scheme =
    COLOR_SCHEMES.find((s) => s.value === colorScheme) ?? COLOR_SCHEMES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={"ghost"}
          aria-label="Theme"
          className="flex gap-2 p-0! h-fit hover:bg-transparent focus:ring-0! hover:text-white"
        >
          <span className="relative">
            <mode.Icon />
            <span
              className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full ring-2 ring-ink"
              style={{ background: scheme.swatch }}
            />
          </span>
          <span className="min-w-11 text-start max-[400px]:hidden">
            {mode.label}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Mode
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={mode.value} onValueChange={setTheme}>
          {MODES.map((m) => (
            <DropdownMenuRadioItem key={m.value} value={m.value}>
              {m.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Color
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={colorScheme}
          onValueChange={(v) => isColorScheme(v) && setColorScheme(v)}
        >
          {COLOR_SCHEMES.map((s) => (
            <DropdownMenuRadioItem key={s.value} value={s.value}>
              <span
                className="size-3 rounded-full border border-border"
                style={{ background: s.swatch }}
              />
              {s.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const DropdownNotifications = ({
  notifications,
  newNotificationsCount,
  onOpenNotifications,
  onAutoMarkAsRead,
  onDismiss,
  movePage,
  hasNextPage,
}: {
  notifications: TNotificationItem[];
  newNotificationsCount: number;
  onOpenNotifications: () => void;
  onAutoMarkAsRead: (ids: number[]) => void;
  onDismiss: (id: number) => void;
  isFetching: boolean;
  movePage: () => void;
  hasNextPage: boolean;
}) => {
  const { push } = useRouter();
  const getNotificationLayout = (notification: TNotificationItem) => {
    let action = "";
    switch (notification.type) {
      case NOTIFICATION_TYPE_ENUM.FOLLOW:
        action = "started following you";
        break;
      case NOTIFICATION_TYPE_ENUM.POST:
        action = "created a new post";
        break;
      case NOTIFICATION_TYPE_ENUM.LIKE:
        action = "liked your post";
        break;
      case NOTIFICATION_TYPE_ENUM.COMMENT:
        action = "commented on your post";
        break;
      case NOTIFICATION_TYPE_ENUM.BOOKMARK:
        action = "bookmarked your post";
        break;
      case NOTIFICATION_TYPE_ENUM.REPLY:
        action = "replied to your comment";
        break;
    }
    const isFollow = notification.type === NOTIFICATION_TYPE_ENUM.FOLLOW;
    const href =
      !isFollow && notification.post_id
        ? `/post/${notification.post_id}`
        : `/profile/${notification.actor_id}`;
    const actorName = notification.actor?.name || "Someone";
    return (
      <Link
        href={href}
        className="w-full flex gap-2"
      >
        <div className="relative w-[45px] h-[45px] bg-background rounded-full shrink-0">
          {!notification.actor?.picture_url ? (
            <UserIcon width={45} height={45} className="size-[45]" />
          ) : (
            <Image
              src={notification.actor.picture_url}
              alt={actorName}
              fill
              sizes="45px"
              className="rounded-full object-cover"
            />
          )}
        </div>
        <div className="flex gap-4 w-full">
          <span className="max-w-[200px] w-full text-wrap">
            {actorName} {action}
          </span>
          {!isFollow && (
            <>
              {notification.post?.thumbnail_url ? (
                <div className="relative w-[40px] h-[30px] shrink-0">
                  <Image
                    src={notification.post?.thumbnail_url}
                    alt={"thumbnail"}
                    fill
                    sizes="40px"
                    className="rounded-md object-cover"
                  />
                </div>
              ) : (
                <GalleryThumbnailsIcon
                  width={40}
                  height={30}
                  className="size-[40]"
                />
              )}
            </>
          )}
        </div>
      </Link>
    );
  };

  const unreadIds = notifications
    .filter((notification) => !notification.read)
    .map((notification) => notification.id);

  const onToggleOpen = (open: boolean) => {
    if (open) {
      onOpenNotifications();
      onAutoMarkAsRead(unreadIds);
    }
  };

  return (
    <DropdownMenu onOpenChange={onToggleOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="relative aspect-square rounded-full w-fit h-fit p-2!"
        >
          <NotificationsIcon className="size-[16]" />
          {newNotificationsCount > 0 && (
            <div
              className={cn(
                "bg-red-700 rounded-full text-white font-bold text-[10px] absolute top-0 -right-1 aspect-square h-4",
                newNotificationsCount > 99 ? "p-0" : "p-[1px]",
              )}
            >
              {newNotificationsCount > 99 ? "99+" : newNotificationsCount}
            </div>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[300px] overflow-y-auto"
      >
        <div className="flex items-center justify-end gap-2">
          <DropdownMenuItem
            className="flex justify-end p-2 w-fit [&_svg]:pointer-events-auto! group"
            onClick={() => push("/setting")}
          >
            <Settings
              width={20}
              height={20}
              className={cn(
                "group-hover:rotate-45 group-hover:text-gray-500",
                "size-[20] cursor-pointer transition-all",
              )}
            />
          </DropdownMenuItem>
        </div>
        {!notifications.length ? (
          <DropdownMenuItem
            className="text-gray-500!"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            No new notifications
          </DropdownMenuItem>
        ) : (
          notifications.map((notification) => {
            return (
              <DropdownMenuItem
                key={notification.id}
                className={cn(!notification.read && "bg-accent/40")}
                onClick={(e) => {
                  e.preventDefault();
                }}
              >
                {getNotificationLayout(notification)}
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  className="shrink-0 self-start rounded-full p-1 text-gray-500 hover:text-foreground hover:bg-background [&_svg]:pointer-events-auto!"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onDismiss(notification.id);
                  }}
                >
                  <X width={14} height={14} className="size-[14]" />
                </button>
              </DropdownMenuItem>
            );
          })
        )}
        {hasNextPage && (
          <InfiniteScroll loadMore={movePage} hasMore={hasNextPage} />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
